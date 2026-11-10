import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import Landing from "./pages/Landing";
import NotFound from "./pages/NotFound";
import { GAMES } from "./games";
import "./styles/global.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        {GAMES.map(({ slug, Component }) => (
          <Route key={slug} path={`/${slug}`} element={<Component />} />
        ))}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
