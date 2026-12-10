package handlers

import (
	"net/http"

	"github.com/Shashwatpog/bearcal/backend/db"
	"github.com/gin-gonic/gin"
)

func GetCoursesBySearch(c *gin.Context) {
	term := c.Query("term")
	query := c.Query("q")
	if query == "" {
		query = c.Query("query") // legacy param name
	}
	filter := db.CourseFilter{
		Query:       query,
		Subject:     c.Query("subject"),
		ClassNumber: c.Query("classNumber"),
		Instructor:  c.Query("instructor"),
	}

	if term == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "term is required"})
		return
	}
	if filter.Query == "" && filter.Subject == "" && filter.ClassNumber == "" && filter.Instructor == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "at least one search criterion is required"})
		return
	}

	courses, err := db.FetchCoursesUnified(term, filter)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "no matching courses found"})
		return
	}

	c.JSON(http.StatusOK, courses)
}
