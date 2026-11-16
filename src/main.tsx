import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import Home from "./pages/Home";
import YakPack from "./pages/YakPack";
import BallparkHistory from "./games/ballpark/pages/History";
import BallparkResults from "./games/ballpark/pages/Results";
import BallparkDaily from "./games/ballpark/pages/Daily";
import BallparkPastDailies from "./games/ballpark/pages/PastDailies";
import SliceHistory from "./games/slice/pages/History";
import SliceResults from "./games/slice/pages/Results";
import SliceDaily from "./games/slice/pages/Daily";
import SliceOldPies from "./games/slice/pages/OldPies";
import NotFound from "./pages/NotFound";
import ScrollToTop from "./lib/ScrollToTop";
import { GAMES } from "./games";
import "./styles/global.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/games" element={<YakPack />} />
        {GAMES.map(({ slug, Component }) => (
          <Route key={slug} path={`/games/${slug}`} element={<Component />} />
        ))}
        <Route path="/games/ballpark/history" element={<BallparkHistory />} />
        <Route path="/games/ballpark/results/:id" element={<BallparkResults />} />
        <Route path="/games/ballpark/daily/:day" element={<BallparkDaily />} />
        <Route path="/games/ballpark/past-dailies" element={<BallparkPastDailies />} />
        <Route path="/games/slice/history" element={<SliceHistory />} />
        <Route path="/games/slice/results/:id" element={<SliceResults />} />
        <Route path="/games/slice/daily/:day" element={<SliceDaily />} />
        <Route path="/games/slice/old-pies" element={<SliceOldPies />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
