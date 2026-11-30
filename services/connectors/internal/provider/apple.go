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

// Apple serves 30-second previews. It is already Lumen's playback fallback,
// so it belongs in the connector result set: on a phone without a working
// SoundCloud CDN a preview is still better than an empty screen.
type Apple struct {
	Client *http.Client
}

func NewApple() *Apple {
	return &Apple{Client: newHTTPClient(10 * time.Second)}
}

func (a *Apple) Name() string { return "apple" }

func (a *Apple) Search(ctx context.Context, query string, limit int) ([]model.Track, error) {
	values := url.Values{}
	values.Set("term", query)
	values.Set("media", "music")
	values.Set("entity", "song")
	values.Set("limit", strconv.Itoa(clampLimit(limit, 50)))
	values.Set("country", "ru")
	values.Set("lang", "ru_ru")
	endpoint := "https://itunes.apple.com/search?" + values.Encode()

	var payload struct {
		Results []struct {
			TrackID      int64  `json:"trackId"`
			TrackName    string `json:"trackName"`
			ArtistName   string `json:"artistName"`
			Collection   string `json:"collectionName"`
			TrackTimeMS  int64  `json:"trackTimeMillis"`
			ArtworkURL   string `json:"artworkUrl100"`
			TrackViewURL string `json:"trackViewUrl"`
			PreviewURL   string `json:"previewUrl"`
			Explicitness string `json:"trackExplicitness"`
		} `json:"results"`
	}
	if err := getJSON(ctx, a.Client, endpoint, &payload); err != nil {
		return nil, err
	}

	tracks := make([]model.Track, 0, len(payload.Results))
	for _, item := range payload.Results {
		if item.TrackID == 0 || item.TrackName == "" {
			continue
		}
		tracks = append(tracks, model.Track{
			ID:         "apple:" + strconv.FormatInt(item.TrackID, 10),
			Source:     "apple",
			Title:      item.TrackName,
			Artist:     item.ArtistName,
			Album:      item.Collection,
			DurationMS: item.TrackTimeMS,
			ArtworkURL: strings.Replace(item.ArtworkURL, "100x100", "600x600", 1),
			URL:        item.TrackViewURL,
			PreviewURL: item.PreviewURL,
			Playable:   item.PreviewURL != "",
			Explicit:   item.Explicitness == "explicit",
		})
	}
	return tracks, nil
}
