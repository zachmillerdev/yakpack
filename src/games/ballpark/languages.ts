// Languages with more than 10 million native (first-language) speakers, for "How many native speakers does X have?"
// questions (and the older "What language has closest to X million native speakers?", in games already played).
// Figures are Ethnologue's (22nd edition, 2019), which counts some regional varieties separately
// (Egyptian and Moroccan Arabic, Mandarin and Cantonese, and so on).

export interface Language {
  id: string;
  name: string;
  /** Other names people might type. */
  aliases: string[];
  /** Native speakers, in millions. */
  millions: number;
}

export const LANGUAGES_SOURCE = {
  label: "Ethnologue, 22nd edition (via Visual Capitalist)",
  url: "https://www.visualcapitalist.com/100-most-spoken-languages/",
};

const list: [string, number, string[]?][] = [
  ["Mandarin Chinese", 918, ["Mandarin", "Chinese", "Putonghua"]],
  ["Spanish", 460, ["Castilian", "Espanol"]],
  ["English", 379],
  ["Hindi", 341],
  ["Bengali", 228, ["Bangla"]],
  ["Portuguese", 221],
  ["Russian", 154],
  ["Japanese", 128],
  ["Western Punjabi", 93, ["Lahnda", "Shahmukhi"]],
  ["Marathi", 83],
  ["Telugu", 82],
  ["Wu Chinese", 81, ["Wu", "Shanghainese"]],
  ["French", 77],
  ["Korean", 77],
  ["Standard German", 76, ["German"]],
  ["Vietnamese", 76],
  ["Tamil", 75],
  ["Cantonese (Yue Chinese)", 73, ["Yue Chinese", "Yue"]],
  ["Urdu", 69],
  ["Turkish", 69],
  ["Javanese", 68],
  ["Italian", 65],
  ["Egyptian Arabic", 65, ["Masri"]],
  ["Gujarati", 56],
  ["Iranian Persian", 53, ["Persian", "Farsi"]],
  ["Bhojpuri", 52],
  ["Hokkien (Southern Min Chinese)", 50, ["Southern Min Chinese", "Min Nan", "Taiwanese", "Southern Min"]],
  ["Hakka Chinese", 48, ["Hakka"]],
  ["Jinyu Chinese", 47, ["Jin", "Jinyu"]],
  ["Hausa", 44],
  ["Kannada", 44],
  ["Indonesian", 43, ["Bahasa Indonesia"]],
  ["Polish", 40],
  ["Yoruba", 38],
  ["Xiang Chinese", 37, ["Xiang", "Hunanese"]],
  ["Malayalam", 37],
  ["Odia", 34, ["Oriya"]],
  ["Maithili", 34],
  ["Burmese", 33, ["Myanmar"]],
  ["Eastern Punjabi", 33, ["Gurmukhi"]],
  ["Sundanese", 32, ["Sunda"]],
  ["Sudanese Arabic", 32],
  ["Algerian Arabic", 29, ["Darja"]],
  ["Ukrainian", 27],
  ["Moroccan Arabic", 27, ["Darija"]],
  ["Igbo", 27],
  ["Uzbek", 25, ["Northern Uzbek"]],
  ["Sindhi", 25],
  ["North Levantine Arabic", 25, ["Syrian Arabic", "Lebanese Arabic"]],
  ["Romanian", 24, ["Moldovan"]],
  ["Tagalog", 24, ["Filipino"]],
  ["Dutch", 23, ["Flemish"]],
  ["Amharic", 22],
  ["Sa'idi Arabic", 22, ["Upper Egyptian Arabic"]],
  ["Gan Chinese", 22, ["Gan"]],
  ["Thai", 21],
  ["Pashto", 21, ["Northern Pashto", "Pushto"]],
  ["Magahi", 21],
  ["Saraiki", 20],
  ["Khmer", 17, ["Cambodian"]],
  ["Swahili", 16, ["Kiswahili"]],
  ["Nepali", 16],
  ["Malay", 16],
  ["Somali", 16],
  ["Chhattisgarhi", 16],
  ["Cebuano", 16, ["Bisaya", "Visayan"]],
  ["Mesopotamian Arabic", 16, ["Iraqi Arabic"]],
  ["Sinhala", 15, ["Sinhalese"]],
  ["Assamese", 15],
  ["Isan", 15, ["Northeastern Thai", "Lao Isan"]],
  ["Kurdish (Kurmanji)", 15, ["Kurdish", "Kurmanji", "Northern Kurdish"]],
  ["Hijazi Arabic", 15],
  ["Fula (Nigerian Fulfulde)", 14, ["Fula", "Fulfulde", "Fulani", "Nigerian Fulfulde"]],
  ["Bavarian", 14],
  ["South Azerbaijani", 14, ["Azerbaijani", "Azeri"]],
  ["Greek", 13],
  ["Chittagonian", 13],
  ["Kazakh", 13],
  ["Dakhini", 13, ["Deccan", "Deccani"]],
  ["Hungarian", 13, ["Magyar"]],
  ["Zulu", 12, ["isiZulu"]],
  ["Kinyarwanda", 12, ["Rwandan"]],
  ["South Levantine Arabic", 12, ["Palestinian Arabic", "Jordanian Arabic"]],
  ["Tunisian Arabic", 12],
  ["Czech", 11],
  ["Sanaani Arabic", 11, ["Yemeni Arabic"]],
];

export const LANGUAGES: Language[] = list.map(([name, millions, aliases]) => ({
  id: name
    .toLowerCase()
    .replace(/[^a-z]+/g, "-")
    .replace(/^-|-$/g, ""),
  name,
  aliases: aliases ?? [],
  millions,
}));

/**
 * The languages asked about in "How many native speakers does X have?", by the name in the question: ones most
 * players have heard of. Leaves out those Ethnologue splits up (Arabic, Persian, Punjabi, Kurdish), where one part's
 * number isn't what a player would guess at.
 */
export const ASKED_LANGUAGES: { id: string; name: string; millions: number }[] = [
  "Mandarin",
  "Spanish",
  "English",
  "Hindi",
  "Bengali",
  "Portuguese",
  "Russian",
  "Japanese",
  "French",
  "Korean",
  "German",
  "Vietnamese",
  "Tamil",
  "Cantonese",
  "Urdu",
  "Turkish",
  "Italian",
  "Indonesian",
  "Polish",
  "Ukrainian",
  "Romanian",
  "Tagalog",
  "Dutch",
  "Thai",
  "Swahili",
  "Nepali",
  "Somali",
  "Greek",
  "Hungarian",
  "Zulu",
  "Czech",
].map((name) => {
  const l = LANGUAGES.find((l) => l.name === name || l.aliases.includes(name) || l.name.startsWith(`${name} (`));
  if (!l) throw new Error(`No language called ${name}`);
  return { id: name.toLowerCase(), name, millions: l.millions };
});
