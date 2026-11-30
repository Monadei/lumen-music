package httpapi

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/Monadei/lumen-music/services/connectors/internal/model"
	"github.com/Monadei/lumen-music/services/connectors/internal/provider"
	"github.com/Monadei/lumen-music/services/connectors/internal/search"
)

type fakeProvider struct {
	name   string
	tracks []model.Track
}

func (f fakeProvider) Name() string { return f.name }

func (f fakeProvider) Search(context.Context, string, int) ([]model.Track, error) {
	return f.tracks, nil
}

func testServer(t *testing.T) *httptest.Server {
	t.Helper()
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	service := search.New([]provider.Provider{
		fakeProvider{name: "fake", tracks: []model.Track{
			{ID: "fake:1", Source: "fake", Title: "Test Track", Artist: "Artist", URL: "https://example.test/1", Playable: true},
		}},
	}, time.Second, logger)
	return httptest.NewServer(New(service, logger, "*").Handler())
}

func TestHealthAndReadiness(t *testing.T) {
	server := testServer(t)
	defer server.Close()
	for _, path := range []string{"/healthz", "/readyz"} {
		response, err := http.Get(server.URL + path)
		if err != nil {
			t.Fatal(err)
		}
		response.Body.Close()
		if response.StatusCode != http.StatusOK {
			t.Fatalf("%s returned %d", path, response.StatusCode)
		}
	}
}

func TestSearchReturnsNormalizedTracks(t *testing.T) {
	server := testServer(t)
	defer server.Close()
	response, err := http.Get(server.URL + "/v1/search?q=test&limit=5")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatalf("unexpected status %d", response.StatusCode)
	}
	var payload struct {
		Count   int           `json:"count"`
		Results []model.Track `json:"results"`
		Sources map[string]struct {
			Count int `json:"count"`
		} `json:"sources"`
	}
	if err := json.NewDecoder(response.Body).Decode(&payload); err != nil {
		t.Fatal(err)
	}
	if payload.Count != 1 || len(payload.Results) != 1 {
		t.Fatalf("unexpected payload: %+v", payload)
	}
	if payload.Results[0].Title != "Test Track" {
		t.Fatalf("unexpected track: %+v", payload.Results[0])
	}
	if payload.Sources["fake"].Count != 1 {
		t.Fatalf("unexpected sources: %+v", payload.Sources)
	}
	if response.Header.Get("Access-Control-Allow-Origin") != "*" {
		t.Fatal("expected CORS header")
	}
}

func TestSearchValidation(t *testing.T) {
	server := testServer(t)
	defer server.Close()
	for _, path := range []string{"/v1/search", "/v1/search?q=test&limit=0", "/v1/search?q=test&limit=51"} {
		response, err := http.Get(server.URL + path)
		if err != nil {
			t.Fatal(err)
		}
		response.Body.Close()
		if response.StatusCode != http.StatusBadRequest {
			t.Fatalf("%s returned %d, want 400", path, response.StatusCode)
		}
	}
}

func TestMetricsExposed(t *testing.T) {
	server := testServer(t)
	defer server.Close()
	if response, err := http.Get(server.URL + "/healthz"); err == nil {
		response.Body.Close()
	}
	response, err := http.Get(server.URL + "/metrics")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	body, _ := io.ReadAll(response.Body)
	if response.StatusCode != http.StatusOK {
		t.Fatalf("unexpected status %d", response.StatusCode)
	}
	if !strings.Contains(string(body), "lumen_http_requests_total") {
		t.Fatal("expected request metric")
	}
}
