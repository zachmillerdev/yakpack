// A small made-up women list for tests, in the built file's shape (best known first; categories as gaps between ranks).
import type { WomenFile } from "../women";

export const FAKE_WOMEN: WomenFile = {
  built: "2026-11-17",
  women: [
    [7186, "Marie Curie", ["Maria Skłodowska-Curie", "Curie"], 1867, 1934],
    [36153, "Beyoncé", ["Beyoncé Knowles", "Queen Bey"], 1981, null],
    [5588, "Frida Kahlo", [], 1907, 1954],
    [7259, "Ada Lovelace", ["Augusta Ada King"], 1815, 1852],
    [11459, "Ruth Bader Ginsburg", [], 1933, 2020],
    [5582, "Jane Goodall", [], 1934, 2025],
    [99, "Cleopatra", [], -69, -30],
    [100, "Rosalind Franklin", [], 1920, 1958],
  ],
  // Scientists: Curie (0), Lovelace (3), Goodall (5), Franklin (7). Born in the 1800s: Curie, Lovelace. Born before
  // 1500: Cleopatra (6).
  categories: { scientists: [0, 3, 2, 2], "born-1800s": [0, 3], "born-before-1500": [6] },
};
