// Pages whose code loads only when they're opened, so the home page doesn't download every game. Once a page's code
// has loaded it shows straight away, without waiting a moment like React's lazy() alone would (tests rely on this,
// after loading them all with preloadPages).
import { lazy, type ComponentType } from "react";

const loaders: (() => Promise<unknown>)[] = [];

export function lazyPage<P extends object>(load: () => Promise<{ default: ComponentType<P> }>): ComponentType<P> {
  let loaded: ComponentType<P> | null = null;
  const remember = () =>
    load().then(
      (m) => {
        loaded = m.default;
        return m;
      },
      (err: unknown) => reloadForNewVersion(err),
    );
  const Lazy = lazy(remember);
  loaders.push(remember);
  return function Page(props: P) {
    const Component = loaded ?? Lazy;
    return <Component {...props} />;
  };
}

const RELOADED_KEY = "yak-reloaded-for-new-version";

/**
 * A page's code didn't load. Most likely the site was deployed since this page was opened, and the old version's files
 * are gone: reload once to get the new version. If it fails again right after a reload, it's something else.
 */
function reloadForNewVersion(err: unknown): never {
  try {
    const last = Number(sessionStorage.getItem(RELOADED_KEY));
    if (!last || Date.now() - last > 10_000) {
      sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
      location.reload();
    }
  } catch {
    // Storage is off: don't risk reloading forever.
  }
  throw err;
}

/** Load every lazy page's code. */
export function preloadPages(): Promise<unknown> {
  return Promise.all(loaders.map((load) => load()));
}
