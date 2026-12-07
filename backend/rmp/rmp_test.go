package rmp

import (
	"context"
	"testing"
)

func TestNormalizeName(t *testing.T) {
	if got := NormalizeName("  Jaroslaw   Meller "); got != "jaroslaw meller" {
		t.Errorf("unexpected normalization: %q", got)
	}
	if NormalizeName("Evan Griffin") != NormalizeName("EVAN GRIFFIN") {
		t.Error("casing should not affect comparison")
	}
}

func TestSplitInstructors(t *testing.T) {
	names := SplitInstructors("Judith Dexheimer,\nJaroslaw Meller")
	if len(names) != 2 || names[0] != "Judith Dexheimer" || names[1] != "Jaroslaw Meller" {
		t.Errorf("unexpected split result: %v", names)
	}

	if got := SplitInstructors("TBA"); len(got) != 0 {
		t.Errorf("TBA should yield no names, got %v", got)
	}

	if got := SplitInstructors(""); len(got) != 0 {
		t.Errorf("empty should yield no names, got %v", got)
	}
}

func TestMockProviderFixtureShape(t *testing.T) {
	p := NewMockProvider()

	res := p.Lookup(context.Background(), "Evan Griffin")
	if res.Status != StatusMatched || res.Rating == nil {
		t.Fatalf("expected matched rating, got %+v", res)
	}
	r := res.Rating
	if r.LegacyID != 10224 {
		t.Errorf("legacyId = %d, want 10224", r.LegacyID)
	}
	if r.AvgRating == nil || *r.AvgRating != 4.8 {
		t.Errorf("avgRating = %v, want 4.8", r.AvgRating)
	}
	if r.AvgDifficulty == nil || *r.AvgDifficulty != 2.7 {
		t.Errorf("avgDifficulty = %v, want 2.7", r.AvgDifficulty)
	}
	if r.NumRatings == nil || *r.NumRatings != 612 {
		t.Errorf("numRatings = %v, want 612", r.NumRatings)
	}
	if r.WouldTakeAgainPercent == nil || *r.WouldTakeAgainPercent < 98.5 || *r.WouldTakeAgainPercent > 98.7 {
		t.Errorf("wouldTakeAgainPercent = %v, want ~98.6", r.WouldTakeAgainPercent)
	}
	if r.ProfileURL != "https://www.ratemyprofessors.com/professor/10224" {
		t.Errorf("profileUrl = %q", r.ProfileURL)
	}
}

func TestMockProviderStates(t *testing.T) {
	p := NewMockProvider()

	if res := p.Lookup(context.Background(), "Nobody Real"); res.Status != StatusNotFound {
		t.Errorf("unknown name status = %q, want not_found", res.Status)
	}
	if res := p.Lookup(context.Background(), "William Hawkins III"); res.Status != StatusAmbiguous {
		t.Errorf("duplicate name status = %q, want ambiguous", res.Status)
	}
	// normalization invariance
	if res := p.Lookup(context.Background(), "  john   FRANCO"); res.Status != StatusMatched {
		t.Errorf("normalized lookup status = %q, want matched", res.Status)
	}
}

func TestCachingProviderDedupes(t *testing.T) {
	p := NewCachingProvider(NewMockProvider())
	first := p.Lookup(context.Background(), "John Franco")
	second := p.Lookup(context.Background(), "john franco")
	if first.Status != StatusMatched || second.Status != StatusMatched {
		t.Fatalf("expected both matched, got %q / %q", first.Status, second.Status)
	}
	if first.Rating.LegacyID != second.Rating.LegacyID {
		t.Error("cache should return identical results for normalized duplicates")
	}
}

func TestDisabledProvider(t *testing.T) {
	res := disabledProvider{}.Lookup(context.Background(), "John Franco")
	if res.Status != StatusDisabled || res.Rating != nil {
		t.Errorf("disabled provider must never return a rating, got %+v", res)
	}
}

func node(first, last string, id int64) TeacherNode {
	return TeacherNode{FirstName: first, LastName: last, LegacyID: id}
}

func TestMatchTeacherExact(t *testing.T) {
	nodes := []TeacherNode{
		node("John", "Franco", 156484),
		node("John", "Lynch", 963031),
	}
	match, ok, ambiguous := MatchTeacher("John Franco", nodes)
	if !ok || ambiguous || match.LegacyID != 156484 {
		t.Errorf("expected unique exact match, got %+v ok=%v ambiguous=%v", match, ok, ambiguous)
	}
}

func TestMatchTeacherScrambledTokens(t *testing.T) {
	// real case: UC "Badri Narayanan Vellambi Ravisankar" vs RMP "Vellambi Badri"
	nodes := []TeacherNode{
		node("Vellambi", "Badri", 2554084),
		node("Badri", "Jimale", 2348588),
	}
	match, ok, ambiguous := MatchTeacher("Badri Narayanan Vellambi Ravisankar", nodes)
	if !ok || ambiguous || match.LegacyID != 2554084 {
		t.Errorf("expected token-subset match for scrambled name, got %+v ok=%v ambiguous=%v", match, ok, ambiguous)
	}
}

func TestMatchTeacherSuffixAndMiddleNames(t *testing.T) {
	nodes := []TeacherNode{node("William", "Hawkins III", 2984914)}
	match, ok, _ := MatchTeacher("William Hawkins III", nodes)
	if !ok || match.LegacyID != 2984914 {
		t.Errorf("expected exact match with suffix, got %+v", match)
	}

	// RMP drops the suffix: reduced fallback should catch it
	nodes = []TeacherNode{node("William", "Hawkins", 2984914)}
	match, ok, _ = MatchTeacher("William Hawkins III", nodes)
	if !ok || match.LegacyID != 2984914 {
		t.Errorf("expected reduced fallback match, got %+v ok=%v", match, ok)
	}
}

func TestMatchTeacherAmbiguityAbstains(t *testing.T) {
	// two candidates both exact-matching the same name
	nodes := []TeacherNode{
		node("John", "Smith", 1),
		node("John", "Smith", 2),
	}
	if _, ok, ambiguous := MatchTeacher("John Smith", nodes); ok || !ambiguous {
		t.Errorf("duplicate exact matches must be ambiguous, got ok=%v ambiguous=%v", ok, ambiguous)
	}

	// two distinct token-subset candidates must abstain rather than pick either
	nodes = []TeacherNode{
		node("Vellambi", "Badri", 1),
		node("Narayanan", "Badri", 2),
	}
	if _, ok, ambiguous := MatchTeacher("Vellambi Badri Narayanan", nodes); ok || !ambiguous {
		t.Errorf("multiple token-subset matches must be ambiguous, got ok=%v ambiguous=%v", ok, ambiguous)
	}
}

func TestMatchTeacherNoMatch(t *testing.T) {
	nodes := []TeacherNode{node("John", "Lynch", 963031)}
	if _, ok, ambiguous := MatchTeacher("Nobody Real", nodes); ok || ambiguous {
		t.Errorf("expected no match, got ok=%v ambiguous=%v", ok, ambiguous)
	}

	// partial token overlap must not match: "smith" is not "smithson"
	nodes = []TeacherNode{node("John", "Smith", 1)}
	if _, ok, _ := MatchTeacher("John Smithson", nodes); ok {
		t.Error("partial token overlap must not match")
	}
}
