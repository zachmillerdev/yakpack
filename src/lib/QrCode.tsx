// A QR code, drawn as one SVG path in the text colour on white. The encoder (qrcode-generator) is only downloaded
// when a QR code is shown, so pages without one don't carry it.
import { useEffect, useState } from "react";

/** The white margin around the code, in modules: scanners need about 4. */
const QUIET = 4;

export default function QrCode({ text, label, className }: { text: string; label: string; className?: string }) {
  const [drawn, setDrawn] = useState<{ size: number; path: string } | null>(null);
  useEffect(() => {
    let live = true;
    void import("qrcode-generator")
      .then(({ default: qrcode }) => {
        // Medium error correction: still scans from across a room with a bit of glare.
        const qr = qrcode(0, "M");
        qr.addData(text);
        qr.make();
        const size = qr.getModuleCount();
        let path = "";
        for (let row = 0; row < size; row++) {
          for (let col = 0; col < size; col++) if (qr.isDark(row, col)) path += `M${col} ${row}h1v1h-1z`;
        }
        if (live) setDrawn({ size, path });
      })
      .catch(() => {
        // Couldn't load (offline): the room code is next to it anyway.
      });
    return () => {
      live = false;
    };
  }, [text]);

  const box = (drawn?.size ?? 21) + 2 * QUIET;
  return (
    <svg className={className} role="img" aria-label={label} viewBox={`${-QUIET} ${-QUIET} ${box} ${box}`} shapeRendering="crispEdges">
      <rect x={-QUIET} y={-QUIET} width={box} height={box} fill="#fff" />
      {drawn && <path d={drawn.path} fill="currentColor" />}
    </svg>
  );
}
