import { useEffect, useState } from "react";
import type { MyGame } from "../../../lib/apiTypes";
import { ensureSession } from "../../../lib/session";

/** This browser's finished Ballpark games, newest first. `games` is null while loading. */
export function useMyGames(): { games: MyGame[] | null; failed: boolean } {
  const [games, setGames] = useState<MyGame[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    ensureSession()
      .then(() => fetch("/api/me/games"))
      .then((res) => (res.ok ? (res.json() as Promise<MyGame[]>) : Promise.reject(new Error(String(res.status)))))
      .then((list) => !cancelled && setGames(list.filter((g) => g.gameType === "ballpark")))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  return { games, failed };
}
