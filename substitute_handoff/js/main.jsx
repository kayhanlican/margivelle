import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app";

// Create a root
const root = createRoot(document.getElementById("reactEntry"));

// Insert the Models component into the DOM.  Only call root.render() once.
root.render(
  <StrictMode>
    <App />
  </StrictMode>,
);
