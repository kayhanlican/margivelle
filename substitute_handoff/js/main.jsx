import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app";
import { watchSystemPreferences } from "./preferences.js";

watchSystemPreferences();

const root = createRoot(document.getElementById("reactEntry"));

root.render(
  <StrictMode>
    <App />
  </StrictMode>,
);
