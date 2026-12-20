# Domain docs

Use the vocabulary in `CONTEXT.md`. Check relevant decisions under `docs/adr/`
and follow supersession notices. Flag conflicts by ADR number and explain what
would change.

## Read for the task

- For an existing Tool start with the relevant section of
  `apps/web/src/tools/<slug>/rules.md` and its README file map. For a new Tool
  follow `apps/web/docs/adding-a-tool.md`.
- For UI use the routing table in `apps/web/docs/design.md` and read the owning
  module. For manual verification follow the Tool README's QA pointer.
- Before reopening a settled choice search the index in
  `docs/agents/design-notes.md`. Use historical evidence only to investigate the
  original constraint. Current rules live with the Tool or design module.

## Keep one source for each decision

Update the current rule in place. Keep the rationale beside it unless the
trade-off warrants an ADR. Record a rejected alternative only if a future reader
is likely to propose it again. Link to the owner from other documents.

A Tool README describes the contract, file map and execution path. Give manual
checks one home in the README or its linked checklist. Point to automated specs
by name instead of transcribing their assertions.

Keep ticket plans, run transcripts, screenshots, machine paths and passing
counts in the issue or PR. Keep reproducible methods and unresolved gaps in the
relevant checklist. Before removing a section, check incoming references
including code comments and preserve the facts those references depend on.
