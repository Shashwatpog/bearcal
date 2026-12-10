package handlers

import (
	"net/http"

	"github.com/Shashwatpog/bearcal/backend/db"
	"github.com/gin-gonic/gin"
)

func GetSubjects(c *gin.Context) {
	term := c.Query("term")

	if term == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "term is required"})
		return
	}

	subjects, err := db.FetchSubjects(term)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not fetch subjects"})
		return
	}

	c.JSON(http.StatusOK, subjects)
}

func GetClassOptions(c *gin.Context) {
	term := c.Query("term")
	subject := c.Query("subject")

	if term == "" || subject == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "term and subject are required"})
		return
	}

	options, err := db.FetchClassOptions(term, subject)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not fetch class numbers"})
		return
	}

	c.JSON(http.StatusOK, options)
}

func GetInstructors(c *gin.Context) {
	term := c.Query("term")
	subject := c.Query("subject")
	classNumber := c.Query("classNumber")

	if term == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "term is required"})
		return
	}

	instructors, err := db.FetchInstructors(term, subject, classNumber)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not fetch instructors"})
		return
	}

	c.JSON(http.StatusOK, instructors)
}

func GetCoursesByInstructor(c *gin.Context) {
	term := c.Query("term")
	subject := c.Query("subject")
	instructor := c.Query("instructor")

	if term == "" || subject == "" || instructor == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "term, subject and instructor are required"})
		return
	}

	courses, err := db.FetchCoursesByInstructor(term, subject, instructor)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "no matching courses found"})
		return
	}

	c.JSON(http.StatusOK, courses)
}
