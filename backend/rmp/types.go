package rmp

// status values for a rating lookup. Anything other than StatusMatched must not
// be rendered as a score.
const (
	StatusMatched     = "matched"
	StatusAmbiguous   = "ambiguous"
	StatusNotFound    = "not_found"
	StatusUnavailable = "unavailable"
	StatusDisabled    = "disabled"
)

type InstructorRating struct {
	Provider              string   `json:"provider"`
	LegacyID              int64    `json:"legacyId"`
	FirstName             string   `json:"firstName"`
	LastName              string   `json:"lastName"`
	Department            *string  `json:"department"`
	AvgRating             *float64 `json:"avgRating"`
	AvgDifficulty         *float64 `json:"avgDifficulty"`
	NumRatings            *int     `json:"numRatings"`
	WouldTakeAgainPercent *float64 `json:"wouldTakeAgainPercent"`
	ProfileURL            string   `json:"profileUrl"`
}

// TeacherNode is one professor entry in RMP search/lookup responses.
type TeacherNode struct {
	LegacyID              int64    `json:"legacyId"`
	FirstName             string   `json:"firstName"`
	LastName              string   `json:"lastName"`
	Department            *string  `json:"department"`
	AvgRating             *float64 `json:"avgRating"`
	AvgDifficulty         *float64 `json:"avgDifficulty"`
	NumRatings            *int     `json:"numRatings"`
	WouldTakeAgainPercent *float64 `json:"wouldTakeAgainPercent"`
}

type RatingLookup struct {
	Status string            `json:"status"`
	Rating *InstructorRating `json:"rating"`
}

func lookup(status string, rating *InstructorRating) RatingLookup {
	return RatingLookup{Status: status, Rating: rating}
}

func NotFound() RatingLookup    { return lookup(StatusNotFound, nil) }
func Disabled() RatingLookup    { return lookup(StatusDisabled, nil) }
func Unavailable() RatingLookup { return lookup(StatusUnavailable, nil) }
