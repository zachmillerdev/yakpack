// The /tv page: show a room with friends on a TV (or any big screen) that everyone can see, while phones are the
// controllers. Open it on the TV and enter the room's code. Slice and Dibs rooms: each game makes its own codes, so the
// code is tried as a Slice room first, then as a Dibs room.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { CODE_PATTERN } from "../games/slice/protocol";
import { SliceShell } from "../games/slice/Slice";
import SliceTv from "../games/slice/components/Tv";
import DibsTv from "../games/dibs/components/Tv";
import ui from "../games/ballpark/components/ui.module.css";
import styles from "../games/slice/components/Slice.module.css";
import sliceStyles from "../games/slice/Slice.module.css";
import dibsStyles from "../games/dibs/Dibs.module.css";

type View = { kind: "form"; error?: string } | { kind: "show"; code: string; game: "slice" | "dibs" };

export default function Tv() {
  useDocumentTitle("TV · Yak Pack", "/icons/slice.svg");
  const [params, setParams] = useSearchParams();
  // The code is kept in the address (?room=), so a reload offers the same room again. It always waits for a tap on
  // Show, as the TV can only play sound after one.
  const [code, setCode] = useState(() => (params.get("room") ?? "").toUpperCase());
  const [view, setView] = useState<View>({ kind: "form" });

  const show = (e: FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!CODE_PATTERN.test(c)) {
      setView({ kind: "form", error: "Room codes are 4 letters, like KQTR." });
      return;
    }
    setParams({ room: c }, { replace: true });
    setView({ kind: "show", code: c, game: "slice" });
  };

  const exit = useCallback((reason?: "no_room" | "kicked") => {
    setView((v) =>
      // Not a Slice room: maybe a Dibs one.
      v.kind === "show" && v.game === "slice" && reason === "no_room"
        ? { ...v, game: "dibs" }
        : {
            kind: "form",
            error:
              reason === "kicked" ? "The host disconnected this TV." : reason === "no_room" ? "There's no room with that code." : undefined,
          },
    );
  }, []);
  // Turned away: the code's no good any more, so a reload doesn't offer it again.
  const turnedAway = view.kind === "form" && !!view.error;
  useEffect(() => {
    if (turnedAway) setParams({}, { replace: true });
  }, [turnedAway, setParams]);

  if (view.kind === "show") {
    return view.game === "slice" ? (
      <div className={sliceStyles.page}>
        <SliceTv key={view.code} code={view.code} onExit={exit} />
      </div>
    ) : (
      <div className={dibsStyles.page}>
        <DibsTv key={view.code} code={view.code} onExit={exit} />
      </div>
    );
  }

  return (
    <SliceShell>
      <section className={ui.panel}>
        <h2 className={`${ui.panelTitle} ${styles.plainTitle}`}>Show a room on this TV</h2>
        <p className={ui.muted}>
          Make a Slice or Dibs room on your phone, then enter its code here. Everyone plays on their phones and watches here.
        </p>
        <form className={styles.join} onSubmit={show}>
          <div className={styles.joinField}>
            <label className={`${ui.label} ${styles.plainLabel}`} htmlFor="tv-code">
              Room code
            </label>
            <input
              id="tv-code"
              className={`${ui.input} ${ui.code} ${styles.full}`}
              maxLength={4}
              autoComplete="off"
              autoCapitalize="characters"
              autoFocus
              placeholder="ABCD"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                setView({ kind: "form" });
              }}
            />
          </div>
          <button className={`${ui.btn} ${ui.primary}`} type="submit">
            Show
          </button>
        </form>
        {view.error && (
          <p className={`${ui.error} ${styles.homeError}`} role="alert">
            {view.error}
          </p>
        )}
      </section>
    </SliceShell>
  );
}
