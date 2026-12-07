package rmp

import (
	"context"
	"strconv"
)

// MockProvider serves deterministic fixture data for development. Ratings are
// fictional - never enable this in an environment users can reach.
// Keys are normalized full names; several are real UC instructor names so the
// dev environment renders realistic states.
type MockProvider struct {
	fixtures map[string]RatingLookup
}

func NewMockProvider() *MockProvider {
	f := func(id int64, first, last, dept string, rating, difficulty float64, count int, retake float64) RatingLookup {
		return lookup(StatusMatched, &InstructorRating{
			Provider:              "ratemyprofessors",
			LegacyID:              id,
			FirstName:             first,
			LastName:              last,
			Department:            strptr(dept),
			AvgRating:             floatptr(rating),
			AvgDifficulty:         floatptr(difficulty),
			NumRatings:            intptr(count),
			WouldTakeAgainPercent: floatptr(retake),
			ProfileURL:            profileURL(id),
		})
	}

	fixtures := map[string]RatingLookup{
		// verified fixture shape from the integration spec (Evan Griffin)
		"evan griffin": f(10224, "Evan", "Griffin", "Communication", 4.8, 2.7, 612, 98.6175),

		// fictional ratings for real UC CS names, so dev searches render data
		"john franco":     f(100001, "John", "Franco", "Computer Science", 4.6, 3.2, 128, 91),
		"yizong cheng":    f(100002, "Yizong", "Cheng", "Computer Science", 3.1, 4.1, 86, 65),
		"nan niu":         f(100003, "Nan", "Niu", "Computer Science", 4.8, 2.8, 64, 96),
		"jaroslaw meller": f(100004, "Jaroslaw", "Meller", "Computer Science", 4.2, 3.6, 42, 87),
		"philip wilsey":   f(100005, "Philip", "Wilsey", "Computer Science", 2.4, 4.4, 57, 31),
		"anca ralescu":    f(100006, "Anca", "Ralescu", "Computer Science", 3.9, 3.1, 73, 70),

		// zero-review professor: must render as unrated, not as 0/5
		"giovani abuaitah": f(100007, "Giovani", "Abuaitah", "Computer Science", 0, 0, 0, 0),
	}

	// ambiguous example: two RMP teachers share this name at UC
	fixtures["william hawkins iii"] = lookup(StatusAmbiguous, nil)

	return &MockProvider{fixtures: fixtures}
}

func (m *MockProvider) Lookup(_ context.Context, name string) RatingLookup {
	if result, ok := m.fixtures[NormalizeName(name)]; ok {
		return result
	}
	return NotFound()
}

func strptr(s string) *string     { return &s }
func floatptr(f float64) *float64 { return &f }
func intptr(i int) *int           { return &i }

func profileURL(id int64) string {
	return "https://www.ratemyprofessors.com/professor/" + strconv.FormatInt(id, 10)
}
