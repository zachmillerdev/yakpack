// A stand-in for the browser's Web Audio engine, for testing sound effects: every node it makes is recorded, and
// every node and parameter accepts what the real ones do (and does nothing).

class FakeParam {
  value = 0;
  /** The last value it was asked to move toward (setTargetAtTime). */
  target: number | null = null;
  setValueAtTime = () => this;
  linearRampToValueAtTime = () => this;
  exponentialRampToValueAtTime = () => this;
  setTargetAtTime = (value: number) => {
    this.target = value;
    return this;
  };
  cancelScheduledValues = () => this;
  setValueCurveAtTime = () => this;
}

const METHODS = new Set(["connect", "disconnect", "start", "stop", "addEventListener", "removeEventListener"]);

/** A node with whatever parameters the code asks for. */
function fakeNode(kind: string): Record<string, unknown> {
  const fields: Record<string, unknown> = { kind, buffer: null, type: "", onended: null };
  return new Proxy(fields, {
    get(target, key: string) {
      if (key === "connect") return (next: unknown) => next;
      if (METHODS.has(key)) return () => {};
      if (!(key in target)) target[key] = new FakeParam();
      return target[key];
    },
  });
}

class FakeBuffer {
  private channels: Float32Array[];
  constructor(
    public numberOfChannels: number,
    public length: number,
    public sampleRate: number,
  ) {
    this.channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }
  getChannelData(i: number): Float32Array {
    return this.channels[i];
  }
}

export class FakeAudioContext {
  /** Every node made, by kind ("Gain", "Oscillator"…), across every context. */
  static made: string[] = [];
  /** The nodes themselves, in the same order as `made` (apart from buffers). */
  static nodes: Record<string, unknown>[] = [];
  /** Every context made. */
  static instances: FakeAudioContext[] = [];
  state: "running" | "suspended" = "running";
  currentTime = 0;
  sampleRate = 44_100;
  destination = fakeNode("destination");
  resumed = 0;

  constructor() {
    FakeAudioContext.instances.push(this);
    return new Proxy(this, {
      get(target, key: string | symbol, receiver) {
        if (typeof key === "string" && key.startsWith("create") && !(key in target)) {
          return () => {
            const kind = key.slice(6);
            FakeAudioContext.made.push(kind);
            const node = fakeNode(kind);
            FakeAudioContext.nodes.push(node);
            return node;
          };
        }
        return Reflect.get(target, key, receiver);
      },
    });
  }

  createBuffer(channels: number, length: number, rate: number): FakeBuffer {
    FakeAudioContext.made.push("Buffer");
    return new FakeBuffer(channels, Math.max(1, Math.floor(length)), rate);
  }

  /** Any file "decodes" to 40 seconds of silence. */
  decodeAudioData(): Promise<FakeBuffer> {
    return Promise.resolve(Object.assign(new FakeBuffer(2, 40 * 44_100, 44_100), { duration: 40 }));
  }

  resume(): Promise<void> {
    this.resumed += 1;
    this.state = "running";
    return Promise.resolve();
  }
}

/**
 * A stand-in for the browser's OfflineAudioContext, which records sounds ahead of time: it takes the same nodes (counted
 * in `made` here, not FakeAudioContext's), and "records" a sound with a little noise at the start and silence after.
 */
export class FakeOfflineAudioContext {
  static made: string[] = [];
  static recordings = 0;
  destination = fakeNode("destination");
  currentTime = 0;
  constructor(
    public numberOfChannels: number,
    public length: number,
    public sampleRate: number,
  ) {
    return new Proxy(this, {
      get(target, key: string | symbol, receiver) {
        if (typeof key === "string" && key.startsWith("create") && !(key in target)) {
          return () => {
            const kind = key.slice(6);
            FakeOfflineAudioContext.made.push(kind);
            return fakeNode(kind);
          };
        }
        return Reflect.get(target, key, receiver);
      },
    });
  }

  createBuffer(channels: number, length: number, rate: number): FakeBuffer {
    return new FakeBuffer(channels, Math.max(1, Math.floor(length)), rate);
  }

  startRendering(): Promise<FakeBuffer> {
    FakeOfflineAudioContext.recordings += 1;
    const sound = new FakeBuffer(this.numberOfChannels, this.length, this.sampleRate);
    sound.getChannelData(0).fill(0.5, 0, Math.min(this.length, 100));
    return Promise.resolve(Object.assign(sound, { duration: this.length / this.sampleRate }));
  }
}
