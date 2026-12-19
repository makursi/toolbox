#!/usr/bin/env node

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { concurrently, Logger } from "concurrently";

const APP_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const NEXT_BIN = join("node_modules", "next", "dist", "bin", "next");
const TOUCH_TARGETS = join("scripts", "touch-targets.mjs");
const INSTRUMENT_BROWSER = join("scripts", "instrument-browser.mjs");
const RUNNER = join("scripts", "instruments.mjs");

const DEFAULT_SERVER_PORT = 3111;
const DEFAULT_CDP_PORT = 9333;
const READINESS_TIMEOUT_MS = 60_000;
const READINESS_POLL_MS = 200;
const KILL_TIMEOUT_MS = 5_000;
const PROCESS_QUERY_TIMEOUT_MS = 15_000;
const CHECK_MODE = "check";
const PORT_PROBE_HOSTS = ["0.0.0.0", "127.0.0.1", "::", "::1"];
const IPV6_UNAVAILABLE = new Set(["EAFNOSUPPORT", "EADDRNOTAVAIL", "ENETUNREACH"]);

let interrupted = false;
let stopTimer = null;
let activeCommands = [];
let instrumentChild = null;
const stopController = new AbortController();

function out(message) {
  process.stdout.write(`${message}\n`);
}

function err(message) {
  process.stderr.write(`${message}\n`);
}

function say(prefix, message) {
  out(`[${prefix}] ${message}`);
}

