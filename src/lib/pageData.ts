// Data the Worker puts into a page's HTML (worker/previews.ts, servePage), so the page can show it straight away
// instead of asking for it once the app has loaded. The home page gets today's dailies this way.

import { PAGE_DATA_ID } from "./pageDataId";

let data: unknown = null;
let read = false;

/** The data the site's first page came with, if it's still current (see usedPageData). */
export function pageData<T>(): T | null {
  if (!read) {
    read = true;
    const el = typeof document === "undefined" ? null : document.getElementById(PAGE_DATA_ID);
    try {
      data = el ? JSON.parse(el.textContent ?? "") : null;
    } catch {
      data = null;
    }
    el?.remove();
  }
  return data as T | null;
}

/**
 * Once the page has shown it: a later visit within the app (back from playing a daily, say) asks the server again
 * instead of showing what was true when the site first loaded.
 */
export function usedPageData(): void {
  read = true;
  data = null;
}
