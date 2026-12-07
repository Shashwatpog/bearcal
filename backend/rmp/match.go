package rmp

import "strings"

// NormalizeName lowercases and collapses whitespace so "Jaroslaw  Meller"
// and "jaroslaw meller" compare equal. Does not strip punctuation or
// diacritics - conflating identities is worse than missing a match.
func NormalizeName(name string) string {
	return strings.Join(strings.Fields(strings.ToLower(name)), " ")
}

// SplitInstructors breaks combined team-taught strings like
// "Judith Dexheimer,\nJaroslaw Meller" into individual names.
func SplitInstructors(raw string) []string {
	var names []string
	for _, part := range strings.Split(raw, "\n") {
		name := strings.TrimSpace(strings.TrimSuffix(strings.TrimSpace(part), ","))
		if name == "" || strings.HasPrefix(strings.ToUpper(name), "TBA") {
			continue
		}
		names = append(names, name)
	}
	return names
}

// MatchTeacher applies the conservative matching cascade against search
// candidates, most precise first: exact normalized full name, then reduced
// first+last, then full token-subset (handles scrambled multi-part names like
// RMP's "Vellambi Badri" for UC's "Badri Narayanan Vellambi Ravisankar").
// Any tier with more than one candidate is ambiguous - never guess.
// Returns the matched node and whether the outcome is unambiguous.
func MatchTeacher(name string, nodes []TeacherNode) (TeacherNode, bool, bool) {
	target := NormalizeName(name)

	exact := filterNodes(nodes, func(n TeacherNode) bool {
		return NormalizeName(n.FirstName+" "+n.LastName) == target
	})
	if len(exact) == 1 {
		return exact[0], true, false
	}
	if len(exact) > 1 {
		return TeacherNode{}, false, true
	}

	reducedTarget := ReduceName(name)
	reduced := filterNodes(nodes, func(n TeacherNode) bool {
		return ReduceName(n.FirstName+" "+n.LastName) == reducedTarget
	})
	if len(reduced) == 1 {
		return reduced[0], true, false
	}
	if len(reduced) > 1 {
		return TeacherNode{}, false, true
	}

	// token-subset: every token of the candidate's name appears in the UC
	// name. Unique matches only - a shared-token collision abstains.
	ucTokens := map[string]bool{}
	for _, t := range strings.Fields(target) {
		ucTokens[t] = true
	}
	subset := filterNodes(nodes, func(n TeacherNode) bool {
		candTokens := strings.Fields(NormalizeName(n.FirstName + " " + n.LastName))
		if len(candTokens) < 2 {
			return false
		}
		for _, t := range candTokens {
			if !ucTokens[t] {
				return false
			}
		}
		return true
	})
	if len(subset) == 1 {
		return subset[0], true, false
	}
	if len(subset) > 1 {
		return TeacherNode{}, false, true
	}

	return TeacherNode{}, false, false
}

func filterNodes(nodes []TeacherNode, keep func(TeacherNode) bool) []TeacherNode {
	var out []TeacherNode
	for _, n := range nodes {
		if keep(n) {
			out = append(out, n)
		}
	}
	return out
}

var nameSuffixes = map[string]bool{
	"jr": true, "sr": true, "ii": true, "iii": true, "iv": true, "v": true,
}

// ReduceName collapses a full name to "first last" - dropping middle names,
// initials and suffixes. UC data carries middle names ("Badri Narayanan
// Vellambi Ravisankar") and suffixes ("William Hawkins III") that RMP usually
// omits. Used only as a fallback after exact matching fails, and only ever
// accepted when unique - never as fuzzy guessing.
func ReduceName(name string) string {
	tokens := strings.Fields(NormalizeName(name))
	kept := make([]string, 0, len(tokens))
	for _, t := range tokens {
		if !nameSuffixes[strings.TrimRight(t, ".")] {
			kept = append(kept, t)
		}
	}
	if len(kept) <= 2 {
		return strings.Join(kept, " ")
	}
	return kept[0] + " " + kept[len(kept)-1]
}
