// What a browser remembers about rooms (tickets.ts): the ticket that gets you your seat back, and the room you left.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetLeftRoom, loadLeftRoom, loadName, rememberLeftRoom, saveName, ticketStore } from "./tickets";

const stored = new Map<string, string>();
beforeEach(() => {
  stored.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const ticket = (token: string) => ({ name: "Ann", token });

describe("tickets", () => {
  it("gives back each room's own ticket, until it's forgotten", () => {
    const store = ticketStore("a:rooms");
    store.save("AAAA", ticket("1"));
    store.save("BBBB", ticket("2"));
    expect(store.load("AAAA")).toEqual(ticket("1"));
    expect(ticketStore("b:rooms").load("AAAA")).toBeNull();
    store.forget("AAAA");
    expect(store.load("AAAA")).toBeNull();
    expect(store.load("BBBB")).toEqual(ticket("2"));
  });

  it("keeps the eight latest rooms", () => {
    const store = ticketStore("a:rooms");
    const codes = ["AAAA", "BBBB", "CCCC", "DDDD", "EEEE", "FFFF", "GGGG", "HHHH", "IIII"];
    for (const code of codes) store.save(code, ticket(code));
    expect(codes.filter((code) => store.load(code))).toEqual(codes.slice(1));
  });

  it("carries on when storage is blocked or holds junk", () => {
    const store = ticketStore("a:rooms");
    stored.set("a:rooms", "{not json");
    expect(store.load("AAAA")).toBeNull();
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(() => store.save("AAAA", ticket("1"))).not.toThrow();
    expect(store.load("AAAA")).toBeNull();
    expect(loadName()).toBe("");
  });
});

describe("the room you left", () => {
  it("is remembered for 30 minutes", () => {
    vi.useFakeTimers();
    rememberLeftRoom("a:left", "AAAA");
    vi.advanceTimersByTime(29 * 60 * 1000);
    expect(loadLeftRoom("a:left")).toBe("AAAA");
    vi.advanceTimersByTime(60 * 1000);
    expect(loadLeftRoom("a:left")).toBe("");
  });

  it("can be forgotten sooner", () => {
    rememberLeftRoom("a:left", "AAAA");
    forgetLeftRoom("a:left");
    expect(loadLeftRoom("a:left")).toBe("");
  });
});

it("cuts a longer name saved before to the 8 characters allowed now", () => {
  saveName("Bartholomew");
  expect(loadName()).toBe("Bartholo");
});
