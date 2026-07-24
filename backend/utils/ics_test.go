package utils

import (
	"strings"
	"testing"
	"time"

	"github.com/Shashwatpog/bearcal/backend/models"
)

func TestGenerateICSUsesEasternTimezone(t *testing.T) {
	courses := []models.Course{
		{
			CRN:        12345,
			Title:      "Intro to Testing",
			Instructor: "Bearcat",
			Mode:       "In Person",
			Room:       "Baldwin 648",
			Time:       "MoWeFr 10:00AM - 10:50AM",
			Dates:      "08/25/2025 - 12/06/2025",
		},
	}

	cal := GenerateICS(courses)
	serialized := cal.Serialize()

	if !strings.Contains(serialized, "X-WR-TIMEZONE:America/New_York") {
		t.Fatalf("missing X-WR-TIMEZONE, got:\n%s", serialized)
	}
	if !strings.Contains(serialized, "DTSTART;TZID=America/New_York:20250825T100000") {
		t.Fatalf("expected Eastern DTSTART with TZID, got:\n%s", serialized)
	}
	if !strings.Contains(serialized, "DTEND;TZID=America/New_York:20250825T105000") {
		t.Fatalf("expected Eastern DTEND with TZID, got:\n%s", serialized)
	}
	if strings.Contains(serialized, "DTSTART:20250825T100000Z") {
		t.Fatalf("DTSTART should not be naive UTC wall-clock time:\n%s", serialized)
	}

	eastern, err := time.LoadLocation("America/New_York")
	if err != nil {
		t.Fatal(err)
	}
	wantUntil := time.Date(2025, 12, 6, 23, 59, 59, 0, eastern).UTC().Format("20060102T150405Z")
	if !strings.Contains(serialized, "UNTIL="+wantUntil) {
		t.Fatalf("expected UNTIL=%s, got:\n%s", wantUntil, serialized)
	}
}
