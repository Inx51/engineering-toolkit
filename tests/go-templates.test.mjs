// The Go templates (`.golangci.yml`, `.go-arch-lint.yml`) lint a real Go module: clean code passes, each
// enforced rule fails its own package. Needs go, golangci-lint and go-arch-lint, and the Go module proxy for
// uber-go/fx (user approved 2026-12-12); skipped without them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const templates = fileURLToPath(new URL('../plugins/toolkit-go/skills/scaffold/templates/', import.meta.url));

const has = (tool, ...args) => spawnSync(tool, args, { encoding: 'utf8' }).status === 0;
const missing = !(has('go', 'version') && has('golangci-lint', 'version') && has('go-arch-lint', 'version'));

const write = (root, path, content) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
};

// go-arch-lint colours its report even when piped.
const withoutColours = (text) => text.replace(/\x1b\[[0-9;]*m/g, '');

const run = (root, tool, ...args) => spawnSync(tool, args, { cwd: root, encoding: 'utf8' });

// The arch-lint template marks `{module}` sections; the Scaffolder repeats each once per Module.
const archLintFor = (modules) =>
  readFileSync(join(templates, '.go-arch-lint.yml'), 'utf8').replace(
    /^ *# \{module\} begin\n([\s\S]*?)^ *# \{module\} end\n/gm,
    (_, section) => modules.map((name) => section.replaceAll('{module}', name)).join(''),
  );

const goModule = (files, modules) => {
  const root = mkdtempSync(join(tmpdir(), 'toolkit-go-'));
  write(root, 'go.mod', 'module example.com/shop\n\ngo 1.25\n');
  write(root, '.golangci.yml', readFileSync(join(templates, '.golangci.yml'), 'utf8'));
  write(root, '.go-arch-lint.yml', archLintFor(modules));
  for (const [path, content] of Object.entries(files)) write(root, path, content);
  const tidy = run(root, 'go', 'mod', 'tidy');
  assert.equal(tidy.status, 0, tidy.stderr);
  return root;
};

const clean = {
  'cmd/api/main.go': `package main

import (
	"log/slog"
	"os"
	"time"

	"go.uber.org/fx"

	"example.com/shop/internal/orders"
	"example.com/shop/internal/payments"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	fx.New(
		fx.Supply(logger),
		fx.Supply(time.Now),
		fx.Supply(os.Getenv("SHOP_REGION")),
		orders.Module(),
		payments.Module(),
	).Run()
}
`,
  'internal/orders/module.go': `package orders

import "go.uber.org/fx"

// Module wires the Orders Module.
func Module() fx.Option {
	return fx.Module("orders", fx.Provide(NewService))
}
`,
  'internal/orders/service.go': `package orders

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"
)

var errUnknownOrder = errors.New("unknown order")

type Service struct {
	logger *slog.Logger
	now    func() time.Time
	totals map[string]int64
}

func NewService(logger *slog.Logger, now func() time.Time) *Service {
	return &Service{logger: logger, now: now, totals: map[string]int64{}}
}

func (s *Service) Total(ctx context.Context, orderID string) (int64, error) {
	total, ok := s.totals[orderID]
	if !ok {
		return 0, fmt.Errorf("total of %s: %w", orderID, errUnknownOrder)
	}
	s.logger.InfoContext(ctx, "total read", "orderId", orderID, "at", s.now())
	return total, nil
}

func IsUnknown(err error) bool {
	return errors.Is(err, errUnknownOrder)
}
`,
  'internal/orders/contracts/contracts.go': `// Package contracts is what other Modules may use of Orders.
package contracts

import "context"

// OrderPlacedV1 is the wire name of the OrderPlaced event, version 1.
const OrderPlacedV1 = "OrderPlacedV1"

// Service is the Orders public API.
type Service interface {
	Total(ctx context.Context, orderID string) (int64, error)
}
`,
  'internal/payments/module.go': `package payments

import "go.uber.org/fx"

// Module wires the Payments Module.
func Module() fx.Option {
	return fx.Module("payments", fx.Provide(NewCharger))
}
`,
  'internal/payments/charger.go': `package payments

import (
	"context"
	"fmt"

	"example.com/shop/internal/orders/contracts"
)

type Charger struct {
	orders contracts.Service
}

func NewCharger(orders contracts.Service) *Charger {
	return &Charger{orders: orders}
}

func (c *Charger) Charge(ctx context.Context, orderID string) (int64, error) {
	total, err := c.orders.Total(ctx, orderID)
	if err != nil {
		return 0, fmt.Errorf("charge %s: %w", orderID, err)
	}
	return total, nil
}
`,
  'internal/platform/config/config.go': `// Package config reads the environment once, at startup.
package config

import "os"

// Region is the deployment region.
func Region() string {
	return os.Getenv("SHOP_REGION")
}
`,
};

// Each package breaks one rule; key: the linter that must report it.
const violations = {
  'cyclop (GO-30: more than 6 real branches)': ['cyclop', 'internal/branchy/branchy.go', `package branchy

func Pick(n int, a, b, c, d, e, f bool) int {
	if a {
		return 1
	}
	if b {
		return 2
	}
	if c {
		return 3
	}
	if d {
		return 4
	}
	if e {
		return 5
	}
	if f {
		return 6
	}
	return n
}
`],
  'funlen (GO-31: over 25 lines)': ['funlen', 'internal/long/long.go', `package long

func Sum() int {
	total := 0
${Array.from({ length: 25 }, (_, i) => `\ttotal += ${i}`).join('\n')}
	return total
}
`],
  'errcheck (GO-10: an error assigned to _)': ['errcheck', 'internal/blank/blank.go', `package blank

import "os"

func Remove(path string) {
	_ = os.Remove(path)
}
`],
  'depguard (GO-03: fx outside module.go)': ['depguard', 'internal/wired/service.go', `package wired

import "go.uber.org/fx"

type Params struct {
	fx.In
}
`],
  'forbidigo (GO-21: os.Getenv in feature code)': ['forbidigo', 'internal/envy/envy.go', `package envy

import "os"

func Region() string {
	return os.Getenv("SHOP_REGION")
}
`],
  'forbidigo (GO-22: time.Now in feature code)': ['forbidigo', 'internal/clock/clock.go', `package clock

import "time"

func Year() int {
	return time.Now().Year()
}
`],
  'gochecknoglobals (GO-15: mutable package state)': ['gochecknoglobals', 'internal/state/state.go', `package state

var Count int

func Next() int {
	Count++
	return Count
}
`],
  'gochecknoinits (GO-15: init)': ['gochecknoinits', 'internal/boot/boot.go', `package boot

func init() {
	println("boot")
}
`],
  'nolintlint (STR-15: nolint without a reason)': ['nolintlint', 'internal/quiet/quiet.go', `package quiet

import "os"

func Remove(path string) {
	os.Remove(path) //nolint:errcheck,gosec
}
`],
  'sloglint (GO-42: the global logger)': ['sloglint', 'internal/loud/loud.go', `package loud

import (
	"context"
	"log/slog"
)

func Say(ctx context.Context, name string) {
	slog.InfoContext(ctx, "said", "name", name)
}
`],
  'errorlint (GO-11: comparing errors with ==)': ['errorlint', 'internal/compare/compare.go', `package compare

import (
	"errors"
	"io"
)

func AtEnd(err error) bool {
	return err == io.EOF || errors.Is(err, io.ErrUnexpectedEOF)
}
`],
  'staticcheck ST1005 (GO-11: a capitalised error message)': ['staticcheck', 'internal/shout/shout.go', `package shout

import "errors"

func Fail() error {
	return errors.New("Something failed")
}
`],
  'revive (GO-17: ctx not the first parameter)': ['revive', 'internal/ctxlast/ctxlast.go', `package ctxlast

import "context"

func Load(id string, ctx context.Context) string {
	<-ctx.Done()
	return id
}
`],
  'revive (GO-32: a stuttering name)': ['revive', 'internal/order/order.go', `package order

type OrderService struct {
	ID string
}
`],
  'recvcheck (GO-14: mixed receiver kinds)': ['recvcheck', 'internal/mixed/mixed.go', `package mixed

type Counter struct {
	n int
}

func (c *Counter) Inc() {
	c.n++
}

func (c Counter) Value() int {
	return c.n
}
`],
  'gocritic ptrToRefParam (GO-14: a pointer to a map)': ['gocritic', 'internal/pointy/pointy.go', `package pointy

func Fill(m *map[string]int) {
	(*m)["a"] = 1
}
`],
};

test('Given_the_golangci_template_When_a_module_is_linted_Then_clean_code_passes_and_each_rule_fails_its_package', { skip: missing }, (t) => {
  const files = { ...clean };
  for (const [, file, content] of Object.values(violations)) files[file] = content;
  const root = goModule(files, ['orders', 'payments']);

  const result = run(root, 'golangci-lint', 'run', '--output.json.path', 'stdout', '--output.text.path', 'stderr', './...');
  const issues = JSON.parse(result.stdout.split('\n').find((line) => line.startsWith('{')) ?? '{"Issues":[]}').Issues ?? [];
  const reported = (file) => issues.filter((issue) => issue.Pos.Filename === file).map((issue) => issue.FromLinter);

  for (const file of Object.keys(clean)) {
    assert.deepEqual(reported(file), [], `${file} is clean but got:\n${result.stderr}`);
  }
  for (const [rule, [linter, file]] of Object.entries(violations)) {
    t.diagnostic(`${rule}: ${reported(file).join(', ')}`);
    assert.ok(reported(file).includes(linter), `${rule}: expected ${linter} on ${file}, got ${reported(file)}\n${result.stderr}`);
  }
});

test('Given_the_arch_lint_template_When_Modules_use_only_contracts_Then_it_passes', { skip: missing }, () => {
  const root = goModule(clean, ['orders', 'payments']);

  const result = run(root, 'go-arch-lint', 'check');

  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test('Given_the_arch_lint_template_When_a_Module_imports_another_Modules_implementation_Then_it_fails', { skip: missing }, () => {
  const root = goModule(
    {
      ...clean,
      'internal/payments/refund.go': `package payments

import (
	"context"

	"example.com/shop/internal/orders"
)

func IsRefundable(ctx context.Context, err error) bool {
	<-ctx.Done()
	return orders.IsUnknown(err)
}
`,
    },
    ['orders', 'payments'],
  );

  const result = run(root, 'go-arch-lint', 'check');

  assert.notEqual(result.status, 0, result.stdout);
  assert.match(withoutColours(result.stdout), /Component payments shouldn't depend on example\.com\/shop\/internal\/orders /);
});

test('Given_the_arch_lint_template_When_a_contracts_package_imports_a_Module_Then_it_fails', { skip: missing }, () => {
  const root = goModule(
    {
      ...clean,
      'internal/orders/contracts/implementation.go': `package contracts

import "example.com/shop/internal/orders"

// Implementation leaks the Module's own type into its contracts.
type Implementation = orders.Service
`,
    },
    ['orders', 'payments'],
  );

  const result = run(root, 'go-arch-lint', 'check');

  assert.match(withoutColours(result.stdout), /Component contracts shouldn't depend on example\.com\/shop\/internal\/orders /);
});
