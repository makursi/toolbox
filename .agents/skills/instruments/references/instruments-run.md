# `instruments.mjs`

The owned touch-target run. The design module's `instruments` section owns its
rules; this file is the code map and the reasons beside the moves.

The root `pnpm instruments` script runs `turbo run instruments`, whose uncached
App task runs this file. `APP_DIR` is the App directory whether the runner was
started from the root, the App, or the check role. `NEXT_BIN`, `TOUCH_TARGETS`,
`INSTRUMENT_BROWSER` and `RUNNER` are relative to it, so the shell never has to
quote a repository path with spaces.

## Selection arguments

`runOwned` parses the command line before any build starts. It strips one
optional leading `--` for a direct App-task invocation; Turbo consumes its own
`--` on the root path before the script sees the arguments. The only accepted
forms are `--falsify`, `--quiet`, and `--claim <name>` or `--case <width|x>`
with a following value; a positional token (including a URL), an unknown option
or a `--claim` / `--case` without a value exits 1 before the build or any role.
The parser does not validate Claim names or measured viewports and does not add
a second filter parser: that syntax and the filtering semantics remain in
`touch-targets.mjs`'s `parseArguments`.

The selected argv is serialized into `INSTRUMENT_SELECTION` for the check role.
`runInstrument` spawns `touch-targets.mjs` with the owned site URL followed by
those arguments, so an empty selection is the default sweep and a non-empty one
reaches the existing CLI unchanged. `--quiet` therefore reaches the same
`report` guard in `touch-targets.mjs`: passing lines are suppressed while
failure lines and the closing summary remain.

The run relies on the repository's pnpm 12.8.0 pin for Ctrl+C cleanup: on
Windows the earlier pnpm did not wait for the interrupted script, so the runner
was gone before it could clean. pnpm 12.8 waits for its script to shut down.

## The two phases

`startBuild` gives `concurrently` one command named `build`:
`node node_modules/next/dist/bin/next build`. Running the Next CLI through Node
itself avoids pnpm's argument separator trap and one extra process layer.
`runBuild` waits for that single command without setting a timeout; the other
phase starts only after it resolves. `storeEnvironment` supplies the
`BLOB_FAKE=1` and empty `NEXT_PUBLIC_BLOB_HOST` overlay shared by the build and
server commands, so the shell and Next's env files cannot choose the real store
or a public host. `concurrentlyOptions` holds the `cwd`, logger, `prefix` and
`prefixColors` shared by the build and the roles.

`createRunLogger` constructs concurrently's `Logger` with `prefixFormat: "name"`
and routes `logGlobalEvent` through a quiet `[check]` line. That keeps the
runner's own lifecycle messages under one of the four fixed prefixes instead of
concurrently's unprefixed `-->` global line. `prefixColors: ["auto"]` selects
the default cycling palette the CLI uses; there is no custom color list, no
grouping, no raw output and no output stream of its own.

## The three roles and readiness

`startRoles` names the commands `server`, `browser` and `check`. The server is
`node .../next start -p ${serverPort}` with the same store environment overlay;
the browser runs `instrument-browser.mjs` with
`--no-sandbox --disable-dev-shm-usage` (the same Chromium flags CI passes),
`CDP_PORT` and the runner's `INSTRUMENT_PROFILE_DIR`; the check runs this same
file with `INSTRUMENT_RUN_MODE=check`, both ports and the validated selection in
`INSTRUMENT_SELECTION`. The mode and selection travel in the child environment,
not in a public flag: `runOwned` parses and refuses arguments before a build
starts.

`concurrently` receives `successCondition: "command-check"`,
`killOthersOn: ["success", "failure"]`, `restartTries: 0` and
`killTimeout: 5000`. The first role to exit ends the rest whether its code is
zero or not. `trackRoleEvents` keeps the first close event because
`command-check` alone would miss a support role that exited zero in the same
window as a passing check; `runOwned` also requires that first exit to be
`check` with code 0.

