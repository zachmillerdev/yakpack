// US presidents in order, for "Who was the Xth president?" questions.
// Grover Cleveland (22nd and 24th) and Donald Trump (45th and 47th) served non-consecutive terms, so they
// have two numbers each.

export interface President {
  /** Stable id: the number of their first term, like "p16". */
  id: string;
  name: string;
  /** Other names people might type. Last names alone already match. */
  aliases: string[];
  /** Which president(s) they were: [16] for Lincoln, [22, 24] for Cleveland. */
  numbers: number[];
}

export const PRESIDENTS_SOURCE = {
  label: "List of presidents of the United States (Wikipedia)",
  url: "https://en.wikipedia.org/wiki/List_of_presidents_of_the_United_States",
};

const list: [string, number[], string[]?][] = [
  ["George Washington", [1]],
  ["John Adams", [2]],
  ["Thomas Jefferson", [3]],
  ["James Madison", [4]],
  ["James Monroe", [5]],
  ["John Quincy Adams", [6], ["JQA"]],
  ["Andrew Jackson", [7]],
  ["Martin Van Buren", [8]],
  ["William Henry Harrison", [9]],
  ["John Tyler", [10]],
  ["James K. Polk", [11], ["James Polk"]],
  ["Zachary Taylor", [12]],
  ["Millard Fillmore", [13]],
  ["Franklin Pierce", [14]],
  ["James Buchanan", [15]],
  ["Abraham Lincoln", [16], ["Abe Lincoln"]],
  ["Andrew Johnson", [17]],
  ["Ulysses S. Grant", [18], ["Ulysses Grant"]],
  ["Rutherford B. Hayes", [19], ["Rutherford Hayes"]],
  ["James A. Garfield", [20], ["James Garfield"]],
  ["Chester A. Arthur", [21], ["Chester Arthur"]],
  ["Grover Cleveland", [22, 24]],
  ["Benjamin Harrison", [23]],
  ["William McKinley", [25]],
  ["Theodore Roosevelt", [26], ["Teddy Roosevelt"]],
  ["William Howard Taft", [27], ["William Taft"]],
  ["Woodrow Wilson", [28]],
  ["Warren G. Harding", [29], ["Warren Harding"]],
  ["Calvin Coolidge", [30]],
  ["Herbert Hoover", [31]],
  ["Franklin D. Roosevelt", [32], ["FDR", "Franklin Roosevelt"]],
  ["Harry S. Truman", [33], ["Harry Truman"]],
  ["Dwight D. Eisenhower", [34], ["Ike", "Dwight Eisenhower"]],
  ["John F. Kennedy", [35], ["JFK", "John Kennedy"]],
  ["Lyndon B. Johnson", [36], ["LBJ", "Lyndon Johnson"]],
  ["Richard Nixon", [37]],
  ["Gerald Ford", [38]],
  ["Jimmy Carter", [39]],
  ["Ronald Reagan", [40]],
  ["George H. W. Bush", [41], ["George Bush Sr", "Bush Sr", "George HW Bush"]],
  ["Bill Clinton", [42]],
  ["George W. Bush", [43], ["George Bush Jr", "Bush Jr", "Dubya"]],
  ["Barack Obama", [44]],
  ["Donald Trump", [45, 47]],
  ["Joe Biden", [46]],
];

export const PRESIDENTS: President[] = list.map(([name, numbers, aliases]) => ({
  id: `p${numbers[0]}`,
  name,
  aliases: aliases ?? [],
  numbers,
}));

/** The most recent president's number. */
export const LATEST_PRESIDENT = Math.max(...PRESIDENTS.flatMap((p) => p.numbers));

/** 1 → "1st", 22 → "22nd", 13 → "13th". */
export function ordinal(n: number): string {
  const r = n % 100;
  if (r >= 11 && r <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}
