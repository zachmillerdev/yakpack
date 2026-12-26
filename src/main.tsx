import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App";
import { reportErrors } from "./lib/errors";
import "./styles/fonts.css";
import "./styles/global.css";

if (import.meta.env.PROD) reportErrors();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
