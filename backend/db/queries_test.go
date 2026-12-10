package db

import (
	"strings"
	"testing"
)

func TestBuildCourseSearchRequiresCriteria(t *testing.T) {
	if _, _, _, err := buildCourseSearch(CourseFilter{}); err == nil {
		t.Fatal("empty filter must be rejected")
	}
}

func TestBuildCourseSearchCRN(t *testing.T) {
	sql, args, hasScore, err := buildCourseSearch(CourseFilter{Query: "15712"})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(sql, "crn = $2") {
		t.Errorf("expected CRN clause, got: %s", sql)
	}
	if hasScore {
		t.Error("CRN search must not include similarity score")
	}
	if len(args) != 1 || args[0] != 15712 {
		t.Errorf("expected [15712] args, got %v", args)
	}
}

func TestBuildCourseSearchKeyword(t *testing.T) {
	sql, args, hasScore, err := buildCourseSearch(CourseFilter{Query: "data structures"})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(sql, "similarity(title, $2) as score") {
		t.Errorf("expected similarity column, got: %s", sql)
	}
	if !strings.Contains(sql, "title % $3") {
		t.Errorf("expected trigram match clause, got: %s", sql)
	}
	if !strings.Contains(sql, "ORDER BY score DESC LIMIT 50") {
		t.Errorf("expected similarity ordering, got: %s", sql)
	}
	if !hasScore {
		t.Error("title search must report hasScore")
	}
	if len(args) != 2 {
		t.Errorf("expected 2 args (similarity + match), got %v", args)
	}
}

func TestBuildCourseSearchFiltersOnly(t *testing.T) {
	sql, args, hasScore, err := buildCourseSearch(CourseFilter{Subject: "CS", Instructor: "Franco"})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(sql, "subject = $2") {
		t.Errorf("expected subject clause, got: %s", sql)
	}
	if !strings.Contains(sql, "STRPOS(LOWER(instructor), LOWER($3)) > 0") {
		t.Errorf("expected instructor substring clause, got: %s", sql)
	}
	if !strings.Contains(sql, "ORDER BY class_number, section LIMIT 300") {
		t.Errorf("expected filter ordering, got: %s", sql)
	}
	if hasScore {
		t.Error("filter-only search must not include similarity score")
	}
	if len(args) != 2 || args[0] != "CS" || args[1] != "Franco" {
		t.Errorf("unexpected args: %v", args)
	}
}

func TestBuildCourseSearchCombined(t *testing.T) {
	sql, args, _, err := buildCourseSearch(CourseFilter{
		Query:       "programming",
		Subject:     "CS",
		ClassNumber: "2028",
		Instructor:  "Bai",
	})
	if err != nil {
		t.Fatal(err)
	}
	for _, clause := range []string{"title % $3", "subject = $4", "class_number = $5", "LOWER($6)"} {
		if !strings.Contains(sql, clause) {
			t.Errorf("missing clause %q in: %s", clause, sql)
		}
	}
	if len(args) != 5 {
		t.Errorf("expected 5 args, got %v", args)
	}
}

func TestFetchCoursesBySearchCompat(t *testing.T) {
	// the legacy signature must still produce a keyword search
	sql, _, hasScore, err := buildCourseSearch(CourseFilter{Query: "x"})
	if err != nil {
		t.Fatal(err)
	}
	if !hasScore || !strings.Contains(sql, "title % $3") {
		t.Errorf("legacy keyword path broken: %s", sql)
	}
}
