import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App";
import { isTvBrowser } from "./lib/tvBrowser";
import { addColourEmoji } from "./lib/tvEmoji";
import "./styles/global.css";

// A TV's browser often draws emoji in black and white: give it colour ones.
if (isTvBrowser()) void addColourEmoji();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
