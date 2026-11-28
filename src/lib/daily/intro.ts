// Whether you've seen a game's daily How it works, remembered in this browser so it shows only before your first daily.

const introKey = (slug: string) => `${slug}:daily-intro-seen`;

export function introSeen(slug: string): boolean {
  try {
    return localStorage.getItem(introKey(slug)) === "1";
  } catch {
    return false;
  }
}

export function rememberIntro(slug: string): void {
  try {
    localStorage.setItem(introKey(slug), "1");
  } catch {
    // Private mode and the like: it just shows again next time.
  }
}
