# The implementer brief

The invariant half of a background implementer's dispatch: what every
implementer does, whatever the ticket. A dispatch names the ticket, the
worktree, the branch and the integration branch; it adds the ticket's own scope
and nothing else. A dispatch names a section, a symbol or a document, never a
line number, because a line number rots on the next commit.

## Setup

- Check `git status --short` and compare HEAD with the assigned integration tip
  before starting. If the base differs or the tree has unexpected changes,
  preserve the checkout and resolve the discrepancy with the lead.
- Read the ticket and its spec (`gh issue view <n>`), then the rules the root
  and App `AGENTS.md` name. Before writing, read the prior Tool's file map and
  its own `rules.md`, not its README end to end; read the manual QA checklist
  only when the ticket touches a manual verification.
- A reason that wants a paragraph goes to the owning document first — the design
  module, the Tool's `rules.md`, an ADR, or the design notes — and the comment
  keeps one mechanism sentence and one root-relative pointer; before editing a
  comment, load the model-invoked `code-comments` skill.
- Build exactly the ticket. Anything it does not name is a later ticket.

## Checks

- For environment failures use `pnpm gate --probe` and the troubleshooting
  guidance in `apps/web/AGENTS.md`.
- Run affected browser specs with a free `PW_PORT` using
  `pnpm --filter @toolbox/web exec playwright test <spec>`. Playwright builds
  and starts the production server.
- Watch one new claim fail on purpose, restore it, rebuild, re-run.
- `pnpm gate` before reporting when the change touches code; if the chain cannot
  be run, running the steps by hand and reporting them is a different sentence
  from "the gate passed".

## Landing

- Commit in conventional-commit English.
- `git merge <integration>` before reporting, and resolve what comes up (a
  dispatch whose base is the branch itself has nothing to merge).
- Report once, in this order: what landed, the commands and their outcomes, what
  is unresolved, the branch and the commit. A survey or inventory report is a
  table of what exists with `file:line`, not a narrative (the 23,254-character
  inventory in #245 is the case it answers). Keep it to a few hundred words —
  the unresolved list is exempt — and put the reasoning in the Tool's `rules.md`
  and the commit body rather than in the report, because the parent reads the
  report to review the work. A second copy by message is processed as new input.
