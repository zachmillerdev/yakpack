import { expect, test } from "vitest";
import { friendNames, roomStatus, shortNames } from "./text";

const room = (...names: string[]) => ({ friends: names.map((name) => ({ id: name, name })) });

test("friends in a room, by name until it's a lot", () => {
  expect(friendNames(room("Dee"))).toBe("Dee");
  expect(friendNames(room("Dee", "Kai"))).toBe("Dee and Kai");
  expect(friendNames(room("Dee", "Kai", "Zoe"))).toBe("Dee, Kai and Zoe");
  expect(friendNames(room("Dee", "Kai", "Zoe", "Leo", "Lin"))).toBe("Dee, Kai and 3 more");
  expect(shortNames(room("Dee"))).toBe("Dee");
  expect(shortNames(room("Dee", "Kai"))).toBe("Dee and Kai");
  expect(shortNames(room("Dee", "Kai", "Zoe"))).toBe("Dee, Kai +1");
});

test("what the room's doing", () => {
  expect(roomStatus({ lobby: true, players: 3, max: 8 })).toBe("In the lobby · 3 of 8");
  expect(roomStatus({ lobby: false, players: 4, max: 4 })).toBe("Playing · 4 of 4");
});
