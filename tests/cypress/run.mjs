// Isolated launcher: never reuse the demo database, app server, or generated JS.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream, existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import webpack from "webpack";
import cypress from "cypress";
import webpackConfiguration from "../../webpack.config.js";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const python = path.resolve(
  root,
  process.env.HANDOFF_TEST_PYTHON || "env/bin/python",
);
const artifacts = path.join(
  root,
  "tests/cypress/artifacts",
  new Date().toISOString().replaceAll(":", "-"),
);
const workspace = await mkdtemp(
  path.join(os.tmpdir(), "substitute-handoff-cypress-"),
);
const demo = path.join(root, "var/substitute_handoff.sqlite3");
const digest = async () =>
  existsSync(demo)
    ? createHash("sha256")
        .update(await readFile(demo))
        .digest("hex")
    : null;
const originalDigest = await digest();
let server;
let serverLog;

function execute(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: "inherit",
      ...options,
    });
    child.once("error", reject);
    child.once("exit", (code, signal) =>
      code === 0
        ? resolve()
        : reject(new Error(`${command} exited ${code ?? signal}`)),
    );
  });
}

async function stopServer() {
  if (!server || server.exitCode !== null || server.signalCode !== null) return;
  await new Promise((resolve) => {
    const timeout = setTimeout(() => server.kill("SIGKILL"), 5000);
    server.once("exit", () => {
      clearTimeout(timeout);
      resolve();
    });
    server.kill("SIGTERM");
  });
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, async () => {
    await stopServer();
    process.exit(130);
  });
}

try {
  await mkdir(artifacts, { recursive: true });
  await writeFile(
    path.join(workspace, ".cypress-workspace.json"),
    JSON.stringify({ project: root }),
  );
  await cp(
    path.join(root, "substitute_handoff/static"),
    path.join(workspace, "static"),
    {
      recursive: true,
      filter: (source) => !/bundle\.js(?:\.map)?$/.test(source),
    },
  );
  console.log("Building current frontend into disposable assets...");
  await new Promise((resolve, reject) => {
    const compiler = webpack({
      ...webpackConfiguration,
      context: root,
      output: {
        ...webpackConfiguration.output,
        path: path.join(workspace, "static/js"),
      },
    });
    compiler.run((error, stats) =>
      compiler.close(() => {
        if (error || stats.hasErrors())
          reject(
            error || new Error(stats.toString({ all: false, errors: true })),
          );
        else resolve();
      }),
    );
  });
  await execute(python, ["tests/cypress/database.py", "reset", workspace]);
  serverLog = createWriteStream(path.join(artifacts, "server.log"));
  server = spawn(python, ["tests/cypress/server.py", workspace], {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.pipe(serverLog, { end: false });
  server.stderr.pipe(serverLog, { end: false });
  server.on("error", (error) => console.error(error));
  const deadline = Date.now() + 20000;
  while (!existsSync(path.join(workspace, "ready.json"))) {
    if (server.exitCode !== null || Date.now() > deadline)
      throw new Error(
        `Test server did not start; inspect ${artifacts}/server.log`,
      );
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const { baseUrl } = JSON.parse(
    await readFile(path.join(workspace, "ready.json"), "utf8"),
  );
  const health = await fetch(baseUrl + "/login");
  if (!health.ok)
    throw new Error(`Isolated server health check returned ${health.status}`);
  console.log(`Isolated application: ${baseUrl}\nEvidence: ${artifacts}`);
  process.env.HANDOFF_CYPRESS_WORKSPACE = workspace;
  process.env.HANDOFF_CYPRESS_ARTIFACTS = artifacts;
  process.env.HANDOFF_CYPRESS_PYTHON = python;
  const requestedSpec = process.argv
    .find((arg) => arg.startsWith("--spec="))
    ?.slice(7);
  const result = await cypress.run({
    project: root,
    configFile: "tests/cypress/isolated.config.mjs",
    browser: "chrome",
    headless: true,
    ...(requestedSpec ? { spec: requestedSpec } : {}),
  });
  await writeFile(
    path.join(artifacts, "results.json"),
    JSON.stringify(result, null, 2),
  );
  await writeFile(
    path.join(root, "tests/cypress/artifacts/latest.json"),
    JSON.stringify(
      {
        artifacts,
        baseUrl,
        totalTests: result.totalTests,
        totalPassed: result.totalPassed,
        totalFailed: result.totalFailed,
        failures: result.failures,
      },
      null,
      2,
    ),
  );
  console.log(`Results saved to ${artifacts}/results.json`);
  process.exitCode = result.totalFailed || result.failures ? 1 : 0;
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await stopServer();
  serverLog?.end();
  if ((await digest()) !== originalDigest) {
    console.error(
      "Demo database changed during the run; investigate before trusting isolation.",
    );
    process.exitCode = 1;
  }
  if (
    workspace.startsWith(path.join(os.tmpdir(), "substitute-handoff-cypress-"))
  ) {
    await rm(workspace, { recursive: true, force: true });
  }
}
