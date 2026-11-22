// The /tv page: show a room with friends on a TV (or any big screen) that everyone can see, while phones are the
// controllers. Open it on the TV and enter the room's code. Only Slice rooms so far.
import { useCallback, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { CODE_PATTERN } from "../games/slice/protocol";
import { SliceShell } from "../games/slice/Slice";
import SliceTv from "../games/slice/components/Tv";
import ui from "../games/ballpark/components/ui.module.css";
import styles from "../games/slice/components/Slice.module.css";
import sliceStyles from "../games/slice/Slice.module.css";

export default function Tv() {
  useDocumentTitle("TV · Yak Pack", "/icons/slice.svg");
  const [params, setParams] = useSearchParams();
  // The code is kept in the address (?room=), so a reload offers the same room again. It always waits for a tap on
  // Show, as the TV can only play sound after one.
  const [code, setCode] = useState(() => (params.get("room") ?? "").toUpperCase());
  const [showing, setShowing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const show = (e: FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!CODE_PATTERN.test(c)) {
      setError("Room codes are 4 letters, like KQTR.");
      return;
    }
    setParams({ room: c }, { replace: true });
    setShowing(c);
  };

  const exit = useCallback(
    (message?: string) => {
      setShowing(null);
      setError(message ?? null);
      if (message) setParams({}, { replace: true });
    },
    [setParams],
  );

  if (showing) {
    return (
      <div className={sliceStyles.page}>
        <SliceTv key={showing} code={showing} onExit={exit} />
      </div>
    );
  }

  return (
    <SliceShell>
      <section className={ui.panel}>
        <h2 className={`${ui.panelTitle} ${styles.plainTitle}`}>Show a room on this TV</h2>
        <p className={ui.muted}>
          Make a Slice room on your phone, then enter its code here. Everyone plays on their phones and watches here.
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
                setError(null);
              }}
            />
          </div>
          <button className={`${ui.btn} ${ui.primary}`} type="submit">
            Show
          </button>
        </form>
        {error && (
          <p className={`${ui.error} ${styles.homeError}`} role="alert">
            {error}
          </p>
        )}
      </section>
    </SliceShell>
  );
}