function fail(prefix, message) {
  err(`[${prefix}] ${message}`);
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

function stop() {
  if (interrupted) return;
  interrupted = true;
  stopController.abort();
  stopTimer = setTimeout(() => {
    for (const command of activeCommands) command.kill("SIGKILL");
    if (instrumentChild !== null && instrumentChild.exitCode === null) {
      instrumentChild.kill("SIGKILL");
    }
  }, KILL_TIMEOUT_MS);
}

function clearStopTimer() {
  if (stopTimer !== null) {
    clearTimeout(stopTimer);
    stopTimer = null;
  }
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);

function readPort(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  if (!/^\d+$/.test(raw)) {
    throw new Error(`${name} must be an integer from 1 through 65535`);
  }
  const port = Number(raw);
  if (port < 1 || port > 65535) {
    throw new Error(`${name} must be an integer from 1 through 65535`);
  }
  return port;
}

function configuredPorts() {
  const serverPort = readPort("INSTRUMENT_PORT", DEFAULT_SERVER_PORT);
  const cdpPort = readPort("CDP_PORT", DEFAULT_CDP_PORT);
  if (serverPort === cdpPort) {
    throw new Error("INSTRUMENT_PORT and CDP_PORT must be different ports");
  }
  return { cdpPort, serverPort };
}

function siteUrlFor(serverPort) {
  return `http://127.0.0.1:${serverPort}`;
}

function probePort(port, host) {
  return new Promise((resolveProbe) => {
    const server = createServer();
    let settled = false;
    const settle = (result) => {
      if (settled) return;
      settled = true;
      server.removeAllListeners();
      resolveProbe(result);
    };
    server.once("error", (error) => {
      if (error.code === "EADDRINUSE") settle("occupied");
      else if (IPV6_UNAVAILABLE.has(error.code) && host.includes(":")) settle("unsupported");
      else settle("error");
    });
    server.listen({ exclusive: true, host, port }, () => server.close(() => settle("free")));
  });
}

async function portIsFree(port) {
  for (const host of PORT_PROBE_HOSTS) {
    const result = await probePort(port, host);
    if (result === "occupied" || result === "error") return false;
  }
  return true;
}

function createRunLogger() {
  const logger = new Logger({ prefixFormat: "name" });
  logger.logGlobalEvent = (text) => {
    const message = text.endsWith("\n") ? text : `${text}\n`;
    logger.log("[check] ", message, undefined);
  };
  return logger;
}

function storeEnvironment() {
  return { BLOB_FAKE: "1", NEXT_PUBLIC_BLOB_HOST: "" };
}

function concurrentlyOptions(options) {
  return {
    cwd: APP_DIR,
    logger: createRunLogger(),
    prefix: "name",
    prefixColors: ["auto"],
    ...options,
  };
}

function startBuild() {
  return concurrently(
    [
      {
        command: `node ${NEXT_BIN} build`,
        env: storeEnvironment(),
        name: "build",
      },
    ],
    concurrentlyOptions({ successCondition: "all" }),
  );
}

async function runBuild() {
  let started;
  try {
    started = startBuild();
  } catch (error) {
    fail("build", errorMessage(error));
    return false;
  }
  activeCommands = started.commands;
  try {
    await started.result;
    return !interrupted;
  } catch {
    return false;
  } finally {
    activeCommands = [];
  }
}

function startRoles(ports, profileDirectory, selection) {
  return concurrently(
    [
      {
        command: `node ${NEXT_BIN} start -p ${ports.serverPort}`,
        env: { ...storeEnvironment(), INSTRUMENT_PORT: String(ports.serverPort) },
        name: "server",
      },
      {
        command: `node ${INSTRUMENT_BROWSER} --no-sandbox --disable-dev-shm-usage`,
        env: {
          CDP_PORT: String(ports.cdpPort),
          INSTRUMENT_PROFILE_DIR: profileDirectory,
        },
        name: "browser",
      },
      {
        command: `node ${RUNNER}`,
        env: {
          CDP_PORT: String(ports.cdpPort),
          INSTRUMENT_PORT: String(ports.serverPort),
          INSTRUMENT_RUN_MODE: CHECK_MODE,
          INSTRUMENT_SELECTION: JSON.stringify(selection),
        },
        name: "check",
      },
    ],
    concurrentlyOptions({
      killOthersOn: ["success", "failure"],
      killTimeout: KILL_TIMEOUT_MS,
      restartTries: 0,
      successCondition: "command-check",
    }),
  );
}

function trackRoleEvents(commands) {
  const events = { error: null, firstExit: null };
  for (const command of commands) {
    command.close.subscribe((event) => {
      if (events.firstExit === null) {
        events.firstExit = { exitCode: event.exitCode, name: command.name };
      }
    });
    command.error.subscribe((error) => {
      if (events.error === null) {
        events.error = {
          message: errorMessage(error),
          name: command.name,
        };
      }
    });
  }
  return events;
}

function processIsAlive(pid) {
  if (typeof pid !== "number" || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

function runProcessQuery(file, args) {
  return new Promise((resolveQuery) => {
    const child = spawn(file, args, {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolveQuery({ ...result, pid: child.pid });
    };
    const timer = setTimeout(() => {
      child.kill();
      finish({
        error: new Error(
          `${file} did not finish reading the process table within ${PROCESS_QUERY_TIMEOUT_MS / 1000}s`,
        ),
      });
    }, PROCESS_QUERY_TIMEOUT_MS);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.once("error", (error) => finish({ error }));
    child.once("close", (code) => {
      if (code === 0) {
        finish({ output: stdout });
        return;
      }
      const detail = stderr.trim();
      finish({
        error: new Error(`${file} exited with code ${code}${detail ? `: ${detail}` : ""}`),
      });
    });
  });
}

async function readProcessTable() {
  if (process.platform === "win32") {
    const command = [
      "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8",
      "ConvertTo-Json -InputObject @(Get-CimInstance Win32_Process | Select-Object ProcessId, CommandLine) -Compress",
    ].join("; ");
    const result = await runProcessQuery("powershell.exe", [
      "-NoLogo",
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      command,
    ]);
    if (result.error !== undefined) {
      throw new Error(
        `could not read the process table with PowerShell: ${errorMessage(result.error)}`,
      );
    }
    let parsed;
    try {
      parsed = JSON.parse(result.output.replace(/^\uFEFF/, "").trim() || "[]");
    } catch (error) {
      throw new Error(`could not parse the PowerShell process table: ${errorMessage(error)}`, {
        cause: error,
      });
    }
    const rows = Array.isArray(parsed) ? parsed : parsed === null ? [] : [parsed];
    return {
      processes: rows.map((row) => ({
        pid: Number(row.ProcessId),
        commandLine: typeof row.CommandLine === "string" ? row.CommandLine : "",
      })),
      queryPid: result.pid,
    };
  }
  const result = await runProcessQuery("ps", ["axww", "-o", "pid=,command="]);
  if (result.error !== undefined) {
    throw new Error(`could not read the process table with ps: ${errorMessage(result.error)}`);
  }
  const processes = [];
  for (const line of result.output.split(/\r?\n/)) {
    const match = /^\s*(\d+)\s+(.*)$/.exec(line);
    if (match !== null) processes.push({ pid: Number(match[1]), commandLine: match[2] });
  }
  return { processes, queryPid: result.pid };
}

function runMarker(commandLine, profileDirectory, ports) {
  if (commandLine.includes(profileDirectory)) {
    return `the browser profile ${profileDirectory}`;
  }
  const url = siteUrlFor(ports.serverPort);
  if (new RegExp(`http://127\\.0\\.0\\.1:${ports.serverPort}(?!\\d)`).test(commandLine)) {
    return `the touch-targets URL ${url}`;
  }
  if (new RegExp(`--remote-debugging-port=${ports.cdpPort}(?!\\d)`).test(commandLine)) {
    return `the CDP port ${ports.cdpPort}`;
  }
  const nextStart = new RegExp(
    `(?:^|\\s)["']?(?:\\S*[\\\\/])?next(?:\\.js)?["']?\\s+start\\s+-p\\s+${ports.serverPort}(?=\\s|$)`,
  );
  if (nextStart.test(commandLine)) {
    return `the server port ${ports.serverPort}`;
  }
  return null;
}

async function cleanupRun(profileDirectory, commands, ports) {
  const problems = [];
  try {
    rmSync(profileDirectory, { force: true, maxRetries: 5, recursive: true, retryDelay: 100 });
  } catch (error) {
    problems.push(
      `browser profile directory ${profileDirectory} could not be removed: ${errorMessage(error)}`,
    );
  }
  if (existsSync(profileDirectory)) {
    if (!problems.some((problem) => problem.includes(profileDirectory))) {
      problems.push(`browser profile directory ${profileDirectory} still exists`);
    }
  }
  const reportedPids = new Set();
  for (const command of commands) {
    if (processIsAlive(command.pid)) {
      reportedPids.add(command.pid);
      problems.push(`owned ${command.name} child ${command.pid} is still running`);
    }
  }
  try {
    const table = await readProcessTable();
    for (const entry of table.processes) {
      if (
        entry.pid === process.pid ||
        entry.pid === table.queryPid ||
        reportedPids.has(entry.pid)
      ) {
        continue;
      }
      const marker = runMarker(entry.commandLine, profileDirectory, ports);
      if (marker !== null) problems.push(`process ${entry.pid} still carries ${marker}`);
    }
  } catch (error) {
    problems.push(`could not confirm that no owned child remains: ${errorMessage(error)}`);
  }
  if (!(await portIsFree(ports.serverPort))) {
    problems.push(`server port ${ports.serverPort} is still in use`);
  }
  if (!(await portIsFree(ports.cdpPort))) {
    problems.push(`CDP port ${ports.cdpPort} is still in use`);
  }
  return problems;
}

function rolePassed(events, roleSettled) {
  return (
    roleSettled &&
    events.error === null &&
    events.firstExit?.name === "check" &&
    events.firstExit.exitCode === 0
  );
}

function reportRoleFailure(events, roleSettled) {
  if (interrupted) {
    fail("check", "interrupted; exiting nonzero after cleanup");
    return;
  }
  if (events.error !== null) {
    fail("check", `${events.error.name} could not start: ${events.error.message}`);
    return;
  }
  if (!roleSettled) {
    if (events.firstExit !== null) {
      const { exitCode, name } = events.firstExit;
      if (name === "check") fail("check", `check exited with code ${exitCode}`);
      else fail("check", `${name} exited before check succeeded (exit ${exitCode})`);
    } else {
      fail("check", "the roles did not complete");
    }
    return;
  }
  if (!rolePassed(events, roleSettled)) {
    const name = events.firstExit?.name ?? "a role";
    fail("check", `${name} exited before check succeeded (exit ${events.firstExit?.exitCode})`);
  }
}

function selectionArguments(args) {
  const remaining = args[0] === "--" ? args.slice(1) : args;
  const selected = [];
  for (let index = 0; index < remaining.length; index += 1) {
    const argument = remaining[index];
    if (argument === "--falsify" || argument === "--quiet") {
      selected.push(argument);
      continue;
    }
    if (argument === "--claim" || argument === "--case") {
      const value = remaining[index + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`${argument} needs a value`);
      }
      selected.push(argument, value);
      index += 1;
      continue;
    }
    if (argument.startsWith("--")) {
      throw new Error(
        `unknown argument ${argument}; use --falsify, --claim <name>, --case <width|x> or --quiet`,
      );
    }
    throw new Error(
      `unexpected argument ${argument}; the run owns the site URL and accepts only --falsify, --claim <name>, --case <width|x> and --quiet`,
    );
  }
  return selected;
}

function readSelection() {
  const raw = process.env.INSTRUMENT_SELECTION;
  if (raw === undefined) return [];
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("INSTRUMENT_SELECTION is not valid JSON");
  }
  if (!Array.isArray(parsed) || !parsed.every((argument) => typeof argument === "string")) {
    throw new Error("INSTRUMENT_SELECTION must be a JSON array of strings");
  }
  return parsed;
}

async function runOwned(args) {
  let selection;
  try {
    selection = selectionArguments(args);
  } catch (error) {
    fail("check", errorMessage(error));
    return 1;
  }

  let ports;
  try {
    ports = configuredPorts();
  } catch (error) {
    fail("check", errorMessage(error));
    return 1;
  }

  if (!(await runBuild())) {
    fail(
      "build",
      interrupted ? "build interrupted; no role started" : "build failed; no role started",
    );
    return 1;
  }
  if (interrupted) {
    fail("build", "interrupted before roles started");
    return 1;
  }

  if (!(await portIsFree(ports.serverPort))) {
    fail("check", `server port ${ports.serverPort} is already in use; no role started`);
    return 1;
  }
  if (!(await portIsFree(ports.cdpPort))) {
    fail("check", `CDP port ${ports.cdpPort} is already in use; no role started`);
    return 1;
  }
  if (interrupted) {
    fail("check", "interrupted before roles started");
    return 1;
  }

  let profileDirectory;
  try {
    profileDirectory = mkdtempSync(join(tmpdir(), "toolbox-instruments-run-"));
  } catch (error) {
    fail("check", `could not create the browser profile directory: ${errorMessage(error)}`);
    return 1;
  }
  say("check", `browser profile ${profileDirectory}`);

  let roleCommands = [];
  let roleEvents = { error: null, firstExit: null };
  let roleSettled = false;
  let cleanupProblems = [];
  try {
    try {
      const roles = startRoles(ports, profileDirectory, selection);
      roleCommands = roles.commands;
      activeCommands = roleCommands;
      roleEvents = trackRoleEvents(roleCommands);
      try {
        await roles.result;
        roleSettled = true;
      } catch {}
    } catch (error) {
      fail("check", `could not start roles: ${errorMessage(error)}`);
    } finally {
      activeCommands = [];
    }
    reportRoleFailure(roleEvents, roleSettled);
  } finally {
    cleanupProblems = await cleanupRun(profileDirectory, roleCommands, ports);
  }

  if (cleanupProblems.length > 0) {
    for (const problem of cleanupProblems) fail("check", `cleanup failure: ${problem}`);
  } else {
    say(
      "check",
      `cleanup complete: browser profile removed; no owned child remains; ports ${ports.serverPort} and ${ports.cdpPort} are free`,
    );
  }

  const passed = !interrupted && rolePassed(roleEvents, roleSettled);
  return passed && cleanupProblems.length === 0 ? 0 : 1;
}

function sleep(milliseconds) {
  return new Promise((resolveSleep) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolveSleep();
    };
    const timer = setTimeout(() => {
      stopController.signal.removeEventListener("abort", onAbort);
      resolveSleep();
    }, milliseconds);
    stopController.signal.addEventListener("abort", onAbort, { once: true });
  });
}

