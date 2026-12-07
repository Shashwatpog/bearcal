package handlers

import (
	"net/http"

	"github.com/Shashwatpog/bearcal/backend/rmp"
	"github.com/gin-gonic/gin"
)

var ratingProvider rmp.Provider

// InitRatings must be called from main after dotenv is loaded - package-level
// initialization would run before the .env file is read.
func InitRatings(p rmp.Provider) {
	ratingProvider = p
}

type ratingsRequest struct {
	Names []string `json:"names"`
}

const maxNamesPerRequest = 100

// GetInstructorRatings batch-resolves instructor display names to RMP rating
// lookups. One call per result set - never per course - so repeated sections
// taught by the same professor share a single upstream lookup via the cache.
func GetInstructorRatings(c *gin.Context) {
	var req ratingsRequest
	if err := c.BindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}

	if len(req.Names) > maxNamesPerRequest {
		req.Names = req.Names[:maxNamesPerRequest]
	}

	type result struct {
		name string
		lu   rmp.RatingLookup
	}

	results := make(map[string]rmp.RatingLookup, len(req.Names))
	seen := map[string]bool{}
	resultsCh := make(chan result, len(req.Names))
	pending := 0

	for _, name := range req.Names {
		key := rmp.NormalizeName(name)
		if key == "" || seen[key] {
			continue
		}
		seen[key] = true
		pending++
		go func(n string) {
			resultsCh <- result{name: n, lu: ratingProvider.Lookup(c.Request.Context(), n)}
		}(name)
	}

	for i := 0; i < pending; i++ {
		r := <-resultsCh
		results[r.name] = r.lu
	}

	c.JSON(http.StatusOK, gin.H{"ratings": results})
}
