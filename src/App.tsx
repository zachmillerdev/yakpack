// Every page of the site, by address. main.tsx renders it in the browser's router; tests render it in a memory router.
// On yakpack.fun the games are at the top level (/ballpark); on zachmiller.dev, / is the homepage (see src/lib/site.ts).
import { Navigate, Route, Routes, useLocation } from "react-router";
import { gamesPath, isHomeSite } from "./lib/site";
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

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={isHomeSite(window.location.hostname) ? <Home /> : <YakPack />} />
        {GAMES.map(({ slug, Component }) => (
          <Route key={slug} path={`/${slug}`} element={<Component />} />
        ))}
        <Route path="/ballpark/history" element={<BallparkHistory />} />
        <Route path="/ballpark/results/:id" element={<BallparkResults />} />
        <Route path="/ballpark/daily/:day" element={<BallparkDaily />} />
        <Route path="/ballpark/past-dailies" element={<BallparkPastDailies />} />
        <Route path="/slice/history" element={<SliceHistory />} />
        <Route path="/slice/results/:id" element={<SliceResults />} />
        <Route path="/slice/daily/:day" element={<SliceDaily />} />
        <Route path="/slice/old-pies" element={<SliceOldPies />} />
        {/* The old addresses (the Worker redirects them; this covers the app on its own, as in `npm run dev`). */}
        <Route path="/games/*" element={<OldAddress />} />
        <Route path="/games" element={<OldAddress />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}

/** An old /games/… address: the same page at its new address. */
function OldAddress() {
  const { pathname, search, hash } = useLocation();
  return <Navigate replace to={`${gamesPath(pathname)}${search}${hash}`} />;
}
