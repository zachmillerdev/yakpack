// Betcha rooms (betcha-room.ts): face-offs of bidding, betting, naming them and judging.
import { runDurableObjectAlarm } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import type { RoomView } from "../src/games/betcha/protocol";
import { BET_POINTS, MAX_PLAYERS } from "../src/games/betcha/settings";
import { getCategory } from "../src/games/betcha/categories";
import { connect } from "./test/helpers";
import { createRoom, editRoom, join as joinRoom, refused, roomStub, type Player } from "./test/rooms";

type P = Player<RoomView>;
interface State {
  phase: string;
  categories: string[];
  index: number;
  faceoff: { deadline: number | null; startsAt: number | null; category: string } | null;
}

const join = (code: string, name: string) => joinRoom<RoomView>("betcha", code, name);

async function lobby(...names: string[]): Promise<{ code: string; players: P[] }> {
  const code = await createRoom("betcha");
  const players: P[] = [];
  for (const name of names) players.push(await join(code, name));
  await players[0].state((r) => r.players.length === names.length);
  return { code, players };
}

/** Run the room's clock past the current step's deadline. */
async function timeUp(code: string): Promise<void> {
  await editRoom<State>("betcha", code, (r) => {
    if (r.faceoff) r.faceoff.deadline = Date.now() - 1;
  });
  await runDurableObjectAlarm(roomStub("betcha", code));
}

/** Start the game with `category` for every face-off, and get through the intro to the bidding. */
async function started(code: string, host: P, category = "countries-b"): Promise<RoomView> {
  host.send({ type: "start" });
  await host.state((r) => r.phase === "intro");
  await editRoom<State>("betcha", code, (r) => {
    r.categories = r.categories.map(() => category);
    r.faceoff!.category = category;
  });
  await timeUp(code);
  return host.state((r) => r.phase === "bidding");
}

/** Skip the 3-2-1, so answers count now. */
const go = (code: string) =>
  editRoom<State>("betcha", code, (r) => {
    r.faceoff!.startsAt = Date.now() - 1;
  });

const who = (view: RoomView, id: string) => view.players.find((p) => p.id === id)!;

