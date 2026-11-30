package provider

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/Monadei/lumen-music/services/connectors/internal/model"
)

type Archive struct {
	Client *http.Client
}

func NewArchive() *Archive {
	return &Archive{Client: newHTTPClient(15 * time.Second)}
}

func (a *Archive) Name() string { return "archive" }

func (a *Archive) Search(ctx context.Context, query string, limit int) ([]model.Track, error) {
	values := url.Values{}
	values.Set("q", "mediatype:audio AND ("+query+")")
	values.Set("fl[]", "identifier")
	values.Add("fl[]", "title")
	values.Add("fl[]", "creator")
	values.Add("fl[]", "year")
	values.Set("rows", strconv.Itoa(clampLimit(limit, 50)))
	values.Set("page", "1")
	values.Set("output", "json")
	endpoint := "https://archive.org/advancedsearch.php?" + values.Encode()

	var payload struct {
		Response struct {
			Docs []struct {
				Identifier string          `json:"identifier"`
				Title      string          `json:"title"`
				Creator    json.RawMessage `json:"creator"`
				Year       any             `json:"year"`
			} `json:"docs"`
		} `json:"response"`
	}
	if err := getJSON(ctx, a.Client, endpoint, &payload); err != nil {
		return nil, err
	}

	tracks := make([]model.Track, 0, len(payload.Response.Docs))
	for _, item := range payload.Response.Docs {
		if item.Identifier == "" || item.Title == "" {
			continue
		}
		tracks = append(tracks, model.Track{
			ID:     "archive:" + item.Identifier,
			Source: "archive",
			Title:  item.Title,
			Artist: rawCreator(item.Creator),
			URL:    "https://archive.org/details/" + url.PathEscape(item.Identifier),
			// Archive items need a second metadata call to pick a file;
			// the BFF/client resolves the actual audio URL lazily.
			Playable:    false,
			PublishedAt: strings.TrimSpace(stringifyYear(item.Year)),
		})
	}
	return tracks, nil
}

func rawCreator(raw json.RawMessage) string {
	if len(raw) == 0 {
		return ""
	}
	var single string
	if err := json.Unmarshal(raw, &single); err == nil {
		return single
	}
	var many []string
	if err := json.Unmarshal(raw, &many); err == nil {
		return strings.Join(many, ", ")
	}
	return ""
}

func stringifyYear(value any) string {
	switch typed := value.(type) {
	case string:
		return typed
	case float64:
		return strconv.FormatInt(int64(typed), 10)
	case json.Number:
		return typed.String()
	default:
		return ""
	}
}
