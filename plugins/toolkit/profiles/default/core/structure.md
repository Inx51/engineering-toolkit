# Code structure (`STR`)

## Size and complexity

### STR-01 Cyclomatic complexity at most 3
Tier: Rule
Production methods have a cyclomatic complexity of at most **3**; tests are exempt. Over the limit, split the method. A suppression needs a written justification. (Stack Profiles say what counts, e.g. Go excludes plain error-propagation guards.)
Why: small decisions per method keep each one readable and testable in isolation.
Check: stack tool (CA1502 at 3 as a build error in .NET; `cyclop` backstop in Go) + Reviewer suggests the split.
Source: 14, 32

### STR-02 No cheating the complexity count
Tier: Rule
A split is legitimate only when the extracted piece has its own meaning (e.g. a named criterion `InCategory`). A wrapper whose only job is to hide an operator (e.g. `AndAlso` for `&&`, `IsNull(x)`), or a branch moved into a helper only to lower the count, is a violation. If a method can't be split honestly, stop and tell the user why.
Why: the limit exists for readability; gaming it makes code worse.
Check: Reviewer (judgment list).
Source: 14 (amended by 11)

### STR-03 Methods at most 25 lines
Tier: Default
Method bodies are at most 25 lines, not counting blank lines, braces and comments. Acceptance tests are exempt; unit tests aren't.
Why: a method that fits on a screen can be understood at once.
Check: Reviewer (.NET); funlen (Go).
Source: 14, 32

### STR-04 Classes at most ~300 lines and 5 dependencies
Tier: Default
A class or type is at most about 300 lines with at most 5 injected dependencies; above that, suggest a split.
Why: many dependencies signal many responsibilities.
Check: Reviewer.
Source: 14

### STR-05 Data chains at most 5 calls
Tier: Rule
Chains that process or modify data (queries, transformations, domain calls) have at most 5 calls. Fix with a named variable or a named method; if more seem needed, stop and tell the user why. Configuration, registration and builder chains are exempt.
Why: long data chains hide intermediate meaning.
Check: Reviewer (judgment list).
Source: 14

### STR-06 Call depth and inheritance depth
Tier: Preference
The Reviewer notes (never blocks) a call path deeper than 6 own-code calls from the endpoint or consumer.
Why: deep paths are hard to follow; a hint, not a limit.
Check: Reviewer (note).
Source: 14

### STR-07 Clear intent over fewer lines
Tier: Rule
When brevity and clarity conflict, choose clarity.
Why: code is read far more often than written.
Check: Reviewer (judgment list).
Source: 14

## Construction

### STR-08 Objects are built by their constructor only
Tier: Rule
Objects are built through the stack's one constructor form (a constructor in .NET, `New…` in Go); no other static factories. Validation that may fail runs in the caller with Guards **before** construction (or inside a constructor that returns an error, where the stack allows it); a constructor reached with invalid data panics, because that is a bug. Exception: an async factory whose creation must await I/O.
Why: one obvious way to create an object; validation errors stay values (PAT-07).
Check: Opengrep (stack rules); Reviewer.
Source: 14 (amended by 24, 29), 32

### STR-09 Interfaces only where there is more than one shape
Tier: Default
Declare an interface for a general shape with more than one implementation for the same purpose (e.g. the public API in-process + remote, an outbox), or where one is close to required (repositories). No 1:1 interface/implementation pairs just for tests; the stack Profile names how to substitute concrete types.
Why: speculative interfaces double the code to read.
Check: Reviewer.
Source: 14, 32

## Flow

### STR-10 Guard clauses first
Tier: Default
Guard clauses and early returns first; no `else` after a `return`; nesting depth at most 1.
Why: the happy path reads straight down.
Check: Reviewer.
Source: 14

### STR-11 Async all the way, cancellation always passed on
Tier: Rule
Asynchronous work stays asynchronous end to end (never block on it); the cancellation token or context is accepted by every async operation and always passed on. The stack Profile names the form.
Why: blocking causes deadlocks and thread starvation; a dropped token makes shutdown and timeouts unreliable.
Check: stack analyzers (VS Threading in .NET; contextcheck in Go); Reviewer.
Source: 14, 32

## Order, naming, comments

### STR-12 Fixed member order and stepdown
Tier: Rule
Members appear in a fixed order (the stack Profile names it); private helpers follow the stepdown rule: each directly below its first caller.
Why: a reader always knows where to look, and reads top-down like a story.
Check: Reviewer (judgment list).
Source: 14, 32

### STR-13 Stack naming conventions, no abbreviations
Tier: Default
Follow the stack's naming guidelines; no abbreviations beyond the stack's accepted ones (e.g. `Id`, `Http`, `ct`).
Why: names are the cheapest documentation.
Check: stack analyzers; Reviewer.
Source: 14, 32

### STR-14 Comments explain why
Tier: Default
Comments explain why, not what; API documentation comments only on public surfaces (Contracts, Framework Libraries); no commented-out code.
Why: what the code does, the code says; why it does it, only a comment can.
Check: Reviewer.
Source: 14

### STR-15 Suppressions carry a reason
Tier: Rule
Every suppression of an analyzer, linter or rule carries a written reason in the place the tool expects it.
Why: a suppression without a reason can't be reviewed or retired.
Check: Opengrep (.NET), nolintlint `require-explanation` (Go), ESLint unused-disable + reason (frontend), kube-linter annotation value; Reviewer checks every suppression.
Source: 25, 26, 31

### STR-16 Warnings are errors
Tier: Rule
Builds treat warnings as errors, with the stack's strictest reasonable analysis and nullability settings, from config files the toolkit scaffolds and commits.
Why: warnings ignored once are ignored forever.
Check: committed build config (stack Profile).
Source: 14, 25
