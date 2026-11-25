// Names for players who join a room without picking one ("Shy Yak"), shared by the rooms (worker/*-room.ts) and the
// lobbies, which highlight Edit on your row while you still have one. No imports: the Worker loads this too.

const ADJECTIVES = ["Shy", "Wee", "Zen", "Sly", "Coy", "Rad", "Odd", "Fab", "Hip", "Big", "Wild", "Bold", "Cozy", "Calm", "Glad", "Lucky"];

/** Every default name, like "Shy Yak": short enough for NAME_MAX_LENGTH (10). */
export const DEFAULT_NAMES = ADJECTIVES.map((a) => `${a} Yak`);

/** A default name nobody in the room has (left or not), picked at random; numbered once they've all gone. */
export function defaultName(taken: string[], random = Math.random): string {
  const used = new Set(taken.map((n) => n.toLowerCase()));
  const free = DEFAULT_NAMES.filter((n) => !used.has(n.toLowerCase()));
  if (free.length) return free[Math.floor(random() * free.length)]!;
  for (let i = 2; ; i++) if (!used.has(`yak ${i}`)) return `Yak ${i}`;
}

/** Whether a name is one of the defaults: its owner hasn't picked their own yet. */
export function isDefaultName(name: string): boolean {
  return DEFAULT_NAMES.some((n) => n.toLowerCase() === name.toLowerCase()) || /^Yak \d+$/i.test(name);
}
