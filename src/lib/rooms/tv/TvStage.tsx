// The parts of a game's TV screen (the /tv page) that every game shares: the screen itself, scaled to fill the TV; the
// lobby's two ways to join; and, on the host's phone, the card that says a TV can show the room.
import { useEffect, useState, type ReactNode } from "react";
import QrCode from "../../QrCode";
import ui from "../../ui/ui.module.css";
import tv from "./tv.module.css";

/** A TV screen is laid out at this size, then scaled to fill the TV (see useFit), so it looks the same on any TV. */
export const WIDTH = 960;
export const HEIGHT = 540;

/**
 * The whole TV screen: `children` laid out at WIDTH × HEIGHT, scaled up (or down) to fill the window. `backdrop` is behind them,
 * and fills the window whatever its shape.
 */
export function TvStage({ children, backdrop }: { children: ReactNode; backdrop?: ReactNode }) {
  const zoom = useFit();
  return (
    <div className={tv.stage}>
      {backdrop}
      <div className={tv.canvas} style={{ zoom, width: WIDTH, height: HEIGHT }}>
        {children}
      </div>
    </div>
  );
}

/**
 * In the TV's header: stop showing the room (back to entering a code). The room carries on, and phones go back to
 * showing everything themselves (they follow the room's `screens` count).
 */
export function TvLeave({ onLeave }: { onLeave: () => void }) {
  return (
    <button className={`${ui.btn} ${tv.leave}`} type="button" onClick={onLeave}>
      Leave
    </button>
  );
}

/** Before the room's first update: connecting, or couldn't. */
export function TvConnecting({ code, failed }: { code: string; failed: boolean }) {
  return (
    <div className={tv.stage}>
      <p className={tv.connecting}>{failed ? "Couldn't connect to the room." : `Connecting to room ${code}…`}</p>
    </div>
  );
}

/** How much to scale the WIDTH × HEIGHT screen so it fills the window without spilling over. */
export function useFit(): number {
  const fit = () => Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT);
  const [zoom, setZoom] = useState(fit);
  useEffect(() => {
    const onResize = () => setZoom(fit());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return zoom;
}

/**
 * The lobby's two ways in, side by side: scan the room's invite link (`/game?room=CODE`, which goes straight into the
 * lobby), or go to the game's page and type the code.
 */
/** In the TV's header once a game's started: a small QR code of the invite link, so people can join late. */
export function TvJoinQr({ game, code }: { game: string; code: string }) {
  return <QrCode className={tv.miniQr} text={`${location.origin}/${game}?room=${code}`} label={`QR code to join room ${code}`} />;
}

export function TvJoin({ game, code }: { game: string; code: string }) {
  return (
    <>
      <h2 className={tv.joinTitle}>Join on your phone</h2>
      <div className={tv.ways}>
        <figure className={tv.way}>
          <QrCode className={tv.qr} text={`${location.origin}/${game}?room=${code}`} label={`QR code to join room ${code}`} />
          <figcaption>Scan the QR code</figcaption>
        </figure>
        <p className={tv.or}>or</p>
        <div className={tv.way}>
          <p className={tv.wayText}>
            Go to{" "}
            <strong>
              {location.host}/{game}
            </strong>
            <br />
            and enter
          </p>
          <p className={`${tv.code} ${ui.digits}`}>{code}</p>
        </div>
      </div>
    </>
  );
}
