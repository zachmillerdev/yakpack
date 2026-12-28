// The friend icons: someone, with what they are to you beside them.
import type { ReactNode } from "react";

function Person({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6" />
      {children}
    </svg>
  );
}

export const AddFriendIcon = () => (
  <Person>
    <path d="M19 8v6M16 11h6" />
  </Person>
);
export const RequestSentIcon = () => (
  <Person>
    <circle cx="19" cy="9" r="3.6" />
    <path d="M19 7.5v1.7l1 .8" />
  </Person>
);
export const FriendIcon = () => (
  <Person>
    <path d="M15.5 10.5l2.2 2.2 4-4.5" />
  </Person>
);
export const FriendsIcon = () => (
  <Person>
    <path d="M16 5.2a3.2 3.2 0 010 6M18 14.5c2 .8 3.2 2.5 3.5 5" />
  </Person>
);
