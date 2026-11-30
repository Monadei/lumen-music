package config

import (
	"os"
	"time"
)

type Config struct {
	Addr               string
	SoundCloudClientID string
	SearchTimeout      time.Duration
	CORSOrigin         string
	LogLevel           string
}

func Load() Config {
	return Config{
		Addr:               env("ADDR", ":8080"),
		SoundCloudClientID: env("SOUNDCLOUD_CLIENT_ID", "Hpp4j7peQTPimFlKMjTX3y3mK2946b7y"),
		SearchTimeout:      duration("SEARCH_TIMEOUT", 5*time.Second),
		CORSOrigin:         env("CORS_ORIGIN", ""),
		LogLevel:           env("LOG_LEVEL", "info"),
	}
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func duration(key string, fallback time.Duration) time.Duration {
	raw := os.Getenv(key)
	if raw == "" {
		return fallback
	}
	value, err := time.ParseDuration(raw)
	if err != nil || value < 500*time.Millisecond || value > 30*time.Second {
		return fallback
	}
	return value
}
