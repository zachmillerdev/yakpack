# Wildcard: what counts as an answer

What a typed answer counts as. Zach decided the rules marked **(decided)**. How the code reads a guess: [wildcard.md](wildcard.md).

## How a guess is read

1. **Clean it up.** Ignore capitals, accents, punctuation, extra spaces and a leading "the" / "a" / "an", like Slice and Her name (`normalizeText`). "the Bald-Eagle!" = "bald eagle".
2. **Plurals count.** "Wolves" = Wolf, "mice" = Mouse, "geese" = Goose. Redirects cover most; a small plural rule (‑s, ‑es, ‑ies, ‑ves) covers the rest. Never strip an "s" that's part of the name ("Asp", "Bass", "Octopus").
3. **Any name for the animal counts** **(decided)**: the article title, Wikipedia redirects, Wikidata English alternate names, the Latin name ("Panthera leo"), and a short hand-made nickname list (hippo, rhino, croc, gator, roo, bunny, cow, bull, pig, hog).
4. **Points follow the animal, not the name you typed.** "Panthera leo" scores like Lion (Common). Typing the Latin name never makes an animal rarer.
5. **Junk redirects are dropped.** A redirect doesn't count if it's about something other than the animal itself: "… meat", "… attack(s)", "… behavior/behaviour of", "… in mythology/folklore/culture", "Cultural depictions of …", "… conservation", "… habitat", "Evolution of …", emoji, and anything that's a baby name, life stage or body part ("Nestling" → Bird, "Chick", "Joey", "Cub"). **(decided: no baby names; "kitty" and "puppy" don't count, "bunny" does)**
6. **One name, one animal.** If a name points to several animals, the animal whose article it is wins; otherwise the most famous one **(decided)**. "Elk" is the American elk (its article), not the moose. "Panther" → Leopard (most famous of the three); "Buffalo" → American bison.
7. **Typos, carefully.** Same allowance as Slice (none under 5 letters, 1 for 5–8, 2 for 9+, a swapped pair counts as one), but:
   - an exact name always wins: "Bat" is never a typo of "Rat", "Crane" never of "Crake";
   - a typo counts only when it's close to **one** animal. If it's as close to two ("Hore" → Hare? Horse?), it doesn't count, and you just try again.
   - typos only match names people type, not Latin names (no "Panthera loe").

## Which animals count

