package search

import (
	"context"
	"log/slog"
	"sync"
	"time"

	"github.com/Monadei/lumen-music/services/connectors/internal/model"
	"github.com/Monadei/lumen-music/services/connectors/internal/provider"
)

type SourceStatus struct {
	Count      int    `json:"count"`
	DurationMS int64  `json:"duration_ms"`
	Error      string `json:"error,omitempty"`
}

type Result struct {
	Tracks  []model.Track           `json:"tracks"`
	Sources map[string]SourceStatus `json:"sources"`
}

type Service struct {
	providers []provider.Provider
	timeout   time.Duration
	log       *slog.Logger
}

func New(providers []provider.Provider, timeout time.Duration, log *slog.Logger) *Service {
	return &Service{providers: providers, timeout: timeout, log: log}
}

// Search fans out to every provider in parallel. A slow or broken provider
// never hides the others; the caller receives partial results and per-source
// diagnostics instead of a single opaque failure.
func (s *Service) Search(ctx context.Context, query string, limit int) Result {
	result := Result{
		Tracks:  make([]model.Track, 0, limit*len(s.providers)),
		Sources: make(map[string]SourceStatus, len(s.providers)),
	}

	type response struct {
		name     string
		tracks   []model.Track
		err      error
		duration time.Duration
	}
	responses := make(chan response, len(s.providers))
	var wait sync.WaitGroup
	for _, item := range s.providers {
		wait.Add(1)
		go func(p provider.Provider) {
			defer wait.Done()
			started := time.Now()
			callCtx, cancel := context.WithTimeout(ctx, s.timeout)
			defer cancel()
			tracks, err := p.Search(callCtx, query, limit)
			responses <- response{name: p.Name(), tracks: tracks, err: err, duration: time.Since(started)}
		}(item)
	}
	wait.Wait()
	close(responses)

	seen := make(map[string]struct{})
	for item := range responses {
		status := SourceStatus{Count: len(item.tracks), DurationMS: item.duration.Milliseconds()}
		if item.err != nil {
			status.Error = item.err.Error()
			s.log.Warn("provider search failed", "provider", item.name, "error", item.err)
		}
		result.Sources[item.name] = status
		for _, track := range item.tracks {
			if _, exists := seen[track.ID]; exists {
				continue
			}
			seen[track.ID] = struct{}{}
			result.Tracks = append(result.Tracks, track)
		}
	}

	if max := limit * len(s.providers); len(result.Tracks) > max {
		result.Tracks = result.Tracks[:max]
	}
	return result
}
