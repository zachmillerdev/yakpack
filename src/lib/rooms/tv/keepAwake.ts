// Keeps a TV's screen on while it shows a room. Nobody touches the remote during a game, so TVs turn the screen off
// after a while ("press any button to turn the screen back on", on LG's) unless something's playing. Two ways, as TVs
// differ: the browser's screen wake lock, and a tiny silent video playing on a loop (public/tv/awake.*), which TVs
// count as playing.
import { useEffect } from "react";

/** While `on`, keeps the screen awake. */
export function useKeepAwake(on: boolean): void {
  useEffect(() => {
    if (!on) return;
    let lock: WakeLockSentinel | null = null;
    let gone = false;

    const video = document.createElement("video");
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute("aria-hidden", "true");
    // Tiny and all but invisible, but still on the page (a hidden video may not count as playing).
    Object.assign(video.style, {
      position: "fixed",
      right: "0",
      bottom: "0",
      width: "1px",
      height: "1px",
      opacity: "0.01",
      pointerEvents: "none",
    });
    for (const [src, type] of [
      ["/tv/awake.mp4", "video/mp4"],
      ["/tv/awake.webm", "video/webm"],
    ]) {
      const source = document.createElement("source");
      source.src = src;
      source.type = type;
      video.append(source);
    }
    document.body.append(video);

    const wake = () => {
      if (document.visibilityState !== "visible") return;
      // (Neither is allowed everywhere, or every time: it's tried again on the next key or return to the page.)
      video.play()?.catch(() => {});
      if (!lock && navigator.wakeLock) {
        navigator.wakeLock
          .request("screen")
          .then((got) => {
            if (gone) return void got.release();
            lock = got;
            // The browser lets go of it when the page is hidden.
            got.addEventListener("release", () => (lock = null));
          })
          .catch(() => {});
      }
    };
    wake();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("keydown", wake);
    window.addEventListener("pointerdown", wake);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("keydown", wake);
      window.removeEventListener("pointerdown", wake);
      void lock?.release();
      video.pause();
      video.remove();
    };
  }, [on]);
}
