import { useEffect, useState } from "react";
import type { MyGame } from "../../../lib/apiTypes";
import { ensureSession } from "../../../lib/session";

/** This browser's finished games of one kind ("ballpark" or "slice"), newest first. `games` is null while loading. */
export function useMyGames(gameType = "ballpark"): { games: MyGame[] | null; failed: boolean } {
  const [games, setGames] = useState<MyGame[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    ensureSession()
      .then(() => fetch(`/api/me/games?type=${encodeURIComponent(gameType)}`))
      .then((res) => (res.ok ? (res.json() as Promise<MyGame[]>) : Promise.reject(new Error(String(res.status)))))
      .then((list) => !cancelled && setGames(list.filter((g) => g.gameType === gameType)))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [gameType]);

  return { games, failed };
}
