// Searching for a player: what's suggested first, and the other names that find them.
import { describe, expect, it } from "vitest";
import { findIn, suggestPeople } from "../ballpark/pickers";
import { PLAYERS, roundOptions } from "./data";
import { NICKNAMES } from "./search";

const options = roundOptions({ most: "goals", limited: "titles", limit: 0 });
const suggested = (text: string) => suggestPeople(options, text).map((o) => o.name);
const found = (text: string) => findIn(options, text)?.name;

describe("suggestions", () => {
  it("puts the best-known player first", () => {
    for (const [typed, name] of [
      ["ramos", "Sergio Ramos"],
      ["messi", "Lionel Messi"],
      ["ronaldo", "Cristiano Ronaldo"],
      ["silva", "Bernardo Silva"],
      ["mbappe", "Kylian Mbappé"],
      ["muller", "Thomas Müller"],
      ["bale", "Gareth Bale"],
      ["ederson", "Ederson (born 1993)"],
      ["virgil", "Virgil van Dijk"],
    ])
      expect(suggested(typed!)[0], typed).toBe(name);
  });

  it("puts someone called exactly what's typed first", () => {
    expect(suggested("rodri")[0]).toBe("Rodri");
    expect(suggested("son").slice(0, 2)).toEqual(["Son", "Heung-min Son"]);
  });

  it("doesn't list players in order of a stat a round asks for", () => {
    const values = suggested("m").map((n) => PLAYERS.find((p) => p.name === n)!.peakValue);
    expect(values).not.toEqual([...values].sort((a, b) => b - a));
  });

  it("finds names with letters that aren't on most keyboards, and spelled out", () => {
    for (const [typed, name] of [
      ["odegaard", "Martin Ødegaard"],
      ["sorloth", "Alexander Sørloth"],
      ["soerloth", "Alexander Sørloth"],
      ["mueller", "Thomas Müller"],
      ["oezil", "Mesut Özil"],
      ["etoo", "Samuel Eto'o"],
    ])
      expect(suggested(typed!)[0], typed).toBe(name);
  });
});

describe("names", () => {
  it("finds players by the names people use", () => {
    for (const [typed, name] of [
      ["Dani Carvajal", "Daniel Carvajal"],
      ["Daniel Alves", "Dani Alves"],
      ["leo messi", "Lionel Messi"],
      ["emi martinez", "Emiliano Martínez"],
      ["son heung-min", "Heung-min Son"],
      ["ngolo kante", "N'Golo Kanté"],
      ["vini jr", "Vinicius Junior"],
      ["cr7", "Cristiano Ronaldo"],
      ["javier hernandez", "Chicharito"],
    ])
      expect(found(typed!), typed).toBe(name);
  });

  it("finds every player by the name shown, even one that differs only by an accent", () => {
    // (Not one by one through findIn for all of them: that's 6,600 searches of 6,600 names.)
    for (const name of ["Angelo", "Ângelo", "Éderson", "Hernâni", "Junior Diaz", "Júnior Díaz"]) expect(found(name)).toBe(name);
  });

  it("never picks for you when a name could mean two players", () => {
    expect(found("ederson")).toBeUndefined();
    expect(found("angelo")).toBeUndefined();
    expect(found("luis suarez")).toBeUndefined();
    expect(found("dani garcia")).toBe("Dani García");
    const names = options.flatMap((o) => o.aliases.map((a) => a.toLowerCase()));
    expect(new Set(names).size).toBe(names.length);
  });

  it("has a player for each nickname, and keeps them all", () => {
    for (const [name, nicknames] of Object.entries(NICKNAMES))
      expect(options.find((o) => o.name === name)?.aliases, name).toEqual(expect.arrayContaining(nicknames));
  });
});
