import { useEffect, useState } from "react";

/**
 * Temporary: add ?debug to the address to see where taps land and what the page's scroll state is, for
 * tracking down taps that phones ignore. Shows the last few events in a box at the top of the screen.
 */
export default function TapDebug() {
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    const vv = window.visualViewport;
    const state = () =>
      `y${Math.round(scrollY)} vvTop${Math.round(vv?.offsetTop ?? 0)} vvH${Math.round(vv?.height ?? 0)} inH${innerHeight}`;
    const name = (t: EventTarget | null) => {
      const el = t instanceof Element ? t : null;
      if (!el) return "?";
      const text = (el.textContent ?? "").trim().slice(0, 14);
      return `${el.tagName.toLowerCase()}${text ? `"${text}"` : ""}`;
    };
    const log = (type: string) => (e: Event) => {
      const p = e as PointerEvent;
      const at = "clientY" in p ? ` @${Math.round(p.clientY)}` : "";
      setLines((l) => [...l.slice(-7), `${type} ${name(e.target)}${at} ${state()}`]);
    };
    const events = ["touchstart", "pointerup", "pointercancel", "click"] as const;
    const handlers = events.map((t) => [t, log(t)] as const);
    for (const [t, h] of handlers) window.addEventListener(t, h, { capture: true, passive: true });
    const onVv = () => setLines((l) => [...l.slice(-7), `viewport ${state()}`]);
    vv?.addEventListener("resize", onVv);
    return () => {
      for (const [t, h] of handlers) window.removeEventListener(t, h, { capture: true });
      vv?.removeEventListener("resize", onVv);
    };
  }, []);
  return (
    <pre
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 100,
        margin: 0,
        padding: 6,
        font: "10px/1.3 ui-monospace, monospace",
        whiteSpace: "pre-wrap",
        background: "rgba(0,0,0,0.75)",
        color: "#7f7",
        pointerEvents: "none",
      }}
    >
      {lines.join("\n") || "tap debug on"}
    </pre>
  );
}
