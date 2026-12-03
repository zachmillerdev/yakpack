// lazyPage: a page whose code is gone after a deploy reloads once to get the new version.
import { render, screen } from "@testing-library/react";
import { Component, Suspense, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { lazyPage } from "./lazyPage";

describe("lazyPage", () => {
  it("shows the page once its code loads", async () => {
    const Page = lazyPage(() => Promise.resolve({ default: () => <h1>Loaded</h1> }));
    render(
      <Suspense fallback={null}>
        <Page />
      </Suspense>,
    );
    expect(await screen.findByRole("heading", { name: "Loaded" })).toBeInTheDocument();
  });

  it("reloads once when the code can't be loaded, and not again right after", async () => {
    const reload = vi.fn<() => void>();
    vi.stubGlobal("location", { ...location, reload });
    const failing = () => Promise.reject(new Error("Failed to fetch dynamically imported module"));
    const load = (Page: ReturnType<typeof lazyPage>) =>
      new Promise<void>((done) => {
        render(
          <Suspense fallback={null}>
            <Catch onError={done}>
              <Page />
            </Catch>
          </Suspense>,
        );
      });
    await load(lazyPage(failing));
    expect(reload).toHaveBeenCalledTimes(1);
    await load(lazyPage(failing));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

class Catch extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
