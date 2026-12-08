/**
 * `name` cut short to what `fits`, with whole words cut from the middle: the first word or two, " … ", then as much of
 * the end as fits (the end is what tells "Pirates of the Caribbean: …" films apart). The end doesn't start on a
 * small word ("… of the Black Pearl") unless nothing else fits.
 */
export function middleCut(name: string, fits: (text: string) => boolean): string {
  if (fits(name)) return name;
  const words = name.split(" ");
  const join = (head: number, tail: number) =>
    `${words
      .slice(0, head)
      .join(" ")
      .replace(/[:,;]$/, "")} … ${words.slice(words.length - tail).join(" ")}`;
  let fallback = "";
  for (let tail = words.length - 2; tail >= 1; tail--) {
    // The most head words that fit with this many tail words.
    let head = 0;
    while (head + 1 + tail < words.length && fits(join(head + 1, tail))) head++;
    if (!head) continue;
    // Not "Pirates of … Black Pearl".
    while (head > 1 && SMALL_WORDS.has(words[head - 1].toLowerCase())) head--;
    if (!SMALL_WORDS.has(words[words.length - tail].toLowerCase())) return join(head, tail);
    fallback ||= join(head, tail);
  }
  return fallback || (words.length > 2 ? join(1, 1) : name);
}

const SMALL_WORDS = new Set(["a", "an", "and", "at", "for", "in", "of", "on", "or", "the", "to", "with"]);
