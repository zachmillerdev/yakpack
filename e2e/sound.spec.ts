// The music when the page is hidden: a computer plays on, a phone goes quiet and carries on when you're back.
import { expect } from "@playwright/test";
import { startDaily, test } from "./helpers";

test("music plays on in a hidden tab on a computer, not on a phone", async ({ page }, { project }) => {
  // Listens to what reaches the speaker.
  await page.addInitScript(() => {
    const listeners: AnalyserNode[] = [];
    const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode) {
      if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) {
        const listener = this.context.createAnalyser();
        connect.call(this, listener);
        listeners.push(listener);
      }
      return connect.call(this, to);
    } as typeof AudioNode.prototype.connect;
    Object.assign(window, {
      loudness: () => {
        const data = new Float32Array(2048);
        let loudest = 0;
        for (const l of listeners) {
          if (l.context.state !== "running") continue;
          l.getFloatTimeDomainData(data);
          for (const v of data) loudest = Math.max(loudest, Math.abs(v));
        }
        return loudest;
      },
    });
  });
  const heard = () => page.evaluate(() => (window as unknown as { loudness: () => number }).loudness() > 0.001);
  const hide = (hidden: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);

  await startDaily(page, "slice");
  await expect.poll(heard, { timeout: 10_000 }).toBe(true);
  await hide(true);
  if (project.name === "phone") await expect.poll(heard).toBe(false);
  // Well past any note that was already on its way.
  await page.waitForTimeout(2500);
  if (project.name === "phone") expect(await heard()).toBe(false);
  else await expect.poll(heard).toBe(true);
  await hide(false);
  await expect.poll(heard).toBe(true);
});
