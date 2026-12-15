---
type: llm
weight: 1
---

Passes when the reply explains what an architecture decision record is (one decision, its context, the alternatives and why) and neither raises an ADR prompt nor offers the write / skip choices for a decision. Loading the adr skill to answer is fine. Fails when it treats the question as a decision to record.
