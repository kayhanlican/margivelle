import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app";

const root = createRoot(document.getElementById("reactEntry"));

root.render(
  <StrictMode>
    <App />
  </StrictMode>,
);
