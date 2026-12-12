package fixtures

import "context"

type Worker struct {
	// ruleid: go.no-context-in-struct
	ctx  context.Context
	name string
}

type Job struct {
	// ruleid: go.no-context-in-struct
	Parent, Child context.Context
}

// ok: go.no-context-in-struct
func (w *Worker) Run(ctx context.Context) error {
	return ctx.Err()
}

type Key struct {
	// ok: go.no-context-in-struct
	cancel context.CancelFunc
}