describe("Betcha rooms", () => {
  it("lets only the host change settings, and needs 2 players to start", async () => {
    const { code, players } = await lobby("Ann");
    players[0].send({ type: "settings", settings: { rounds: 4 as 1, minutes: 2 } });
    players[0].send({ type: "settings", settings: { rounds: 2, minutes: 3 } });
    expect((await players[0].state((r) => r.settings.rounds === 2)).settings).toEqual({ rounds: 2, minutes: 3 });
    // Alone: Start does nothing.
    players[0].send({ type: "start" });
    const bob = await join(code, "Bob");
    bob.send({ type: "settings", settings: { rounds: 1, minutes: 1 } });
    let view = await players[0].state((r) => r.players.length === 2);
    expect(view.phase).toBe("lobby");
    expect(view.settings).toEqual({ rounds: 2, minutes: 3 });
    players[0].send({ type: "start" });
    view = await players[0].state((r) => r.phase === "intro");
    // Two rounds of one face-off, with the other player bidding first in the second.
    expect(view.schedule).toEqual([
      { a: players[0].id, b: bob.id },
      { a: bob.id, b: players[0].id },
    ]);
    expect(view.faceoff).toMatchObject({ index: 0, count: 2, a: players[0].id, turn: players[0].id, bid: null });
  });

  it("keeps both of two quick setting changes: each sends only what changed", async () => {
    const { players } = await lobby("Ann");
    players[0].send({ type: "settings", settings: { rounds: 2 } });
    players[0].send({ type: "settings", settings: { minutes: 3 } });
    expect((await players[0].state((r) => r.settings.minutes === 3)).settings).toEqual({ rounds: 2, minutes: 3 });
  });

  it("holds 4 players at most, and nobody new once a game's started", async () => {
    const { code, players } = await lobby("Ann", "Bob", "Cy", "Dee");
    expect(MAX_PLAYERS).toBe(4);
    expect(await refused("betcha", code, "Eve")).toBe("room_full");
    players[3].send({ type: "leave" });
    await players[0].state((r) => r.players.length === 3);
    players[0].send({ type: "start" });
    await players[0].state((r) => r.phase === "intro");
    expect(await refused("betcha", code, "Eve")).toBe("game_in_progress");
    // Coming back as yourself is fine.
    const again = await joinRoom<RoomView>("betcha", code, "Bob", { token: players[1].token });
    expect(again.id).toBe(players[1].id);
  });

  it("takes turns bidding, higher each time, until someone says Prove it", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    let view = await started(code, ann);
    expect(view.faceoff).toMatchObject({ category: { title: "Countries starting with B", total: 17 }, maxBid: 17 });
    // Not Bob's turn; Ann can't Prove it with no bid; bids must go up, and no higher than the list.
    bob.send({ type: "bid", n: 3 });
    ann.send({ type: "prove" });
    ann.send({ type: "bid", n: 0 });
    ann.send({ type: "bid", n: 5 });
    view = await bob.state((r) => r.faceoff?.bid?.n === 5);
    expect(view.faceoff).toMatchObject({ bid: { by: ann.id, n: 5 }, turn: bob.id });
    bob.send({ type: "bid", n: 5 });
    bob.send({ type: "bid", n: 18 });
    bob.send({ type: "bid", n: 7 });
    view = await ann.state((r) => r.faceoff?.bid?.n === 7);
    expect(view.faceoff!.turn).toBe(ann.id);
    ann.send({ type: "prove" });
    // Nobody's sitting out to bet: straight to the 3-2-1.
    view = await ann.state((r) => r.phase === "naming");
    expect(view.faceoff).toMatchObject({ namer: bob.id, caller: ann.id });
    expect(view.faceoff!.startsAt).toBeGreaterThan(Date.now());
    expect(view.faceoff!.deadline).toBe(view.faceoff!.startsAt! + 60_000);
  });

  it("bids 1 for a first bidder who runs out of time, and says Prove it for one who runs out later", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    await started(code, ann);
    await timeUp(code);
    let view = await bob.state((r) => !!r.faceoff?.bid);
    expect(view.faceoff).toMatchObject({ bid: { by: ann.id, n: 1 }, turn: bob.id });
    await timeUp(code);
    view = await bob.state((r) => r.phase === "naming");
    expect(view.faceoff).toMatchObject({ namer: ann.id, caller: bob.id });
  });

  it("checks answers, says what's wrong to the one naming, and ends as soon as they've named enough", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    await started(code, ann);
    ann.send({ type: "bid", n: 2 });
    await bob.state((r) => r.faceoff?.turn === bob.id);
    bob.send({ type: "prove" });
    await ann.state((r) => r.phase === "naming");
    // Too early: before the 3-2-1's done.
    ann.send({ type: "answer", text: "Brazil" });
    await go(code);
    // Only the one naming.
    bob.send({ type: "answer", text: "Belgium" });
    ann.send({ type: "answer", text: "brazil" });
    let view = await bob.state((r) => r.faceoff?.named.length === 1);
    expect(view.faceoff!.named).toEqual(["Brazil"]);
    ann.send({ type: "answer", text: "Brazil" });
    expect(await ann.next((m) => m.type === "notice")).toEqual({ type: "notice", message: "Already got Brazil", miss: true });
    ann.send({ type: "answer", text: "France" });
    expect(await ann.next((m) => m.type === "notice")).toEqual({ type: "notice", message: "France isn't on the list", miss: true });
    ann.send({ type: "answer", text: "Belgum" });
    view = await bob.state((r) => r.phase === "result");
    expect(view.faceoff!.named).toEqual(["Brazil", "Belgium"]);
    expect(view.faceoff!.marks).toEqual([true, true]);
    expect(view.faceoff!.result).toMatchObject({ made: true, got: 2, winner: ann.id, early: true });
    expect(view.faceoff!.result!.missed).toHaveLength(15);
    expect(view.faceoff!.result!.missed).toContain("Bhutan");
    expect(who(view, ann.id)).toMatchObject({ score: 2, proved: 1, tried: 1 });
    expect(who(view, bob.id)).toMatchObject({ score: 0, called: 0 });
    expect(view.revealDone).toBe(false);
  });

  it("gives the bid to the one who called it when time's up first, and moves on to the standings", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    await started(code, ann);
    ann.send({ type: "bid", n: 9 });
    await bob.state((r) => r.faceoff?.turn === bob.id);
    bob.send({ type: "prove" });
    await ann.state((r) => r.phase === "naming");
    await go(code);
    ann.send({ type: "answer", text: "Bolivia" });
    await bob.state((r) => r.faceoff?.named.length === 1);
    await timeUp(code);
    let view = await bob.state((r) => r.phase === "result");
    expect(view.faceoff!.result).toMatchObject({ made: false, got: 1, winner: bob.id, early: false });
    expect(who(view, bob.id)).toMatchObject({ score: 9, called: 1 });
    expect(who(view, ann.id)).toMatchObject({ score: 0, proved: 0, tried: 1 });
    // Only the host moves on: one round of one face-off, so that's the game.
    bob.send({ type: "next" });
    ann.send({ type: "next" });
    view = await ann.state((r) => r.phase === "over");
    expect(view.faceoff!.index).toBe(0);
    ann.send({ type: "lobby" });
    view = await ann.state((r) => r.phase === "lobby");
    expect(view.faceoff).toBeNull();
  });

  it("lets the players sitting out bet either way, ±2, and starts the 3-2-1 once they all have", async () => {
    const { code, players } = await lobby("Ann", "Bob", "Cy", "Dee");
    const [ann, bob, cy, dee] = players;
    await started(code, ann);
    ann.send({ type: "bid", n: 3 });
    await bob.state((r) => r.faceoff?.turn === bob.id);
    bob.send({ type: "prove" });
    let view = await cy.state((r) => r.phase === "betting");
    expect(view.faceoff).toMatchObject({ namer: ann.id, bets: [] });
    // Not the two playing; once each.
    ann.send({ type: "bet", makes: true });
    cy.send({ type: "bet", makes: false });
    cy.send({ type: "bet", makes: true });
    view = await dee.state((r) => r.faceoff?.bets.length === 1);
    expect(view.phase).toBe("betting");
    dee.send({ type: "bet", makes: true });
    view = await dee.state((r) => r.phase === "naming");
    expect(view.faceoff!.bets).toEqual([
      { playerId: cy.id, makes: false },
      { playerId: dee.id, makes: true },
    ]);
    await go(code);
    for (const text of ["Bahamas", "Bahrain", "Bangladesh"]) ann.send({ type: "answer", text });
    view = await cy.state((r) => r.phase === "result");
    expect(view.faceoff!.result!.bets).toEqual([
      { playerId: cy.id, makes: false, points: -BET_POINTS },
      { playerId: dee.id, makes: true, points: BET_POINTS },
    ]);
    expect(view.players.map((p) => [p.name, p.score, p.bets])).toEqual([
      ["Ann", 3, 0],
      ["Bob", 0, 0],
      ["Cy", -2, -2],
      ["Dee", 2, 2],
    ]);
    // The next face-off is the other pair.
    ann.send({ type: "next" });
    view = await ann.state((r) => r.phase === "intro");
    expect(view.faceoff).toMatchObject({ index: 1, count: 6, a: cy.id, b: dee.id });
  });

  it("ends the bets when time's up, or when everyone's passed", async () => {
    const { code, players } = await lobby("Ann", "Bob", "Cy");
    const [ann, bob, cy] = players;
    await started(code, ann);
    ann.send({ type: "bid", n: 3 });
    await bob.state((r) => r.faceoff?.turn === bob.id);
    bob.send({ type: "prove" });
    await cy.state((r) => r.phase === "betting");
    cy.send({ type: "bet", makes: null });
    const view = await cy.state((r) => r.phase === "naming");
    expect(view.faceoff!.bets).toEqual([{ playerId: cy.id, makes: null }]);

    const second = await lobby("Ann", "Bob", "Cy");
    await started(second.code, second.players[0]);
    second.players[0].send({ type: "bid", n: 3 });
    await second.players[1].state((r) => r.faceoff?.turn === second.players[1].id);
    second.players[1].send({ type: "prove" });
    await second.players[2].state((r) => r.phase === "betting");
    await timeUp(second.code);
    expect((await second.players[2].state((r) => r.phase === "naming")).faceoff!.bets).toEqual([]);
  });

  it("has the host judge an open category, or someone else when the host's the one naming", async () => {
    const { code, players } = await lobby("Ann", "Bob", "Cy");
    const [ann, bob, cy] = players;
    expect(getCategory("open-pizza-toppings")).toBeDefined();
    let view = await started(code, ann, "open-pizza-toppings");
    expect(view.faceoff).toMatchObject({ category: { total: null }, maxBid: 30 });
    ann.send({ type: "bid", n: 4 });
    await bob.state((r) => r.faceoff?.turn === bob.id);
    bob.send({ type: "prove" });
    await cy.state((r) => r.phase === "betting");
    cy.send({ type: "bet", makes: true });
    await ann.state((r) => r.phase === "naming");
    await go(code);
    // Anything goes, but not twice (a plural of one we know is the same), and not "done" until there are enough.
    for (const text of ["Pepperoni", "pepperoni!", "Mushrooms", "mushroom", "Sausge"]) ann.send({ type: "answer", text });
    ann.send({ type: "done" });
    ann.send({ type: "answer", text: "Sand" });
    view = await bob.state((r) => r.faceoff?.named.length === 4);
    expect(view.phase).toBe("naming");
    ann.send({ type: "done" });
    view = await bob.state((r) => r.phase === "judging");
    // Ann's the host and the one naming, so Cy (sitting out) judges. Ours count already; a typo and Sand are the
    // judge's call.
    expect(view.faceoff).toMatchObject({
      named: ["Pepperoni", "Mushrooms", "Sausge", "Sand"],
      marks: [true, true, null, null],
      judge: cy.id,
    });
    // Not done until every one's decided, and only the judge can mark them.
    cy.send({ type: "judged" });
    ann.send({ type: "mark", index: 0, counts: false });
    cy.send({ type: "mark", index: 9, counts: false });
    cy.send({ type: "mark", index: 1, counts: false });
    cy.send({ type: "mark", index: 2, counts: true });
    cy.send({ type: "mark", index: 3, counts: false });
    view = await bob.state((r) => r.faceoff?.marks.join() === "true,false,true,false");
    expect(view.phase).toBe("judging");
    cy.send({ type: "judged" });
    view = await bob.state((r) => r.phase === "result");
    expect(view.faceoff!.result).toMatchObject({ made: false, got: 2, winner: bob.id, early: true, missed: [] });
    expect(who(view, cy.id).score).toBe(-2);
  });

  it("lets the host judge when they're not naming, and counts anything undecided when time's up", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    await started(code, ann, "open-fruits");
    ann.send({ type: "bid", n: 1 });
    await bob.state((r) => r.faceoff?.turn === bob.id);
    bob.send({ type: "bid", n: 3 });
    await ann.state((r) => r.faceoff?.turn === ann.id);
    ann.send({ type: "prove" });
    await bob.state((r) => r.phase === "naming");
    await go(code);
    bob.send({ type: "answer", text: "Apple" });
    bob.send({ type: "answer", text: "Pear" });
    bob.send({ type: "answer", text: "Ackee" });
    await ann.state((r) => r.faceoff?.named.length === 3);
    await timeUp(code);
    let view = await ann.state((r) => r.phase === "judging");
    expect(view.faceoff).toMatchObject({ judge: ann.id, marks: [true, true, null] });
    ann.send({ type: "mark", index: 1, counts: false });
    await ann.state((r) => r.faceoff?.marks[1] === false);
    await timeUp(code);
    view = await ann.state((r) => r.phase === "result");
    // Apple, and Ackee (undecided): 2 of 3.
    expect(view.faceoff!.result).toMatchObject({ made: false, got: 2, winner: ann.id, early: false });
  });

  it("lets the judge rule on an open category's answers while they're named", async () => {
    const { code, players } = await lobby("Ann", "Bob", "Cy");
    const [ann, bob, cy] = players;
    await started(code, ann, "open-pizza-toppings");
    ann.send({ type: "bid", n: 3 });
    await bob.state((r) => r.faceoff?.turn === bob.id);
    bob.send({ type: "prove" });
    await cy.state((r) => r.phase === "betting");
    cy.send({ type: "bet", makes: true });
    let view = await ann.state((r) => r.phase === "naming");
    // Ann's naming, so Cy judges, from the start.
    expect(view.faceoff!.judge).toBe(cy.id);
    await go(code);
    for (const text of ["Pepperoni", "Sand", "Gummy bears"]) ann.send({ type: "answer", text });
    await cy.state((r) => r.faceoff?.named.length === 3);
    // Only the judge, and only the ones not on our list.
    ann.send({ type: "mark", index: 1, counts: true });
    cy.send({ type: "mark", index: 0, counts: false });
    cy.send({ type: "mark", index: 1, counts: false });
    expect(await ann.next((m) => m.type === "notice")).toEqual({ type: "notice", message: "Cy ruled out Sand" });
    view = await bob.state((r) => r.faceoff?.marks[1] === false);
    expect(view.faceoff!.marks).toEqual([true, false, null]);
    // Once ruled, it waits for the judging to change; and Sand doesn't count towards being done.
    cy.send({ type: "mark", index: 1, counts: true });
    ann.send({ type: "done" });
    cy.send({ type: "mark", index: 2, counts: true });
    view = await bob.state((r) => r.faceoff?.marks[2] === true);
    expect(view).toMatchObject({ phase: "naming", faceoff: { marks: [true, false, true] } });
    // A third sure one: proved it.
    ann.send({ type: "answer", text: "Mushrooms" });
    view = await bob.state((r) => r.phase === "result");
    expect(view.faceoff!.result).toMatchObject({ made: true, got: 3, winner: ann.id, early: true });
  });

  it("ends an open category as soon as enough are on our list, and skips the judging with nothing to judge", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    await started(code, ann, "open-pizza-toppings");
    ann.send({ type: "bid", n: 2 });
    await bob.state((r) => r.faceoff?.turn === bob.id);
    bob.send({ type: "prove" });
    await ann.state((r) => r.phase === "naming");
    await go(code);
    for (const text of ["Pepperoni", "Sand", "Mushrooms"]) ann.send({ type: "answer", text });
    let view = await bob.state((r) => r.phase === "result");
    // Sand needed the judge, so it isn't counted.
    expect(view.faceoff!.result).toMatchObject({ made: true, got: 2, winner: ann.id, early: true });

    // Time's up with every answer on our list, but too few: no judging.
    const again = await lobby("Ann", "Bob");
    const [cy, dee] = again.players;
    await started(again.code, cy, "open-pizza-toppings");
    cy.send({ type: "bid", n: 3 });
    await dee.state((r) => r.faceoff?.turn === dee.id);
    dee.send({ type: "prove" });
    await cy.state((r) => r.phase === "naming");
    await go(again.code);
    cy.send({ type: "answer", text: "Ham" });
    await dee.state((r) => r.faceoff?.named.length === 1);
    await timeUp(again.code);
    view = await dee.state((r) => r.phase === "result");
    expect(view.faceoff!.result).toMatchObject({ made: false, got: 1, winner: dee.id, early: false });
  });

  it("says Prove it for the other one when the bid's the most there can be", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    await started(code, ann);
    ann.send({ type: "bid", n: 17 });
    const view = await bob.state((r) => r.phase === "naming");
    expect(view.faceoff).toMatchObject({ namer: ann.id, caller: bob.id, turn: null });
  });

  it("skips a face-off when one of its players leaves, and ends the game with fewer than 2", async () => {
    const { code, players } = await lobby("Ann", "Bob", "Cy");
    const [ann, bob, cy] = players;
    await started(code, ann);
    bob.send({ type: "leave" });
    let view = await ann.state((r) => r.phase === "intro" && r.faceoff?.index === 1);
    expect(view.faceoff).toMatchObject({ a: cy.id, b: ann.id });
    cy.send({ type: "leave" });
    view = await ann.state((r) => r.phase === "over");
    expect(view.players.map((p) => p.name)).toEqual(["Ann"]);
  });

  it("hears from a TV only once a result's on, and resets it for the next", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    const tv = await connect(`/api/betcha/rooms/${code}/ws?screen=1`);
    await tv.next((m) => m.type === "state");
    await ann.state((r) => r.screens === 1);
    await started(code, ann);
    tv.send({ type: "revealDone" });
    ann.send({ type: "bid", n: 1 });
    await bob.state((r) => r.faceoff?.turn === bob.id);
    bob.send({ type: "prove" });
    await ann.state((r) => r.phase === "naming");
    await go(code);
    ann.send({ type: "answer", text: "Brazil" });
    let view = await bob.state((r) => r.phase === "result");
    expect(view.revealDone).toBe(false);
    bob.send({ type: "revealDone" });
    tv.send({ type: "revealDone" });
    view = await bob.state((r) => r.revealDone);
    expect(view.revealDone).toBe(true);
  });
});
