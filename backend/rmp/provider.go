package rmp

import (
	"context"
	"os"
	"sync"
	"time"
)

type Provider interface {
	Lookup(ctx context.Context, name string) RatingLookup
}

// SelectProvider reads RMP_PROVIDER: "live" (default), "mock" or "off".
// Note: the live provider queries RMP's undocumented internal API - see
// https://www.ratemyprofessors.com/terms-of-use. Personal-project use.
func SelectProvider() Provider {
	switch os.Getenv("RMP_PROVIDER") {
	case "off":
		return disabledProvider{}
	case "mock":
		return NewCachingProvider(NewMockProvider())
	default:
		return NewCachingProvider(NewLiveProvider())
	}
}

type disabledProvider struct{}

func (disabledProvider) Lookup(_ context.Context, _ string) RatingLookup { return Disabled() }

type cacheEntry struct {
	lookup    RatingLookup
	expiresAt time.Time
}

const cacheTTL = 24 * time.Hour

// CachingProvider dedupes repeated lookups for the same instructor so
// multiple sections taught by one professor cost one upstream call.
type CachingProvider struct {
	inner Provider
	mu    sync.Mutex
	cache map[string]cacheEntry
}

func NewCachingProvider(inner Provider) *CachingProvider {
	return &CachingProvider{inner: inner, cache: map[string]cacheEntry{}}
}

func (c *CachingProvider) Lookup(ctx context.Context, name string) RatingLookup {
	key := NormalizeName(name)
	if key == "" {
		return NotFound()
	}

	c.mu.Lock()
	if entry, ok := c.cache[key]; ok && time.Now().Before(entry.expiresAt) {
		c.mu.Unlock()
		return entry.lookup
	}
	c.mu.Unlock()

	result := c.inner.Lookup(ctx, name)
	if result.Status == StatusUnavailable {
		// do not cache transient failures
		return result
	}

	c.mu.Lock()
	c.cache[key] = cacheEntry{lookup: result, expiresAt: time.Now().Add(cacheTTL)}
	c.mu.Unlock()
	return result
}
