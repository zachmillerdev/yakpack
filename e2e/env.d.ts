// Node's types aren't installed (the app runs in browsers); Playwright's config reads only this from Node.
declare const process: { env: Record<string, string | undefined> };
