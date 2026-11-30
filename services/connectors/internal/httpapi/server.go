package httpapi

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"sync/atomic"
	"time"

	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/collectors"
	"github.com/prometheus/client_golang/prometheus/promhttp"

	"github.com/Monadei/lumen-music/services/connectors/internal/search"
)

type Server struct {
	search   *search.Service
	log      *slog.Logger
	cors     string
	ready    atomic.Bool
	registry *prometheus.Registry

	requests       *prometheus.CounterVec
	requestLatency *prometheus.HistogramVec
	providerResult *prometheus.CounterVec
	searchLatency  *prometheus.HistogramVec
}

func New(service *search.Service, log *slog.Logger, corsOrigin string) *Server {
	registry := prometheus.NewRegistry()
	registry.MustRegister(collectors.NewGoCollector())
	registry.MustRegister(collectors.NewProcessCollector(collectors.ProcessCollectorOpts{}))

	server := &Server{
		search:   service,
		log:      log,
		cors:     strings.TrimSpace(corsOrigin),
		registry: registry,
		requests: prometheus.NewCounterVec(prometheus.CounterOpts{
			Name: "lumen_http_requests_total",
			Help: "HTTP requests by route, method and status.",
		}, []string{"route", "method", "status"}),
		requestLatency: prometheus.NewHistogramVec(prometheus.HistogramOpts{
			Name:    "lumen_http_request_duration_seconds",
			Help:    "HTTP request latency.",
			Buckets: []float64{0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5},
		}, []string{"route"}),
		providerResult: prometheus.NewCounterVec(prometheus.CounterOpts{
			Name: "lumen_search_provider_results_total",
			Help: "Provider outcomes for search calls.",
		}, []string{"provider", "outcome"}),
		searchLatency: prometheus.NewHistogramVec(prometheus.HistogramOpts{
			Name:    "lumen_search_duration_seconds",
			Help:    "Overall search latency.",
			Buckets: []float64{0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5},
		}, []string{"outcome"}),
	}
	registry.MustRegister(server.requests, server.requestLatency, server.providerResult, server.searchLatency)
	server.ready.Store(true)
	return server
}

func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", s.health)
	mux.HandleFunc("GET /readyz", s.readiness)
	mux.Handle("GET /metrics", promhttp.HandlerFor(s.registry, promhttp.HandlerOpts{}))
	mux.HandleFunc("GET /v1/search", s.handleSearch)
	mux.HandleFunc("OPTIONS /v1/search", s.options)
	return s.observe(mux)
}

func (s *Server) health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *Server) readiness(w http.ResponseWriter, _ *http.Request) {
	if !s.ready.Load() {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "starting"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ready"})
}

func (s *Server) options(w http.ResponseWriter, _ *http.Request) {
	s.applyCORS(w)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleSearch(w http.ResponseWriter, r *http.Request) {
	s.applyCORS(w)
	query := strings.TrimSpace(r.URL.Query().Get("q"))
	if query == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "query is required"})
		return
	}
	if len([]rune(query)) > 200 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "query is too long"})
		return
	}
	limit := 20
	if raw := r.URL.Query().Get("limit"); raw != "" {
		parsed, err := strconv.Atoi(raw)
		if err != nil || parsed < 1 || parsed > 50 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "limit must be between 1 and 50"})
			return
		}
		limit = parsed
	}

	started := time.Now()
	result := s.search.Search(r.Context(), query, limit)
	elapsed := time.Since(started)
	outcome := "ok"
	if len(result.Tracks) == 0 {
		outcome = "empty"
	}
	s.searchLatency.WithLabelValues(outcome).Observe(elapsed.Seconds())
	for name, status := range result.Sources {
		if status.Error != "" {
			s.providerResult.WithLabelValues(name, "error").Inc()
		} else {
			s.providerResult.WithLabelValues(name, "ok").Inc()
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"query":   query,
		"count":   len(result.Tracks),
		"results": result.Tracks,
		"sources": result.Sources,
	})
}

func (s *Server) applyCORS(w http.ResponseWriter) {
	if s.cors == "" {
		return
	}
	origin := s.cors
	if origin == "*" {
		w.Header().Set("Access-Control-Allow-Origin", "*")
	} else {
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Vary", "Origin")
	}
	w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-Request-Id")
}

func (s *Server) observe(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		started := time.Now()
		recorder := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		route := normalizeRoute(r.URL.Path)
		requestID := r.Header.Get("X-Request-Id")
		if requestID == "" {
			requestID = strconv.FormatInt(time.Now().UnixNano(), 36)
			r.Header.Set("X-Request-Id", requestID)
		}
		recorder.Header().Set("X-Request-Id", requestID)
		next.ServeHTTP(recorder, r)
		elapsed := time.Since(started)
		s.requests.WithLabelValues(route, r.Method, strconv.Itoa(recorder.status)).Inc()
		s.requestLatency.WithLabelValues(route).Observe(elapsed.Seconds())
		s.log.Info("http",
			"method", r.Method,
			"route", route,
			"status", recorder.status,
			"duration_ms", elapsed.Milliseconds(),
			"request_id", requestID,
		)
	})
}

func normalizeRoute(path string) string {
	switch path {
	case "/healthz", "/readyz", "/metrics", "/v1/search":
		return path
	default:
		return "other"
	}
}

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (r *statusRecorder) WriteHeader(status int) {
	r.status = status
	r.ResponseWriter.WriteHeader(status)
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