async function endpointReady(url, remaining) {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.any([AbortSignal.timeout(Math.max(1, remaining)), stopController.signal]),
    });
    try {
      await response.body?.cancel();
    } catch {}
    return response.ok;
  } catch {
    return false;
  }
}

async function waitForReady(siteUrl, cdpUrl) {
  const started = Date.now();
  const deadline = started + READINESS_TIMEOUT_MS;
  let siteReady = false;
  let cdpReady = false;
  while (true) {
    if (interrupted) break;
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    [siteReady, cdpReady] = await Promise.all([
      endpointReady(siteUrl, remaining),
      endpointReady(cdpUrl, remaining),
    ]);
    if (siteReady && cdpReady) return { elapsed: Date.now() - started, ready: true };
    if (interrupted) break;
    const left = deadline - Date.now();
    if (left <= 0) break;
    await sleep(Math.min(READINESS_POLL_MS, left));
  }
  if (!interrupted) {
    err(
      `readiness timed out after ${READINESS_TIMEOUT_MS / 1000}s: site ${siteUrl} ${
        siteReady ? "answered" : "did not answer"
      }; CDP ${cdpUrl} ${cdpReady ? "answered" : "did not answer"}`,
    );
  }
  return { elapsed: Date.now() - started, ready: false };
}

