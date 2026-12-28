// Every page of the site, by address. main.tsx renders it in the browser's router; tests render it in a memory router.
// Each game's pages load only when opened (lazy), so the home page doesn't download every game.
import { Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import YakPack from "./pages/YakPack";
import NotFound from "./pages/NotFound";
import Friends from "./pages/Friends";
import Privacy from "./pages/Privacy";
import ScrollToTop from "./lib/ScrollToTop";
import { GAMES } from "./games";
import { lazyPage } from "./lib/lazyPage";

const BallparkHistory = lazyPage(() => import("./games/ballpark/pages/History"));
const BallparkResults = lazyPage(() => import("./games/ballpark/pages/Results"));
const BallparkDaily = lazyPage(() => import("./games/ballpark/pages/Daily"));
const BallparkPastDailies = lazyPage(() => import("./games/ballpark/pages/PastDailies"));
const SliceHistory = lazyPage(() => import("./games/slice/pages/History"));
const SliceResults = lazyPage(() => import("./games/slice/pages/Results"));
const SliceDaily = lazyPage(() => import("./games/slice/pages/Daily"));
const SliceOldPies = lazyPage(() => import("./games/slice/pages/OldPies"));
const HerNameDaily = lazyPage(() => import("./games/her-name/pages/Daily"));
const HerNamePastRollCalls = lazyPage(() => import("./games/her-name/pages/PastRollCalls"));
const HerNameResults = lazyPage(() => import("./games/her-name/pages/Results"));
const HerNameAll = lazyPage(() => import("./games/her-name/pages/NameThemAll"));
const DibsDaily = lazyPage(() => import("./games/dibs/pages/Daily"));
const DibsPastDailies = lazyPage(() => import("./games/dibs/pages/PastDailies"));
const DibsResults = lazyPage(() => import("./games/dibs/pages/Results"));
const OffsideDaily = lazyPage(() => import("./games/offside/pages/Daily"));
const OffsidePastLineups = lazyPage(() => import("./games/offside/pages/PastLineups"));
const OffsideHistory = lazyPage(() => import("./games/offside/pages/History"));
const OffsideResults = lazyPage(() => import("./games/offside/pages/Results"));
const WildcardDaily = lazyPage(() => import("./games/wildcard/pages/Daily"));
const WildcardPastHands = lazyPage(() => import("./games/wildcard/pages/PastHands"));
const WildcardHistory = lazyPage(() => import("./games/wildcard/pages/History"));
const WildcardResults = lazyPage(() => import("./games/wildcard/pages/Results"));
const WildcardAnswers = lazyPage(() => import("./games/wildcard/pages/Answers"));
const Tv = lazyPage(() => import("./pages/Tv"));

export default function App() {
  return (
    <>
      <ScrollToTop />
      {/* Nothing while a page's code loads: usually a split second. */}
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<YakPack />} />
          <Route path="/friends" element={<Friends />} />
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
          <Route path="/wildcard/daily/:day" element={<WildcardDaily />} />
          <Route path="/wildcard/daily/:day/answers" element={<WildcardAnswers />} />
          <Route path="/wildcard/past-hands" element={<WildcardPastHands />} />
          <Route path="/wildcard/history" element={<WildcardHistory />} />
          <Route path="/wildcard/results/:id" element={<WildcardResults />} />
          {/* The games' old addresses, from when they lived at zachmiller.dev/games/…. */}
          <Route path="/games/*" element={<OldAddress />} />
          <Route path="/games" element={<OldAddress />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
}

/** An old /games/… address: the same page at its new address ("/games/ballpark/history" → "/ballpark/history"). */
function OldAddress() {
  const { pathname, search, hash } = useLocation();
  // One leading slash: "/games//slice" would leave "//slice", which is read as another site, and crashes.
  const path = pathname.replace(/^\/games(?=\/|$)/, "").replace(/^\/+/, "/") || "/";
  return <Navigate replace to={`${path}${search}${hash}`} />;
}
