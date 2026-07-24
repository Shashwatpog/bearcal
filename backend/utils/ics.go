package utils

import (
	"fmt"
	"strings"
	"time"

	"github.com/Shashwatpog/bearcal/backend/models"
	ics "github.com/arran4/golang-ical"
)

// UC course meeting times are America/New_York. Using time.Local on a UTC
// host previously emitted naive "local" hours as Zulu, shifting classes 4h early in EDT.
const ucTimezone = "America/New_York"

func GenerateICS(courses []models.Course) *ics.Calendar {
	cal := ics.NewCalendar()
	cal.SetMethod(ics.MethodRequest)
	cal.SetXWRTimezone(ucTimezone)
	addEasternTimezone(cal)

	eastern := mustLoadEastern()

	for _, course := range courses {
		startDate, endDate, err := ParseDates(course.Dates)
		if err != nil {
			fmt.Println("Invalid date:", course.Dates, "Error:", err)
			continue
		}

		timeBlocks := strings.Split(course.Time, "\n")
		seenBlocks := map[string]bool{}
		for _, block := range timeBlocks {
			trimmed := strings.TrimSpace(block)
			if trimmed == "" || strings.Contains(strings.ToLower(trimmed), "asynchronous") || seenBlocks[trimmed] {
				continue
			}
			seenBlocks[trimmed] = true
			lower := strings.ToLower(block)
			if strings.Contains(lower, "tba") || strings.Contains(lower, "asynchronous") || strings.TrimSpace(block) == "" {
				continue
			}
			startTime, endTime, days := ParseMeetingTime(block)
			if startTime.IsZero() || endTime.IsZero() || len(days) == 0 {
				continue
			}
			firstMeetingDate := AlignStartDateWithDay(startDate, days)
			eventStart := time.Date(firstMeetingDate.Year(), firstMeetingDate.Month(), firstMeetingDate.Day(), startTime.Hour(), startTime.Minute(), 0, 0, eastern)
			eventEnd := time.Date(firstMeetingDate.Year(), firstMeetingDate.Month(), firstMeetingDate.Day(), endTime.Hour(), endTime.Minute(), 0, 0, eastern)

			until := time.Date(endDate.Year(), endDate.Month(), endDate.Day(), 23, 59, 59, 0, eastern).UTC().Format("20060102T150405Z")

			event := cal.AddEvent(fmt.Sprintf("%d-%s", course.CRN, strings.ReplaceAll(block, " ", "")))
			event.SetSummary(course.Title)
			event.SetDescription(course.Instructor + " - " + course.Mode)
			event.SetLocation(course.Room)
			event.AddProperty(ics.ComponentPropertyDtStart, eventStart.Format("20060102T150405"), ics.WithTZID(ucTimezone))
			event.AddProperty(ics.ComponentPropertyDtEnd, eventEnd.Format("20060102T150405"), ics.WithTZID(ucTimezone))

			rrule := "FREQ=WEEKLY;BYDAY=" + strings.Join(days, ",") + ";UNTIL=" + until
			event.AddRrule(rrule)
		}
	}

	return cal
}

func mustLoadEastern() *time.Location {
	loc, err := time.LoadLocation(ucTimezone)
	if err != nil {
		return time.FixedZone("EST", -5*3600)
	}
	return loc
}

func addEasternTimezone(cal *ics.Calendar) {
	tz := cal.AddTimezone(ucTimezone)
	tz.AddProperty(ics.ComponentPropertyExtended("X-LIC-LOCATION"), ucTimezone)

	daylight := &ics.Daylight{}
	daylight.AddProperty(ics.ComponentProperty(ics.PropertyTzname), "EDT")
	daylight.AddProperty(ics.ComponentProperty(ics.PropertyTzoffsetfrom), "-0500")
	daylight.AddProperty(ics.ComponentProperty(ics.PropertyTzoffsetto), "-0400")
	daylight.AddProperty(ics.ComponentPropertyDtStart, "19700308T020000")
	daylight.AddRrule("FREQ=YEARLY;BYMONTH=3;BYDAY=2SU")
	tz.Components = append(tz.Components, daylight)

	standard := tz.AddStandard()
	standard.AddProperty(ics.ComponentProperty(ics.PropertyTzname), "EST")
	standard.AddProperty(ics.ComponentProperty(ics.PropertyTzoffsetfrom), "-0400")
	standard.AddProperty(ics.ComponentProperty(ics.PropertyTzoffsetto), "-0500")
	standard.AddProperty(ics.ComponentPropertyDtStart, "19701101T020000")
	standard.AddRrule("FREQ=YEARLY;BYMONTH=11;BYDAY=1SU")
}

// parse meeting function cuz our db stores start date, end date and days in a single string sad spongebob
// example - "MoWeFr 12:00PM - 12:50PM"

var dayMap = map[string]string{
	"Mo": "MO",
	"Tu": "TU",
	"We": "WE",
	"Th": "TH",
	"Fr": "FR",
}

func ExtractDays(raw string) []string {
	var days []string
	for i := 0; i < len(raw)-1; i += 2 {
		code := raw[i : i+2]
		if val, ok := dayMap[code]; ok {
			days = append(days, val)
		}
	}

	return days
}

func ParseMeetingTime(input string) (time.Time, time.Time, []string) {

	if input == "" {
		return time.Time{}, time.Time{}, nil
	}

	elements := strings.Split(input, " ")
	if len(elements) < 3 {
		return time.Time{}, time.Time{}, nil
	}

	days := ExtractDays(elements[0])
	startStr := elements[1]
	endStr := elements[3]

	layout := "3:04PM"
	startTime, err := time.Parse(layout, startStr)
	if err != nil {
		return time.Time{}, time.Time{}, nil
	}
	endTime, err := time.Parse(layout, endStr)
	if err != nil {
		return time.Time{}, time.Time{}, nil
	}

	base := time.Now()
	start := time.Date(base.Year(), base.Month(), base.Day(), startTime.Hour(), startTime.Minute(), 0, 0, base.Location())
	end := time.Date(base.Year(), base.Month(), base.Day(), endTime.Hour(), endTime.Minute(), 0, 0, base.Location())

	return start, end, days
}

func ParseDates(raw string) (time.Time, time.Time, error) {

	lines := strings.Split(raw, "\n")
	if len(lines) == 0 || !strings.Contains(lines[0], "-") {
		return time.Time{}, time.Time{}, fmt.Errorf("invalid dates")
	}

	dateRange := strings.TrimSpace(lines[0])
	elements := strings.Split(dateRange, " - ")
	if len(elements) != 2 {
		return time.Time{}, time.Time{}, fmt.Errorf("invalid date range format")
	}

	startDate, err := time.Parse("01/02/2006", strings.TrimSpace(elements[0]))
	if err != nil {
		return time.Time{}, time.Time{}, fmt.Errorf("date parsing failed")
	}

	endDate, err := time.Parse("01/02/2006", strings.TrimSpace(elements[1]))
	if err != nil {
		return time.Time{}, time.Time{}, fmt.Errorf("date parsing failed")
	}

	return startDate, endDate, nil
}

func AlignStartDateWithDay(startDate time.Time, days []string) time.Time {
	dayMap := map[string]time.Weekday{
		"MO": time.Monday,
		"TU": time.Tuesday,
		"WE": time.Wednesday,
		"TH": time.Thursday,
		"FR": time.Friday,
	}

	for i := 0; i < 7; i++ {
		current := startDate.AddDate(0, 0, i)
		for _, d := range days {
			if current.Weekday() == dayMap[d] {
				return current
			}
		}
	}

	return startDate
}
