package rmp

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

const (
	graphQLEndpoint = "https://www.ratemyprofessors.com/graphql"
	ucSchoolID      = "U2Nob29sLTEwODY=" // base64 School-1086, University of Cincinnati
	requestTimeout  = 5 * time.Second
)

const teacherSearchQuery = `query TeacherSearch($query: TeacherSearchQuery!) {
  newSearch {
    teachers(query: $query, first: 10) {
      edges {
        node {
          legacyId
          firstName
          lastName
          department
          avgRating
          avgDifficulty
          numRatings
          wouldTakeAgainPercent
        }
      }
    }
  }
}`

// LiveProvider queries the RMP GraphQL endpoint.
type LiveProvider struct {
	client *http.Client
}

func NewLiveProvider() *LiveProvider {
	return &LiveProvider{client: &http.Client{Timeout: requestTimeout}}
}

type graphQLRequest struct {
	Query     string                 `json:"query"`
	Variables map[string]interface{} `json:"variables"`
}

type graphQLResponse struct {
	Data struct {
		NewSearch struct {
			Teachers struct {
				Edges []struct {
					Node TeacherNode `json:"node"`
				} `json:"edges"`
			} `json:"teachers"`
		} `json:"newSearch"`
	} `json:"data"`
	Errors []struct {
		Message string `json:"message"`
	} `json:"errors"`
}

// search performs one teacher-search request and returns the candidate nodes.
// Any transport/response problem yields an error and is treated as
// "unavailable" upstream - never as "professor has no ratings".
func (l *LiveProvider) search(ctx context.Context, text string) ([]TeacherNode, error) {
	body, err := json.Marshal(graphQLRequest{
		Query: teacherSearchQuery,
		Variables: map[string]interface{}{
			"query": map[string]string{"text": text, "schoolID": ucSchoolID},
		},
	})
	if err != nil {
		return nil, err
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, graphQLEndpoint, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "null") // literal string per verified contract

	resp, err := l.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("rmp responded with status %d", resp.StatusCode)
	}

	var gql graphQLResponse
	if err := json.NewDecoder(resp.Body).Decode(&gql); err != nil {
		return nil, err
	}
	if len(gql.Errors) > 0 {
		return nil, fmt.Errorf("rmp graphql error: %s", gql.Errors[0].Message)
	}

	nodes := make([]TeacherNode, 0, len(gql.Data.NewSearch.Teachers.Edges))
	for _, edge := range gql.Data.NewSearch.Teachers.Edges {
		nodes = append(nodes, edge.Node)
	}
	return nodes, nil
}

func (l *LiveProvider) Lookup(ctx context.Context, name string) RatingLookup {
	nodes, err := l.search(ctx, name)
	if err != nil {
		return Unavailable()
	}

	node, matched, ambiguous := MatchTeacher(name, nodes)

	// the correct professor may not rank in the first page of a long legal
	// name search; retry once with the reduced first+last form and merge
	// candidates before giving up
	if !matched && !ambiguous {
		if reduced := ReduceName(name); reduced != NormalizeName(name) {
			if retryNodes, retryErr := l.search(ctx, reduced); retryErr == nil {
				seen := map[int64]bool{}
				for _, n := range nodes {
					seen[n.LegacyID] = true
				}
				for _, n := range retryNodes {
					if !seen[n.LegacyID] {
						nodes = append(nodes, n)
					}
				}
				node, matched, ambiguous = MatchTeacher(name, nodes)
			}
		}
	}

	if ambiguous {
		return lookup(StatusAmbiguous, nil)
	}
	if !matched {
		return NotFound()
	}

	// RMP uses -1 as a sentinel when too few students answered the
	// would-take-again question; that is unavailable data, not a real value.
	retake := node.WouldTakeAgainPercent
	if retake != nil && *retake < 0 {
		retake = nil
	}
	return lookup(StatusMatched, &InstructorRating{
		Provider:              "ratemyprofessors",
		LegacyID:              node.LegacyID,
		FirstName:             node.FirstName,
		LastName:              node.LastName,
		Department:            node.Department,
		AvgRating:             node.AvgRating,
		AvgDifficulty:         node.AvgDifficulty,
		NumRatings:            node.NumRatings,
		WouldTakeAgainPercent: retake,
		ProfileURL:            profileURL(node.LegacyID),
	})
}
