package model

// Track is the normalized search result shared by every provider.
// Providers fill only the fields they can prove; the BFF/client must not
// assume that a result is playable just because it has a URL.
type Track struct {
	ID          string `json:"id"`
	Source      string `json:"source"`
	Title       string `json:"title"`
	Artist      string `json:"artist,omitempty"`
	Album       string `json:"album,omitempty"`
	DurationMS  int64  `json:"duration_ms,omitempty"`
	ArtworkURL  string `json:"artwork_url,omitempty"`
	URL         string `json:"url"`
	PreviewURL  string `json:"preview_url,omitempty"`
	Playable    bool   `json:"playable"`
	Explicit    bool   `json:"explicit,omitempty"`
	PublishedAt string `json:"published_at,omitempty"`
}
