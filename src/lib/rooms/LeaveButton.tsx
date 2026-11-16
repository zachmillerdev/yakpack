import { useEffect, useState } from "react";

interface Props {
  label: string;
  className?: string;
  title?: string;
  /** Ask first (a second tap within a few seconds), for leaving in the middle of a game. */
  confirm: boolean;
  onLeave: () => void;
}

/** Leave room. Mid-game, the first tap only asks ("Really leave?"), so a stray tap can't drop you out of a game. */
export default function LeaveButton({ label, className, title, confirm, onLeave }: Props) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const t = setTimeout(() => setAsking(false), 3000);
    return () => clearTimeout(t);
  }, [asking]);

  return (
    <button
      className={className}
      type="button"
      title={title}
      onClick={() => {
        if (confirm && !asking) setAsking(true);
        else onLeave();
      }}
    >
      {asking ? "Really leave?" : label}
    </button>
  );
}
