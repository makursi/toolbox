<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may
all differ from your training data. Read the relevant guide in
`node_modules/next/dist/docs/` (resolved from this file's directory; in
monorepos the `next` package may not be visible from the repo root) before
writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at
`node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a
diff only re-creates the uncommitted change; committing it with your work keeps
the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md

`toolbox` is a pnpm + Turborepo monorepo. Its single deployable is `apps/web`, a
Next.js site made of single-purpose browser tools.

## Commands

Use `pnpm dev` for development and `pnpm build` then `pnpm start` for manual UI
checks. Run `pnpm fmt` after builds or generation. Root scripts delegate to
Turborepo except repo-wide tooling. See `package.json` for commands.

- `pnpm gate` runs format, docs and source checks including falsifications,
  type-aware Oxlint (warnings fail), types and Vitest. It runs on pre-push. Run
  it by hand if hooks were bypassed.
- `pnpm gate --full` adds build and E2E. Playwright owns its production build
  and server. Use a free `PW_PORT` per worktree to avoid silent reuse.
- `pnpm instruments` owns a fresh build, browser and server for hit areas. CI
  runs hit areas and falsification separately. For selection, fingerprints,
  measurements or script changes load `.agents/skills/instruments/SKILL.md`.

## Layout

- One Tool lives in `apps/web/src/tools/<slug>/` including metadata and pure
  core. Register in `src/tools/registry.ts`. For new Tools follow
  `apps/web/docs/adding-a-tool.md`.
- Keep route-owned code with its route. Shared UI and hooks live under
  `src/components/<name>/<name>.tsx` and `src/hooks/<name>/<name>.ts`, helpers
  under `src/lib/`. Use kebab-case, direct imports and no barrels. Generated
  Primitives follow their generator. Move code to `packages/*` only for a second
  workspace consumer.
- Only `apps/web/src/server/` talks to the image store or reads its private
  configuration. Import `server-only` there. Keep route handlers thin and
  preserve the checks in
  `docs/adr/0021-the-rich-text-editor-uploads-its-pictures.md`. Server-only
  values stay out of client bundles. Track build inputs in `turbo.json`.

## Conventions

- Use Oxlint and Oxfmt. Keep type-aware lint in package scripts and type checks
  in tsc. Catalog shared versions and repo tooling, use literal ranges for
  single consumers. Keep TypeScript, oxlint-tsgolint and server-only pinned.
- Runner configs live at package roots. Vitest tests live beside the code in
  `__tests__/*.test.ts` and run in Node. Browser behaviour belongs in
  `apps/web/e2e/`, rendered geometry and ambiguous cases in `apps/web/scripts/`
  (ADR-0012). An instrument can reach the state it measures.
- Keep both root READMEs in sync. Use conventional commits in English.
- Before writing or editing comments load
  `.agents/skills/code-comments/SKILL.md`. Keep one mechanism per comment and
  use root-relative pointers (ADR-0023).
- Keep durable knowledge in one place. Update the owning rule when behaviour
  changes. Record a decision only when losing its rationale risks repeating a
  mistake. Put task plans, transcripts, timings and run evidence in the issue or
  PR. Keep scratch files in the OS temp directory.

## UX/UI

- Start at `apps/web/docs/design.md`. Read the relevant module and the Tool's
  `rules.md`. Update the owner in the same commit and run
  `apps/web/docs/design/checklist.md` before merging. Follow the copy module for
  visitor text. Self-host all assets (ADR-0005).
- **shadcn comes first.** Before any UI page, control or interaction work, load
  the `shadcn` skill (`.agents/skills/shadcn/SKILL.md`) and check the official
  shadcn registry. In ordinary work, build with the official `components/ui`
  Primitives and the skill's composition guidance; use its `search` / `add` /
  `docs` flows through this machine's wrapper, and never hand-edit a generated
  Primitive. Blocks are composition references, not Primitives; community
  registries are not "official". For hand-drawn exceptions and their required
  record follow `apps/web/docs/design/components.md`.

## Gotchas

- Verify UI on production. Dev HMR can delay hydration and swallow clicks.
  Finish edits before Playwright builds. With pnpm 12 use `pnpm start -p 3111`
  or `pnpm --filter @toolbox/web exec playwright test -g "<name>"` without an
  extra `--`. For browser setup see `apps/web/AGENTS.md`.
- Wait for the receiving state or focus before typing. Scroll before measuring
  click coordinates and check the viewport. Test real clicks. Put
  `.touch-target` on the click owner and keep overlays off native range thumbs.
  Use incompressible fixtures for size tests, verify their byte size and build
  large fixtures on a separate page.
- For gate failures use `pnpm gate --probe` to check temp writes and child
  output capture. The gate puts the pinned package manager first on PATH and
  uses ignored `.turbo/` temp space. For Windows locks, build failures and
  worktree collisions see `apps/web/AGENTS.md`.

## Agent skills

- Before writing or translating Editorial Card copy, adding a Tool's publication
  text, or changing a capability described there, load
  `.agents/skills/marcus-editorial-copy/SKILL.md`. Its scope is this repository;
  the copy centres on Marcus from Reverse: 1999 in a professional news style.
- For vocabulary, ADRs and documentation ownership see `docs/agents/domain.md`.
  Before reopening a design decision search the index in
  `docs/agents/design-notes.md` for the relevant area.
- For GitHub issues and triage see `docs/agents/issue-tracker.md` and
  `docs/agents/triage-labels.md`.
- For a spec run, implementation dispatch or review read the matching brief in
  `docs/agents/` (`spec-run-brief.md`, `implementer-brief.md` or
  `review-brief.md`).
