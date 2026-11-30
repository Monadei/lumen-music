package search

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"testing"
	"time"

	"github.com/Monadei/lumen-music/services/connectors/internal/model"
	"github.com/Monadei/lumen-music/services/connectors/internal/provider"
)

type fakeProvider struct {
	name   string
	tracks []model.Track
	err    error
	delay  time.Duration
}

func (f fakeProvider) Name() string { return f.name }

func (f fakeProvider) Search(ctx context.Context, _ string, _ int) ([]model.Track, error) {
	if f.delay > 0 {
		select {
		case <-time.After(f.delay):
		case <-ctx.Done():
			return nil, ctx.Err()
		}
	}
	return f.tracks, f.err
}

func testLogger() *slog.Logger {
	return slog.New(slog.NewTextHandler(io.Discard, nil))
}

func TestSearchMergesAndDeduplicates(t *testing.T) {
	providers := []provider.Provider{
		fakeProvider{name: "one", tracks: []model.Track{{ID: "x", Source: "one"}, {ID: "shared", Source: "one"}}},
		fakeProvider{name: "two", tracks: []model.Track{{ID: "shared", Source: "two"}, {ID: "y", Source: "two"}}},
	}
	service := New(providers, time.Second, testLogger())
	result := service.Search(context.Background(), "query", 20)
	if len(result.Tracks) != 3 {
		t.Fatalf("expected 3 deduplicated tracks, got %d", len(result.Tracks))
	}
	if result.Sources["one"].Count != 2 || result.Sources["two"].Count != 2 {
		t.Fatalf("unexpected source counts: %+v", result.Sources)
	}
}

func TestSearchKeepsPartialResultsWhenProviderFails(t *testing.T) {
	providers := []provider.Provider{
		fakeProvider{name: "healthy", tracks: []model.Track{{ID: "x", Source: "healthy"}}},
		fakeProvider{name: "broken", err: errors.New("upstream down")},
	}
	service := New(providers, time.Second, testLogger())
	result := service.Search(context.Background(), "query", 20)
	if len(result.Tracks) != 1 {
		t.Fatalf("expected partial result, got %d", len(result.Tracks))
	}
	if result.Sources["broken"].Error == "" {
		t.Fatal("expected provider error to be reported")
	}
}

func TestSearchTimesOutSlowProvider(t *testing.T) {
	providers := []provider.Provider{
		fakeProvider{name: "slow", delay: 200 * time.Millisecond},
	}
	service := New(providers, 20*time.Millisecond, testLogger())
	started := time.Now()
	result := service.Search(context.Background(), "query", 20)
	if elapsed := time.Since(started); elapsed > 150*time.Millisecond {
		t.Fatalf("search took too long: %s", elapsed)
	}
	if result.Sources["slow"].Error == "" {
		t.Fatal("expected timeout error")
	}
}
