package provider

import (
	"context"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/Monadei/lumen-music/services/connectors/internal/model"
)

type SoundCloud struct {
	ClientID string
	Client   *http.Client
}

func NewSoundCloud(clientID string) *SoundCloud {
	return &SoundCloud{ClientID: clientID, Client: newHTTPClient(12 * time.Second)}
}

func (s *SoundCloud) Name() string { return "soundcloud" }

func (s *SoundCloud) Search(ctx context.Context, query string, limit int) ([]model.Track, error) {
	values := url.Values{}
	values.Set("q", query)
	values.Set("client_id", s.ClientID)
	values.Set("limit", strconv.Itoa(clampLimit(limit, 50)))
	values.Set("linked_partitioning", "1")
	endpoint := "https://api-v2.soundcloud.com/search/tracks?" + values.Encode()

	var payload struct {
		Collection []struct {
			ID           int64  `json:"id"`
			Title        string `json:"title"`
			Duration     int64  `json:"duration"`
			ArtworkURL   string `json:"artwork_url"`
			PermalinkURL string `json:"permalink_url"`
			Streamable   bool   `json:"streamable"`
			Genre        string `json:"genre"`
			User         struct {
				Username  string `json:"username"`
				AvatarURL string `json:"avatar_url"`
			} `json:"user"`
		} `json:"collection"`
	}
	if err := getJSON(ctx, s.Client, endpoint, &payload); err != nil {
		return nil, err
	}

	tracks := make([]model.Track, 0, len(payload.Collection))
	for _, item := range payload.Collection {
		if item.ID == 0 || item.Title == "" || item.PermalinkURL == "" {
			continue
		}
		artwork := item.ArtworkURL
		if artwork == "" {
			artwork = item.User.AvatarURL
		}
		tracks = append(tracks, model.Track{
			ID:         "soundcloud:" + strconv.FormatInt(item.ID, 10),
			Source:     "soundcloud",
			Title:      item.Title,
			Artist:     item.User.Username,
			Album:      item.Genre,
			DurationMS: item.Duration,
			ArtworkURL: strings.Replace(artwork, "-large.", "-t500x500.", 1),
			URL:        item.PermalinkURL,
			Playable:   item.Streamable,
		})
	}
	return tracks, nil
}

func clampLimit(value, max int) int {
	if value <= 0 {
		return 20
	}
	if value > max {
		return max
	}
	return value
}
