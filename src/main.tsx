import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import Home from "./pages/Home";
import YakPack from "./pages/YakPack";
import NotFound from "./pages/NotFound";
import { GAMES } from "./games";
import "./styles/global.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/games" element={<YakPack />} />
        {GAMES.map(({ slug, Component }) => (
          <Route key={slug} path={`/games/${slug}`} element={<Component />} />
        ))}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
