import { defineConfig } from "cypress";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execute = promisify(execFile);
const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

export default defineConfig({
  video: true,
  screenshotOnRunFailure: true,
  retries: 0,
  viewportWidth: 1366,
  viewportHeight: 900,
  defaultCommandTimeout: 6000,
  requestTimeout: 10000,
  responseTimeout: 15000,
  allowCypressEnv: false,
  e2e: {
    testIsolation: true,
    supportFile: "tests/cypress/support/e2e.js",
    specPattern: "tests/cypress/e2e/**/*.cy.js",
    async setupNodeEvents(on, config) {
      const workspace = process.env.HANDOFF_CYPRESS_WORKSPACE;
      const artifacts = process.env.HANDOFF_CYPRESS_ARTIFACTS;
      const python = process.env.HANDOFF_CYPRESS_PYTHON;
      if (!workspace || !artifacts || !python) {
        throw new Error(
          "Use node tests/cypress/run.mjs to provision the isolated server",
        );
      }
      const marker = JSON.parse(
        await readFile(path.join(workspace, ".cypress-workspace.json"), "utf8"),
      );
      if (marker.project !== root)
        throw new Error("Workspace marker does not match project");
      const ready = JSON.parse(
        await readFile(path.join(workspace, "ready.json"), "utf8"),
      );
      config.baseUrl = ready.baseUrl;
      config.screenshotsFolder = path.join(artifacts, "screenshots");
      config.videosFolder = path.join(artifacts, "videos");
      config.downloadsFolder = path.join(artifacts, "downloads");
      on("task", {
        async "db:reset"() {
          const { stdout } = await execute(python, [
            path.join(root, "tests/cypress/database.py"),
            "reset",
            workspace,
          ]);
          return JSON.parse(stdout);
        },
        async "db:snapshot"() {
          const { stdout } = await execute(python, [
            path.join(root, "tests/cypress/database.py"),
            "snapshot",
            workspace,
          ]);
          return JSON.parse(stdout);
        },
      });
      return config;
    },
  },
});