In `waitForReady`, `endpointReady` uses native `fetch` with `response.ok` for
the site URL and `http://127.0.0.1:${cdpPort}/json/version`. Both requests share
one deadline of `READINESS_TIMEOUT_MS` (60,000); the deadline starts inside the
check role, after the build and the role launch. Each request gets the remaining
time and the stop controller as an `AbortSignal.any`; its body is cancelled once
the status is read so a rejected response cannot keep a socket alive. The loop
polls every 200ms. `sleep` removes its abort listener on the normal timer path,
otherwise a 60-second poll would accumulate listeners. A timeout writes the two
URLs and which one answered, then exits nonzero so concurrently kills the other
roles.

`runInstrument` spawns the existing `touch-targets.mjs` with the site URL
constructed from `serverPort`, followed by the selected arguments, and
`CDP_PORT`; its stdio is inherited, so concurrently prefixes every Instrument
line as `[check]` as well. It resolves with the Instrument's exit code and
leaves `cdp.mjs`'s connect fail-fast.

## Ports, signals and cleanup

`probePort` tries to listen with `exclusive: true` on one host at a time.
`portIsFree` runs that sequentially on `0.0.0.0`, `127.0.0.1`, `::` and `::1`. A
single host is not enough on Windows: a wildcard listener and a loopback
listener can coexist across those address families, so a probe on one address
can succeed while a service already owns the port. IPv6-unavailable errors are
ignored only for the two IPv6 probes. The same check is used after cleanup;
preflight happens after the build and before the profile or any role exists. An
occupied port exits nonzero without reusing or killing the owner. The accepted
residual risk is that this check is not a lock.

The parent `stop` listener sets `interrupted`, aborts the check wait and starts
a five-second timer whose expiry sends `SIGKILL` to any still-active command or
Instrument child. Concurrently's own signal controller sends the default
termination signal to the roles; its `killTimeout` schedules the force kill
after a role exit. On Windows `tree-kill` implements termination with
`taskkill /T /F`, so there is no graceful interval; on POSIX the default
`SIGTERM` applies before the timeout. Concurrently maps a caught `SIGINT` to
exit code 0 on each role, which is why `interrupted` is a separate failure bit
and is checked again after cleanup: Ctrl+C can never resolve as success.

`runOwned` creates the per-run directory with
`mkdtempSync(join(tmpdir(), "toolbox-instruments-run-"))` only after the port
preflight. `instrument-browser.mjs` reads that path from
`INSTRUMENT_PROFILE_DIR`, uses it for `--user-data-dir` and leaves deletion to
the runner; its standalone path is unchanged. `configuredPorts` returns one
`{ serverPort, cdpPort }` object that `startRoles`, `cleanupRun` and
`runInstrument` take instead of separate scalars. `errorMessage` is the one
formatter for caught values, and `rolePassed` is the one verdict predicate used
by both `reportRoleFailure` and `runOwned`.

After `roles.result` has waited for every role close, `cleanupRun` removes the
directory, checks every recorded role PID with `process.kill(pid, 0)`, and runs
`portIsFree` for both ports. It also reads the platform process table:
`readProcessTable` uses PowerShell's `Get-CimInstance Win32_Process` on Windows
and `ps axww -o pid=,command=` on POSIX, without a new dependency. `runMarker`
matches only the run's unique profile directory, the exact touch-targets site
URL, `--remote-debugging-port=<cdpPort>`, or the structured
`next start -p <serverPort>` command, with port-boundary checks so an unrelated
process carrying the same digits is not reported. The runner and the query
process itself are excluded. A process table that cannot be read or parsed is
itself a cleanup failure, because the absence of owned children has then not
been confirmed. It collects the profile, role PID, process-table and port
leftovers into the failure message so a failed run names the profile path, PID
or port rather than only saying `cleanup failed`. Only a passing role result, an
uninterrupted run and an empty cleanup list return exit 0.

`runCheck` is the same file's wait-then-run mode. It is entered only through the
child environment (`INSTRUMENT_RUN_MODE=check`, `INSTRUMENT_SELECTION` and both
ports); it constructs the site URL from `INSTRUMENT_PORT`, reads the selection,
polls, then spawns `TOUCH_TARGETS` and returns its code. It deliberately has no
retry around `cdp.mjs`; a browser lost after readiness is the Instrument's own
failure. The specification's test seam is the real command line, so there is no
new unit or process-level automated test module here.
