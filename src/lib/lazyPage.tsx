// Pages whose code loads only when they're opened, so the home page doesn't download every game. Once a page's code
// has loaded it shows straight away, without waiting a moment like React's lazy() alone would (tests rely on this,
// after loading them all with preloadPages).
import { lazy, type ComponentType } from "react";
import { reloadForNewVersion } from "./reload";

const loaders: (() => Promise<unknown>)[] = [];

export function lazyPage<P extends object>(load: () => Promise<{ default: ComponentType<P> }>): ComponentType<P> {
  let loaded: ComponentType<P> | null = null;
  const remember = () =>
    load().then(
      (m) => {
        loaded = m.default;
        return m;
      },
      (err: unknown) => codeMissing(err),
    );
  const Lazy = lazy(remember);
  loaders.push(remember);
  return function Page(props: P) {
    const Component = loaded ?? Lazy;
    return <Component {...props} />;
  };
}

/**
 * A page's code didn't load. Most likely the site was deployed since this page was opened, and the old version's files
 * are gone: reload once to get the new version (never resolving meanwhile, so it isn't reported as a crash). If it fails
 * again right after a reload, it's something else.
 */
function codeMissing(err: unknown): Promise<never> {
  if (reloadForNewVersion()) return new Promise(() => {});
  throw err;
}

/** Load every lazy page's code. */
export function preloadPages(): Promise<unknown> {
  return Promise.all(loaders.map((load) => load()));
}
