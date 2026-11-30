package provider

import (
	"context"

	"github.com/Monadei/lumen-music/services/connectors/internal/model"
)

// Provider is one external catalogue. Implementations must be safe for
// concurrent use and must respect ctx cancellation.
type Provider interface {
	Name() string
	Search(ctx context.Context, query string, limit int) ([]model.Track, error)
}
