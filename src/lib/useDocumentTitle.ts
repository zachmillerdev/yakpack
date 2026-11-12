import { useEffect } from "react";

/** The site's default tab icon: the yak. */
const DEFAULT_ICON = "/favicon.svg";

/**
 * Sets the browser tab title, and the tab icon, while the calling page is shown. Games pass their own icon
 * (from public/icons/); every other page gets the yak.
 */
export function useDocumentTitle(title: string, icon: string = DEFAULT_ICON): void {
  useEffect(() => {
    document.title = title;
  }, [title]);

  useEffect(() => {
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.type = "image/svg+xml";
    link.href = icon;
  }, [icon]);
}
