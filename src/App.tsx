// Every page of the site, by address. main.tsx renders it in the browser's router; tests render it in a memory router.
import { Navigate, Route, Routes, useLocation } from "react-router";
import YakPack from "./pages/YakPack";
import BallparkHistory from "./games/ballpark/pages/History";
import BallparkResults from "./games/ballpark/pages/Results";
import BallparkDaily from "./games/ballpark/pages/Daily";
import BallparkPastDailies from "./games/ballpark/pages/PastDailies";
import SliceHistory from "./games/slice/pages/History";
import SliceResults from "./games/slice/pages/Results";
import SliceDaily from "./games/slice/pages/Daily";
import SliceOldPies from "./games/slice/pages/OldPies";
import HerNameDaily from "./games/her-name/pages/Daily";
import HerNamePastRollCalls from "./games/her-name/pages/PastRollCalls";
import HerNameResults from "./games/her-name/pages/Results";
import HerNameAll from "./games/her-name/pages/NameThemAll";
import DibsDaily from "./games/dibs/pages/Daily";
import DibsPastDailies from "./games/dibs/pages/PastDailies";
import DibsResults from "./games/dibs/pages/Results";
import OffsideDaily from "./games/offside/pages/Daily";
import OffsidePastLineups from "./games/offside/pages/PastLineups";
import OffsideHistory from "./games/offside/pages/History";
import OffsideResults from "./games/offside/pages/Results";
import NotFound from "./pages/NotFound";
import Privacy from "./pages/Privacy";
import Tv from "./pages/Tv";
import ScrollToTop from "./lib/ScrollToTop";
import { GAMES } from "./games";

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<YakPack />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/tv" element={<Tv />} />
        {GAMES.map(({ slug, Component }) => (
          <Route key={slug} path={`/${slug}`} element={<Component />} />
        ))}
        <Route path="/ballpark/history" element={<BallparkHistory />} />
        <Route path="/ballpark/results/:id" element={<BallparkResults />} />
        <Route path="/ballpark/daily/:day" element={<BallparkDaily />} />
        <Route path="/ballpark/past-lineups" element={<BallparkPastDailies />} />
        <Route path="/slice/history" element={<SliceHistory />} />
        <Route path="/slice/results/:id" element={<SliceResults />} />
        <Route path="/slice/daily/:day" element={<SliceDaily />} />
        <Route path="/slice/old-pies" element={<SliceOldPies />} />
        <Route path="/her-name/daily/:day" element={<HerNameDaily />} />
        <Route path="/her-name/past-roll-calls" element={<HerNamePastRollCalls />} />
        <Route path="/her-name/results/:id" element={<HerNameResults />} />
        <Route path="/her-name/all" element={<HerNameAll />} />
        <Route path="/dibs/daily/:day" element={<DibsDaily />} />
        <Route path="/dibs/past-dailies" element={<DibsPastDailies />} />
        <Route path="/dibs/results/:id" element={<DibsResults />} />
        <Route path="/offside/daily/:day" element={<OffsideDaily />} />
        <Route path="/offside/past-lineups" element={<OffsidePastLineups />} />
        {/* (Its old address, from before Offside's dailies were lineups.) */}
        <Route path="/offside/past-dailies" element={<Navigate replace to="/offside/past-lineups" />} />
        <Route path="/offside/history" element={<OffsideHistory />} />
        <Route path="/offside/results/:id" element={<OffsideResults />} />
        {/* The games' old addresses, from when they lived at zachmiller.dev/games/…. */}
        <Route path="/games/*" element={<OldAddress />} />
        <Route path="/games" element={<OldAddress />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}

/** An old /games/… address: the same page at its new address ("/games/ballpark/history" → "/ballpark/history"). */
function OldAddress() {
  const { pathname, search, hash } = useLocation();
  return <Navigate replace to={`${pathname.replace(/^\/games(?=\/|$)/, "") || "/"}${search}${hash}`} />;
}
