package db

import (
	"sort"
	"strings"

	"github.com/Shashwatpog/bearcal/backend/models"
)

func FetchTerms() ([]models.Term, error) {
	rows, err := DB.Query("SELECT DISTINCT term from courses ORDER BY term DESC")

	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var terms []models.Term

	for rows.Next() {
		var t models.Term
		if err := rows.Scan(&t.Term); err != nil {
			return nil, err
		}
		terms = append(terms, t)
	}

	return terms, nil
}

func FetchCourseByCRN(term string, crn int) (models.Course, error) {
	var course models.Course
	err := DB.QueryRow(`	
		SELECT crn, subject, class_number, title, section, credits, instructor, campus, time, mode, room, dept, dates
		FROM courses 
		WHERE term = $1 AND crn = $2
	`, term, crn).Scan(
		&course.CRN, &course.Subject, &course.ClassNumber, &course.Title, &course.Section, &course.Credits, &course.Instructor,
		&course.Campus, &course.Time, &course.Mode, &course.Room, &course.Dept, &course.Dates,
	)
	return course, err
}

func FetchCoursesBySubjectAndClass(term string, subject string, classNumber string) ([]models.Course, error) {
	rows, err := DB.Query(`
		SELECT crn, subject, class_number, title, section, credits, instructor, campus, time, mode, room, dept, dates
		FROM courses 
		WHERE term = $1 AND subject = $2 AND class_number = $3
	`, term, subject, classNumber)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var courses []models.Course
	for rows.Next() {
		var c models.Course
		if err := rows.Scan(
			&c.CRN, &c.Subject, &c.ClassNumber, &c.Title, &c.Section, &c.Credits,
			&c.Instructor, &c.Campus, &c.Time, &c.Mode, &c.Room, &c.Dept, &c.Dates,
		); err != nil {
			return nil, err
		}
		courses = append(courses, c)
	}
	return courses, nil
}

func FetchSubjects(term string) ([]models.Subject, error) {
	rows, err := DB.Query("SELECT DISTINCT subject FROM courses WHERE term = $1 ORDER BY subject", term)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var subjects []models.Subject
	for rows.Next() {
		var s models.Subject
		if err := rows.Scan(&s.Subject); err != nil {
			return nil, err
		}
		subjects = append(subjects, s)
	}
	return subjects, nil
}

func FetchInstructors(term string, subject string) ([]models.Instructor, error) {
	rows, err := DB.Query(`
		SELECT DISTINCT instructor FROM courses
		WHERE term = $1 AND subject = $2
		AND instructor <> '' AND UPPER(instructor) NOT LIKE 'TBA%'
	`, term, subject)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	// team-taught courses store combined names like "Judith Dexheimer,\nJaroslaw Meller";
	// split them so each professor appears individually in the dropdown
	seen := map[string]bool{}
	for rows.Next() {
		var raw string
		if err := rows.Scan(&raw); err != nil {
			return nil, err
		}
		for _, part := range strings.Split(raw, "\n") {
			name := strings.TrimSpace(strings.TrimSuffix(strings.TrimSpace(part), ","))
			if name != "" && !strings.HasPrefix(strings.ToUpper(name), "TBA") {
				seen[name] = true
			}
		}
	}

	names := make([]string, 0, len(seen))
	for name := range seen {
		names = append(names, name)
	}
	sort.Strings(names)

	instructors := make([]models.Instructor, 0, len(names))
	for _, name := range names {
		instructors = append(instructors, models.Instructor{Instructor: name})
	}
	return instructors, nil
}

func FetchClassOptions(term string, subject string) ([]models.ClassOption, error) {
	rows, err := DB.Query(`
		SELECT DISTINCT class_number, title FROM courses
		WHERE term = $1 AND subject = $2
		ORDER BY class_number
	`, term, subject)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	// one row per class number; rare title variants collapse to the first seen
	seen := map[string]bool{}
	var options []models.ClassOption
	for rows.Next() {
		var o models.ClassOption
		if err := rows.Scan(&o.ClassNumber, &o.Title); err != nil {
			return nil, err
		}
		if !seen[o.ClassNumber] {
			seen[o.ClassNumber] = true
			options = append(options, o)
		}
	}
	return options, nil
}

func FetchCoursesByInstructor(term string, subject string, instructor string) ([]models.Course, error) {
	// substring match so team-taught courses ("Dexheimer,\nMeller") show up for either professor
	rows, err := DB.Query(`
		SELECT crn, subject, class_number, title, section, credits, instructor, campus, time, mode, room, dept, dates
		FROM courses
		WHERE term = $1 AND subject = $2 AND STRPOS(LOWER(instructor), LOWER($3)) > 0
		ORDER BY class_number, section
	`, term, subject, instructor)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var courses []models.Course
	for rows.Next() {
		var c models.Course
		if err := rows.Scan(
			&c.CRN, &c.Subject, &c.ClassNumber, &c.Title, &c.Section, &c.Credits,
			&c.Instructor, &c.Campus, &c.Time, &c.Mode, &c.Room, &c.Dept, &c.Dates,
		); err != nil {
			return nil, err
		}
		courses = append(courses, c)
	}
	return courses, nil
}

func FetchCoursesBySearch(term string, query string) ([]models.Course, error) {
	rows, err := DB.Query(`
		SELECT crn, subject, class_number, title, section, credits, instructor, campus, time, mode, room, dept, dates,
		similarity(title, $2) as score
		FROM courses
		WHERE term = $1
		AND title % $2
		ORDER BY score DESC
		LIMIT 50
	`, term, query)
	if err != nil {
		return nil, err
	}

	defer rows.Close()

	var courses []models.Course
	var score float64
	for rows.Next() {
		var c models.Course
		if err := rows.Scan(
			&c.CRN, &c.Subject, &c.ClassNumber, &c.Title, &c.Section, &c.Credits,
			&c.Instructor, &c.Campus, &c.Time, &c.Mode, &c.Room, &c.Dept, &c.Dates,
			&score,
		); err != nil {
			return nil, err
		}
		courses = append(courses, c)
	}

	return courses, nil
}