8. **Subspecies and breeds count as their species.** "Bengal tiger" = Tiger, "Golden retriever" = Dog, "Clydesdale" = Horse, each with the species' points. Exception: in the dog, horse and cat breed categories, breeds are the answers and score by their own fame **(decided: breeds have their own tiers)**.
9. **Group names count** if the group has its own article **(decided)**: Eagle, Shark, Owl, Fox. They score by the group's own fame (usually Common).
10. **Too broad doesn't count.** A group that is the category itself, or wider, doesn't answer it: "Bird" or "Raptor" for Bird of prey, "Shark" for Shark, "Mammal" for Nocturnal mammal, "Animal" anywhere. You're told it's too broad and keep going.
11. **A group answers a category only if it fits as a whole.** "Eagle" fits Bird of prey. "Bear" doesn't fit Nocturnal mammal (most bears aren't). For places, a group takes its members' countries **(decided)**: "Kangaroo" fits Australia.
12. **Living vs prehistoric** **(decided)**: big living groups don't take prehistoric animals (Megalodon isn't a Shark answer); prehistoric categories do. Animals that died out in modern times (Dodo, Thylacine) are living-era animals.
13. **Humans count** as a mammal, primate and ape **(decided)**: "Human", "Humans", "Homo sapiens", "People". Not "Man", "Woman", "Person" (too likely to be a joke that shouldn't score).
14. **Domestic animals count** under their own names **(decided)**: Dog, Cat, Horse, Cattle (cow, bull, ox), Pig, Sheep, Goat, Chicken. They're mapped to their groups by hand.
15. **Hybrids count** if they have their own article and the category fits: Mule, Liger, Zorse. **(decided)**
16. **Not animals:** fictional and mythical creatures (Dragon, Unicorn, Pikachu), plants and fungi, and extinct groups' nicknames that aren't animals ("Dinosaur" counts only as a group, and only in prehistoric categories).

## In a round

17. **A miss doesn't use up your answer** **(decided)**: not on the list, doesn't fit, or too broad, you keep trying until time's up.
18. **Same animal, different rounds:** allowed. Koala can answer both "Animal of Australia" and "Nocturnal mammal" on the same day. **(decided)**
19. **Two names for one animal are the same pick:** in a room, "Orca" and "Killer whale" flip together and both show the article's name.
20. **What you see after it counts:** the animal's own name (the article title), so a typo or nickname shows as the real name: "hippo" → Hippopotamus, "peregrin falcon" → Peregrine falcon.
21. **Locked in is final** **(decided)**: once an answer counts you can't change it.
22. **Rooms hide your tier until the reveal** **(decided)**: you see your animal's name, not its points. The Daily shows them right away.

## Test cases

Like Slice's `categories.expectations.ts`: guesses that must count, and guesses that must not.

**Bird of prey**

| Guess                    | Counts as        | Why                                    |
| ------------------------ | ---------------- | -------------------------------------- |
| bald eagle               | Bald eagle       | exact                                  |
| Bald-Eagles              | Bald eagle       | punctuation, plural                    |
| haliaeetus leucocephalus | Bald eagle       | Latin name, Common points              |
| eagle                    | Eagle            | group that fits                        |
| peregrin falcon          | Peregrine falcon | 1 typo in a long name                  |
| secretry bird            | Secretarybird    | redirect + typo                        |
| owl                      | Owl              | group that fits                        |
| ~~bird~~                 | —                | too broad                              |
| ~~raptor~~               | —                | the category itself                    |
| ~~ostrich~~              | —                | real animal, doesn't fit               |
| ~~griffin~~              | —                | mythical (Griffon vulture is the bird) |
| ~~egal~~                 | —                | short name, no typos allowed           |

**Animal of Australia**

| Guess                       | Counts as | Why                                 |
| --------------------------- | --------- | ----------------------------------- |
| roo                         | Kangaroo  | nickname                            |
| kangaroos                   | Kangaroo  | plural                              |
| platypus                    | Platypus  | exact (not a plural to strip)       |
| dingo                       | Dingo     | hand-mapped to Australia            |
| thylacine / tasmanian tiger | Thylacine | modern extinction, still Australian |
| koala bear                  | Koala     | redirect, shown as Koala            |
| ~~kiwi~~                    | —         | New Zealand                         |
| ~~drop bear~~               | —         | made up                             |

**Mammal (any) and edge names**

| Guess            | Counts as    | Why                                  |
| ---------------- | ------------ | ------------------------------------ |
| hippo            | Hippopotamus | nickname                             |
| ~~hipo~~         | —            | 4 letters: no typos allowed          |
| elk              | Elk          | its own article, not Moose           |
| moose            | Moose        | exact                                |
| bengal tiger     | Tiger        | subspecies → species                 |
| golden retriever | Dog          | breed → species outside breed rounds |
| human            | Human        | decided                              |
| ~~person~~       | —            | not counted                          |
| ~~mammal~~       | —            | too broad                            |
| ~~unicorn~~      | —            | mythical                             |
| ~~coyote meat~~  | —            | junk redirect                        |
| ~~puppy~~        | —            | baby name                            |
| bunny            | Rabbit       | decided                              |

**Typos that must NOT match**

| Guess                 | Why                                                   |
| --------------------- | ----------------------------------------------------- |
| bat (in a bird round) | exact animal Bat; doesn't fit, not a typo of anything |
| rat → not Bat         | exact names win                                       |
| hore                  | as close to Hare as to Horse: ambiguous               |
| crane → not Crake     | exact names win                                       |
| lion → not Loon       | exact names win                                       |
