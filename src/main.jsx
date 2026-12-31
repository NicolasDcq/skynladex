import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { startSync } from "./lib/sync.js";
import "@fontsource-variable/onest";
import "./index.css";
import "./energies.css";
import "./phone.css";

startSync();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
