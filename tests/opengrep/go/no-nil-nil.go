package fixtures

import "errors"

type Order struct{ ID string }

func Find(id string) (*Order, error) {
	if id == "" {
		// ruleid: go.no-nil-nil
		return nil, nil
	}
	if id == "x" {
		// ok: go.no-nil-nil
		return nil, errors.New("unknown order")
	}
	// ok: go.no-nil-nil
	return &Order{ID: id}, nil
}

func Lookup(id string) (*Order, bool) {
	// ok: go.no-nil-nil
	return nil, false
}
