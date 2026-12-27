import { useCallback, useState } from "react";
import type { Rejected } from "./disputes";

/** This round's guesses that didn't count, for its end (ui/Disputes.tsx). `round` is anything that changes with the round. */
export function useRejected(round: string): [Rejected[], (guess: string, categoryId: string | null) => void] {
  const [kept, setKept] = useState<{ round: string; guesses: Rejected[] }>({ round, guesses: [] });
  const add = useCallback(
    (guess: string, categoryId: string | null) =>
      setKept((k) => ({ round, guesses: [...(k.round === round ? k.guesses : []), { guess, categoryId }] })),
    [round],
  );
  return [kept.round === round ? kept.guesses : [], add];
}