function runInstrument(ports, selection) {
  return new Promise((resolveInstrument) => {
    const child = spawn(
      process.execPath,
      [TOUCH_TARGETS, siteUrlFor(ports.serverPort), ...selection],
      {
        cwd: APP_DIR,
        env: { ...process.env, CDP_PORT: String(ports.cdpPort) },
        stdio: "inherit",
      },
    );
    instrumentChild = child;
    let settled = false;
    const finish = (code) => {
      if (settled) return;
      settled = true;
      instrumentChild = null;
      resolveInstrument(code);
    };
    child.once("error", (error) => {
      err(`could not start touch-targets: ${error.message}`);
      finish(1);
    });
    child.once("close", (code) => finish(code ?? 1));
  });
}

async function runCheck(args) {
  if (args.length > 0) {
    err(`unexpected argument ${args.join(" ")}`);
    return 1;
  }
  let selection;
  try {
    selection = readSelection();
  } catch (error) {
    err(errorMessage(error));
    return 1;
  }
  let ports;
  try {
    ports = configuredPorts();
  } catch (error) {
    err(errorMessage(error));
    return 1;
  }
  const cdpUrl = `http://127.0.0.1:${ports.cdpPort}/json/version`;
  const readiness = await waitForReady(siteUrlFor(ports.serverPort), cdpUrl);
  if (!readiness.ready || interrupted) return 1;
  out(`site and CDP ready after ${(readiness.elapsed / 1000).toFixed(1)}s; running touch-targets`);
  const code = await runInstrument(ports, selection);
  return interrupted ? 1 : code;
}

async function main() {
  const args = process.argv.slice(2);
  if (process.env.INSTRUMENT_RUN_MODE === CHECK_MODE) return runCheck(args);
  return runOwned(args);
}

try {
  process.exitCode = await main();
} catch (error) {
  fail("check", error instanceof Error ? (error.stack ?? error.message) : errorMessage(error));
  process.exitCode = 1;
} finally {
  clearStopTimer();
}
