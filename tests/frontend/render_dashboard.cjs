// Render actual dashboard components; do not replace their implementation.
// Effects and click handlers do not execute in server-side rendering.
const fs = require("node:fs");
const path = require("node:path");
const { transformSync } = require("@babel/core");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { MemoryRouter } = require("react-router-dom");

const pages = new Set([
  "TeacherDashboard",
  "SubstituteDashboard",
  "AdminDashboard",
]);
const page = process.argv[2];
if (!pages.has(page)) throw new Error(`Unsupported fixture page: ${page}`);

require.extensions[".jsx"] = (module, filename) => {
  const result = transformSync(fs.readFileSync(filename, "utf8"), {
    filename,
    babelrc: false,
    configFile: false,
    presets: [["@babel/preset-react", { runtime: "automatic" }]],
    plugins: ["@babel/plugin-transform-modules-commonjs"],
  });
  module._compile(result.code, filename);
};

const Component = require(
  path.resolve(__dirname, "../../substitute_handoff/js/pages", `${page}.jsx`),
).default;
const user = {
  fullname: "Fixture User",
  email: "fixture@example.com",
  school_name: "Fixture School",
};
process.stdout.write(
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(Component, { user }),
    ),
  ),
);
