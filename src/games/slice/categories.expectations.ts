// What players can type in each free-typing Slice category: guesses that must count (`ok`: guess → the answer it
// stands for) and guesses that must not (`no`). categories.test.ts checks every one against the real matching, and
// fails if a free-typing category has no entry here, so a new category needs its expectations written too.
//
// `ok` is for what's right in context, not just spelling: "Sports" is Wii Sports among Wii games, "Red" is Pokémon
// Red among Pokémon games. `no` is for real things that aren't on the list, and for names that are too vague to
// pick one answer ("Zelda" when two Zelda games are on the list).
//
// Companies also count under their stock ticker ("TSM" for TSMC), but not a parent company's ("YUM" isn't Taco Bell).

export interface Expectation {
  ok: Record<string, string>;
  no: string[];
}

export const EXPECTATIONS: Record<string, Expectation> = {
  // ── Films ──
  "pixar-box-office": {
    ok: { "inside out 2": "Inside Out 2", "Inside Out": "Inside Out", "the incredibles 2": "Incredibles 2", "toy story iv": "Toy Story 4", Dory: "Finding Dory", nemo: "Finding Nemo", "finding nemoo": "Finding Nemo" },
    no: ["Toy Story", "Incredibles", "Cars", "Toy Story 2", "Up", "Finding"],
  },
  "disney-animation-box-office": {
    ok: { "frozen ii": "Frozen 2", frozen: "Frozen", "lion king": "The Lion King", "big hero six": "Big Hero 6", "big hero": "Big Hero 6", zootropolis: "Zootopia", "moana 2": "Moana 2" },
    no: ["Frozen 3", "Encanto", "Tangled", "Aladdin"],
  },
  "mcu-box-office": {
    ok: { endgame: "Avengers: Endgame", "avengers endgame": "Avengers: Endgame", "infinity war": "Avengers: Infinity War", avengers: "The Avengers", "the avengers": "The Avengers", "age of ultron": "Avengers: Age of Ultron", "no way home": "Spider-Man: No Way Home", deadpool: "Deadpool & Wolverine", "deadpool and wolverine": "Deadpool & Wolverine", "black panter": "Black Panther" },
    no: ["Spider-Man", "Iron Man", "Avengers 5", "Wakanda Forever", "Captain Marvel", "Avengers 4", "Avengers 3", "Avengers 2", "Deadpool 3"],
  },
  "star-wars-box-office": {
    ok: { "force awakens": "The Force Awakens", "episode 7": "The Force Awakens", "star wars the last jedi": "The Last Jedi", "rise of skywalker": "The Rise of Skywalker", "rogue 1": "Rogue One", "phantom menace": "The Phantom Menace", "revenge of sith": "Revenge of the Sith", "star wars": "Star Wars: A New Hope", "a new hope": "Star Wars: A New Hope", "new hope": "Star Wars: A New Hope", "episode ii": "Attack of the Clones" },
    no: ["Empire Strikes Back", "Return of the Jedi", "Solo", "Episode 5", "Episode VI"],
  },
  "highest-grossing-films": {
    ok: { avatar: "Avatar", "way of water": "Avatar: The Way of Water", endgame: "Avengers: Endgame", titanic: "Titanic", "ne zha": "Ne Zha 2", "force awakens": "Star Wars: The Force Awakens", "infinity war": "Avengers: Infinity War", "brand new day": "Spider-Man: Brand New Day" },
    no: ["Avengers", "Star Wars", "Spider-Man", "Avatar 3", "Jurassic World", "The Lion King", "Avengers 4", "Avatar 2", "Star Wars 7", "Avengers 3"],
  },
  "highest-grossing-animated": {
    ok: { "nezha 2": "Ne Zha 2", "zootopia 2": "Zootopia 2", "inside out 2": "Inside Out 2", "lion king": "The Lion King (2019)", "frozen 2": "Frozen II", frozen: "Frozen", "mario movie": "The Super Mario Bros. Movie", "super mario bros": "The Super Mario Bros. Movie", mario: "The Super Mario Bros. Movie", "incredibles 2": "Incredibles 2" },
    no: ["Zootopia", "Inside Out", "Incredibles", "Toy Story 4", "Minions"],
  },
  "horror-films": {
    ok: { it: "It", "it chapter two": "It Chapter Two", "sixth sense": "The Sixth Sense", "i am legend": "I Am Legend", "world war z": "World War Z", "last rites": "The Conjuring: Last Rites", jaws: "Jaws" },
    no: ["The Conjuring", "The Exorcist", "It Follows", "Jaws 2", "Get Out", "The Conjuring 4", "Conjuring 4", "It 2"],
  },
  "harry-potter-films": {
    ok: { "deathly hallows part 2": "Deathly Hallows – Part 2", "deathly hallows 2": "Deathly Hallows – Part 2", "sorcerers stone": "Philosopher's Stone", "harry potter and the philosopher's stone": "Philosopher's Stone", "harry potter 1": "Philosopher's Stone", "order of the phoenix": "Order of the Phoenix", phoenix: "Order of the Phoenix", "half blood prince": "Half-Blood Prince", goblet: "Goblet of Fire", "chamber of secrets": "Chamber of Secrets", azkaban: "Prisoner of Azkaban", "harry potter and the goblet of fire": "Goblet of Fire" },
    no: ["Harry Potter", "Deathly Hallows", "Fantastic Beasts", "Cursed Child", "Harry Potter 9", "Harry Potter 2", "Harry Potter 3", "Harry Potter 4", "Harry Potter 5", "Harry Potter 6", "HP2", "HP3", "HP4", "HP5", "HP6"],
  },
  "james-bond-films": {
    ok: { skyfall: "Skyfall", spectre: "Spectre", "no time to die": "No Time to Die", "casino royal": "Casino Royale", quantum: "Quantum of Solace", "world is not enough": "The World Is Not Enough", "golden eye": "GoldenEye", "die another day": "Die Another Day" },
    no: ["Goldfinger", "Dr. No", "Tomorrow Never Dies", "Thunderball", "James Bond"],
  },
  "christmas-films": {
    ok: { grinch: "The Grinch", "the grinch": "The Grinch", "how the grinch stole christmas": "How the Grinch Stole Christmas", "home alone": "Home Alone", "home alone 2": "Home Alone 2: Lost in New York", "christmas carol": "A Christmas Carol", "polar express": "The Polar Express", "batman returns": "Batman Returns", "love actually": "Love Actually" },
    no: ["Elf", "Die Hard", "Home Alone 3", "The Santa Clause", "Batman"],
  },
  "fast-furious-films": {
    ok: { "furious 7": "Furious 7", "fast 7": "Furious 7", "fate of the furious": "The Fate of the Furious", "fast and furious 6": "Fast & Furious 6", "hobbs and shaw": "Hobbs & Shaw", f9: "F9", "fast x": "Fast X", "fast 10": "Fast X", "fast five": "Fast Five", "fast and furious": "Fast & Furious"},
    no: ["The Fast and the Furious", "Fast and the Furious", "2 Fast 2 Furious", "Tokyo Drift", "Fast 3", "Fast 11", "Fast 8", "Fast & Furious 8", "Fast and Furious 8", "Fast 9", "Fast & Furious 9", "Fast and Furious 9", "Fast 5", "Fast & Furious 5", "Fast and Furious 5", "Fast & Furious 4", "Fast 4", "Fast and Furious 4", "F8"],
  },
  "nolan-films": {
    ok: { odyssey: "The Odyssey", "dark knight rises": "The Dark Knight Rises", "dark knight": "The Dark Knight", "the dark knight": "The Dark Knight", oppenheimer: "Oppenheimer", openheimer: "Oppenheimer", inception: "Inception", interstellar: "Interstellar", dunkirk: "Dunkirk", "batman begins": "Batman Begins" },
    no: ["Tenet", "Memento", "The Prestige", "Batman", "Dark", "Dark Knight 3"],
  },
  "dc-films": {
    ok: { aquaman: "Aquaman", "dark knight rises": "The Dark Knight Rises", joker: "Joker", "dark knight": "The Dark Knight", "batman vs superman": "Batman v Superman", "dawn of justice": "Batman v Superman", "wonder woman": "Wonder Woman", "the batman": "The Batman", batman: "The Batman", "suicide squad": "Suicide Squad" },
    no: ["Superman", "Man of Steel", "Justice League", "Batman Begins", "Joker 2", "Wonder"],
  },
  "video-game-films": {
    ok: { "mario movie": "The Super Mario Bros. Movie", "super mario bros": "The Super Mario Bros. Movie", "super mario galaxy": "The Super Mario Galaxy Movie", "mario galaxy": "The Super Mario Galaxy Movie", minecraft: "A Minecraft Movie", "minecraft movie": "A Minecraft Movie", "sonic 3": "Sonic the Hedgehog 3", warcraft: "Warcraft", pikachu: "Detective Pikachu", "detective pikachu": "Detective Pikachu", rampage: "Rampage", uncharted: "Uncharted" },
    no: ["Mario", "Sonic", "Sonic 2", "Sonic the Hedgehog", "Tomb Raider", "Five Nights at Freddy's"],
  },
  "disney-remakes": {
    ok: { "lion king": "The Lion King", "beauty and the beast": "Beauty and the Beast", "beauty and beast": "Beauty and the Beast", aladdin: "Aladdin", "lilo and stitch": "Lilo & Stitch", stitch: "Lilo & Stitch", alice: "Alice in Wonderland", "jungle book": "The Jungle Book", maleficent: "Maleficent", mufasa: "Mufasa: The Lion King" },
    no: ["Cinderella", "Mulan", "Dumbo", "The Little Mermaid", "Maleficent 2"],
  },
  "mission-impossible-films": {
    ok: { fallout: "Fallout", "mission impossible fallout": "Fallout", "rogue nation": "Rogue Nation", "ghost protocol": "Ghost Protocol", "final reckoning": "The Final Reckoning", "dead reckoning": "Dead Reckoning", "mission impossible 2": "Mission: Impossible 2", "mission impossible": "Mission: Impossible", "mission impossible 3": "Mission: Impossible III", mi3: "Mission: Impossible III", "mission impossible 1": "Mission: Impossible", "dead reckoning part one": "Dead Reckoning" },
    // The films after III have real titles: their numbers alone don't count.
    no: ["Reckoning", "Mission Impossible 9", "Top Gun", "Protocol", "Mission Impossible 4", "Mission Impossible 5", "Mission Impossible 6", "Mission Impossible 7", "Mission Impossible 8", "MI4", "MI5", "MI6", "MI7", "MI8"],
  },
  "spider-man-films": {
    ok: { "brand new day": "Spider-Man: Brand New Day", "no way home": "Spider-Man: No Way Home", "far from home": "Spider-Man: Far From Home", "spiderman 3": "Spider-Man 3", homecoming: "Spider-Man: Homecoming", "spider-man": "Spider-Man", spiderman: "Spider-Man", "spider man 2": "Spider-Man 2", "amazing spider-man": "The Amazing Spider-Man" },
    no: ["The Amazing Spider-Man 2", "Into the Spider-Verse", "Venom", "Spider-Man 4", "Home"],
  },
  "dreamworks-films": {
    ok: { "shrek 2": "Shrek 2", "shrek the third": "Shrek the Third", "madagascar 3": "Madagascar 3", "kung fu panda 2": "Kung Fu Panda 2", "kung fu panda": "Kung Fu Panda", "how to train your dragon 2": "How to Train Your Dragon 2", "madagascar 2": "Madagascar: Escape 2 Africa" },
    no: ["Shrek", "Madagascar", "How to Train Your Dragon", "Kung Fu Panda 3", "Puss in Boots", "Shrek 3", "Shrek 4"],
  },
  "netflix-movies": {
    ok: { "kpop demon hunters": "KPop Demon Hunters", "k-pop demon hunters": "KPop Demon Hunters", "red notice": "Red Notice", "carry on": "Carry-On", "dont look up": "Don't Look Up", "adam project": "The Adam Project", "bird box": "Bird Box", "back in action": "Back in Action", swapped: "Swapped" },
    no: ["The Gray Man", "Extraction", "Glass Onion", "Bird", "Leave the World Behind", "War Machine"],
  },
  "highest-grossing-actors": {
    ok: { "tom holland": "Tom Holland", holland: "Tom Holland", "zoe saldana": "Zoe Saldaña", scarjo: "Scarlett Johansson", "scarlet johanson": "Scarlett Johansson", "chris pratt": "Chris Pratt", "samuel jackson": "Samuel L. Jackson", "samuel l jackson": "Samuel L. Jackson", rdj: "Robert Downey Jr.", "robert downey": "Robert Downey Jr.", cruise: "Tom Cruise", hemsworth: "Chris Hemsworth" },
    no: ["Tom", "Chris", "Chris Evans", "Tom Hanks", "Johnson", "Michael Jackson"],
  },
  "star-wars-screen-time": {
    ok: { luke: "Luke Skywalker", "han solo": "Han Solo", han: "Han Solo", leia: "Leia Organa", "princess leia": "Leia Organa", c3po: "C-3PO", threepio: "C-3PO", chewie: "Chewbacca", chewy: "Chewbacca", vader: "Darth Vader", "darth vader": "Darth Vader", r2d2: "R2-D2", r2: "R2-D2", "obi wan": "Obi-Wan Kenobi", kenobi: "Obi-Wan Kenobi" },
    no: ["Yoda", "Lando", "Boba Fett", "Palpatine", "Darth"],
  },
  "lotr-screen-time": {
    ok: { frodo: "Frodo", "frodo baggins": "Frodo", sam: "Sam", samwise: "Sam", aragorn: "Aragorn", strider: "Aragorn", gandalf: "Gandalf", "gandalf the grey": "Gandalf", pippin: "Pippin", merry: "Merry", gollum: "Gollum", smeagol: "Gollum", gimli: "Gimli / Legolas", legolas: "Gimli / Legolas" },
    no: ["Bilbo", "Boromir", "Sauron", "Saruman", "Arwen"],
  },
  "longest-running-broadway": {
    ok: { phantom: "The Phantom of the Opera", "phantom of the opera": "The Phantom of the Opera", chicago: "Chicago", "lion king": "The Lion King", wicked: "Wicked", cats: "Cats", "les mis": "Les Misérables", "les miserables": "Les Misérables", "chorus line": "A Chorus Line", "oh calcutta": "Oh! Calcutta!" },
    no: ["Hamilton", "Mamma Mia", "Rent", "The Book of Mormon", "Opera"],
  },
  "watched-finales": {
    ok: { mash: "M*A*S*H", "m*a*s*h": "M*A*S*H", cheers: "Cheers", fugitive: "The Fugitive", seinfeld: "Seinfeld", friends: "Friends", "magnum pi": "Magnum, P.I.", magnum: "Magnum, P.I.", "cosby show": "The Cosby Show", "all in the family": "All in the Family", "all in family": "All in the Family" },
    no: ["The Office", "Breaking Bad", "Game of Thrones", "Frasier", "Family"],
  },
  "most-episodes": {
    ok: { simpsons: "The Simpsons", gunsmoke: "Gunsmoke", svu: "Law & Order: Special Victims Unit", "law and order svu": "Law & Order: Special Victims Unit", lassie: "Lassie", "law and order": "Law & Order", "law & order": "Law & Order", ncis: "NCIS", "greys anatomy": "Grey's Anatomy", "family guy": "Family Guy" },
    no: ["South Park", "Bonanza", "NCIS: Los Angeles", "CSI", "Criminal Minds"],
  },

  // ── Games ──
  "best-selling-games": {
    ok: { tetris: "Tetris", minecraft: "Minecraft", "gta 5": "Grand Theft Auto V", "gta v": "Grand Theft Auto V", gta: "Grand Theft Auto V", "grand theft auto": "Grand Theft Auto V", rdr2: "Red Dead Redemption 2", "red dead redemption": "Red Dead Redemption 2", "wii sports": "Wii Sports", "mario kart 8": "Mario Kart 8", "mario kart": "Mario Kart 8", pubg: "PUBG", terraria: "Terraria" },
    no: ["GTA IV", "GTA 4", "Grand Theft Auto IV", "Fortnite", "Mario", "Pokemon", "Skyrim"],
  },
  "best-selling-switch-games": {
    ok: { "mario kart 8 deluxe": "Mario Kart 8 Deluxe", "mario kart": "Mario Kart 8 Deluxe", "animal crossing": "Animal Crossing: New Horizons", "new horizons": "Animal Crossing: New Horizons", "smash bros": "Super Smash Bros. Ultimate", smash: "Super Smash Bros. Ultimate", botw: "The Legend of Zelda: Breath of the Wild", "breath of the wild": "The Legend of Zelda: Breath of the Wild", "breath of wild": "The Legend of Zelda: Breath of the Wild", "mario odyssey": "Super Mario Odyssey", odyssey: "Super Mario Odyssey", "pokemon scarlet": "Pokémon Scarlet and Violet", violet: "Pokémon Scarlet and Violet", "sword and shield": "Pokémon Sword and Shield", shield: "Pokémon Sword and Shield", totk: "The Legend of Zelda: Tears of the Kingdom", "tears of the kingdom": "The Legend of Zelda: Tears of the Kingdom" },
    no: ["Zelda", "The Legend of Zelda", "Pokemon", "Mario", "Splatoon", "Super Mario Party"],
  },
  "best-selling-ps4-games": {
    ok: { "gta v": "Grand Theft Auto V", gta: "Grand Theft Auto V", "spider-man": "Marvel's Spider-Man", spiderman: "Marvel's Spider-Man", "god of war": "God of War", horizon: "Horizon Zero Dawn", "horizon zero dawn": "Horizon Zero Dawn", "uncharted 4": "Uncharted 4: A Thief's End", uncharted: "Uncharted 4: A Thief's End", "last of us": "The Last of Us Remastered", "the last of us": "The Last of Us Remastered", minecraft: "Minecraft", "black ops 3": "Call of Duty: Black Ops III", "call of duty": "Call of Duty: Black Ops III", cod: "Call of Duty: Black Ops III" },
    no: ["GTA IV", "Black Ops 2", "Black Ops 4", "Uncharted 3", "The Last of Us Part II", "FIFA", "Fortnite"],
  },
  "best-selling-wii-games": {
    ok: { "wii sports": "Wii Sports", sports: "Wii Sports", "mario kart wii": "Mario Kart Wii", "mario kart": "Mario Kart Wii", "wii sports resort": "Wii Sports Resort", "sports resort": "Wii Sports Resort", resort: "Wii Sports Resort", "wii resort": "Wii Sports Resort", "new super mario bros wii": "New Super Mario Bros. Wii", "new super mario bros": "New Super Mario Bros. Wii", "super mario bros": "New Super Mario Bros. Wii", "wii play": "Wii Play", play: "Wii Play", "wii fit": "Wii Fit", fit: "Wii Fit", "wii fit plus": "Wii Fit Plus", "fit plus": "Wii Fit Plus", brawl: "Super Smash Bros. Brawl", "smash bros": "Super Smash Bros. Brawl", "super smash bros brawl": "Super Smash Bros. Brawl" },
    no: ["Wii", "Mario", "Wii Music", "Wii Party", "Zelda", "Super Mario Galaxy", "Plus"],
  },
  "mario-games": {
    ok: { "mario kart 8": "Mario Kart 8 Deluxe", "mario kart 8 deluxe": "Mario Kart 8 Deluxe", "super mario bros": "Super Mario Bros.", "super mario brothers": "Super Mario Bros.", "mario bros": "Super Mario Bros.", "mario kart wii": "Mario Kart Wii", "new super mario bros": "New Super Mario Bros.", "mario odyssey": "Super Mario Odyssey", odyssey: "Super Mario Odyssey", "new super mario bros wii": "New Super Mario Bros. Wii", "mario kart ds": "Mario Kart DS", "super mario party": "Super Mario Party", "mario party": "Super Mario Party" },
    no: ["Mario Kart", "Mario", "Super Mario", "Mario Kart 7", "Super Mario World", "Super Mario 64", "Super Mario Galaxy"],
  },
  "pokemon-games": {
    ok: { "pokemon red": "Pokémon Red and Blue", red: "Pokémon Red and Blue", blue: "Pokémon Red and Blue", "red and blue": "Pokémon Red and Blue", "red blue": "Pokémon Red and Blue", scarlet: "Pokémon Scarlet and Violet", "pokemon violet": "Pokémon Scarlet and Violet", sword: "Pokémon Sword and Shield", "sword and shield": "Pokémon Sword and Shield", gold: "Pokémon Gold and Silver", "pokemon silver": "Pokémon Gold and Silver", diamond: "Pokémon Diamond and Pearl", pearl: "Pokémon Diamond and Pearl", "x and y": "Pokémon X and Y", "pokemon x": "Pokémon X and Y", sun: "Pokémon Sun and Moon", "pokemon moon": "Pokémon Sun and Moon", ruby: "Pokémon Ruby and Sapphire", sapphire: "Pokémon Ruby and Sapphire" },
    no: ["Pokemon", "Yellow", "Pokemon Yellow", "Emerald", "Black and White", "Pokemon Go", "Crystal"],
  },
  "video-game-franchises": {
    ok: { mario: "Mario", "super mario": "Mario", tetris: "Tetris", pokemon: "Pokémon", "call of duty": "Call of Duty", cod: "Call of Duty", gta: "Grand Theft Auto", "grand theft auto": "Grand Theft Auto", "gta 5": "Grand Theft Auto", "gta v": "Grand Theft Auto", "grand theft auto 5": "Grand Theft Auto", "mario bros": "Mario", "super mario bros.": "Mario", "mario kart": "Mario", minecraft: "Minecraft", fifa: "FIFA", "ea sports fc": "FIFA", "assassins creed": "Assassin's Creed" },
    no: ["Zelda", "Sonic", "Halo", "Final Fantasy", "Fortnite"],
  },
  "minecraft-mob-health": {
    ok: { warden: "Warden", "the warden": "Warden", wither: "Wither", "ender dragon": "Ender Dragon", dragon: "Ender Dragon", "iron golem": "Iron Golem", golem: "Iron Golem", ravager: "Ravager", "elder guardian": "Elder Guardian", "piglin brute": "Piglin Brute", brute: "Piglin Brute", enderman: "Enderman / Hoglin / Zoglin / Tamed wolf", hoglin: "Enderman / Hoglin / Zoglin / Tamed wolf", wolf: "Enderman / Hoglin / Zoglin / Tamed wolf" },
    no: ["Guardian", "Wither Skeleton", "Piglin", "Snow Golem", "Creeper", "Zombie", "Ghast"],
  },
  "minecraft-fuel": {
    ok: { "lava bucket": "Lava bucket", lava: "Lava bucket", "block of coal": "Block of coal", "coal block": "Block of coal", "dried kelp block": "Dried kelp block", kelp: "Dried kelp block", "blaze rod": "Blaze rod", coal: "Coal", charcoal: "Charcoal", boat: "Boat", "oak boat": "Boat", "boat with chest": "Boat with chest", "chest boat": "Boat with chest", "birch chest boat": "Boat with chest" },
    no: ["Wood", "Planks", "Stick", "Log", "Chest", "Water bucket"],
  },

  // ── Music ──
  "spotify-songs": {
    ok: { "blinding lights": "Blinding Lights", "shape of you": "Shape of You", "shape of u": "Shape of You", "sweater weather": "Sweater Weather", starboy: "Starboy", "as it was": "As It Was", "one dance": "One Dance", sunflower: "Sunflower", "someone you loved": "Someone You Loved" },
    no: ["Someone Like You", "Believer", "Perfect", "Shape", "Blinding"],
  },
  "youtube-music-videos": {
    ok: { despacito: "Despacito", "see you again": "See You Again", "shape of you": "Shape of You", "axel f": "Axel F", "crazy frog": "Axel F", "gangnam style": "Gangnam Style", gangnam: "Gangnam Style", "uptown funk": "Uptown Funk", "dame tu cosita": "Dame Tu Cosita", "waka waka": "Waka Waka" },
    no: ["Baby Shark", "Baby", "Sorry", "Roar", "See You"],
  },
  "grammy-wins": {
    ok: { beyonce: "Beyoncé", "georg solti": "Georg Solti", solti: "Georg Solti", "chick corea": "Chick Corea", "quincy jones": "Quincy Jones", "alison krauss": "Alison Krauss", kendrick: "Kendrick Lamar", "kendrick lamar": "Kendrick Lamar", "john williams": "John Williams", boulez: "Pierre Boulez" },
    no: ["Jay-Z", "Taylor Swift", "Stevie Wonder", "John", "William", "Adele"],
  },
  "grammy-nominations": {
    ok: { beyonce: "Beyoncé", "jay z": "Jay-Z", "jay-z": "Jay-Z", "paul mccartney": "Paul McCartney", mccartney: "Paul McCartney", "quincy jones": "Quincy Jones", "chick corea": "Chick Corea", "john williams": "John Williams", kanye: "Kanye West", ye: "Kanye West", "stevie wonder": "Stevie Wonder" },
    no: ["Taylor Swift", "Kendrick Lamar", "Drake", "Paul", "John Lennon"],
  },

  // ── People ──
  "instagram-followers": {
    ok: { instagram: "Instagram", ronaldo: "Cristiano Ronaldo", cr7: "Cristiano Ronaldo", messi: "Lionel Messi", "selena gomez": "Selena Gomez", "the rock": "Dwayne Johnson", "dwayne johnson": "Dwayne Johnson", "dwayne the rock johnson": "Dwayne Johnson", "kylie jenner": "Kylie Jenner", kylie: "Kylie Jenner", "ariana grande": "Ariana Grande", "kim kardashian": "Kim Kardashian", kim: "Kim Kardashian" },
    no: ["Kardashian", "Jenner", "Khloe Kardashian", "Kendall Jenner", "Taylor Swift", "Beyonce"],
  },
  "expensive-paintings": {
    ok: { "da vinci": "Leonardo da Vinci", leonardo: "Leonardo da Vinci", "salvator mundi": "Leonardo da Vinci", "de kooning": "Willem de Kooning", cezanne: "Paul Cézanne", klimt: "Gustav Klimt", gauguin: "Paul Gauguin", pollock: "Jackson Pollock", rembrandt: "Rembrandt", warhol: "Andy Warhol" },
    no: ["Picasso", "Van Gogh", "Monet", "Michelangelo", "Paul"],
  },
  "richest-people": {
    ok: { "elon musk": "Elon Musk", musk: "Elon Musk", "larry page": "Larry Page", brin: "Sergey Brin", bezos: "Jeff Bezos", "jeff bezos": "Jeff Bezos", zuckerberg: "Mark Zuckerberg", zuck: "Mark Zuckerberg", "larry ellison": "Larry Ellison", arnault: "Bernard Arnault", "jensen huang": "Jensen Huang" },
    no: ["Larry", "Bill Gates", "Warren Buffett", "Mark Cuban", "Steve Jobs"],
  },
  "highest-paid-athletes": {
    ok: { ronaldo: "Cristiano Ronaldo", canelo: "Canelo Álvarez", "canelo alvarez": "Canelo Álvarez", messi: "Lionel Messi", lebron: "LeBron James", "lebron james": "LeBron James", ohtani: "Shohei Ohtani", "steph curry": "Stephen Curry", curry: "Stephen Curry", rahm: "Jon Rahm", benzema: "Karim Benzema" },
    no: ["Neymar", "Mbappe", "Tiger Woods", "James Harden", "Kevin Durant"],
  },
  "x-followers": {
    ok: { "elon musk": "Elon Musk", elon: "Elon Musk", obama: "Barack Obama", "barack obama": "Barack Obama", ronaldo: "Cristiano Ronaldo", trump: "Donald Trump", "donald trump": "Donald Trump", modi: "Narendra Modi", rihanna: "Rihanna", nasa: "NASA", bieber: "Justin Bieber", "justin bieber": "Justin Bieber" },
    no: ["Taylor Swift", "Katy Perry", "Joe Biden", "Michelle Obama", "Justin Timberlake"],
  },
  "tiktok-followers": {
    ok: { "khaby lame": "Khaby Lame", khaby: "Khaby Lame", "charli damelio": "Charli D'Amelio", charli: "Charli D'Amelio", "mr beast": "MrBeast", mrbeast: "MrBeast", tiktok: "TikTok", "bella poarch": "Bella Poarch", bella: "Bella Poarch", "addison rae": "Addison Rae", addison: "Addison Rae", "willie salim": "Willie Salim", "zach king": "Zach King" },
    no: ["Dixie D'Amelio", "Will Smith", "The Rock", "Selena Gomez", "Beast"],
  },
  "longest-reigning-monarchs": {
    ok: { "elizabeth ii": "Elizabeth II", "elizabeth 2": "Elizabeth II", "queen elizabeth ii": "Elizabeth II", "elizabeth the second": "Elizabeth II", victoria: "Victoria", "queen victoria": "Victoria", "george iii": "George III", "george 3": "George III", "henry iii": "Henry III", "edward iii": "Edward III", "elizabeth i": "Elizabeth I", "elizabeth 1": "Elizabeth I", elizabeth: "Elizabeth I", "queen elizabeth": "Elizabeth I", "henry vi": "Henry VI", "henry viii": "Henry VIII", "henry 8": "Henry VIII", "henry the eighth": "Henry VIII" },
    no: ["Henry", "George", "Edward", "Henry VII", "Henry 7", "George II", "Elizabeth III", "Charles III"],
  },
  "baby-boy-names-2025": { ok: { liam: "Liam", noah: "Noah", oliver: "Oliver", theodore: "Theodore", MATEO: "Mateo" }, no: ["Lian", "Olivier", "Theo", "Henri", "Jame", "Elias", "Matteo"] },
  "baby-girl-names-2025": { ok: { olivia: "Olivia", charlotte: "Charlotte", emma: "Emma", sophia: "Sophia", mia: "Mia" }, no: ["Sophie", "Sofia", "Emily", "Amelie", "Isabel", "Evelynn"] },
  "mens-names-century": { ok: { james: "James", michael: "Michael", john: "John", william: "William", joseph: "Joseph" }, no: ["Jon", "Micheal", "Rob", "Dave", "Will", "Richie"] },
  "womens-names-century": { ok: { mary: "Mary", patricia: "Patricia", jennifer: "Jennifer", elizabeth: "Elizabeth", jessica: "Jessica" }, no: ["Marie", "Jenny", "Lynda", "Elisabeth", "Susanne", "Jessie"] },
  "common-surnames": { ok: { smith: "Smith", johnson: "Johnson", williams: "Williams", garcia: "Garcia", rodriguez: "Rodriguez" }, no: ["Smyth", "Johnston", "William", "Browne", "Davis", "Wilson"] },

  // ── Places and nature ──
  "tallest-mountains": {
    ok: { everest: "Mount Everest", "mt everest": "Mount Everest", "mount everest": "Mount Everest", k2: "K2", kangchenjunga: "Kangchenjunga", kanchenjunga: "Kangchenjunga", lhotse: "Lhotse", makalu: "Makalu", "cho oyu": "Cho Oyu", dhaulagiri: "Dhaulagiri", manaslu: "Manaslu" },
    no: ["Kilimanjaro", "Denali", "Annapurna", "K3", "Mont Blanc", "Mount"],
  },
  "largest-lakes": {
    ok: { caspian: "Caspian Sea", "caspian sea": "Caspian Sea", superior: "Lake Superior", "lake superior": "Lake Superior", victoria: "Lake Victoria", huron: "Lake Huron", michigan: "Lake Michigan", tanganyika: "Lake Tanganyika", baikal: "Lake Baikal", "great bear": "Great Bear Lake", "great bear lake": "Great Bear Lake" },
    no: ["Lake", "Erie", "Lake Ontario", "Great Slave Lake", "Great Salt Lake", "Dead Sea"],
  },
  "largest-us-lakes": {
    ok: { superior: "Lake Superior", "lake huron": "Lake Huron", michigan: "Lake Michigan", erie: "Lake Erie", "lake ontario": "Lake Ontario", "lake of the woods": "Lake of the Woods", "lake of woods": "Lake of the Woods", iliamna: "Iliamna Lake", "great salt lake": "Great Salt Lake", "salt lake": "Great Salt Lake" },
    no: ["Lake", "Lake Tahoe", "Great Bear Lake", "Lake Champlain", "Woods"],
  },
  "deepest-lakes": {
    ok: { baikal: "Lake Baikal", "lake baikal": "Lake Baikal", tanganyika: "Lake Tanganyika", "caspian sea": "Caspian Sea", viedma: "Lake Viedma", "o'higgins": "O'Higgins/San Martín Lake", "san martin": "O'Higgins/San Martín Lake", argentino: "Lake Argentino", malawi: "Lake Malawi", "lake nyasa": "Lake Malawi", "issyk kul": "Issyk-Kul" },
    no: ["Lake Superior", "Crater Lake", "Lake Tahoe", "Loch Ness", "Lake"],
  },
  "longest-rivers": {
    ok: { nile: "Nile", "nile river": "Nile", "the nile": "Nile", amazon: "Amazon", yangtze: "Yangtze", mississippi: "Mississippi", missouri: "Mississippi", yenisei: "Yenisei", "yellow river": "Yellow River", yellow: "Yellow River", ob: "Ob", parana: "Paraná" },
    no: ["Congo", "Danube", "Ganges", "River", "Thames", "Mekong"],
  },
  "largest-islands": {
    ok: { greenland: "Greenland", "new guinea": "New Guinea", "papua new guinea": "New Guinea", borneo: "Borneo", madagascar: "Madagascar", baffin: "Baffin Island", "baffin island": "Baffin Island", sumatra: "Sumatra", honshu: "Honshu", "great britain": "Great Britain", britain: "Great Britain" },
    no: ["Australia", "Iceland", "Ireland", "Japan", "Island", "Java"],
  },
  "populous-islands": {
    ok: { java: "Java", honshu: "Honshu", "great britain": "Great Britain", britain: "Great Britain", luzon: "Luzon", sumatra: "Sumatra", madagascar: "Madagascar", mindanao: "Mindanao", taiwan: "Taiwan" },
    no: ["Borneo", "Japan", "Ireland", "Sri Lanka", "Manhattan"],
  },
  "largest-deserts": {
    ok: { antarctica: "Antarctic Desert", antarctic: "Antarctic Desert", arctic: "Arctic Desert", sahara: "Sahara", "sahara desert": "Sahara", arabian: "Arabian Desert", "australian desert": "Great Australian Desert", gobi: "Gobi", "gobi desert": "Gobi", kalahari: "Kalahari", patagonia: "Patagonian Desert" },
    no: ["Mojave", "Atacama", "Desert", "Death Valley", "Namib"],
  },
  planets: { ok: { jupiter: "Jupiter", saturn: "Saturn", uranus: "Uranus", neptune: "Neptune", earth: "Earth", jupitar: "Jupiter" }, no: ["Venus", "Mars", "Mercury", "Pluto", "Moon", "Sun", "Ceres"] },
  "brightest-stars": {
    ok: { sirius: "Sirius", canopus: "Canopus", "alpha centauri": "Alpha Centauri", arcturus: "Arcturus", vega: "Vega", capella: "Capella", rigel: "Rigel", procyon: "Procyon" },
    no: ["Betelgeuse", "Polaris", "Sun", "North Star", "Venus", "Centauri B"],
  },
  "canadian-provinces": { ok: { ontario: "Ontario", quebec: "Quebec", bc: "British Columbia", "british columbia": "British Columbia", alberta: "Alberta", manitoba: "Manitoba", saskatchewan: "Saskatchewan", "nova scotia": "Nova Scotia", "new brunswick": "New Brunswick" }, no: ["Yukon", "Newfoundland", "PEI", "Toronto", "British"] },
  "populous-canadian-cities": { ok: { toronto: "Toronto", montreal: "Montreal", calgary: "Calgary", ottawa: "Ottawa", edmonton: "Edmonton", winnipeg: "Winnipeg", mississauga: "Mississauga", vancouver: "Vancouver" }, no: ["Quebec City", "Halifax", "Hamilton", "Victoria", "Ontario"] },
  "populous-us-counties": {
    ok: { "los angeles": "Los Angeles County", "la county": "Los Angeles County", la: "Los Angeles County", cook: "Cook County", "cook county": "Cook County", harris: "Harris County", maricopa: "Maricopa County", "san diego": "San Diego County", "orange county": "Orange County", orange: "Orange County", miami: "Miami-Dade County", "miami dade": "Miami-Dade County", dallas: "Dallas County" },
    no: ["County", "Kings County", "Queens", "Chicago", "Houston", "Phoenix", "Clark County"],
  },
  "tallest-buildings": {
    ok: { "burj khalifa": "Burj Khalifa", burj: "Burj Khalifa", khalifa: "Burj Khalifa", "merdeka 118": "Merdeka 118", merdeka: "Merdeka 118", "shanghai tower": "Shanghai Tower", shanghai: "Shanghai Tower", "clock tower": "Makkah Royal Clock Tower", "abraj al bait": "Makkah Royal Clock Tower", "ping an": "Ping An Finance Center", "lotte world tower": "Lotte World Tower", lotte: "Lotte World Tower", "one world trade center": "One World Trade Center", "freedom tower": "One World Trade Center", "world trade center": "One World Trade Center", "ctf finance centre": "CTF Finance Centre (Guangzhou / Tianjin)" },
    no: ["Tower", "Empire State Building", "Taipei 101", "Willis Tower", "Petronas Towers", "Eiffel Tower"],
  },
  "largest-stadiums": {
    ok: { "narendra modi stadium": "Narendra Modi Stadium", "narendra modi": "Narendra Modi Stadium", rungrado: "Rungrado 1st of May Stadium", "may day stadium": "Rungrado 1st of May Stadium", "michigan stadium": "Michigan Stadium", "big house": "Michigan Stadium", michigan: "Michigan Stadium", "beaver stadium": "Beaver Stadium", "penn state": "Beaver Stadium", "ohio stadium": "Ohio Stadium", "ohio state": "Ohio Stadium", horseshoe: "Ohio Stadium", "kyle field": "Kyle Field", "texas a&m": "Kyle Field", "tiger stadium": "Tiger Stadium", lsu: "Tiger Stadium", "death valley": "Tiger Stadium", "neyland stadium": "Neyland Stadium", neyland: "Neyland Stadium", tennessee: "Neyland Stadium" },
    no: ["Stadium", "Wembley", "Camp Nou", "Rose Bowl", "Texas", "Alabama", "Field"],
  },
  "theme-parks": {
    ok: { "magic kingdom": "Magic Kingdom", "shanghai disney": "Shanghai Disneyland", "shanghai disney resort": "Shanghai Disneyland", "disney shanghai": "Shanghai Disneyland", "ocean kingdom": "Chimelong Ocean Kingdom", "california disneyland": "Disneyland", "disney world": "Magic Kingdom", disneyland: "Disneyland", "universal studios japan": "Universal Studios Japan", usj: "Universal Studios Japan", "universal japan": "Universal Studios Japan", "tokyo disneyland": "Tokyo Disneyland", "shanghai disneyland": "Shanghai Disneyland", chimelong: "Chimelong Ocean Kingdom", disneysea: "Tokyo DisneySea", "tokyo disneysea": "Tokyo DisneySea", "disney sea": "Tokyo DisneySea", epcot: "Epcot" },
    no: ["Disney", "Universal Studios", "Universal", "Tokyo Disney", "Disneyland Paris", "Animal Kingdom", "Six Flags", "Kingdom", "Universal Studios Florida"],
  },
  "visited-art-museums": {
    ok: { louvre: "Louvre", "the louvre": "Louvre", vatican: "Vatican Museums", "vatican museums": "Vatican Museums", "national museum of korea": "National Museum of Korea", "british museum": "British Museum", british: "British Museum", "the met": "Metropolitan Museum of Art", met: "Metropolitan Museum of Art", metropolitan: "Metropolitan Museum of Art", "metropolitan museum of art": "Metropolitan Museum of Art", "russian museum": "State Russian Museum", "national museum of anthropology": "National Museum of Anthropology", tate: "Tate Modern", "tate modern": "Tate Modern" },
    no: ["Museum", "MoMA", "Hermitage", "Uffizi", "National Gallery", "Smithsonian", "National Museum"],
  },
  "largest-empires": {
    ok: { "british empire": "British Empire", british: "British Empire", britain: "British Empire", mongol: "Mongol Empire", mongols: "Mongol Empire", mongolian: "Mongol Empire", "russian empire": "Russian Empire", russia: "Russian Empire", qing: "Qing dynasty", "qing dynasty": "Qing dynasty", spanish: "Spanish Empire", spain: "Spanish Empire", french: "French colonial empire", france: "French colonial empire", abbasid: "Abbasid Caliphate", umayyad: "Umayyad Caliphate" },
    no: ["Empire", "Roman Empire", "Ottoman", "Persian", "Rome", "Soviet Union", "Dynasty", "Caliphate"],
  },
  "common-street-names": {
    ok: { second: "Second Street", "2nd street": "Second Street", "second st": "Second Street", third: "Third Street", "3rd": "Third Street", first: "First Street", "1st street": "First Street", fourth: "Fourth Street", park: "Park Street", "park avenue": "Park Street", fifth: "Fifth Street", main: "Main Street", "main street": "Main Street", "main st": "Main Street", sixth: "Sixth Street", "6th st": "Sixth Street" },
    no: ["Street", "Seventh", "7th Street", "Oak", "Elm Street", "Broadway", "Maple"],
  },

  // ── Companies, brands and apps ──
  "fortune-500": { ok: { amazon: "Amazon", walmart: "Walmart", unitedhealth: "UnitedHealth", "united healthcare": "UnitedHealth", apple: "Apple", mckesson: "McKesson", google: "Alphabet", alphabet: "Alphabet", cvs: "CVS", "cvs health": "CVS", berkshire: "Berkshire Hathaway", "berkshire hathaway": "Berkshire Hathaway", amzn: "Amazon", wmt: "Walmart", unh: "UnitedHealth", aapl: "Apple", mck: "McKesson", googl: "Alphabet", "brk.b": "Berkshire Hathaway", "BRK.A": "Berkshire Hathaway", "$CVS": "CVS" }, no: ["MSFT", "XOM", "COST", "TSLA", "Microsoft", "Exxon", "Costco", "Meta", "United Airlines", "Tesla"] },
  "peak-market-value": { ok: { nvidia: "Nvidia", apple: "Apple", google: "Alphabet", microsoft: "Microsoft", amazon: "Amazon", aramco: "Saudi Aramco", "saudi aramco": "Saudi Aramco", spacex: "SpaceX", "space x": "SpaceX", spcx: "SpaceX", "$SPCX": "SpaceX", tsmc: "TSMC", "taiwan semiconductor": "TSMC", tsm: "TSMC", "$TSM": "TSMC", "2330": "TSMC", nvda: "Nvidia", aapl: "Apple", googl: "Alphabet", goog: "Alphabet", msft: "Microsoft", amzn: "Amazon", "2222": "Saudi Aramco" }, no: ["TSLA", "META", "BRK.B", "AVGO", "Tesla", "Meta", "Facebook", "Berkshire Hathaway", "Samsung", "OpenAI"] },
  "largest-us-banks": { ok: { "jpmorgan chase": "JPMorgan Chase", chase: "JPMorgan Chase", "jp morgan": "JPMorgan Chase", "bank of america": "Bank of America", bofa: "Bank of America", citi: "Citigroup", citibank: "Citigroup", "wells fargo": "Wells Fargo", wells: "Wells Fargo", goldman: "Goldman Sachs", "goldman sachs": "Goldman Sachs", "morgan stanley": "Morgan Stanley", "us bank": "U.S. Bancorp", "capital one": "Capital One", jpm: "JPMorgan Chase", bac: "Bank of America", c: "Citigroup", wfc: "Wells Fargo", gs: "Goldman Sachs", ms: "Morgan Stanley", usb: "U.S. Bancorp", cof: "Capital One" }, no: ["PNC", "SCHW", "AXP", "TD", "Bank", "TD Bank", "PNC", "HSBC", "American Express", "Charles Schwab"] },
  "largest-companies-revenue": { ok: { amazon: "Amazon", walmart: "Walmart", "state grid": "State Grid", unitedhealth: "UnitedHealth Group", "united healthcare": "UnitedHealth Group", unh: "UnitedHealth Group", aramco: "Saudi Aramco", apple: "Apple", mckesson: "McKesson", google: "Alphabet", alphabet: "Alphabet", amzn: "Amazon", wmt: "Walmart", "2222": "Saudi Aramco", aapl: "Apple", goog: "Alphabet" }, no: ["MSFT", "XOM", "CVS", "Microsoft", "Exxon", "CVS Health", "China National Petroleum", "Sinopec", "Toyota", "China", "Saudi Arabia"] },
  "chain-locations": { ok: { subway: "Subway", starbucks: "Starbucks", mcdonalds: "McDonald's", "mcdonald's": "McDonald's", "hunt brothers": "Hunt Brothers Pizza", dunkin: "Dunkin'", "dunkin donuts": "Dunkin'", "taco bell": "Taco Bell", dominos: "Domino's", "domino's pizza": "Domino's", "burger king": "Burger King", bk: "Burger King", sbux: "Starbucks", mcd: "McDonald's", dpz: "Domino's" }, no: ["WEN", "CMG", "YUM", "Wendy's", "Pizza Hut", "KFC", "Chick-fil-A", "Pizza", "Burger"] },
  "car-brands-2025": { ok: { toyota: "Toyota", ford: "Ford", chevy: "Chevrolet", chevrolet: "Chevrolet", honda: "Honda", hyundai: "Hyundai", hundai: "Hyundai", nissan: "Nissan", kia: "Kia", gmc: "GMC", tm: "Toyota", f: "Ford", hmc: "Honda" }, no: ["GM", "TSLA", "STLA", "Tesla", "Subaru", "Jeep", "GM", "BMW", "Volkswagen"] },
  "most-valuable-brands": { ok: { google: "Google", apple: "Apple", microsoft: "Microsoft", amazon: "Amazon", nvidia: "Nvidia", facebook: "Facebook", instagram: "Instagram", tencent: "Tencent" }, no: ["Meta", "Coca-Cola", "Nike", "Tesla", "Samsung", "McDonald's"] },
  "most-downloaded-apps-2025": { ok: { chatgpt: "ChatGPT", "chat gpt": "ChatGPT", instagram: "Instagram", insta: "Instagram", tiktok: "TikTok", "tik tok": "TikTok", whatsapp: "WhatsApp", capcut: "CapCut", "tiktok lite": "TikTok Lite", netflix: "Netflix", facebook: "Facebook" }, no: ["YouTube", "Snapchat", "Temu", "Threads", "Messenger", "Lite", "Facebook Lite"] },
  "youtube-subscribers": { ok: { mrbeast: "MrBeast", "mr beast": "MrBeast", "t-series": "T-Series", tseries: "T-Series", cocomelon: "Cocomelon", "set india": "SET India", "vlad and niki": "Vlad and Niki", "stokes twins": "Stokes Twins", "kids diana show": "Kids Diana Show", "diana show": "Kids Diana Show", kimpro: "KIMPRO" }, no: ["PewDiePie", "Like Nastya", "WWE", "Dude Perfect", "India", "Twins"] },
  "media-franchises": { ok: { pokemon: "Pokémon", "mickey mouse": "Mickey Mouse & Friends", mickey: "Mickey Mouse & Friends", "winnie the pooh": "Winnie-the-Pooh", pooh: "Winnie-the-Pooh", "star wars": "Star Wars", "disney princess": "Disney Princess", anpanman: "Anpanman", marvel: "Marvel Cinematic Universe", mcu: "Marvel Cinematic Universe", barbie: "Barbie" }, no: ["Disney", "Harry Potter", "Hello Kitty", "Batman", "Mario", "Friends"] },
  "best-selling-book-series": { ok: { "harry potter": "Harry Potter", "one piece": "One Piece", goosebumps: "Goosebumps", "perry mason": "Perry Mason", "diary of a wimpy kid": "Diary of a Wimpy Kid", "wimpy kid": "Diary of a Wimpy Kid", "choose your own adventure": "Choose Your Own Adventure", "berenstain bears": "Berenstain Bears", "berenstein bears": "Berenstain Bears", "mr men": "Mr. Men / Sweet Valley High / Noddy", "sweet valley high": "Mr. Men / Sweet Valley High / Noddy", noddy: "Mr. Men / Sweet Valley High / Noddy" }, no: ["Lord of the Rings", "Twilight", "Percy Jackson", "Narnia", "Nancy Drew", "Diary"] },

  // ── Surveys and everyday ──
  "us-blood-types": { ok: { "o+": "O+", "o positive": "O+", "a+": "A+", "b+": "B+", "o-": "O−", "o negative": "O−", "a-": "A−", "ab+": "AB+", "ab positive": "AB+", "b-": "B−", "ab-": "AB−", "ab negative": "AB−" }, no: ["O", "A", "B", "AB", "C+", "positive", "negative"] },
  "survey-pizza-topping": { ok: { pepperoni: "Pepperoni", peperoni: "Pepperoni", sausage: "Sausage", cheese: "Extra cheese", "extra cheese": "Extra cheese", mushroom: "Mushrooms", mushrooms: "Mushrooms", chicken: "Chicken", bacon: "Bacon", peppers: "Peppers", "green peppers": "Peppers", pineapple: "Pineapple", hawaiian: "Pineapple" }, no: ["Ham", "Olives", "Onions", "Jalapenos", "Anchovies", "Meatball", "Extra"] },
  "survey-ice-cream": { ok: { chocolate: "Chocolate", vanilla: "Vanilla", strawberry: "Strawberry", "mint chocolate chip": "Mint chocolate chip", "mint chip": "Mint chocolate chip", mint: "Mint chocolate chip", "butter pecan": "Butter pecan", "cookie dough": "Cookie dough", "cookies and cream": "Cookies & cream", oreo: "Cookies & cream", coffee: "Coffee / Chocolate peanut butter", "chocolate peanut butter": "Coffee / Chocolate peanut butter" }, no: ["Rocky road", "Chocolate chip", "Pistachio", "Neapolitan", "Cookies", "Chip", "Caramel"] },
  "survey-cheese": { ok: { cheddar: "Cheddar", american: "American", mozzarella: "Mozzarella", swiss: "Swiss", "colby jack": "Colby Jack / Monterey Jack", "monterey jack": "Colby Jack / Monterey Jack", "pepper jack": "Pepper Jack", provolone: "Provolone", "blue cheese": "Blue / Gouda", gouda: "Blue / Gouda" }, no: ["Jack", "Brie", "Parmesan", "Feta", "Goat", "Cream cheese"] },
  "survey-thanksgiving-pie": { ok: { pumpkin: "Pumpkin", "pumpkin pie": "Pumpkin", apple: "Apple", "apple pie": "Apple", pecan: "Pecan", "sweet potato": "Sweet potato", "sweet potato pie": "Sweet potato", chocolate: "Chocolate", cherry: "Cherry", "cherry pie": "Cherry" }, no: ["Potato", "Key lime", "Blueberry", "Pie", "Lemon meringue", "Peach"] },
  "survey-sport-to-watch": { ok: { football: "Football", nfl: "Football", basketball: "Basketball", nba: "Basketball", baseball: "Baseball", soccer: "Soccer", hockey: "Hockey", "ice hockey": "Hockey", volleyball: "Volleyball / Auto racing / MMA", nascar: "Volleyball / Auto racing / MMA", ufc: "Volleyball / Auto racing / MMA" }, no: ["Golf", "Tennis", "Boxing", "Wrestling", "Cricket"] },
  "survey-month": { ok: { december: "December", dec: "December", october: "October", june: "June", may: "May", july: "July", april: "April", september: "September", sept: "September" }, no: ["January", "February", "March", "August", "November", "Mar"] },
  // ── Added November 2026 ──
  "stanley-cups": {
    ok: { habs: "Montreal Canadiens", "montreal canadians": "Montreal Canadiens", canadians: "Montreal Canadiens", leafs: "Toronto Maple Leafs", "maple leaf": "Toronto Maple Leafs", "red wing": "Detroit Red Wings", "boston bruins": "Boston Bruins", bruins: "Boston Bruins", "black hawks": "Chicago Blackhawks", oilers: "Edmonton Oilers", "edmonton oiler": "Edmonton Oilers", pens: "Pittsburgh Penguins", penguin: "Pittsburgh Penguins", "ny rangers": "Rangers / Islanders / Senators", islanders: "Rangers / Islanders / Senators", "ottawa senators": "Rangers / Islanders / Senators" },
    no: ["Kings", "Lightning", "Avalanche", "Devils", "Panthers", "Hurricanes", "Flyers", "Golden Knights"],
  },
  "golf-majors": {
    ok: { "jack nicklaus": "Jack Nicklaus", nicklaus: "Jack Nicklaus", "jack nicholas": "Jack Nicklaus", "golden bear": "Jack Nicklaus", tiger: "Tiger Woods", "tiger wood": "Tiger Woods", hagen: "Walter Hagen", "ben hogan": "Ben Hogan", "gary player": "Gary Player", "tom watson": "Tom Watson", "arnold palmer": "Palmer / Snead / Sarazen / Jones / Vardon", arnie: "Palmer / Snead / Sarazen / Jones / Vardon", "sam snead": "Palmer / Snead / Sarazen / Jones / Vardon", "bobby jones": "Palmer / Snead / Sarazen / Jones / Vardon" },
    no: ["Phil Mickelson", "Rory McIlroy", "Scottie Scheffler", "Nick Faldo", "Seve Ballesteros", "Brooks Koepka"],
  },
  "olympic-medalists": {
    ok: { phelps: "Michael Phelps", "micheal phelps": "Michael Phelps", latynina: "Larisa Latynina", "marit bjorgen": "Marit Bjørgen", bjorgen: "Marit Bjørgen", andrianov: "Nikolai Andrianov", "katie ledecky": "Ledecky / Fontana / Bjørndalen / Werth / McKeon", ledecky: "Ledecky / Fontana / Bjørndalen / Werth / McKeon", "arianna fontana": "Ledecky / Fontana / Bjørndalen / Werth / McKeon", "emma mckeon": "Ledecky / Fontana / Bjørndalen / Werth / McKeon", "ole einar bjorndalen": "Ledecky / Fontana / Bjørndalen / Werth / McKeon" },
    no: ["Usain Bolt", "Simone Biles", "Ryan Lochte", "Carl Lewis", "Mark Spitz", "Paavo Nurmi"],
  },
  "ballon-dor": {
    ok: { messi: "Lionel Messi", "lionel mesi": "Lionel Messi", ronaldo: "Cristiano Ronaldo", cr7: "Cristiano Ronaldo", "christiano ronaldo": "Cristiano Ronaldo", cruyff: "Johan Cruyff", "johann cruyff": "Johan Cruyff", platini: "Michel Platini", "van basten": "Marco van Basten", "marco van basten": "Marco van Basten", beckenbauer: "Di Stéfano / Beckenbauer / Keegan / Rummenigge / Ronaldo Nazário", "di stefano": "Di Stéfano / Beckenbauer / Keegan / Rummenigge / Ronaldo Nazário", r9: "Di Stéfano / Beckenbauer / Keegan / Rummenigge / Ronaldo Nazário", "ronaldo nazario": "Di Stéfano / Beckenbauer / Keegan / Rummenigge / Ronaldo Nazário", "kevin keegan": "Di Stéfano / Beckenbauer / Keegan / Rummenigge / Ronaldo Nazário" },
    no: ["Pelé", "Maradona", "Zidane", "Ronaldinho", "Modric", "Dembélé", "Kaka", "Harry Kane"],
  },
  "nfl-receiving-yards": {
    ok: { "jerry rice": "Jerry Rice", rice: "Jerry Rice", "larry fitzgerald": "Larry Fitzgerald", "larry fitzgerlad": "Larry Fitzgerald", "terrell owens": "Terrell Owens", "T.O.": "Terrell Owens", "randy moss": "Randy Moss", "isaac bruce": "Isaac Bruce", "tony gonzalez": "Tony Gonzalez", "tony gonzales": "Tony Gonzalez", "tim brown": "Tim Brown", "steve smith": "Steve Smith Sr." },
    no: ["Antonio Brown", "Brown", "Smith", "Marvin Harrison", "Reggie Wayne", "Calvin Johnson", "Travis Kelce", "Emmitt Smith"],
  },
  "ncaa-basketball-titles": {
    ok: { ucla: "UCLA", kentucky: "Kentucky", "north carolina": "North Carolina", unc: "North Carolina", uconn: "UConn", connecticut: "UConn", duke: "Duke", indiana: "Indiana", kansas: "Kansas", florida: "Florida / Villanova", villanova: "Florida / Villanova" },
    no: ["Michigan", "Michigan State", "Louisville", "NC State", "Kansas State", "Florida State", "Gonzaga", "Syracuse", "Arizona"],
  },
  "nfl-rushing-yards": {
    ok: { "emmitt smith": "Emmitt Smith", "emmit smith": "Emmitt Smith", "walter payton": "Walter Payton", "walter peyton": "Walter Payton", "frank gore": "Frank Gore", "barry sanders": "Barry Sanders", "adrian peterson": "Adrian Peterson", "curtis martin": "Curtis Martin", "derrick henry": "Derrick Henry", "derek henry": "Derrick Henry", "ladanian tomlinson": "LaDainian Tomlinson", tomlinson: "LaDainian Tomlinson", smith: "Emmitt Smith" },
    no: ["Jim Brown", "Eric Dickerson", "Marshawn Lynch", "Jerome Bettis", "Tony Dorsett", "Saquon Barkley"],
  },
  "oscar-wins-films": {
    ok: { "ben hur": "Ben-Hur", titanic: "Titanic", "return of the king": "The Return of the King", "lord of the rings": "The Return of the King", lotr: "The Return of the King", "westside story": "West Side Story", gigi: "Gigi", "last emperor": "The Last Emperor", "the english patient": "The English Patient", "gone with the wind": "Gone with the Wind / Amadeus / Gandhi / Cabaret / …", amadeus: "Gone with the Wind / Amadeus / Gandhi / Cabaret / …", "slumdog millionare": "Gone with the Wind / Amadeus / Gandhi / Cabaret / …", "my fair lady": "Gone with the Wind / Amadeus / Gandhi / Cabaret / …" },
    no: ["The Godfather", "Everything Everywhere All at Once", "Oppenheimer", "Casablanca", "Schindler's List", "La La Land"],
  },
  "oscar-acting-nominations": {
    ok: { streep: "Meryl Streep", "meryl strep": "Meryl Streep", "katherine hepburn": "Katharine Hepburn", hepburn: "Katharine Hepburn", "jack nicolson": "Jack Nicholson", "betty davis": "Bette Davis", "lawrence olivier": "Laurence Olivier", denzel: "Tracy / Washington / Newman / Pacino", "al pacino": "Tracy / Washington / Newman / Pacino", "paul newman": "Tracy / Washington / Newman / Pacino", "spencer tracy": "Tracy / Washington / Newman / Pacino" },
    no: ["Audrey Hepburn", "Daniel Day-Lewis", "Leonardo DiCaprio", "Tom Hanks", "Cate Blanchett", "Marlon Brando"],
  },
  "netflix-series": {
    ok: { "squid games": "Squid Game", wednesday: "Wednesday", adolecence: "Adolescence", "stranger thing": "Stranger Things", "i will find you": "I Will Find You", dahmer: "Dahmer", "monster the jeffrey dahmer story": "Dahmer", bridgerton: "Bridgerton", "queens gambit": "The Queen's Gambit" },
    no: ["Money Heist", "The Crown", "Ozark", "You", "The Witcher", "Bird Box", "Red Notice"],
  },
  "broadway-grosses": {
    ok: { "lion king": "The Lion King", wicked: "Wicked", phantom: "The Phantom of the Opera", "phantom of the opera": "The Phantom of the Opera", hamilton: "Hamilton", "book of mormon": "The Book of Mormon", chicago: "Chicago", aladin: "Aladdin", "mama mia": "Mamma Mia!" },
    no: ["Les Misérables", "Cats", "Hadestown", "Rent", "Moulin Rouge", "Frozen"],
  },
  "fast-food-sales": {
    ok: { mcdonalds: "McDonald's", "mcdonald's": "McDonald's", "mickey ds": "McDonald's", starbucks: "Starbucks", "chick fil a": "Chick-fil-A", chickfila: "Chick-fil-A", "taco bel": "Taco Bell", wendys: "Wendy's", "dunkin donuts": "Dunkin'", dunkin: "Dunkin'", chipotle: "Chipotle", "burger king": "Burger King", mcd: "McDonald's", sbux: "Starbucks", cmg: "Chipotle", wen: "Wendy's" },
    no: ["DPZ", "YUM", "QSR", "Subway", "Domino's", "Popeyes", "Sonic", "Panera", "KFC", "Pizza Hut", "Burger"],
  },
  "us-vehicles-2025": {
    ok: { f150: "Ford F-Series", "f-150": "Ford F-Series", "ford f series": "Ford F-Series", silverado: "Chevrolet Silverado", "chevy silverado": "Chevrolet Silverado", rav4: "Toyota RAV4", "honda crv": "Honda CR-V", "dodge ram": "Ram pickup", "ram 1500": "Ram pickup", "gmc sierra": "GMC Sierra", equinox: "Chevrolet Equinox", camry: "Toyota Camry", "toyota camery": "Toyota Camry" },
    no: ["Tesla Model Y", "Honda Civic", "Toyota Corolla", "Toyota Tacoma", "Jeep Grand Cherokee", "Ford", "Toyota", "Chevrolet"],
  },
  "best-selling-cars-ever": {
    ok: { corolla: "Toyota Corolla", "toyota corola": "Toyota Corolla", "f-150": "Ford F-Series", "f series": "Ford F-Series", "vw golf": "Volkswagen Golf", golf: "Volkswagen Golf", passat: "Volkswagen Passat", "honda civic": "Honda Civic", camry: "Toyota Camry", "ford fiesta": "Ford Fiesta", beetle: "Volkswagen Beetle", "vw bug": "Volkswagen Beetle", "volkswagon beetle": "Volkswagen Beetle" },
    no: ["Model T", "Ford Model T", "Honda Accord", "Ford Focus", "Toyota RAV4", "Lada", "Toyota", "Volkswagen"],
  },
  "most-visited-websites": {
    ok: { youtube: "YouTube", "you tube": "YouTube", facebook: "Facebook", instagram: "Instagram", insta: "Instagram", chatgpt: "ChatGPT", "chat gpt": "ChatGPT", twitter: "X", x: "X", reddit: "Reddit", bing: "Bing / TikTok", tiktok: "Bing / TikTok" },
    no: ["Google", "Wikipedia", "Amazon", "Yahoo", "WhatsApp", "Netflix", "Baidu", "Gmail"],
  },
  "survey-programming-languages": {
    ok: { javascript: "JavaScript", js: "JavaScript", "java script": "JavaScript", html: "HTML/CSS", css: "HTML/CSS", sql: "SQL", postgres: "SQL", python: "Python", pyhton: "Python", bash: "Bash/Shell", shell: "Bash/Shell", powershell: "Bash/Shell" },
    no: ["Java", "TypeScript", "C#", "C++", "C", "Go", "Rust", "PHP"],
  },
  "us-rivers": {
    ok: { "missouri river": "Missouri", missouri: "Missouri", missisippi: "Mississippi", "mississippi river": "Mississippi", yukon: "Yukon", "rio grande": "Rio Grande", "saint lawrence": "St. Lawrence", "st lawrence river": "St. Lawrence", arkansas: "Arkansas", "colorado river": "Colorado", atchafalaya: "Atchafalaya" },
    no: ["Ohio", "Columbia", "Snake", "Red", "Hudson", "Tennessee", "Amazon"],
  },
  // ── Chicago ──
  "chicago-race-ethnicity": {
    ok: { white: "White", caucasian: "White", hispanic: "Hispanic or Latino", latino: "Hispanic or Latino", latinx: "Hispanic or Latino", "hispanic/latino": "Hispanic or Latino", black: "Black", "african american": "Black", "african-american": "Black", asian: "Asian", "asian american": "Asian", multiracial: "Two or more races", mixed: "Two or more races", "two or more": "Two or more races", biracial: "Two or more races" },
    no: ["Native American", "Pacific Islander", "Other", "Mexican", "Polish", "Irish"],
  },
  "chicago-languages": {
    ok: { polish: "Polish", polsih: "Polish", chinese: "Chinese", mandarin: "Chinese", cantonese: "Chinese", tagalog: "Tagalog", filipino: "Tagalog", arabic: "Arabic", urdu: "Urdu", gujarati: "Gujarati", gujrati: "Gujarati", russian: "Russian", rusian: "Russian" },
    no: ["Spanish", "English", "Hindi", "Korean", "Ukrainian", "Greek", "Italian", "German"],
  },
  "chicago-tallest-buildings": {
    ok: { "sears tower": "Willis Tower", willis: "Willis Tower", "willis towers": "Willis Tower", "trump tower": "Trump International Hotel and Tower", "st regis": "St. Regis Chicago", "saint regis": "St. Regis Chicago", "vista tower": "St. Regis Chicago", aon: "Aon Center", "aon centre": "Aon Center", "standard oil building": "Aon Center", "john hancock center": "875 North Michigan Avenue", hancock: "875 North Michigan Avenue", "hancock tower": "875 North Michigan Avenue", "875 n michigan": "875 North Michigan Avenue", "franklin center": "Franklin Center", "at&t corporate center": "Franklin Center", "two prudential plaza": "Two Prudential Plaza", "2 prudential plaza": "Two Prudential Plaza", "two pru": "Two Prudential Plaza", "one chicago": "One Chicago East Tower" },
    no: ["Aqua", "Marina City", "Tribune Tower", "NEMA Chicago", "311 South Wacker", "Lake Point Tower", "Wrigley Building", "One Prudential Plaza", "900 North Michigan"],
  },
  "chicago-l-stations": {
    ok: { lake: "Lake (Red Line)", "lake/state": "Lake (Red Line)", "o'hare": "O'Hare", ohare: "O'Hare", "o'hare airport": "O'Hare", "clark/lake": "Clark/Lake", "clark and lake": "Clark/Lake", "state/lake": "State/Lake", "state and lake": "State/Lake", chicago: "Chicago (Red Line)", "chicago/state": "Chicago (Red Line)", fullerton: "Fullerton", fulerton: "Fullerton", washington: "Washington (Blue Line)", "washington/dearborn": "Washington (Blue Line)", belmont: "Belmont (Red Line)" },
    no: ["Roosevelt", "Grand", "Addison", "Washington/Wabash", "Jackson", "Monroe", "Midway", "Howard", "95th/Dan Ryan"],
  },
  "chicago-sports-titles": {
    ok: { bears: "Bears", "chicago bears": "Bears", "da bears": "Bears", blackhawks: "Blackhawks", "black hawks": "Blackhawks", hawks: "Blackhawks", bulls: "Bulls", "chicago bulls": "Bulls", cubs: "Cubs", cubbies: "Cubs", "white sox": "White Sox", "whitesox": "White Sox", sox: "White Sox", sky: "Sky", "chicago sky": "Sky", fire: "Fire", "chicago fire": "Fire" },
    no: ["Cardinals", "Chicago Cardinals", "Red Stars", "Wolves", "Stags", "Chicago"],
  },
  "chicago-mayors": {
    ok: { "richard m daley": "Richard M. Daley", "richie daley": "Richard M. Daley", "daley jr": "Richard M. Daley", "richard m. daly": "Richard M. Daley", "richard j daley": "Richard J. Daley", "daley sr": "Richard J. Daley", "boss daley": "Richard J. Daley", "ed kelly": "Edward Kelly", "edward kelly": "Edward Kelly", "big bill thompson": "William Hale Thompson", "william hale thompson": "William Hale Thompson", "carter harrison jr": "Carter Harrison Jr.", "carter harrison iv": "Carter Harrison Jr.", "carter harrison sr": "Carter Harrison Sr.", "carter harrison iii": "Carter Harrison Sr.", rahm: "Emanuel / Kennelly", "rahm emmanuel": "Emanuel / Kennelly", "martin kennelly": "Emanuel / Kennelly" },
    no: ["Daley", "Richard Daley", "Carter Harrison", "Harrison", "Harold Washington", "Jane Byrne", "Lori Lightfoot", "Brandon Johnson", "Anton Cermak", "Michael Bilandic"],
  },
  "bulls-points": {
    ok: { "michael jordan": "Michael Jordan", jordan: "Michael Jordan", mj: "Michael Jordan", "micheal jordan": "Michael Jordan", "scottie pippen": "Scottie Pippen", "scotty pippen": "Scottie Pippen", pippen: "Scottie Pippen", "bob love": "Bob Love", "luol deng": "Luol Deng", deng: "Luol Deng", "jerry sloan": "Jerry Sloan", "zach lavine": "Zach LaVine", "zack lavine": "Zach LaVine", "chet walker": "Chet Walker", "artis gilmore": "Artis Gilmore" },
    no: ["Derrick Rose", "Kirk Hinrich", "Dennis Rodman", "DeMar DeRozan", "Joakim Noah", "Jimmy Butler", "Reggie Theus", "Toni Kukoc", "Horace Grant"],
  },
  // ── Added to reach 300 ──
  "letter-frequency": {
    ok: { e: "E", E: "E", t: "T", a: "A", o: "O", i: "I", I: "I", n: "N", s: "S", h: "H", "the letter e": "E" },
    no: ["R", "D", "L", "U", "Z", "Q", "X", "EE"],
  },
  "common-words": {
    ok: { the: "the", The: "the", of: "of", and: "and", to: "to", a: "a", an: "a", in: "in", for: "for", is: "is" },
    no: ["on", "that", "by", "this", "be", "I", "it", "with", "teh", "thee"],
  },
  "longest-bones": {
    ok: { femur: "Femur", "thigh bone": "Femur", femer: "Femur", tibia: "Tibia", shinbone: "Tibia", fibula: "Fibula", humerus: "Humerus", humorous: "Humerus", "funny bone": "Humerus", ulna: "Ulna", radius: "Radius", raduis: "Radius", rib: "Rib", ribs: "Rib", "7th rib": "Rib" },
    no: ["Spine", "Sternum", "Pelvis", "Hip bone", "Skull", "Clavicle", "Collarbone", "Patella", "Scapula"],
  },
  "heaviest-organs": {
    ok: { skin: "Skin", liver: "Liver", livr: "Liver", brain: "Brain", lungs: "Lungs", lung: "Lungs", heart: "Heart", kidney: "Kidneys", kidneys: "Kidneys", spleen: "Spleen", pancreas: "Pancreas", pancreus: "Pancreas" },
    no: ["Stomach", "Intestines", "Thyroid", "Bladder", "Gallbladder", "Femur", "Eyes", "Appendix"],
  },
  "state-birds": {
    ok: { cardinal: "Northern cardinal", "northern cardinal": "Northern cardinal", meadowlark: "Western meadowlark", "western meadowlark": "Western meadowlark", "meadow lark": "Western meadowlark", mockingbird: "Northern mockingbird", "mocking bird": "Northern mockingbird", robin: "American robin", "american robin": "American robin", goldfinch: "American goldfinch", "eastern goldfinch": "American goldfinch", bluebird: "Bluebird / chickadee / chicken", "mountain bluebird": "Bluebird / chickadee / chicken", chickadee: "Bluebird / chickadee / chicken", "blue hen": "Bluebird / chickadee / chicken" },
    no: ["Bald eagle", "Eagle", "Blue jay", "Wren", "Brown thrasher", "California quail", "Pelican", "Loon", "Nene"],
  },
  "common-passwords": {
    ok: { "123456": "123456", admin: "admin", ADMIN: "admin", "12345678": "12345678", "123456789": "123456789", "12345": "12345", password: "password", Password: "password", aa123456: "Aa123456", "1234": "1234" },
    no: ["1234567", "1234567890", "qwerty", "111111", "password1", "Pass@123", "admin123", "abc123", "iloveyou", "passw0rd"],
  },
  "miss-universe": {
    ok: { usa: "United States", "united states": "United States", america: "United States", venezuela: "Venezuela", venezuala: "Venezuela", "puerto rico": "Puerto Rico", mexico: "Mexico", philippines: "Philippines", phillipines: "Philippines", india: "India / South Africa / Sweden", "south africa": "India / South Africa / Sweden", sweden: "India / South Africa / Sweden" },
    no: ["Colombia", "Brazil", "Thailand", "Japan", "Russia", "Canada", "Spain"],
  },
  "oldest-universities": {
    ok: { bologna: "University of Bologna", "university of bologna": "University of Bologna", oxford: "University of Oxford", "oxford university": "University of Oxford", salamanca: "University of Salamanca", cambridge: "University of Cambridge", "cambridge university": "University of Cambridge", padua: "University of Padua", padova: "University of Padua", naples: "University of Naples", siena: "University of Siena", coimbra: "Coimbra / Macerata", macerata: "Coimbra / Macerata" },
    no: ["Harvard", "Sorbonne", "University of Paris", "Al-Qarawiyyin", "Al-Azhar", "Heidelberg", "Prague", "St Andrews", "Yale"],
  },
  // ── Past 300 ──
  "car-colors": {
    ok: { white: "White", whte: "White", black: "Black", gray: "Gray", grey: "Gray", red: "Red", silver: "Silver", silvr: "Silver", blue: "Blue" },
    no: ["Green", "Brown", "Beige", "Yellow", "Orange", "Gold", "Purple"],
  },
  "steam-peak-players": {
    ok: { pubg: "PUBG: Battlegrounds", "playerunknown's battlegrounds": "PUBG: Battlegrounds", wukong: "Black Myth: Wukong", "black myth": "Black Myth: Wukong", palworld: "Palworld", "pal world": "Palworld", cs2: "Counter-Strike 2", csgo: "Counter-Strike 2", "counter strike": "Counter-Strike 2", "monster hunter": "Monster Hunter Wilds", "monster hunter wilds": "Monster Hunter Wilds", dota: "Dota 2", "dota 2": "Dota 2", cyberpunk: "Cyberpunk 2077", "cyberpunk 2077": "Cyberpunk 2077", "elden ring": "Elden Ring", "eldin ring": "Elden Ring" },
    no: ["Baldur's Gate 3", "Apex Legends", "Fortnite", "Minecraft", "Marvel Rivals", "League of Legends", "GTA V", "Battlefield 6", "Monster Hunter World"],
  },
  "chess-openings": {
    ok: { sicilian: "Sicilian Defense", "sicilian defence": "Sicilian Defense", "1.e4 c5": "Sicilian Defense", french: "French Defense", "french defence": "French Defense", scandinavian: "Scandinavian Defense", "center counter": "Scandinavian Defense", "caro kann": "Caro-Kann Defense", "caro-kann": "Caro-Kann Defense", "queens gambit": "Queen's Gambit", "queen's gambit": "Queen's Gambit", italian: "Italian Game", "giuoco piano": "Italian Game", english: "English Opening", "english opening": "English Opening", horwitz: "Horwitz Defense" },
    no: ["Ruy Lopez", "Pirc Defense", "London System", "King's Indian", "King's Gambit", "Vienna Game", "Nimzo-Indian", "Dutch Defense", "Queen's Gambit Declined", "King's Pawn Game"],
  },
  "india-cities": {
    ok: { mumbai: "Mumbai", bombay: "Mumbai", delhi: "Delhi", "new delhi": "Delhi", bangalore: "Bengaluru", bengaluru: "Bengaluru", hyderabad: "Hyderabad", hyderbad: "Hyderabad", chennai: "Chennai", madras: "Chennai", ahmedabad: "Ahmedabad", kolkata: "Kolkata", calcutta: "Kolkata", surat: "Surat" },
    no: ["Pune", "Jaipur", "Lucknow", "Kanpur", "Nagpur", "Goa", "Agra"],
  },
  "china-cities": {
    ok: { shanghai: "Shanghai", beijing: "Beijing", peking: "Beijing", shenzen: "Shenzhen", guangzhou: "Guangzhou", canton: "Guangzhou", chengdu: "Chengdu", tianjin: "Tianjin", wuhan: "Wuhan", dongguan: "Dongguan" },
    no: ["Chongqing", "Hong Kong", "Xi'an", "Hangzhou", "Shenyang", "Nanjing", "Taipei", "Macau"],
  },
  "us-causes-of-death": {
    ok: { "heart disease": "Heart disease", "heart attack": "Heart disease", cancer: "Cancer", accidents: "Accidents", "unintentional injuries": "Accidents", stroke: "Stroke", copd: "Chronic lower respiratory disease", "lung disease": "Chronic lower respiratory disease", alzheimers: "Alzheimer's disease", "alzheimer's disease": "Alzheimer's disease", diabetes: "Diabetes", "kidney disease": "Kidney disease", "kidney failure": "Kidney disease" },
    no: ["Suicide", "Liver disease", "Flu", "Pneumonia", "COVID-19", "Homicide", "Old age", "Overdoses", "Car crashes", "Dementia"],
  },
  "twitch-followers": {
    ok: { kaicenat: "KaiCenat", "kai cenat": "KaiCenat", ibai: "Ibai", ninja: "Ninja", "tyler blevins": "Ninja", auronplay: "Auronplay", "auron play": "Auronplay", rubius: "Rubius", elrubius: "Rubius", xqc: "xQc", easyliker: "EasyLiker", thegrefg: "TheGrefg", grefg: "TheGrefg" },
    no: ["Tfue", "Shroud", "Pokimane", "Juansguarnizo", "IShowSpeed", "Jynxzi", "Summit1g", "TimTheTatman", "DrDisrespect"],
  },
  // ── Pop culture (November 2026) ──
  "spielberg-box-office": {
    ok: { "jurassic park": "Jurassic Park", et: "E.T. the Extra-Terrestrial", "e.t.": "E.T. the Extra-Terrestrial", "crystal skull": "Indiana Jones and the Kingdom of the Crystal Skull", "lost world": "The Lost World: Jurassic Park", "ready player one": "Ready Player One", "war of the worlds": "War of the Worlds", jaws: "Jaws", "saving private ryan": "Saving Private Ryan", "saving privat ryan": "Saving Private Ryan" },
    no: ["Indiana Jones", "Last Crusade", "Raiders of the Lost Ark", "Schindler's List", "Jaws 2", "Jurassic World", "Hook", "Lincoln", "Indiana Jones 4", "Indy 4", "Jurassic Park 2", "Jurassic"],
  },
  "tom-cruise-box-office": {
    ok: { "top gun maverick": "Top Gun: Maverick", maverick: "Top Gun: Maverick", fallout: "Mission: Impossible – Fallout", "rogue nation": "Mission: Impossible – Rogue Nation", "ghost protocol": "Mission: Impossible – Ghost Protocol", "war of the worlds": "War of the Worlds", "final reckoning": "Mission: Impossible – The Final Reckoning", "dead reckoning": "Mission: Impossible – Dead Reckoning Part One", "mission impossible 2": "Mission: Impossible 2", "mission impossible ii": "Mission: Impossible 2" },
    no: ["Top Gun", "Mission Impossible", "Mission Impossible 3", "The Last Samurai", "Jerry Maguire", "Rain Man", "Reckoning", "Edge of Tomorrow", "Top Gun 2", "Mission Impossible 4", "MI 4", "Mission Impossible 5", "MI 5", "Mission Impossible 6", "MI 6", "Mission Impossible 7", "MI 7", "Mission Impossible 8", "MI 8", "MI4", "MI5", "MI6", "MI7", "MI8"],
  },
  "anime-box-office": {
    ok: { "infinity castle": "Demon Slayer: Infinity Castle", "demon slayer infinity castle": "Demon Slayer: Infinity Castle", "mugen train": "Demon Slayer: Mugen Train", "your name": "Your Name", "kimi no na wa": "Your Name", "spirited away": "Spirited Away", suzume: "Suzume", "boy and the heron": "The Boy and the Heron", "slam dunk": "The First Slam Dunk", "one piece red": "One Piece Film: Red", "one piece": "One Piece Film: Red" },
    no: ["Demon Slayer", "Howl's Moving Castle", "Princess Mononoke", "Ponyo", "Akira", "Weathering with You", "Jujutsu Kaisen 0"],
  },
  "office-lines": {
    ok: { "michael scott": "Michael", michael: "Michael", dwight: "Dwight", "dwight shrute": "Dwight", "jim halpert": "Jim", pam: "Pam", "pam beesly": "Pam", "andy bernard": "Andy", angela: "Angela", "kevin malone": "Kevin", erin: "Erin" },
    no: ["Oscar", "Ryan", "Darryl", "Stanley", "Creed", "Toby", "Kelly", "Phyllis", "Meredith"],
  },
  "got-screen-time": {
    ok: { tyrion: "Tyrion", "tyrion lannister": "Tyrion", "jon snow": "Jon Snow", "john snow": "Jon Snow", khaleesi: "Daenerys", dany: "Daenerys", "daenerys targaryen": "Daenerys", cersei: "Cersei", sansa: "Sansa", "arya stark": "Arya", "jaime lannister": "Jaime", jamie: "Jaime", jorah: "Jorah" },
    no: ["Lannister", "Stark", "Bran", "Davos", "Varys", "Ned Stark", "Theon", "The Hound", "Brienne", "Robb"],
  },
  subreddits: {
    ok: { funny: "r/funny", "r/funny": "r/funny", askreddit: "r/AskReddit", "ask reddit": "r/AskReddit", gaming: "r/gaming", aww: "r/aww", music: "r/Music", pics: "r/pics", science: "r/science", worldnews: "r/worldnews", "world news": "r/worldnews" },
    no: ["news", "videos", "todayilearned", "movies", "memes", "Showerthoughts", "announcements", "politics"],
  },
  "manga-sales": {
    ok: { "one piece": "One Piece", doraemon: "Doraemon", "golgo 13": "Golgo 13", "detective conan": "Detective Conan", "case closed": "Detective Conan", "dragon ball": "Dragon Ball", dragonball: "Dragon Ball", naruto: "Naruto", "naruto shippuden": "Naruto", "demon slayer": "Demon Slayer", "slam dunk": "Slam Dunk" },
    no: ["Jujutsu Kaisen", "Attack on Titan", "Bleach", "My Hero Academia", "Death Note", "JoJo's Bizarre Adventure", "KochiKame"],
  },
  "bestselling-novels": {
    ok: { "tale of two cities": "A Tale of Two Cities", "little prince": "The Little Prince", "the alchemist": "The Alchemist", "sorcerer's stone": "Harry Potter and the Philosopher's Stone", "philosophers stone": "Harry Potter and the Philosopher's Stone", "and then there were none": "And Then There Were None", "dream of the red chamber": "Dream of the Red Chamber", hobbit: "The Hobbit", "alice in wonderland": "Alice's Adventures in Wonderland" },
    no: ["Harry Potter", "Don Quixote", "The Da Vinci Code", "The Lord of the Rings", "Chamber of Secrets", "The Catcher in the Rye", "The Bible"],
  },
  "survey-movie-genre": {
    ok: { comedy: "Comedy", comedies: "Comedy", thriller: "Thriller", action: "Action", drama: "Drama", "sci-fi": "Science fiction", "science fiction": "Science fiction" },
    no: ["Horror", "Romance", "Animation", "Documentary", "Western", "Musical", "Fantasy"],
  },
  "survey-halloween-candy": {
    ok: { "reese's": "Reese's Peanut Butter Cups", reeses: "Reese's Peanut Butter Cups", "peanut butter cups": "Reese's Peanut Butter Cups", snickers: "Snickers", "m&ms": "M&M's", "m and m's": "M&M's", kitkat: "Kit Kat", "kit kat": "Kit Kat", "candy corn": "Candy corn" },
    no: ["Twix", "Skittles", "Milky Way", "Butterfinger", "Hershey's", "Starburst", "Tootsie Roll"],
  },
  "survey-classic-costume": {
    ok: { witch: "Witch", vampire: "Vampire", dracula: "Vampire", ghost: "Ghost", skeleton: "Skeleton", zombie: "Zombie", zombies: "Zombie" },
    no: ["Pirate", "Mummy", "Werewolf", "Frankenstein", "Devil", "Clown", "Cat"],
  },
  // ── Actors' highest-grossing films ──
  "scarlett-johansson-box-office": {
    ok: { endgame: "Avengers: Endgame", "infinity war": "Avengers: Infinity War", avengers: "The Avengers", "age of ultron": "Avengers: Age of Ultron", "civil war": "Captain America: Civil War", "jungle book": "The Jungle Book", "jurassic world rebirth": "Jurassic World Rebirth", "winter soldier": "Captain America: The Winter Soldier", "avengers infinty war": "Avengers: Infinity War" },
    no: ["Sing", "Iron Man 2", "Lucy", "Black Widow", "Captain Marvel", "Jurassic World", "Her", "Avengers 4", "Avengers 3", "Avengers 2", "Captain America 3", "Captain America 2"],
  },
  "zendaya-box-office": {
    ok: { "brand new day": "Spider-Man: Brand New Day", "no way home": "Spider-Man: No Way Home", "the odyssey": "The Odyssey", "far from home": "Spider-Man: Far From Home", homecoming: "Spider-Man: Homecoming", "dune part two": "Dune: Part Two", "dune 2": "Dune: Part Two", dune: "Dune", "greatest showman": "The Greatest Showman" },
    no: ["Smallfoot", "Challengers", "Space Jam: A New Legacy", "Spider-Man", "Dune: Part Three", "Euphoria"],
  },
  "ryan-reynolds-box-office": {
    ok: { "deadpool and wolverine": "Deadpool & Wolverine", "deadpool 2": "Deadpool 2", deadpool: "Deadpool", croods: "The Croods", "detective pikachu": "Detective Pikachu", "x-men origins: wolverine": "X-Men Origins: Wolverine", "x men origins": "X-Men Origins: Wolverine", "free guy": "Free Guy", "the proposal": "The Proposal" },
    no: ["Wolverine", "Turbo", "Green Lantern", "The Croods: A New Age", "Red Notice", "IF", "Deadpool 4", "Deadpool 3"],
  },
  "tom-hanks-box-office": {
    ok: { "toy story 3": "Toy Story 3", "da vinci code": "The Da Vinci Code", "forest gump": "Forrest Gump", "angels and demons": "Angels & Demons", "saving private ryan": "Saving Private Ryan", "Toy Story 5": "Toy Story 5", "Toy Story 4": "Toy Story 4", "Toy Story 3": "Toy Story 3", "The Da Vinci Code": "The Da Vinci Code", "Forrest Gump": "Forrest Gump", "Toy Story 2": "Toy Story 2", "Angels & Demons": "Angels & Demons", "Saving Private Ryan": "Saving Private Ryan" },
    no: ["Toy Story", "Cast Away", "Big", "Apollo 13", "Toy Story 6", "Inferno"],
  },
  "will-smith-box-office": {
    ok: { "independance day": "Independence Day", "mib 3": "Men in Black 3", "men in black 2": "Men in Black II", "men in black": "Men in Black", "i am legend": "I Am Legend", "Aladdin": "Aladdin", "Independence Day": "Independence Day", "Suicide Squad": "Suicide Squad", "Men in Black 3": "Men in Black 3", "Hancock": "Hancock", "Men in Black": "Men in Black", "I Am Legend": "I Am Legend", "Men in Black II": "Men in Black II" },
    no: ["Bad Boys", "Hitch", "Men in Black 4", "Shark Tale", "Ali", "Wild Wild West"],
  },
  "brad-pitt-box-office": {
    ok: { "f1": "F1", "wwz": "World War Z", "mr and mrs smith": "Mr. & Mrs. Smith", "oceans 11": "Ocean's Eleven", "ocean's twelve": "Ocean's Twelve", "benjamin button": "The Curious Case of Benjamin Button", "F1": "F1", "World War Z": "World War Z", "Troy": "Troy", "Mr. & Mrs. Smith": "Mr. & Mrs. Smith", "Ocean's Eleven": "Ocean's Eleven", "Once Upon a Time in Hollywood": "Once Upon a Time in Hollywood", "Ocean's Twelve": "Ocean's Twelve", "The Curious Case of Benjamin Button": "The Curious Case of Benjamin Button" },
    no: ["Ocean's Thirteen", "Se7en", "Fight Club", "Megamind", "Inglourious Basterds", "Ocean's"],
  },
  "matt-damon-box-office": {
    ok: { "odyssey": "The Odyssey", "martian": "The Martian", "bourne ultimatum": "The Bourne Ultimatum", "jason bourne": "Jason Bourne", "oceans eleven": "Ocean's Eleven", "intersteller": "Interstellar", "The Odyssey": "The Odyssey", "Oppenheimer": "Oppenheimer", "The Martian": "The Martian", "Interstellar": "Interstellar", "Ocean's Eleven": "Ocean's Eleven", "The Bourne Ultimatum": "The Bourne Ultimatum", "Jason Bourne": "Jason Bourne", "Ocean's Twelve": "Ocean's Twelve" },
    no: ["Bourne", "The Bourne Identity", "Good Will Hunting", "Ocean's Thirteen", "The Departed", "The Great Wall", "Bourne 3"],
  },
  "keanu-reeves-box-office": {
    ok: { "matrix reloaded": "The Matrix Reloaded", "matrix": "The Matrix", "matrix revolutions": "The Matrix Revolutions", "john wick 4": "John Wick: Chapter 4", "parabellum": "John Wick: Chapter 3 – Parabellum", "sonic 3": "Sonic the Hedgehog 3", "toy story 4": "Toy Story 4", "Toy Story 4": "Toy Story 4", "The Matrix Reloaded": "The Matrix Reloaded", "Sonic the Hedgehog 3": "Sonic the Hedgehog 3", "The Matrix": "The Matrix", "John Wick: Chapter 4": "John Wick: Chapter 4", "The Matrix Revolutions": "The Matrix Revolutions", "John Wick: Chapter 3 – Parabellum": "John Wick: Chapter 3 – Parabellum", "Speed": "Speed" },
    no: ["John Wick", "Sonic", "The Matrix Resurrections", "Constantine", "Point Break", "Toy Story", "Matrix 2", "Matrix 3"],
  },
  "julia-roberts-box-office": {
    ok: { "pretty woman": "Pretty Woman", "nottinghill": "Notting Hill", "oceans 12": "Ocean's Twelve", "my best friends wedding": "My Best Friend's Wedding", "hook": "Hook", "Ocean's Eleven": "Ocean's Eleven", "Pretty Woman": "Pretty Woman", "Notting Hill": "Notting Hill", "Ocean's Twelve": "Ocean's Twelve", "Wonder": "Wonder", "Runaway Bride": "Runaway Bride", "Hook": "Hook", "My Best Friend's Wedding": "My Best Friend's Wedding" },
    no: ["Ocean's Thirteen", "Erin Brockovich", "Valentine's Day", "Eat Pray Love", "Steel Magnolias"],
  },
  "jim-carrey-box-office": {
    ok: { "sonic 2": "Sonic the Hedgehog 2", "the grinch": "How the Grinch Stole Christmas", "mask": "The Mask", "liar liar": "Liar Liar", "bruce almighty": "Bruce Almighty", "batman forever": "Batman Forever", "Sonic the Hedgehog 3": "Sonic the Hedgehog 3", "Bruce Almighty": "Bruce Almighty", "Sonic the Hedgehog 2": "Sonic the Hedgehog 2", "The Mask": "The Mask", "How the Grinch Stole Christmas": "How the Grinch Stole Christmas", "Batman Forever": "Batman Forever", "A Christmas Carol": "A Christmas Carol", "Liar Liar": "Liar Liar" },
    no: ["Sonic", "Sonic the Hedgehog", "Dumb and Dumber", "The Truman Show", "Ace Ventura", "Horton Hears a Who"],
  },
  "arnold-schwarzenegger-box-office": {
    ok: { "t2": "Terminator 2: Judgment Day", "terminator 2": "Terminator 2: Judgment Day", "terminator 3": "Terminator 3: Rise of the Machines", "genisys": "Terminator Genisys", "dark fate": "Terminator: Dark Fate", "true lies": "True Lies", "batman and robin": "Batman & Robin", "Terminator 2: Judgment Day": "Terminator 2: Judgment Day", "Terminator 3: Rise of the Machines": "Terminator 3: Rise of the Machines", "Terminator Genisys": "Terminator Genisys", "True Lies": "True Lies", "Total Recall": "Total Recall", "Terminator: Dark Fate": "Terminator: Dark Fate", "Batman & Robin": "Batman & Robin", "Eraser": "Eraser" },
    no: ["Terminator", "Predator", "Twins", "Kindergarten Cop", "Commando", "Terminator 4", "Terminator 5", "Terminator 6"],
  },
  "dwayne-johnson-box-office": {
    ok: { "furious 7": "Furious 7", "fate of the furious": "The Fate of the Furious", "moana 2": "Moana 2", "moana": "Moana", "welcome to the jungle": "Jumanji: Welcome to the Jungle", "next level": "Jumanji: The Next Level", "fast and furious 6": "Fast & Furious 6", "hobbs and shaw": "Hobbs & Shaw", "Furious 7": "Furious 7", "The Fate of the Furious": "The Fate of the Furious", "Moana 2": "Moana 2", "Jumanji: Welcome to the Jungle": "Jumanji: Welcome to the Jungle", "Jumanji: The Next Level": "Jumanji: The Next Level", "Fast & Furious 6": "Fast & Furious 6", "Hobbs & Shaw": "Hobbs & Shaw", "Moana": "Moana" },
    no: ["Fast & Furious", "Jumanji", "Fast Five", "San Andreas", "Rampage", "Black Adam", "Fast 8", "Fast & Furious 8", "Jumanji 2", "F8"],
  },
  "denzel-washington-box-office": {
    ok: { "gladiator 2": "Gladiator II", "american gangster": "American Gangster", "equalizer": "The Equalizer", "equalizer 2": "The Equalizer 2", "equalizer 3": "The Equalizer 3", "magnificent 7": "The Magnificent Seven", "Gladiator II": "Gladiator II", "American Gangster": "American Gangster", "Safe House": "Safe House", "Philadelphia": "Philadelphia", "The Magnificent Seven": "The Magnificent Seven", "The Equalizer": "The Equalizer", "The Equalizer 3": "The Equalizer 3", "The Equalizer 2": "The Equalizer 2" },
    no: ["Gladiator", "Training Day", "The Pelican Brief", "Inside Man", "Equalizer 4"],
  },
  "meryl-streep-box-office": {
    ok: { "devil wears prada 2": "The Devil Wears Prada 2", "devil wears prada": "The Devil Wears Prada", "mamma mia": "Mamma Mia!", "mama mia": "Mamma Mia!", "out of africa": "Out of Africa", "lemony snicket": "A Series of Unfortunate Events", "The Devil Wears Prada 2": "The Devil Wears Prada 2", "Mamma Mia!": "Mamma Mia!", "The Devil Wears Prada": "The Devil Wears Prada", "Out of Africa": "Out of Africa", "It's Complicated": "It's Complicated", "Little Women": "Little Women", "Into the Woods": "Into the Woods", "A Series of Unfortunate Events": "A Series of Unfortunate Events" },
    no: ["Mamma Mia 2", "Here We Go Again", "The Post", "Sophie's Choice", "Kramer vs. Kramer", "Devil Wears Prada 3"],
  },
  "adam-sandler-box-office": {
    ok: { "hotel transylvania 3": "Hotel Transylvania 3: Summer Vacation", "hotel transylvania": "Hotel Transylvania", "hotel transylvania 2": "Hotel Transylvania 2", "grown ups": "Grown Ups", "grown ups 2": "Grown Ups 2", "big daddy": "Big Daddy", "Hotel Transylvania 3: Summer Vacation": "Hotel Transylvania 3: Summer Vacation", "Hotel Transylvania 2": "Hotel Transylvania 2", "Hotel Transylvania": "Hotel Transylvania", "Grown Ups": "Grown Ups", "Grown Ups 2": "Grown Ups 2", "Pixels": "Pixels", "Click": "Click", "Big Daddy": "Big Daddy" },
    no: ["Hotel Transylvania 4", "Happy Gilmore", "The Waterboy", "50 First Dates", "Grown Ups 3", "Just Go with It"],
  },
  "bruce-willis-box-office": {
    ok: { "sixth sense": "The Sixth Sense", "armageddon": "Armageddon", "die hard with a vengeance": "Die Hard with a Vengeance", "gi joe retaliation": "G.I. Joe: Retaliation", "expendables 2": "The Expendables 2", "good day to die hard": "A Good Day to Die Hard", "The Sixth Sense": "The Sixth Sense", "Armageddon": "Armageddon", "Live Free or Die Hard": "Live Free or Die Hard", "G.I. Joe: Retaliation": "G.I. Joe: Retaliation", "Die Hard with a Vengeance": "Die Hard with a Vengeance", "Over the Hedge": "Over the Hedge", "The Expendables 2": "The Expendables 2", "A Good Day to Die Hard": "A Good Day to Die Hard" },
    no: ["Die Hard", "Die Hard 2", "GI Joe", "The Fifth Element", "Pulp Fiction", "Expendables", "Die Hard 4", "Die Hard 3", "Die Hard 5", "GI Joe 2"],
  },
  "leonardo-dicaprio-box-office": {
    ok: { "titanic": "Titanic", "inception": "Inception", "revenant": "The Revenant", "django": "Django Unchained", "wolf of wall street": "The Wolf of Wall Street", "great gatsby": "The Great Gatsby", "catch me if you can": "Catch Me If You Can", "Titanic": "Titanic", "Inception": "Inception", "The Revenant": "The Revenant", "Django Unchained": "Django Unchained", "The Wolf of Wall Street": "The Wolf of Wall Street", "Once Upon a Time in Hollywood": "Once Upon a Time in Hollywood", "The Great Gatsby": "The Great Gatsby", "Catch Me If You Can": "Catch Me If You Can" },
    no: ["Shutter Island", "The Departed", "Romeo + Juliet", "The Aviator", "Blood Diamond"],
  },
  "harrison-ford-box-office": {
    ok: { "force awakens": "Star Wars: The Force Awakens", "star wars": "Star Wars: A New Hope", "a new hope": "Star Wars: A New Hope", "empire strikes back": "The Empire Strikes Back", "return of the jedi": "Return of the Jedi", "crystal skull": "Indiana Jones and the Kingdom of the Crystal Skull", "last crusade": "Indiana Jones and the Last Crusade", "secret life of pets 2": "The Secret Life of Pets 2", "brave new world": "Captain America: Brave New World", "Star Wars: The Force Awakens": "Star Wars: The Force Awakens", "Indiana Jones and the Kingdom of the Crystal Skull": "Indiana Jones and the Kingdom of the Crystal Skull", "Star Wars: A New Hope": "Star Wars: A New Hope", "The Empire Strikes Back": "The Empire Strikes Back", "Return of the Jedi": "Return of the Jedi", "Indiana Jones and the Last Crusade": "Indiana Jones and the Last Crusade", "The Secret Life of Pets 2": "The Secret Life of Pets 2", "Captain America: Brave New World": "Captain America: Brave New World" },
    no: ["Indiana Jones", "Raiders of the Lost Ark", "The Fugitive", "Dial of Destiny", "Blade Runner", "Temple of Doom", "Captain America", "Star Wars 7", "Star Wars 4", "Star Wars 5", "Star Wars 6", "Indiana Jones 4", "Indiana Jones 3", "Captain America 4"],
  },
  "sandra-bullock-box-office": {
    ok: { "minions": "Minions", "gravity": "Gravity", "the proposal": "The Proposal", "blind side": "The Blind Side", "oceans 8": "Ocean's 8", "speed": "Speed", "prince of egypt": "The Prince of Egypt", "Minions": "Minions", "Gravity": "Gravity", "The Proposal": "The Proposal", "The Blind Side": "The Blind Side", "Ocean's 8": "Ocean's 8", "Speed": "Speed", "The Heat": "The Heat", "The Prince of Egypt": "The Prince of Egypt" },
    no: ["Miss Congeniality", "Minions 2", "Bird Box", "The Lost City", "While You Were Sleeping"],
  },
  "margot-robbie-box-office": {
    ok: { "barbie": "Barbie", "suicide squad": "Suicide Squad", "wolf of wall street": "The Wolf of Wall Street", "peter rabbit": "Peter Rabbit", "tarzan": "The Legend of Tarzan", "birds of prey": "Birds of Prey", "Barbie": "Barbie", "Suicide Squad": "Suicide Squad", "The Wolf of Wall Street": "The Wolf of Wall Street", "Once Upon a Time in Hollywood": "Once Upon a Time in Hollywood", "Peter Rabbit": "Peter Rabbit", "The Legend of Tarzan": "The Legend of Tarzan", "Wuthering Heights": "Wuthering Heights", "Birds of Prey": "Birds of Prey" },
    no: ["The Suicide Squad 2", "Focus", "I, Tonya", "Peter Rabbit 2", "About Time"],
  },
  "johnny-depp-box-office": {
    ok: { "dead man's chest": "Pirates of the Caribbean: Dead Man's Chest", "on stranger tides": "Pirates of the Caribbean: On Stranger Tides", "alice in wonderland": "Alice in Wonderland", "at worlds end": "Pirates of the Caribbean: At World's End", "dead men tell no tales": "Pirates of the Caribbean: Dead Men Tell No Tales", "curse of the black pearl": "Pirates of the Caribbean: The Curse of the Black Pearl", "crimes of grindelwald": "Fantastic Beasts: The Crimes of Grindelwald", "charlie and the chocolate factory": "Charlie and the Chocolate Factory", "Pirates of the Caribbean: Dead Man's Chest": "Pirates of the Caribbean: Dead Man's Chest", "Pirates of the Caribbean: On Stranger Tides": "Pirates of the Caribbean: On Stranger Tides", "Alice in Wonderland": "Alice in Wonderland", "Pirates of the Caribbean: At World's End": "Pirates of the Caribbean: At World's End", "Pirates of the Caribbean: Dead Men Tell No Tales": "Pirates of the Caribbean: Dead Men Tell No Tales", "Fantastic Beasts: The Crimes of Grindelwald": "Fantastic Beasts: The Crimes of Grindelwald", "Pirates of the Caribbean: The Curse of the Black Pearl": "Pirates of the Caribbean: The Curse of the Black Pearl", "Charlie and the Chocolate Factory": "Charlie and the Chocolate Factory" },
    no: ["Pirates of the Caribbean", "Fantastic Beasts", "Edward Scissorhands", "Murder on the Orient Express", "Alice Through the Looking Glass", "Pirates 2", "Pirates of the Caribbean 2", "Pirates 3", "Pirates of the Caribbean 3", "Pirates 4", "Pirates of the Caribbean 4", "Pirates 5", "Pirates of the Caribbean 5", "Fantastic Beasts 2"],
  },
  "jennifer-lawrence-box-office": {
    ok: { "catching fire": "The Hunger Games: Catching Fire", "mockingjay part 1": "The Hunger Games: Mockingjay – Part 1", "mockingjay 2": "The Hunger Games: Mockingjay – Part 2", "hunger games": "The Hunger Games", "days of future past": "X-Men: Days of Future Past", "x-men apocalypse": "X-Men: Apocalypse", "first class": "X-Men: First Class", "passengers": "Passengers", "The Hunger Games: Catching Fire": "The Hunger Games: Catching Fire", "The Hunger Games: Mockingjay – Part 1": "The Hunger Games: Mockingjay – Part 1", "X-Men: Days of Future Past": "X-Men: Days of Future Past", "The Hunger Games": "The Hunger Games", "The Hunger Games: Mockingjay – Part 2": "The Hunger Games: Mockingjay – Part 2", "X-Men: Apocalypse": "X-Men: Apocalypse", "X-Men: First Class": "X-Men: First Class", "Passengers": "Passengers" },
    no: ["Mockingjay", "X-Men", "Dark Phoenix", "Silver Linings Playbook", "Red Sparrow", "American Hustle", "Hunger Games 2"],
  },
  // ── Science and history, added 2026-11 ──
  "heaviest-land-animals": {
    ok: { "african elephant": "African bush elephant", "bush elephant": "African bush elephant", "asian elephant": "Asian elephant", "indian elephant": "Asian elephant", "forest elephant": "African forest elephant", "white rhino": "White rhinoceros", "indian rhino": "Indian rhinoceros", "one-horned rhino": "Indian rhinoceros", hippo: "Hippopotamus", hipopotamus: "Hippopotamus", "javan rhino": "Javan rhinoceros", "black rhino": "Black rhinoceros" },
    no: ["Elephant", "Rhino", "Rhinoceros", "Giraffe", "Gaur", "Sumatran rhino", "Pygmy hippo", "Blue whale", "Polar bear"],
  },
  "longest-pregnancies": {
    ok: { elephant: "Elephant", "african elephant": "Elephant", "sperm whale": "Sperm whale", "killer whale": "Orca", orca: "Orca", rhino: "Rhinoceros", rhinoceros: "Rhinoceros", walrus: "Walrus", giraffe: "Giraffe", "beluga whale": "Beluga", manatee: "Manatee", "sea cow": "Manatee" },
    no: ["Whale", "Blue whale", "Camel", "Human", "Hippo", "Horse", "Zebra", "Tapir", "Dolphin"],
  },
  "sleepiest-animals": {
    ok: { bat: "Brown bat", "brown bat": "Brown bat", "little brown bat": "Brown bat", opossum: "Opossum", possum: "Opossum", armadillo: "Giant armadillo", "giant armadillo": "Giant armadillo", python: "Python", snake: "Python", "owl monkey": "Owl monkey", tiger: "Tiger", "tree shrew": "Tree shrew", squirrel: "Squirrel" },
    no: ["Sloth", "Lion", "Cat", "Koala", "Hamster", "Platypus", "Ferret", "Dog", "Human"],
  },
  "common-cancers-us": {
    ok: { prostate: "Prostate", "breast cancer": "Breast", lung: "Lung", "lung cancer": "Lung", colon: "Colorectal", "colon cancer": "Colorectal", colorectal: "Colorectal", "skin cancer": "Melanoma", melanoma: "Melanoma", bladder: "Bladder", kidney: "Kidney", lymphoma: "Non-Hodgkin lymphoma", "non hodgkin lymphoma": "Non-Hodgkin lymphoma" },
    no: ["Leukemia", "Pancreatic", "Pancreas", "Thyroid", "Uterine", "Ovarian", "Brain", "Liver", "Hodgkin lymphoma", "Stomach"],
  },
  "longest-serving-justices": {
    ok: { "william o douglas": "William O. Douglas", douglas: "William O. Douglas", "clarence thomas": "Clarence Thomas", thomas: "Clarence Thomas", "stephen field": "Stephen J. Field", "john paul stevens": "John Paul Stevens", stevens: "John Paul Stevens", "john marshall": "John Marshall", marshall: "John Marshall", "hugo black": "Hugo Black", "john marshall harlan": "John Marshall Harlan", harlan: "John Marshall Harlan", "william brennan": "William J. Brennan", brennan: "William J. Brennan" },
    no: ["Thurgood Marshall", "John Marshall Harlan II", "Antonin Scalia", "Ruth Bader Ginsburg", "William Rehnquist", "Joseph Story", "Oliver Wendell Holmes", "John Roberts", "John", "William"],
  },
  "deadliest-wars": {
    ok: { "ww2": "World War II", "second world war": "World War II", "world war 2": "World War II", taiping: "Taiping Rebellion", "mongol invasions": "Mongol conquests", "genghis khan": "Mongol conquests", "three kingdoms": "Three Kingdoms wars", "ming to qing": "Ming–Qing transition", "fall of the ming": "Ming–Qing transition", ww1: "World War I", "great war": "World War I", "an lushan": "An Lushan Rebellion", tamerlane: "Timurid conquests", timur: "Timurid conquests" },
    no: ["World War", "Napoleonic Wars", "Thirty Years' War", "Russian Civil War", "Chinese Civil War", "Crusades", "Vietnam War", "World War III", "Civil War"],
  },
  // ── Cities by country, added 2026-11 ──
  "uk-cities": {
    ok: { birmingham: "Birmingham", leeds: "Leeds", glasgow: "Glasgow", manchester: "Manchester", sheffield: "Sheffield", bradford: "Bradford", edinburgh: "Edinburgh", liverpool: "Liverpool", "birmingam": "Birmingham" },
    no: ["London", "Bristol", "Cardiff", "Leicester", "Belfast", "Newcastle", "Nottingham"],
  },
  "france-cities": {
    ok: { paris: "Paris", marseilles: "Marseille", lyons: "Lyon", toulouse: "Toulouse", nice: "Nice", nantes: "Nantes", montpellier: "Montpellier", strasbourg: "Strasbourg" },
    no: ["Bordeaux", "Lille", "Rennes", "Reims", "Le Havre", "Cannes"],
  },
  "germany-cities": {
    ok: { berlin: "Berlin", hamburg: "Hamburg", munchen: "Munich", "münchen": "Munich", koln: "Cologne", "köln": "Cologne", frankfurt: "Frankfurt", stuttgart: "Stuttgart", dusseldorf: "Düsseldorf", leipzig: "Leipzig" },
    no: ["Dortmund", "Essen", "Bremen", "Dresden", "Hanover", "Nuremberg", "Bonn"],
  },
  "italy-cities": {
    ok: { roma: "Rome", rome: "Rome", milano: "Milan", napoli: "Naples", torino: "Turin", palermo: "Palermo", genova: "Genoa", bologna: "Bologna", firenze: "Florence" },
    no: ["Venice", "Bari", "Catania", "Verona", "Pisa", "Siena"],
  },
  "spain-cities": {
    ok: { madrid: "Madrid", barcelona: "Barcelona", valencia: "Valencia", zaragoza: "Zaragoza", sevilla: "Seville", malaga: "Málaga", murcia: "Murcia", "palma de mallorca": "Palma" },
    no: ["Bilbao", "Alicante", "Granada", "Las Palmas", "Cordoba", "San Sebastian"],
  },
  "brazil-cities": {
    ok: { "sao paulo": "São Paulo", rio: "Rio de Janeiro", brasilia: "Brasília", fortaleza: "Fortaleza", salvador: "Salvador", "belo horizonte": "Belo Horizonte", manaus: "Manaus", curitiba: "Curitiba" },
    no: ["Recife", "Porto Alegre", "Goiânia", "Belém", "Florianópolis", "São Luís"],
  },
  "japan-cities": {
    ok: { tokyo: "Tokyo", yokohama: "Yokohama", osaka: "Osaka", nagoya: "Nagoya", sapporo: "Sapporo", fukuoka: "Fukuoka", kawasaki: "Kawasaki", kobe: "Kobe" },
    no: ["Kyoto", "Saitama", "Hiroshima", "Sendai", "Nara"],
  },
  "australia-cities": {
    ok: { melbourne: "Melbourne", sydney: "Sydney", brisbane: "Brisbane", perth: "Perth", adelaide: "Adelaide", "gold coast": "Gold Coast", newcastle: "Newcastle", canberra: "Canberra" },
    no: ["Hobart", "Darwin", "Sunshine Coast", "Geelong", "Cairns", "Wollongong"],
  },
  "russia-cities": {
    ok: { "st petersburg": "Saint Petersburg", leningrad: "Saint Petersburg", novosibirsk: "Novosibirsk", ekaterinburg: "Yekaterinburg", kazan: "Kazan", "nizhny novgorod": "Nizhny Novgorod", chelyabinsk: "Chelyabinsk", krasnoyarsk: "Krasnoyarsk", samara: "Samara" },
    no: ["Moscow", "Ufa", "Rostov", "Volgograd", "Vladivostok", "Sochi"],
  },
  // ── Animals, added 2026-11 ──
  "fastest-land-animals": {
    ok: { cheetah: "Cheetah", ostrich: "Ostrich", pronghorn: "Pronghorn", gazelle: "Thomson's gazelle", "thomsons gazelle": "Thomson's gazelle", tsessebe: "Tsessebe", topi: "Tsessebe", horse: "Horse", "quarter horse": "Horse", springbok: "Springbok", wildebeest: "Blue wildebeest", gnu: "Blue wildebeest", cheeta: "Cheetah" },
    no: ["Lion", "Greyhound", "Leopard", "Jaguar", "Kangaroo", "Zebra", "Antelope", "Grant's gazelle", "Hartebeest"],
  },
  "heaviest-birds": {
    ok: { ostrich: "Ostrich", "somali ostrich": "Ostrich", cassowary: "Cassowary", emu: "Emu", "emperor penguin": "Emperor penguin", rhea: "Rhea", "king penguin": "King penguin", "kori bustard": "Kori bustard", condor: "Andean condor", "andean condor": "Andean condor" },
    no: ["Penguin", "Albatross", "Pelican", "Turkey", "Swan", "California condor", "Bald eagle", "Dodo"],
  },
  "largest-fish": {
    ok: { "whale shark": "Whale shark", "basking shark": "Basking shark", "great white": "Great white shark", "great white shark": "Great white shark", "tiger shark": "Tiger shark", "manta ray": "Giant oceanic manta ray", manta: "Giant oceanic manta ray", "giant sunfish": "Giant sunfish", "ocean sunfish": "Ocean sunfish", "mola mola": "Ocean sunfish", "beluga sturgeon": "Beluga sturgeon", sturgeon: "Beluga sturgeon" },
    no: ["Shark", "Sunfish", "Blue whale", "Greenland shark", "Marlin", "Bluefin tuna", "Hammerhead shark", "Reef manta ray"],
  },
  // ── Games and Bond, added 2026-11 ──
  "scrabble-tiles": {
    ok: { e: "E", a: "A", i: "I", o: "O", n: "N", r: "R", t: "T", d: "D / L / S / U", l: "D / L / S / U", s: "D / L / S / U", u: "D / L / S / U", "letter e": "E" },
    no: ["G", "B", "C", "H", "Z", "Q", "Blank"],
  },
  "pokemon-types": {
    ok: { water: "Water", "water type": "Water", normal: "Normal", grass: "Grass", flying: "Flying", psychic: "Psychic", bug: "Bug", poison: "Poison", fire: "Fire", "fire-type": "Fire" },
    no: ["Ground", "Rock", "Fighting", "Dragon", "Electric", "Dark", "Ghost", "Steel", "Fairy", "Ice"],
  },
  "bond-actors": {
    ok: { "roger moore": "Roger Moore", moore: "Roger Moore", "sean connery": "Sean Connery", connery: "Sean Connery", "daniel craig": "Daniel Craig", craig: "Daniel Craig", "pierce brosnan": "Pierce Brosnan", "timothy dalton": "Timothy Dalton", "george lazenby": "George Lazenby" },
    no: ["David Niven", "Idris Elba", "Henry Cavill", "Barry Nelson", "Roger", "Sean", "Daniel"],
  },
  "most-grown-crops": {
    ok: { sugarcane: "Sugar cane", "sugar cane": "Sugar cane", corn: "Maize", maize: "Maize", rice: "Rice", wheat: "Wheat", "palm oil": "Oil palm fruit", "oil palm": "Oil palm fruit", soy: "Soybeans", soybeans: "Soybeans", potato: "Potatoes", potatoes: "Potatoes", cassava: "Cassava", manioc: "Cassava" },
    no: ["Sugar", "Sugar beet", "Barley", "Tomatoes", "Bananas", "Sorghum", "Coffee", "Cotton", "Beans", "Vegetables"],
  },
  "university-endowments": {
    ok: { harvard: "Harvard", "yale university": "Yale", stanford: "Stanford", princeton: "Princeton", mit: "MIT", "massachusetts institute of technology": "MIT", "university of texas": "University of Texas System", "ut austin": "University of Texas System", upenn: "Penn", "university of pennsylvania": "Penn", "texas a&m": "Texas A&M System", tamu: "Texas A&M System" },
    no: ["Texas", "Penn State", "Michigan", "University of Michigan", "Columbia", "Notre Dame", "Duke", "Northwestern", "University of California", "Caltech"],
  },
  "largest-seas": {
    ok: { "philippine sea": "Philippine Sea", philippine: "Philippine Sea", "coral sea": "Coral Sea", "arabian sea": "Arabian Sea", sargasso: "Sargasso Sea", "south china sea": "South China Sea", "south china": "South China Sea", "weddell sea": "Weddell Sea", "wedel sea": "Weddell Sea", caribbean: "Caribbean Sea", "the caribbean": "Caribbean Sea", mediterranean: "Mediterranean Sea", "mediteranean sea": "Mediterranean Sea" },
    no: ["Bering Sea", "Tasman Sea", "Red Sea", "Black Sea", "East China Sea", "Gulf of Mexico", "Pacific Ocean", "Caspian Sea", "Sea", "East China", "China"],
  },
  "largest-religions": {
    ok: { christianity: "Christianity", christians: "Christianity", islam: "Islam", muslims: "Islam", "no religion": "No religion", atheism: "No religion", atheists: "No religion", unaffiliated: "No religion", hinduism: "Hinduism", hindu: "Hinduism", buddhism: "Buddhism", budhism: "Buddhism", judaism: "Judaism", jewish: "Judaism" },
    no: ["Sikhism", "Shinto", "Taoism", "Jainism", "Bahá'í", "Mormonism", "Scientology"],
  },
  "largest-university-campuses": {
    ok: { "texas a&m": "Texas A&M", tamu: "Texas A&M", ucf: "UCF", "university of central florida": "UCF", "ohio state": "Ohio State", "the ohio state university": "Ohio State", "university of florida": "University of Florida", uf: "University of Florida", florida: "University of Florida", uiuc: "Illinois", "university of illinois": "Illinois", "university of minnesota": "Minnesota", purdue: "Purdue", fiu: "FIU", "florida international": "FIU" },
    no: ["Arizona State", "ASU", "UT Austin", "University of Texas", "Penn State", "Michigan State", "Rutgers", "Florida State", "Texas", "University of Michigan"],
  },
  "certified-albums": {
    ok: { thriller: "Thriller", "eagles greatest hits": "Their Greatest Hits (1971–1975)", "their greatest hits": "Their Greatest Hits (1971–1975)", "hotel california": "Hotel California", "back in black": "Back in Black", "come on over": "Come On Over", "led zeppelin iv": "Led Zeppelin IV", "led zeppelin 4": "Led Zeppelin IV", rumours: "Rumours", rumors: "Rumours", "21": "21", "adele 21": "21" },
    no: ["The Bodyguard", "The Dark Side of the Moon", "Bad", "Abbey Road", "Metallica", "Jagged Little Pill", "Nevermind", "25", "Greatest Hits", "Led Zeppelin"],
  },
  "most-expensive-films": {
    ok: { "jurassic world dominion": "Jurassic World Dominion", dominion: "Jurassic World Dominion", "force awakens": "Star Wars: The Force Awakens", "episode 7": "Star Wars: The Force Awakens", "rise of skywalker": "Star Wars: The Rise of Skywalker", "fallen kingdom": "Jurassic World: Fallen Kingdom", "deadpool and wolverine": "Deadpool & Wolverine", "deadpool 3": "Deadpool & Wolverine", "fast x": "Fast X", "fast 10": "Fast X", "on stranger tides": "Pirates of the Caribbean: On Stranger Tides", "pirates of the caribbean 4": "Pirates of the Caribbean: On Stranger Tides", "age of ultron": "Avengers: Age of Ultron", "avengers 2": "Avengers: Age of Ultron" },
    no: ["Jurassic World", "Avatar", "Avengers: Endgame", "Star Wars", "Pirates of the Caribbean", "The Last Jedi", "Titanic", "Avengers", "Deadpool", "Infinity War", "At World's End"],
  },
  "simpsons-lines": {
    ok: { homer: "Homer", "homer simpson": "Homer", marge: "Marge", bart: "Bart", lisa: "Lisa", "mr burns": "Mr. Burns", burns: "Mr. Burns", moe: "Moe", skinner: "Principal Skinner", "principal skinner": "Principal Skinner", flanders: "Ned Flanders", "ned flanders": "Ned Flanders", ned: "Ned Flanders" },
    no: ["Maggie", "Grampa", "Abe Simpson", "Chief Wiggum", "Krusty", "Milhouse", "Apu", "Smithers", "Ralph", "Simpson"],
  },
  "nba-mvps": {
    ok: { kareem: "Kareem Abdul-Jabbar", "kareem abdul jabbar": "Kareem Abdul-Jabbar", "michael jordan": "Michael Jordan", jordan: "Michael Jordan", "bill russell": "Bill Russell", "wilt chamberlain": "Wilt Chamberlain", wilt: "Wilt Chamberlain", lebron: "LeBron James", "lebron james": "LeBron James", "larry bird": "Bird / Magic / Jokić / Moses Malone", "magic johnson": "Bird / Magic / Jokić / Moses Malone", jokic: "Bird / Magic / Jokić / Moses Malone", "nikola jokić": "Bird / Magic / Jokić / Moses Malone", "moses malone": "Bird / Magic / Jokić / Moses Malone" },
    no: ["Karl Malone", "Malone", "Stephen Curry", "Tim Duncan", "Shai Gilgeous-Alexander", "Giannis Antetokounmpo", "Kobe Bryant", "Shaquille O'Neal", "Steve Nash", "Kevin Durant"],
  },
  "chicago-suburbs": {
    ok: { aurora: "Aurora", joliet: "Joliet", naperville: "Naperville", napervile: "Naperville", elgin: "Elgin", waukegan: "Waukegan", cicero: "Cicero", schaumburg: "Schaumburg", schaumberg: "Schaumburg", evanston: "Evanston" },
    no: ["Arlington Heights", "Bolingbrook", "Oak Park", "Skokie", "Rockford", "Gary", "Chicago", "Oak Lawn"],
  },
  "europe-airports": {
    ok: { heathrow: "London Heathrow", lhr: "London Heathrow", istanbul: "Istanbul", "charles de gaulle": "Paris Charles de Gaulle", cdg: "Paris Charles de Gaulle", paris: "Paris Charles de Gaulle", schiphol: "Amsterdam Schiphol", amsterdam: "Amsterdam Schiphol", madrid: "Madrid–Barajas", frankfurt: "Frankfurt", barcelona: "Barcelona–El Prat", fiumicino: "Rome Fiumicino", rome: "Rome Fiumicino" },
    no: ["Gatwick", "Munich", "Sheremetyevo", "Dublin", "Lisbon", "Orly", "Zurich", "Stansted", "Moscow"],
  },
  "africa-rivers": {
    ok: { nile: "Nile", "the nile": "Nile", congo: "Congo", zaire: "Congo", niger: "Niger", zambezi: "Zambezi", zambesi: "Zambezi", orange: "Orange", ubangi: "Ubangi", kasai: "Kasai", limpopo: "Limpopo", "limpopo river": "Limpopo" },
    no: ["Blue Nile", "Senegal", "Volta", "Benue", "Vaal", "Okavango", "Amazon", "Chari"],
  },
  "hottest-us-cities": {
    ok: { phoenix: "Phoenix", mesa: "Mesa", vegas: "Las Vegas", "san antonio": "San Antonio", jacksonvile: "Jacksonville" },
    no: ["dallas", "el paso", "miami", "fort worth", "los angeles"],
  },
  "rainiest-us-cities": {
    ok: { memphis: "Memphis", nyc: "New York", "new york city": "New York", raleigh: "Raleigh", louisvile: "Louisville" },
    no: ["seattle", "baltimore", "philadelphia", "portland", "miami", "new orleans"],
  },
  "snowiest-us-cities": {
    ok: { syracuse: "Syracuse", rochester: "Rochester", boulder: "Boulder", "south bend": "South Bend", worchester: "Worcester" },
    no: ["cleveland", "ann arbor", "albany", "denver", "minneapolis", "erie"],
  },
  "costliest-hurricanes": {
    ok: { katrina: "Katrina", "hurricane harvey": "Harvey", "superstorm sandy": "Sandy", helene: "Helene", "hurricane irma": "Irma" },
    no: ["andrew", "ike", "milton", "michael", "wilma"],
  },
  "grown-fruits": {
    ok: { banana: "Bananas", watermelon: "Watermelons", apples: "Apples", mango: "Mangoes", clementines: "Tangerines", mandarins: "Tangerines", plantain: "Plantains", grapes: "Grapes" },
    no: ["pineapples", "peaches", "pears", "lemons", "strawberries", "coconut"],
  },
  "grown-vegetables": {
    ok: { tomato: "Tomatoes", onion: "Onions", cucumber: "Cucumbers", aubergine: "Eggplants", "bell peppers": "Peppers", carrot: "Carrots", mushrooms: "Mushrooms", cabbage: "Cabbages" },
    no: ["potatoes", "lettuce", "spinach", "broccoli", "garlic", "pumpkin"],
  },


  "tonight-show-hosts": {
    ok: { carson: "Johnny Carson", "jay leno": "Jay Leno", fallon: "Jimmy Fallon", "jack paar": "Jack Paar", "steve allen": "Steve Allen", conan: "Conan O'Brien" },
    no: ["david letterman", "jimmy kimmel", "ernie kovacs", "seth meyers", "arsenio hall"],
  },
  "christmas-songs": {
    ok: { "all i want for christmas": "All I Want for Christmas Is You", "last christmas": "Last Christmas", "santa tell me": "Santa Tell Me", "jingle bell rock": "Jingle Bell Rock", "rocking around the christmas tree": "Rockin' Around the Christmas Tree", "its beginning to look a lot like christmas": "It's Beginning to Look a Lot Like Christmas", mistletoe: "Mistletoe" },
    no: ["feliz navidad", "let it snow", "sleigh ride", "happy xmas", "white christmas", "holly jolly christmas"],
  },
  "sports-card-players": {
    ok: { "michael jordan": "Michael Jordan", kobe: "Kobe Bryant", "mickey mantle": "Mickey Mantle", "honus wagner": "Honus Wagner", "babe ruth": "Babe Ruth", lebron: "LeBron James", "aaron judge": "Aaron Judge", "luka doncic": "Luka Dončić" },
    no: ["patrick mahomes", "mike trout", "wayne gretzky", "tom brady", "lionel messi"],
  },
  "school-team-names": {
    ok: { eagles: "Eagles", tiger: "Tigers", bulldogs: "Bulldogs", panther: "Panthers", wildcats: "Wildcats", warriors: "Warriors", lions: "Lions", cougar: "Cougars" },
    no: ["knights", "hawks", "mustangs", "raiders", "bears", "trojans"],
  },
  "world-surnames": {
    ok: { wang: "Wang", lee: "Li", zhang: "Zhang", chen: "Chen", liu: "Liu", devi: "Devi", yang: "Yang", huang: "Huang" },
    no: ["singh", "kumar", "smith", "nguyen", "garcia", "kim"],
  },
  "china-surnames": {
    ok: { wang: "Wang", li: "Li", zhang: "Zhang", liu: "Liu", chan: "Chen", yang: "Yang", huang: "Huang", wu: "Wu" },
    no: ["xu", "zhao", "zhou", "sun", "ma", "kim"],
  },
  "korea-surnames": {
    ok: { kim: "Kim", lee: "Lee", yi: "Lee", park: "Park", jung: "Jeong", choi: "Choi", cho: "Cho", kang: "Kang", jang: "Jang" },
    no: ["yoon", "lim", "shin", "han", "wang", "nguyen"],
  },
  "hispanic-surnames": {
    ok: { garcia: "Garcia", "rodríguez": "Rodriguez", martinez: "Martinez", hernandez: "Hernandez", lopez: "Lopez", gonzales: "Gonzalez", perez: "Perez", sanchez: "Sanchez" },
    no: ["ramirez", "torres", "flores", "rivera", "gomez", "diaz"],
  },
  "nyc-dog-names": {
    ok: { luna: "Luna", bella: "Bella", coco: "Coco", max: "Max", milo: "Milo", charlie: "Charlie", teddy: "Teddy", lola: "Lola" },
    no: ["rocky", "daisy", "lucy", "leo", "bailey", "buddy"],
  },
  "president-first-names": {
    ok: { james: "James", jimmy: "James", john: "John", bill: "William", george: "George", andrew: "Andrew / Franklin / Thomas", franklin: "Andrew / Franklin / Thomas", thomas: "Andrew / Franklin / Thomas" },
    no: ["benjamin", "abraham", "theodore", "richard", "joe", "donald"],
  },
  "dow-worst-years": {
    ok: { "1931": "1931", "1907": "1907", "2008": "2008", "1930": "1930", "1914": "1914", "1974": "1974" },
    no: ["1929", "1932", "1987", "2002", "1903", "2022"],
  },
  "nasdaq-worst-years": {
    ok: { "2008": "2008", "2000": "2000", "1974": "1974", "2022": "2022", "2002": "2002", "1990": "1990" },
    no: ["2007", "2009", "2020", "1987", "1984", "1975"],
  },
  "non-us-companies": {
    ok: { tsmc: "TSMC", "taiwan semiconductor": "TSMC", aramco: "Saudi Aramco", samsung: "Samsung", hynix: "SK Hynix", asml: "ASML", ccb: "China Construction Bank", tencent: "Tencent" },
    no: ["roche", "nestle", "toyota", "lvmh", "alibaba", "icbc", "novo nordisk"],
  },
  "most-employees": {
    ok: { walmart: "Walmart", amazon: "Amazon", byd: "BYD", jd: "JD.com", "hon hai": "Foxconn", accenture: "Accenture", vw: "Volkswagen", tcs: "Tata Consultancy Services" },
    no: ["dhl", "home depot", "ups", "mcdonalds", "target", "infosys"],
  },
  "crypto-after-bitcoin": {
    ok: { ethereum: "Ethereum", eth: "Ethereum", tether: "Tether", binance: "BNB", "usd coin": "USDC", ripple: "XRP", solana: "Solana", tron: "TRON" },
    no: ["bitcoin", "dogecoin", "cardano", "monero", "litecoin", "zcash"],
  },
  // ── Added November 2026 ──
  "survey-condiment": {
    ok: { mayo: "Mayonnaise", mayonaise: "Mayonnaise", ketchup: "Ketchup", catsup: "Ketchup", "peanut butter": "Peanut butter", honey: "Honey", ranch: "Ranch dressing", "hot sauce": "Hot sauce", sriracha: "Hot sauce", salsa: "Salsa", mustard: "Mustard / Soy sauce / Barbecue sauce", "soy sauce": "Mustard / Soy sauce / Barbecue sauce", "bbq sauce": "Mustard / Soy sauce / Barbecue sauce" },
    no: ["Honey mustard", "Jam", "Jelly", "Maple syrup", "Steak sauce", "Chocolate sauce", "Butter"],
  },
  "us-fresh-fruit": {
    ok: { banana: "Bananas", apples: "Apples", watermelons: "Watermelon", avocado: "Avocados", orange: "Oranges", grapes: "Grapes", pinapple: "Pineapples", strawberry: "Strawberries" },
    no: ["Tangerines", "Cantaloupe", "Lemons", "Limes", "Mangoes", "Pears", "Blueberries", "Melon"],
  },
  "us-fresh-vegetables": {
    ok: { potato: "Potatoes", potatos: "Potatoes", lettuce: "Lettuce", romaine: "Lettuce", "iceberg lettuce": "Lettuce", onion: "Onions", tomato: "Tomatoes", "bell pepper": "Bell peppers", peppers: "Bell peppers", carrot: "Carrots", cucumber: "Cucumbers", cabbage: "Cabbage" },
    no: ["Sweet potatoes", "Pumpkin", "Broccoli", "Squash", "Celery", "Corn", "Spinach"],
  },
  "us-common-jobs": {
    ok: { "home health aides": "Home health and personal care aides", caregivers: "Home health and personal care aides", "retail salespersons": "Retail salespersons", "sales associate": "Retail salespersons", "fast food workers": "Fast food and counter workers", "general managers": "General and operations managers", managers: "General and operations managers", nurses: "Registered nurses", rn: "Registered nurses", cashier: "Cashiers", laborers: "Laborers and freight movers", stockers: "Stockers and order fillers" },
    no: ["Teachers", "Truck drivers", "Customer service representatives", "Office clerks", "Waiters", "Janitors", "Software developers"],
  },
  "us-stolen-vehicles": {
    ok: { elantra: "Hyundai Elantra", "honda accord": "Honda Accord", accord: "Honda Accord", sonata: "Hyundai Sonata", silverado: "Chevrolet Silverado", "chevy silverado": "Chevrolet Silverado", civic: "Honda Civic", optima: "Kia Optima", f150: "Ford F-150", "ford f-150": "Ford F-150", camry: "Toyota Camry" },
    no: ["Honda CR-V", "Nissan Altima", "Toyota Corolla", "Kia Soul", "Honda", "Hyundai", "Ford"],
  },
  "animated-most-episodes": {
    ok: { simpsons: "The Simpsons", "family guy": "Family Guy", "teen titans go": "Teen Titans Go!", "american dad": "American Dad!", spongebob: "SpongeBob SquarePants", "south park": "South Park", "loud house": "The Loud House / Beavis and Butt-Head", "beavis and butthead": "The Loud House / Beavis and Butt-Head" },
    no: ["Bob's Burgers", "King of the Hill", "Futurama", "Scooby-Doo", "Pokémon", "Rugrats", "Arthur"],
  },
  "most-emmy-wins": {
    ok: { snl: "Saturday Night Live", "saturday night live": "Saturday Night Live", "game of thrones": "Game of Thrones", frasier: "Frasier", simpsons: "The Simpsons", "drag race": "RuPaul's Drag Race", "mary tyler moore": "The Mary Tyler Moore Show", cheers: "Cheers", "west wing": "Hill Street Blues / The West Wing", "hill street blues": "Hill Street Blues / The West Wing" },
    no: ["The Carol Burnett Show", "ER", "The Daily Show", "Succession", "Friends", "Breaking Bad", "The Sopranos"],
  },
  "world-cup-top-scorers": {
    ok: { mbappe: "Kylian Mbappé", "kylian mbappe": "Kylian Mbappé", messi: "Lionel Messi", klose: "Miroslav Klose", ronaldo: "Ronaldo", "ronaldo nazario": "Ronaldo", "gerd muller": "Gerd Müller", "gerd müller": "Gerd Müller", kane: "Harry Kane", "harry kane": "Harry Kane", fontaine: "Just Fontaine", pele: "Pelé" },
    no: ["Cristiano Ronaldo", "CR7", "Thomas Müller", "Müller", "Sándor Kocsis", "Jürgen Klinsmann", "Neymar", "Erling Haaland"],
  },
  "romance-languages": {
    ok: { spanish: "Spanish", espanol: "Spanish", french: "French", portuguese: "Portuguese", portugese: "Portuguese", italian: "Italian", romanian: "Romanian", catalan: "Catalan" },
    no: ["Latin", "Galician", "Occitan", "Sardinian", "Sicilian", "English", "Romansh"],
  },
  "slavic-languages": {
    ok: { polish: "Polish", ukrainian: "Ukrainian", ukranian: "Ukrainian", czech: "Czech", serbian: "Serbian", bulgarian: "Bulgarian", croatian: "Croatian", slovak: "Slovak", slovakian: "Slovak", belarusian: "Belarusian", byelorussian: "Belarusian" },
    no: ["Russian", "Slovene", "Slovenian", "Macedonian", "Bosnian", "Montenegrin", "Serbo-Croatian", "Lithuanian"],
  },
  "india-languages": {
    ok: { bengali: "Bengali", bangla: "Bengali", marathi: "Marathi", telugu: "Telugu", tamil: "Tamil", gujarati: "Gujarati", gujrati: "Gujarati", urdu: "Urdu", kannada: "Kannada", odia: "Odia", oriya: "Odia" },
    no: ["Hindi", "Malayalam", "Punjabi", "Assamese", "English", "Sanskrit", "Nepali"],
  },
  "europe-languages": {
    ok: { russian: "Russian", german: "German", deutsch: "German", french: "French", italian: "Italian", english: "English", spanish: "Spanish", polish: "Polish", ukrainian: "Ukrainian" },
    no: ["Romanian", "Dutch", "Turkish", "Greek", "Portuguese", "Hungarian", "Swedish"],
  },
  "us-sodas": {
    ok: { coke: "Coca-Cola", "coca cola": "Coca-Cola", "dr pepper": "Dr Pepper", "dr. pepper": "Dr Pepper", pepsi: "Pepsi", "diet coke": "Diet Coke", sprite: "Sprite" },
    no: ["Coke Zero", "Mountain Dew", "Diet Pepsi", "Fanta", "7 Up", "Canada Dry", "Pepsi Zero"],
  },
  "pizza-chain-sales": {
    ok: { dominos: "Domino's", "domino's": "Domino's", "pizza hut": "Pizza Hut", "papa johns": "Papa Johns", "papa john's": "Papa Johns", "little caesars": "Little Caesars", "little ceasars": "Little Caesars", "marco's": "Marco's Pizza", "marcos pizza": "Marco's Pizza" },
    no: ["Papa Murphy's", "Hungry Howie's", "Sbarro", "Jet's Pizza", "Round Table", "Cici's", "Pizza"],
  },
  "chicken-chain-sales": {
    ok: { popeyes: "Popeyes", "raising canes": "Raising Cane's", canes: "Raising Cane's", wingstop: "Wingstop", kfc: "KFC", "kentucky fried chicken": "KFC", zaxbys: "Zaxbys", bojangles: "Bojangles", "el pollo loco": "El Pollo Loco", "daves hot chicken": "Dave's Hot Chicken" },
    no: ["Chick-fil-A", "Church's Chicken", "Slim Chickens", "Golden Chick", "Buffalo Wild Wings", "Wingstreet", "Chicken"],
  },
  "burger-chain-sales": {
    ok: { wendys: "Wendy's", "burger king": "Burger King", bk: "Burger King", sonic: "Sonic", "dairy queen": "Dairy Queen", dq: "Dairy Queen", whataburger: "Whataburger", "jack in the box": "Jack in the Box", culvers: "Culver's", "in n out": "In-N-Out", "in-n-out": "In-N-Out" },
    no: ["McDonald's", "Five Guys", "Hardee's", "Shake Shack", "Carl's Jr.", "Freddy's", "White Castle", "Checkers"],
  },
  "survey-donut": {
    ok: { "boston cream": "Cream-filled", "cream filled": "Cream-filled", cream: "Cream-filled", custard: "Cream-filled", glazed: "Plain glazed", "glazd": "Plain glazed", "original glazed": "Plain glazed", "chocolate glazed": "Chocolate glazed", "chocolate frosted": "Chocolate glazed", "old fashioned": "Cake / old-fashioned", cake: "Cake / old-fashioned", jelly: "Jelly-filled", "jelly filled": "Jelly-filled", sprinkles: "Topped with sprinkles", "chocolate cake": "Chocolate cake" },
    no: ["Chocolate", "Maple bar", "Cruller", "Powdered", "Apple fritter", "Donut hole", "Cinnamon sugar"],
  },
  "survey-music-decade": {
    ok: { "80s": "1980s", "1980s": "1980s", eighties: "1980s", "70s": "1970s", seventies: "1970s", "60s": "1960s", sixties: "1960s", "90s": "1990s", nineties: "1990s", "2000s": "2000s / 2020s", aughts: "2000s / 2020s", "2020s": "2000s / 2020s", twenties: "2000s / 2020s" },
    no: ["2010s", "Tens", "1950s", "50s", "Fifties", "1940s", "40s", "Forties"],
  },

  "domain-endings": {
    ok: { ".cn": ".cn", cn: ".cn", china: ".cn", ".de": ".de", germany: ".de", ".net": ".net", net: ".net", ".org": ".org", org: ".org", ".uk": ".uk", ".co.uk": ".uk", uk: ".uk", ".xyz": ".xyz", xyz: ".xyz", ".ru": ".ru", russia: ".ru", ".top": ".top" },
    no: [".com", "com", ".nl", ".io", ".info", ".br", ".edu", ".gov", ".co", ".ai"],
  },
  "county-names": {
    ok: { washington: "Washington", "washington county": "Washington", jefferson: "Jefferson", jeferson: "Jefferson", franklin: "Franklin", jackson: "Jackson", lincoln: "Lincoln", "lincoln county": "Lincoln", madison: "Madison", clay: "Clay / Montgomery / Union", montgomery: "Clay / Montgomery / Union", "montgomery county": "Clay / Montgomery / Union", union: "Clay / Montgomery / Union" },
    no: ["Marion", "Monroe", "Greene", "Wayne", "Grant", "Warren", "Adams", "Orange", "Cook", "County"],
  },
  "hawaiian-islands": {
    ok: {"Hawaii": "Hawaii", "Maui": "Maui", "Oahu": "Oahu", "Kauai": "Kauai", "Molokai": "Molokai", "Lanai": "Lanai", "Niihau": "Niihau", "Kahoolawe": "Kahoolawe", "big island": "Hawaii", "kawai": "Kauai", "moloka'i": "Molokai", "o'ahu": "Oahu", "kahoolawi": "Kahoolawe"},
    no: ["Honolulu", "Hilo", "Kona", "Waikiki", "Molokini", "Midway", "Guam", "Samoa"],
  },
  "stan-countries": {
    ok: {"Kazakhstan": "Kazakhstan", "Kyrgyzstan": "Kyrgyzstan", "Tajikistan": "Tajikistan", "Turkmenistan": "Turkmenistan", "Uzbekistan": "Uzbekistan", "Afghanistan": "Afghanistan", "Pakistan": "Pakistan", "kazakstan": "Kazakhstan", "afganistan": "Afghanistan", "kyrgistan": "Kyrgyzstan", "uzbekhistan": "Uzbekistan"},
    no: ["Kurdistan", "Mongolia", "Iran", "Turkey", "India", "Stan", "Balochistan", "Dagestan", "Tatarstan"],
  },
  "m-states": {
    ok: {"Maine": "Maine", "Maryland": "Maryland", "Massachusetts": "Massachusetts", "Michigan": "Michigan", "Minnesota": "Minnesota", "Mississippi": "Mississippi", "Missouri": "Missouri", "Montana": "Montana", "massachusets": "Massachusetts", "missisippi": "Mississippi", "minesota": "Minnesota"},
    no: ["Mexico", "New Mexico", "Manitoba", "Miami", "Milwaukee", "Memphis"],
  },
  "n-states": {
    ok: {"Nebraska": "Nebraska", "Nevada": "Nevada", "New Hampshire": "New Hampshire", "New Jersey": "New Jersey", "New Mexico": "New Mexico", "New York": "New York", "North Carolina": "North Carolina", "North Dakota": "North Dakota", "new jersy": "New Jersey", "n dakota": "North Dakota", "north carolna": "North Carolina"},
    no: ["South Carolina", "South Dakota", "Mexico", "New England", "New Orleans", "Newfoundland"],
  },
  "faces-on-us-bills": {
    ok: {"George Washington": "George Washington", "Thomas Jefferson": "Thomas Jefferson", "Abraham Lincoln": "Abraham Lincoln", "Alexander Hamilton": "Alexander Hamilton", "Andrew Jackson": "Andrew Jackson", "Ulysses S. Grant": "Ulysses S. Grant", "Benjamin Franklin": "Benjamin Franklin", "franklin": "Benjamin Franklin", "jackson": "Andrew Jackson", "ulysses grant": "Ulysses S. Grant", "hamiltn": "Alexander Hamilton"},
    no: ["John F. Kennedy", "Franklin D. Roosevelt", "Harriet Tubman", "Sacagawea", "John Adams", "William McKinley", "Andrew Johnson"],
  },
  "henry-viii-wives": {
    ok: {"Catherine of Aragon": "Catherine of Aragon", "Anne Boleyn": "Anne Boleyn", "Jane Seymour": "Jane Seymour", "Anne of Cleves": "Anne of Cleves", "Catherine Howard": "Catherine Howard", "Catherine Parr": "Catherine Parr", "boleyn": "Anne Boleyn", "aragon": "Catherine of Aragon", "cleves": "Anne of Cleves", "parr": "Catherine Parr"},
    no: ["Catherine", "Anne", "Elizabeth", "Mary Boleyn", "Mary Tudor", "Lady Jane Grey", "Catherine the Great"],
  },
  "ivy-league": {
    ok: {"Brown": "Brown", "Columbia": "Columbia", "Cornell": "Cornell", "Dartmouth": "Dartmouth", "Harvard": "Harvard", "Penn": "Penn", "Princeton": "Princeton", "Yale": "Yale", "upenn": "Penn", "yale university": "Yale", "dartmoth": "Dartmouth"},
    no: ["Stanford", "MIT", "Duke", "Penn State", "Georgetown", "NYU", "Northwestern", "Johns Hopkins"],
  },
  "taxonomic-ranks": {
    ok: {"Domain": "Domain", "Kingdom": "Kingdom", "Phylum": "Phylum", "Class": "Class", "Order": "Order", "Family": "Family", "Genus": "Genus", "Species": "Species", "phylem": "Phylum", "specie": "Species"},
    no: ["Breed", "Tribe", "Subspecies", "Clade", "Strain", "Variety", "Animal"],
  },
  "batman-actors": {
    ok: {"Adam West": "Adam West", "Michael Keaton": "Michael Keaton", "Val Kilmer": "Val Kilmer", "George Clooney": "George Clooney", "Christian Bale": "Christian Bale", "Ben Affleck": "Ben Affleck", "Robert Pattinson": "Robert Pattinson", "keaton": "Michael Keaton", "bale": "Christian Bale", "ben afleck": "Ben Affleck", "robert patinson": "Robert Pattinson"},
    no: ["Christopher Reeve", "Heath Ledger", "Joaquin Phoenix", "Will Arnett", "Kevin Conroy", "David Mazouz", "Henry Cavill", "Chris O'Donnell"],
  },
  "seven-dwarfs": {
    ok: {"Doc": "Doc", "Grumpy": "Grumpy", "Happy": "Happy", "Sleepy": "Sleepy", "Bashful": "Bashful", "Sneezy": "Sneezy", "Dopey": "Dopey", "sneezey": "Sneezy", "dopy": "Dopey", "bashfull": "Bashful"},
    no: ["Lazy", "Angry", "Sleazy", "Snoopy", "Grouchy", "Gimli", "Snow White", "Shy"],
  },
  "santas-reindeer": {
    ok: {"Dasher": "Dasher", "Dancer": "Dancer", "Prancer": "Prancer", "Vixen": "Vixen", "Comet": "Comet", "Cupid": "Cupid", "Donner": "Donner", "Blitzen": "Blitzen", "donder": "Donner", "blitzer": "Blitzen", "vixon": "Vixen"},
    no: ["Rudolph", "Olive", "Sven", "Blizzard", "Rocket", "Frosty", "Thunder"],
  },
  "horcruxes": {
    ok: {"Tom Riddle's diary": "Tom Riddle's diary", "Marvolo Gaunt's ring": "Marvolo Gaunt's ring", "Slytherin's locket": "Slytherin's locket", "Hufflepuff's cup": "Hufflepuff's cup", "Ravenclaw's diadem": "Ravenclaw's diadem", "Nagini": "Nagini", "Harry Potter": "Harry Potter", "the diary": "Tom Riddle's diary", "the snake": "Nagini", "locket": "Slytherin's locket", "diadem": "Ravenclaw's diadem", "harry": "Harry Potter"},
    no: ["Elder Wand", "Sword of Gryffindor", "Goblet of Fire", "Invisibility Cloak", "Sorcerer's Stone", "Dobby", "Basilisk", "Snape"],
  },
  "weasley-kids": {
    ok: {"Bill": "Bill", "Charlie": "Charlie", "Percy": "Percy", "Fred": "Fred", "George": "George", "Ron": "Ron", "Ginny": "Ginny", "ron weasley": "Ron", "ginny weasly": "Ginny", "ronald": "Ron", "percey": "Percy"},
    no: ["Molly", "Arthur", "Weasley", "Hermione", "Harry", "Rose", "Hugo", "Fleur"],
  },
  "infinity-stones": {
    ok: {"Space": "Space", "Mind": "Mind", "Reality": "Reality", "Power": "Power", "Time": "Time", "Soul": "Soul", "time stone": "Time", "soul stone": "Soul", "tesseract": "Space"},
    no: ["Strength", "Love", "Fire", "Infinity Gauntlet", "Life", "Death", "Thanos", "Stone"],
  },
  "kris-jenner-children": {
    ok: {"Kourtney Kardashian": "Kourtney Kardashian", "Kim Kardashian": "Kim Kardashian", "Khloé Kardashian": "Khloé Kardashian", "Rob Kardashian": "Rob Kardashian", "Kendall Jenner": "Kendall Jenner", "Kylie Jenner": "Kylie Jenner", "kim": "Kim Kardashian", "khloe": "Khloé Kardashian", "courtney": "Kourtney Kardashian", "kendal jenner": "Kendall Jenner"},
    no: ["Kardashian", "Jenner", "Kris Jenner", "Caitlyn Jenner", "Brody Jenner", "North West", "Kanye West", "Stormi Webster"],
  },
  "mario-kart-64-racers": {
    ok: {"Mario": "Mario", "Luigi": "Luigi", "Princess Peach": "Princess Peach", "Toad": "Toad", "Yoshi": "Yoshi", "Donkey Kong": "Donkey Kong", "Wario": "Wario", "Bowser": "Bowser", "peach": "Princess Peach", "dk": "Donkey Kong", "bowzer": "Bowser", "yoshie": "Yoshi"},
    no: ["Waluigi", "Daisy", "Koopa Troopa", "Donkey Kong Jr.", "Rosalina", "Birdo", "Toadette", "Baby Mario", "Princess"],
  },
  "clue-weapons": {
    ok: {"Candlestick": "Candlestick", "Knife": "Knife", "Lead pipe": "Lead pipe", "Revolver": "Revolver", "Rope": "Rope", "Wrench": "Wrench", "candle stick": "Candlestick", "gun": "Revolver", "dagger": "Knife", "pipe": "Lead pipe"},
    no: ["Poison", "Axe", "Hammer", "Baseball bat", "Sword", "Colonel Mustard", "Crowbar"],
  },
  "canadian-nhl-teams": {
    ok: {"Calgary Flames": "Calgary Flames", "Edmonton Oilers": "Edmonton Oilers", "Montreal Canadiens": "Montreal Canadiens", "Ottawa Senators": "Ottawa Senators", "Toronto Maple Leafs": "Toronto Maple Leafs", "Vancouver Canucks": "Vancouver Canucks", "Winnipeg Jets": "Winnipeg Jets", "canucks": "Vancouver Canucks", "habs": "Montreal Canadiens", "leafs": "Toronto Maple Leafs", "jets": "Winnipeg Jets", "oilers": "Edmonton Oilers", "canadians": "Montreal Canadiens"},
    no: ["Quebec Nordiques", "Seattle Kraken", "Buffalo Sabres", "Toronto Raptors", "Detroit Red Wings", "Hamilton Tigers"],
  },
  "nhl-original-six": {
    ok: {"Boston Bruins": "Boston Bruins", "Chicago Blackhawks": "Chicago Blackhawks", "Detroit Red Wings": "Detroit Red Wings", "Montreal Canadiens": "Montreal Canadiens", "New York Rangers": "New York Rangers", "Toronto Maple Leafs": "Toronto Maple Leafs", "bruins": "Boston Bruins", "black hawks": "Chicago Blackhawks", "rangers": "New York Rangers", "red wings": "Detroit Red Wings", "leafs": "Toronto Maple Leafs"},
    no: ["Philadelphia Flyers", "Pittsburgh Penguins", "New York Islanders", "St. Louis Blues", "Ottawa Senators", "New Jersey Devils"],
  },
  "heptathlon-events": {
    ok: {"100 m hurdles": "100 m hurdles", "High jump": "High jump", "Shot put": "Shot put", "200 m": "200 m", "Long jump": "Long jump", "Javelin throw": "Javelin throw", "800 m": "800 m", "hurdles": "100 m hurdles", "javelin": "Javelin throw", "200 meters": "200 m", "800m": "800 m", "shotput": "Shot put"},
    no: ["100 m", "400 m", "1500 m", "Discus", "Pole vault", "Triple jump", "Hammer throw", "110 m hurdles"],
  },
  "big-mac": {
    ok: {"Beef patties": "Beef patties", "Special sauce": "Special sauce", "Lettuce": "Lettuce", "Cheese": "Cheese", "Pickles": "Pickles", "Onions": "Onions", "Sesame seed bun": "Sesame seed bun", "beef patty": "Beef patties", "special sauce": "Special sauce", "bun": "Sesame seed bun", "pickle": "Pickles", "onion": "Onions"},
    no: ["Tomato", "Ketchup", "Mustard", "Bacon", "Mayonnaise", "Chicken", "Fries"],
  },
  "chicago-l-lines": {
    ok: {"Red Line": "Red Line", "Blue Line": "Blue Line", "Brown Line": "Brown Line", "Green Line": "Green Line", "Orange Line": "Orange Line", "Pink Line": "Pink Line", "Purple Line": "Purple Line", "Yellow Line": "Yellow Line", "red": "Red Line", "brown": "Brown Line", "pink": "Pink Line", "yelow line": "Yellow Line"},
    no: ["Gold", "Silver Line", "Gray Line", "Black Line", "Metra", "White", "Line"],
  },
  "land-countries": {
    ok: {"finland": "Finland", "iceland": "Iceland", "ireland": "Ireland", "republic of ireland": "Ireland", "new zealand": "New Zealand", "poland": "Poland", "switzerland": "Switzerland", "thailand": "Thailand", "finalnd": "Finland"},
    no: ["Greenland", "Scotland", "England", "Swaziland", "Netherlands", "Marshall Islands", "Holland"],
  },
  "u-countries": {
    ok: {"uganda": "Uganda", "ukraine": "Ukraine", "united arab emirates": "United Arab Emirates", "uae": "United Arab Emirates", "emirates": "United Arab Emirates", "united kingdom": "United Kingdom", "uk": "United Kingdom", "great britain": "United Kingdom", "britain": "United Kingdom", "united states": "United States", "usa": "United States", "us": "United States", "america": "United States", "united states of america": "United States", "uruguay": "Uruguay", "uzbekistan": "Uzbekistan", "ugadna": "Uganda"},
    no: ["Yugoslavia", "Upper Volta", "USSR", "United", "Utah", "Paraguay"],
  },
  "direction-states": {
    ok: {"north carolina": "North Carolina", "nc": "North Carolina", "north dakota": "North Dakota", "nd": "North Dakota", "south carolina": "South Carolina", "sc": "South Carolina", "south dakota": "South Dakota", "sd": "South Dakota", "west virginia": "West Virginia", "wv": "West Virginia"},
    no: ["Virginia", "Southern California", "East Virginia", "New York", "Northern Mariana Islands", "Washington"],
  },
  "us-territories": {
    ok: {"american samoa": "American Samoa", "samoa": "American Samoa", "guam": "Guam", "northern mariana islands": "Northern Mariana Islands", "northern marianas": "Northern Mariana Islands", "mariana islands": "Northern Mariana Islands", "marianas": "Northern Mariana Islands", "saipan": "Northern Mariana Islands", "cnmi": "Northern Mariana Islands", "puerto rico": "Puerto Rico", "pr": "Puerto Rico", "us virgin islands": "US Virgin Islands", "virgin islands": "US Virgin Islands", "usvi": "US Virgin Islands", "united states virgin islands": "US Virgin Islands"},
    no: ["Hawaii", "Philippines", "Wake Island", "Marshall Islands", "Palau", "Cuba", "British Virgin Islands", "Midway"],
  },
  "provinces-bordering-us": {
    ok: {"alberta": "Alberta", "british columbia": "British Columbia", "bc": "British Columbia", "manitoba": "Manitoba", "new brunswick": "New Brunswick", "ontario": "Ontario", "quebec": "Quebec", "saskatchewan": "Saskatchewan", "albreta": "Alberta"},
    no: ["Nova Scotia", "Newfoundland", "Prince Edward Island", "Yukon", "Nunavut", "Toronto"],
  },
  "nyc-boroughs": {
    ok: {"the bronx": "The Bronx", "bronx": "The Bronx", "brooklyn": "Brooklyn", "kings county": "Brooklyn", "manhattan": "Manhattan", "queens": "Queens", "staten island": "Staten Island", "richmond county": "Staten Island", "brokolyn": "Brooklyn"},
    no: ["Long Island", "Harlem", "New Jersey", "Jersey City", "Yonkers", "Hoboken"],
  },
  "great-lakes": {
    ok: {"lake erie": "Lake Erie", "erie": "Lake Erie", "lake huron": "Lake Huron", "huron": "Lake Huron", "lake michigan": "Lake Michigan", "michigan": "Lake Michigan", "lake ontario": "Lake Ontario", "ontario": "Lake Ontario", "lake superior": "Lake Superior", "superior": "Lake Superior"},
    no: ["Lake Champlain", "Lake Tahoe", "Great Salt Lake", "Lake Winnipeg", "Okeechobee", "Lake"],
  },
  "warsaw-pact-countries": {
    ok: {"albania": "Albania", "bulgaria": "Bulgaria", "czechoslovakia": "Czechoslovakia", "czechia": "Czechoslovakia", "czech republic": "Czechoslovakia", "slovakia": "Czechoslovakia", "east germany": "East Germany", "gdr": "East Germany", "ddr": "East Germany", "german democratic republic": "East Germany", "hungary": "Hungary", "poland": "Poland", "romania": "Romania", "soviet union": "Soviet Union", "ussr": "Soviet Union", "russia": "Soviet Union", "albnaia": "Albania"},
    no: ["Yugoslavia", "West Germany", "Austria", "Finland", "China", "Cuba", "Greece"],
  },
  "presidents-named-james": {
    ok: {"james madison": "James Madison", "james monroe": "James Monroe", "james k. polk": "James K. Polk", "james buchanan": "James Buchanan", "james a. garfield": "James A. Garfield", "jimmy carter": "Jimmy Carter", "james earl carter": "Jimmy Carter", "james carter": "Jimmy Carter"},
    no: ["James", "Andrew Jackson", "John Tyler", "Thomas Jefferson", "Grover Cleveland", "Zachary Taylor"],
  },
  "women-supreme-court": {
    ok: {"sandra day o'connor": "Sandra Day O'Connor", "o'connor": "Sandra Day O'Connor", "ruth bader ginsburg": "Ruth Bader Ginsburg", "rbg": "Ruth Bader Ginsburg", "ginsburg": "Ruth Bader Ginsburg", "ginsberg": "Ruth Bader Ginsburg", "sonia sotomayor": "Sonia Sotomayor", "elena kagan": "Elena Kagan", "amy coney barrett": "Amy Coney Barrett", "coney barrett": "Amy Coney Barrett", "ketanji brown jackson": "Ketanji Brown Jackson", "ketanji jackson": "Ketanji Brown Jackson", "kbj": "Ketanji Brown Jackson", "brown jackson": "Ketanji Brown Jackson"},
    no: ["Harriet Miers", "Hillary Clinton", "Clarence Thomas", "Kamala Harris", "Janet Reno", "Judge Judy"],
  },
  "first-amendment": {
    ok: {"religion": "Religion", "freedom of religion": "Religion", "worship": "Religion", "free exercise of religion": "Religion", "freedom of worship": "Religion", "speech": "Speech", "freedom of speech": "Speech", "free speech": "Speech", "expression": "Speech", "freedom of expression": "Speech", "press": "Press", "freedom of the press": "Press", "free press": "Press", "the press": "Press", "media": "Press", "assembly": "Assembly", "freedom of assembly": "Assembly", "peaceful assembly": "Assembly", "right to assemble": "Assembly", "assemble": "Assembly", "protest": "Assembly", "right to protest": "Assembly", "gathering": "Assembly", "petition": "Petition", "right to petition": "Petition", "petition the government": "Petition", "petitioning the government": "Petition", "freedom to petition": "Petition", "relgiion": "Religion"},
    no: ["Guns", "Right to bear arms", "Privacy", "Vote", "Jury trial", "Property", "Silence"],
  },
  "house-of-windsor": {
    ok: {"george v": "George V", "king george v": "George V", "edward viii": "Edward VIII", "king edward viii": "Edward VIII", "edward": "Edward VIII", "george vi": "George VI", "king george vi": "George VI", "elizabeth ii": "Elizabeth II", "queen elizabeth ii": "Elizabeth II", "queen elizabeth": "Elizabeth II", "elizabeth": "Elizabeth II", "charles iii": "Charles III", "king charles iii": "Charles III", "king charles": "Charles III", "charles": "Charles III"},
    no: ["Victoria", "Edward VII", "William", "George III", "Elizabeth I", "Diana", "Philip"],
  },
  "british-queens": {
    ok: {"mary i": "Mary I", "queen mary i": "Mary I", "bloody mary": "Mary I", "mary tudor": "Mary I", "elizabeth i": "Elizabeth I", "queen elizabeth i": "Elizabeth I", "mary ii": "Mary II", "queen mary ii": "Mary II", "anne": "Anne", "queen anne": "Anne", "victoria": "Victoria", "queen victoria": "Victoria", "elizabeth ii": "Elizabeth II", "queen elizabeth ii": "Elizabeth II", "queen elizabeth": "Elizabeth II", "vicotria": "Victoria"},
    no: ["Mary, Queen of Scots", "Lady Jane Grey", "Camilla", "Anne Boleyn", "Catherine of Aragon", "Cleopatra", "Diana"],
  },
  "first-roman-emperors": {
    ok: {"augustus": "Augustus", "octavian": "Augustus", "caesar augustus": "Augustus", "augustus caesar": "Augustus", "tiberius": "Tiberius", "caligula": "Caligula", "gaius": "Caligula", "claudius": "Claudius", "nero": "Nero", "augsutus": "Augustus"},
    no: ["Julius Caesar", "Trajan", "Marcus Aurelius", "Hadrian", "Vespasian", "Constantine", "Mark Antony", "Caesar"],
  },
  "ancient-wonders": {
    ok: {"great pyramid of giza": "Great Pyramid of Giza", "great pyramid": "Great Pyramid of Giza", "pyramids of giza": "Great Pyramid of Giza", "pyramid of giza": "Great Pyramid of Giza", "pyramids": "Great Pyramid of Giza", "pyramid": "Great Pyramid of Giza", "giza": "Great Pyramid of Giza", "the pyramids of egypt": "Great Pyramid of Giza", "egyptian pyramids": "Great Pyramid of Giza", "hanging gardens of babylon": "Hanging Gardens of Babylon", "hanging gardens": "Hanging Gardens of Babylon", "gardens of babylon": "Hanging Gardens of Babylon", "babylon": "Hanging Gardens of Babylon", "temple of artemis": "Temple of Artemis", "temple of artemis at ephesus": "Temple of Artemis", "temple of diana": "Temple of Artemis", "artemis": "Temple of Artemis", "statue of zeus": "Statue of Zeus", "statue of zeus at olympia": "Statue of Zeus", "zeus": "Statue of Zeus", "mausoleum at halicarnassus": "Mausoleum at Halicarnassus", "mausoleum of halicarnassus": "Mausoleum at Halicarnassus", "mausoleum": "Mausoleum at Halicarnassus", "tomb of mausolus": "Mausoleum at Halicarnassus", "colossus of rhodes": "Colossus of Rhodes", "colossus": "Colossus of Rhodes", "lighthouse of alexandria": "Lighthouse of Alexandria", "lighthouse": "Lighthouse of Alexandria", "pharos": "Lighthouse of Alexandria", "pharos of alexandria": "Lighthouse of Alexandria", "lighthouse at alexandria": "Lighthouse of Alexandria"},
    no: ["Colosseum", "Stonehenge", "Library of Alexandria", "Great Wall of China", "Parthenon", "Sphinx", "Petra", "Taj Mahal"],
  },
  "new-wonders": {
    ok: {"great wall of china": "Great Wall of China", "great wall": "Great Wall of China", "wall of china": "Great Wall of China", "petra": "Petra", "christ the redeemer": "Christ the Redeemer", "christ redeemer": "Christ the Redeemer", "cristo redentor": "Christ the Redeemer", "rio jesus statue": "Christ the Redeemer", "jesus statue": "Christ the Redeemer", "machu picchu": "Machu Picchu", "chichen itza": "Chichen Itza", "chichén itzá": "Chichen Itza", "colosseum": "Colosseum", "roman colosseum": "Colosseum", "coliseum": "Colosseum", "the colosseum": "Colosseum", "taj mahal": "Taj Mahal", "colsoseum": "Colosseum"},
    no: ["Stonehenge", "Eiffel Tower", "Statue of Liberty", "Angkor Wat", "Easter Island", "Grand Canyon", "Sydney Opera House"],
  },
  "simple-machines": {
    ok: {"lever": "Lever", "wheel and axle": "Wheel and axle", "wheel": "Wheel and axle", "axle": "Wheel and axle", "wheel & axle": "Wheel and axle", "pulley": "Pulley", "inclined plane": "Inclined plane", "ramp": "Inclined plane", "incline": "Inclined plane", "slope": "Inclined plane", "wedge": "Wedge", "screw": "Screw", "pulely": "Pulley"},
    no: ["Gear", "Spring", "Engine", "Hammer", "Motor", "Nail"],
  },
  "bear-species": {
    ok: {"american black bear": "American black bear", "black bear": "American black bear", "north american black bear": "American black bear", "brown bear": "Brown bear", "grizzly bear": "Brown bear", "grizzly": "Brown bear", "kodiak bear": "Brown bear", "kodiak": "Brown bear", "brown": "Brown bear", "polar bear": "Polar bear", "polar": "Polar bear", "asian black bear": "Asian black bear", "asiatic black bear": "Asian black bear", "moon bear": "Asian black bear", "sun bear": "Sun bear", "sun": "Sun bear", "sloth bear": "Sloth bear", "sloth": "Sloth bear", "spectacled bear": "Spectacled bear", "andean bear": "Spectacled bear", "spectacled": "Spectacled bear", "giant panda": "Giant panda", "panda": "Giant panda", "panda bear": "Giant panda", "giant panda bear": "Giant panda"},
    no: ["Koala", "Red panda", "Raccoon", "Teddy bear", "Wolverine", "Cave bear", "Bear"],
  },
  "panthera-cats": {
    ok: {"lion": "Lion", "tiger": "Tiger", "leopard": "Leopard", "jaguar": "Jaguar", "snow leopard": "Snow leopard", "leoaprd": "Leopard"},
    no: ["Cheetah", "Cougar", "Puma", "Lynx", "Bobcat", "Clouded leopard", "Ocelot", "Panther"],
  },
  "electromagnetic-spectrum": {
    ok: {"radio waves": "Radio waves", "radio": "Radio waves", "radio wave": "Radio waves", "microwaves": "Microwaves", "microwave": "Microwaves", "micro": "Microwaves", "infrared": "Infrared", "infrared light": "Infrared", "ir": "Infrared", "visible light": "Visible light", "visible": "Visible light", "visible spectrum": "Visible light", "ultraviolet": "Ultraviolet", "uv": "Ultraviolet", "ultraviolet light": "Ultraviolet", "uv light": "Ultraviolet", "ultra violet": "Ultraviolet", "x-rays": "X-rays", "x-ray": "X-rays", "xray": "X-rays", "xrays": "X-rays", "gamma rays": "Gamma rays", "gamma": "Gamma rays", "gamma ray": "Gamma rays", "micorwaves": "Microwaves"},
    no: ["Sound", "Alpha", "Beta", "Laser", "Red", "Cosmic rays", "Ultrasound", "Neon"],
  },
  "basic-tastes": {
    ok: {"sweet": "Sweet", "sweetness": "Sweet", "sour": "Sour", "sourness": "Sour", "salty": "Salty", "salt": "Salty", "saltiness": "Salty", "bitter": "Bitter", "bitterness": "Bitter", "umami": "Umami", "savory": "Umami", "savoury": "Umami", "savoriness": "Umami", "savouriness": "Umami", "bitetr": "Bitter"},
    no: ["Spicy", "Tangy", "Minty", "Hot", "Fatty", "Bland", "Smoky"],
  },
  "si-base-units": {
    ok: {"meter": "Meter", "metre": "Meter", "meters": "Meter", "m": "Meter", "kilogram": "Kilogram", "kilograms": "Kilogram", "kg": "Kilogram", "kilo": "Kilogram", "second": "Second", "seconds": "Second", "ampere": "Ampere", "amp": "Ampere", "amps": "Ampere", "amperes": "Ampere", "kelvin": "Kelvin", "kelvins": "Kelvin", "mole": "Mole", "moles": "Mole", "mol": "Mole", "candela": "Candela", "candelas": "Candela", "kilgoram": "Kilogram"},
    no: ["Gram", "Liter", "Celsius", "Volt", "Watt", "Newton", "Joule", "Mile", "Minute"],
  },
  "dwarf-planets": {
    ok: {"pluto": "Pluto", "eris": "Eris", "haumea": "Haumea", "makemake": "Makemake", "ceres": "Ceres", "hauema": "Haumea"},
    no: ["Mercury", "Charon", "Sedna", "Quaoar", "Vesta", "Europa", "Titan", "Planet X"],
  },
  "space-shuttles": {
    ok: {"columbia": "Columbia", "challenger": "Challenger", "discovery": "Discovery", "atlantis": "Atlantis", "endeavour": "Endeavour", "endeavor": "Endeavour", "colmubia": "Columbia"},
    no: ["Enterprise", "Apollo", "Voyager", "Buran", "Pathfinder", "Dragon", "Orion"],
  },
  "apollo-landings": {
    ok: {"apollo 11": "Apollo 11", "11": "Apollo 11", "apollo 12": "Apollo 12", "12": "Apollo 12", "apollo 14": "Apollo 14", "14": "Apollo 14", "apollo 15": "Apollo 15", "15": "Apollo 15", "apollo 16": "Apollo 16", "16": "Apollo 16", "apollo 17": "Apollo 17", "17": "Apollo 17"},
    no: ["Apollo 13", "13", "Apollo 8", "Apollo 10", "Apollo 18", "Apollo", "Apollo 1", "Gemini 11"],
  },
  "quarks": {
    ok: {"up": "Up", "up quark": "Up", "down": "Down", "down quark": "Down", "charm": "Charm", "charm quark": "Charm", "charmed": "Charm", "strange": "Strange", "strange quark": "Strange", "top": "Top", "top quark": "Top", "truth": "Top", "bottom": "Bottom", "bottom quark": "Bottom", "beauty": "Bottom", "strnage": "Strange"},
    no: ["Electron", "Left", "Proton", "Gluon", "Side", "Neutrino", "Quark", "Higgs"],
  },
  "friends-main-cast": {
    ok: {"rachel green": "Rachel Green", "rachel": "Rachel Green", "rachel greene": "Rachel Green", "monica geller": "Monica Geller", "monica": "Monica Geller", "phoebe buffay": "Phoebe Buffay", "phoebe": "Phoebe Buffay", "joey tribbiani": "Joey Tribbiani", "joey": "Joey Tribbiani", "chandler bing": "Chandler Bing", "chandler": "Chandler Bing", "ross geller": "Ross Geller", "ross": "Ross Geller"},
    no: ["Gunther", "Janice", "Mike", "Carol", "Emily", "Jerry", "Geller", "Ben"],
  },
  "original-avengers": {
    ok: {"iron man": "Iron Man", "tony stark": "Iron Man", "stark": "Iron Man", "ironman": "Iron Man", "captain america": "Captain America", "steve rogers": "Captain America", "cap": "Captain America", "rogers": "Captain America", "thor": "Thor", "hulk": "Hulk", "the hulk": "Hulk", "the incredible hulk": "Hulk", "incredible hulk": "Hulk", "bruce banner": "Hulk", "banner": "Hulk", "black widow": "Black Widow", "natasha romanoff": "Black Widow", "natasha": "Black Widow", "romanoff": "Black Widow", "hawkeye": "Hawkeye", "clint barton": "Hawkeye", "barton": "Hawkeye", "hawk eye": "Hawkeye", "hawekye": "Hawkeye"},
    no: ["Spider-Man", "Black Panther", "Ant-Man", "Scarlet Witch", "Loki", "Vision", "Doctor Strange", "War Machine", "Captain Marvel"],
  },
  "breakfast-club": {
    ok: {"john bender": "John Bender", "bender": "John Bender", "john": "John Bender", "the criminal": "John Bender", "criminal": "John Bender", "claire standish": "Claire Standish", "claire": "Claire Standish", "the princess": "Claire Standish", "princess": "Claire Standish", "andrew clark": "Andrew Clark", "andrew": "Andrew Clark", "andy": "Andrew Clark", "the athlete": "Andrew Clark", "athlete": "Andrew Clark", "the jock": "Andrew Clark", "jock": "Andrew Clark", "brian johnson": "Brian Johnson", "brian": "Brian Johnson", "the brain": "Brian Johnson", "brain": "Brian Johnson", "the nerd": "Brian Johnson", "nerd": "Brian Johnson", "allison reynolds": "Allison Reynolds", "allison": "Allison Reynolds", "alison": "Allison Reynolds", "the basket case": "Allison Reynolds", "basket case": "Allison Reynolds"},
    no: ["Ferris Bueller", "Vernon", "Carl", "Duckie", "Samantha", "Cameron"],
  },
  "golden-tickets": {
    ok: {"augustus gloop": "Augustus Gloop", "augustus": "Augustus Gloop", "veruca salt": "Veruca Salt", "veruca": "Veruca Salt", "verruca salt": "Veruca Salt", "violet beauregarde": "Violet Beauregarde", "violet": "Violet Beauregarde", "mike teavee": "Mike Teavee", "mike": "Mike Teavee", "mike tv": "Mike Teavee", "charlie bucket": "Charlie Bucket", "charlie": "Charlie Bucket"},
    no: ["Willy Wonka", "Grandpa Joe", "Matilda", "Slugworth", "Oompa Loompa", "James"],
  },
  "brady-bunch": {
    ok: {"greg": "Greg", "greg brady": "Greg", "marcia": "Marcia", "marcia brady": "Marcia", "marsha": "Marcia", "peter": "Peter", "peter brady": "Peter", "pete": "Peter", "jan": "Jan", "jan brady": "Jan", "bobby": "Bobby", "bobby brady": "Bobby", "cindy": "Cindy", "cindy brady": "Cindy", "marica": "Marcia"},
    no: ["Alice", "Mike", "Carol", "Oliver", "Tiger", "Sam", "Danny"],
  },
  "mystery-inc": {
    ok: {"scooby-doo": "Scooby-Doo", "scooby": "Scooby-Doo", "scooby dooby doo": "Scooby-Doo", "shaggy": "Shaggy", "shaggy rogers": "Shaggy", "norville rogers": "Shaggy", "norville": "Shaggy", "fred": "Fred", "fred jones": "Fred", "freddie": "Fred", "freddy": "Fred", "daphne": "Daphne", "daphne blake": "Daphne", "velma": "Velma", "velma dinkley": "Velma"},
    no: ["Scrappy-Doo", "Yogi Bear", "Scooby-Dum", "Barney", "Wilma", "Hanna"],
  },
  "incredibles-family": {
    ok: {"bob parr": "Bob Parr", "mr. incredible": "Bob Parr", "mister incredible": "Bob Parr", "bob": "Bob Parr", "helen parr": "Helen Parr", "elastigirl": "Helen Parr", "helen": "Helen Parr", "mrs. incredible": "Helen Parr", "elasti-girl": "Helen Parr", "elastagirl": "Helen Parr", "violet": "Violet", "violet parr": "Violet", "dash": "Dash", "dash parr": "Dash", "dashiell": "Dash", "dashiell parr": "Dash", "jack-jack": "Jack-Jack", "jack-jack parr": "Jack-Jack", "jack jack": "Jack-Jack", "jack": "Jack-Jack", "vioelt": "Violet"},
    no: ["Frozone", "Edna Mode", "Syndrome", "Lucius", "Mirage", "Rick", "Tony"],
  },
  "inside-out-emotions": {
    ok: {"joy": "Joy", "happiness": "Joy", "happy": "Joy", "sadness": "Sadness", "sad": "Sadness", "anger": "Anger", "angry": "Anger", "fear": "Fear", "scared": "Fear", "disgust": "Disgust", "disgusted": "Disgust", "sadenss": "Sadness"},
    no: ["Anxiety", "Envy", "Embarrassment", "Ennui", "Nostalgia", "Love", "Bing Bong", "Surprise"],
  },
  "big-bang-theory": {
    ok: {"leonard hofstadter": "Leonard Hofstadter", "leonard": "Leonard Hofstadter", "sheldon cooper": "Sheldon Cooper", "sheldon": "Sheldon Cooper", "penny": "Penny", "penny hofstadter": "Penny", "howard wolowitz": "Howard Wolowitz", "howard": "Howard Wolowitz", "raj koothrappali": "Raj Koothrappali", "raj": "Raj Koothrappali", "rajesh koothrappali": "Raj Koothrappali", "rajesh": "Raj Koothrappali", "bernadette rostenkowski": "Bernadette Rostenkowski", "bernadette": "Bernadette Rostenkowski", "bernadette wolowitz": "Bernadette Rostenkowski", "bernadette rostenkowski-wolowitz": "Bernadette Rostenkowski", "amy farrah fowler": "Amy Farrah Fowler", "amy": "Amy Farrah Fowler", "amy fowler": "Amy Farrah Fowler"},
    no: ["Stuart", "Wil Wheaton", "Barry Kripke", "Missy", "Zack", "Leslie Winkle", "Emily"],
  },
  "narnia-books": {
    ok: {"the lion, the witch and the wardrobe": "The Lion, the Witch and the Wardrobe", "lion witch wardrobe": "The Lion, the Witch and the Wardrobe", "lww": "The Lion, the Witch and the Wardrobe", "the lion the witch & the wardrobe": "The Lion, the Witch and the Wardrobe", "prince caspian": "Prince Caspian", "the voyage of the dawn treader": "The Voyage of the Dawn Treader", "dawn treader": "The Voyage of the Dawn Treader", "the silver chair": "The Silver Chair", "the horse and his boy": "The Horse and His Boy", "the magician's nephew": "The Magician's Nephew", "the last battle": "The Last Battle"},
    no: ["The Hobbit", "The Golden Compass", "The Screwtape Letters", "Narnia", "The Snow Queen", "A Wrinkle in Time", "The Black Stallion"],
  },
  "jane-austen-novels": {
    ok: {"sense and sensibility": "Sense and Sensibility", "pride and prejudice": "Pride and Prejudice", "mansfield park": "Mansfield Park", "emma": "Emma", "northanger abbey": "Northanger Abbey", "persuasion": "Persuasion", "perusasion": "Persuasion"},
    no: ["Jane Eyre", "Wuthering Heights", "Sanditon", "Little Women", "Middlemarch", "Clueless", "Downton Abbey"],
  },
  "twilight-films": {
    ok: {"twilight": "Twilight", "new moon": "New Moon", "the twilight saga: new moon": "New Moon", "twilight new moon": "New Moon", "eclipse": "Eclipse", "the twilight saga: eclipse": "Eclipse", "twilight eclipse": "Eclipse", "breaking dawn – part 1": "Breaking Dawn – Part 1", "breaking dawn": "Breaking Dawn – Part 1", "the twilight saga: breaking dawn – part 1": "Breaking Dawn – Part 1", "twilight breaking dawn part 1": "Breaking Dawn – Part 1", "breaking dawn 1": "Breaking Dawn – Part 1", "breaking dawn – part 2": "Breaking Dawn – Part 2", "the twilight saga: breaking dawn – part 2": "Breaking Dawn – Part 2", "twilight breaking dawn part 2": "Breaking Dawn – Part 2", "breaking dawn 2": "Breaking Dawn – Part 2", "twiilght": "Twilight"},
    no: ["Midnight Sun", "The Host", "Full Moon", "Breaking Dawn Part 3", "Underworld", "Catching Fire", "Dawn"],
  },
  "indiana-jones-films": {
    ok: {"raiders of the lost ark": "Raiders of the Lost Ark", "raiders": "Raiders of the Lost Ark", "indiana jones and the raiders of the lost ark": "Raiders of the Lost Ark", "lost ark": "Raiders of the Lost Ark", "temple of doom": "Temple of Doom", "indiana jones and the temple of doom": "Temple of Doom", "the last crusade": "The Last Crusade", "indiana jones and the last crusade": "The Last Crusade", "last crusade": "The Last Crusade", "kingdom of the crystal skull": "Kingdom of the Crystal Skull", "indiana jones and the kingdom of the crystal skull": "Kingdom of the Crystal Skull", "crystal skull": "Kingdom of the Crystal Skull", "crystal skulls": "Kingdom of the Crystal Skull", "dial of destiny": "Dial of Destiny", "indiana jones and the dial of destiny": "Dial of Destiny"},
    no: ["The Mummy", "Indiana Jones", "National Treasure", "Tomb Raider", "Romancing the Stone", "The Holy Grail"],
  },
  "spice-girls": {
    ok: {"scary spice": "Scary Spice", "scary": "Scary Spice", "mel b": "Scary Spice", "melanie brown": "Scary Spice", "mel brown": "Scary Spice", "sporty spice": "Sporty Spice", "sporty": "Sporty Spice", "mel c": "Sporty Spice", "melanie c": "Sporty Spice", "melanie chisholm": "Sporty Spice", "mel chisholm": "Sporty Spice", "baby spice": "Baby Spice", "baby": "Baby Spice", "emma bunton": "Baby Spice", "emma": "Baby Spice", "ginger spice": "Ginger Spice", "ginger": "Ginger Spice", "geri halliwell": "Ginger Spice", "geri": "Ginger Spice", "geri horner": "Ginger Spice", "geri halliwell-horner": "Ginger Spice", "posh spice": "Posh Spice", "posh": "Posh Spice", "victoria beckham": "Posh Spice", "victoria": "Posh Spice", "victoria adams": "Posh Spice"},
    no: ["Old Spice", "Pumpkin Spice", "Spice", "Sugar Spice", "Cheryl", "Britney", "Melanie", "Mel", "Sleepy Spice"],
  },
  "bts-members": {
    ok: {"rm": "RM", "rap monster": "RM", "namjoon": "RM", "kim namjoon": "RM", "kim nam-joon": "RM", "jin": "Jin", "kim seok-jin": "Jin", "seokjin": "Jin", "kim seokjin": "Jin", "suga": "Suga", "agust d": "Suga", "yoongi": "Suga", "min yoongi": "Suga", "min yoon-gi": "Suga", "j-hope": "J-Hope", "jhope": "J-Hope", "hoseok": "J-Hope", "jung hoseok": "J-Hope", "jung ho-seok": "J-Hope", "hobi": "J-Hope", "jimin": "Jimin", "park jimin": "Jimin", "park ji-min": "Jimin", "v": "V", "taehyung": "V", "kim taehyung": "V", "kim tae-hyung": "V", "tae": "V", "jungkook": "Jungkook", "jung kook": "Jungkook", "jeon jungkook": "Jungkook", "jeon jung-kook": "Jungkook", "jk": "Jungkook", "junkgook": "Jungkook"},
    no: ["Lisa", "Psy", "G-Dragon", "Baekhyun", "Felix", "Jennie", "Kai", "Kim"],
  },
  "one-direction": {
    ok: {"harry styles": "Harry Styles", "harry": "Harry Styles", "niall horan": "Niall Horan", "niall": "Niall Horan", "liam payne": "Liam Payne", "liam": "Liam Payne", "louis tomlinson": "Louis Tomlinson", "louis": "Louis Tomlinson", "zayn malik": "Zayn Malik", "zayn": "Zayn Malik"},
    no: ["Nick Jonas", "Justin Bieber", "Simon Cowell", "Ed Sheeran", "Shawn Mendes", "Calum", "Liam Gallagher"],
  },
  "backstreet-boys": {
    ok: {"aj mclean": "AJ McLean", "aj": "AJ McLean", "a.j.": "AJ McLean", "alexander james mclean": "AJ McLean", "howie dorough": "Howie Dorough", "howie": "Howie Dorough", "howie d": "Howie Dorough", "nick carter": "Nick Carter", "nick": "Nick Carter", "kevin richardson": "Kevin Richardson", "kevin": "Kevin Richardson", "brian littrell": "Brian Littrell", "brian": "Brian Littrell", "b-rok": "Brian Littrell"},
    no: ["Justin Timberlake", "Lance Bass", "JC Chasez", "Joey Fatone", "Nick Lachey", "Aaron Carter", "Donnie Wahlberg"],
  },
  "monopoly-colors": {
    ok: {"brown": "Brown", "purple": "Brown", "dark purple": "Brown", "light blue": "Light blue", "sky blue": "Light blue", "baby blue": "Light blue", "pink": "Pink", "magenta": "Pink", "orange": "Orange", "red": "Red", "yellow": "Yellow", "green": "Green", "dark blue": "Dark blue", "blue": "Dark blue", "navy": "Dark blue", "navy blue": "Dark blue", "royal blue": "Dark blue", "oragne": "Orange"},
    no: ["White", "Black", "Gray", "Gold", "Turquoise", "Silver", "Lime"],
  },
  "clue-suspects": {
    ok: {"miss scarlet": "Miss Scarlet", "miss scarlett": "Miss Scarlet", "scarlet": "Miss Scarlet", "scarlett": "Miss Scarlet", "ms. scarlet": "Miss Scarlet", "mrs. scarlet": "Miss Scarlet", "colonel mustard": "Colonel Mustard", "mustard": "Colonel Mustard", "col. mustard": "Colonel Mustard", "coronel mustard": "Colonel Mustard", "mrs. white": "Mrs. White", "white": "Mrs. White", "ms. white": "Mrs. White", "miss white": "Mrs. White", "chef white": "Mrs. White", "mr. green": "Mr. Green", "green": "Mr. Green", "reverend green": "Mr. Green", "rev. green": "Mr. Green", "mister green": "Mr. Green", "mrs. peacock": "Mrs. Peacock", "peacock": "Mrs. Peacock", "ms. peacock": "Mrs. Peacock", "miss peacock": "Mrs. Peacock", "professor plum": "Professor Plum", "plum": "Professor Plum", "prof. plum": "Professor Plum", "mr. plum": "Professor Plum"},
    no: ["Mr. Boddy", "Dr. Orchid", "Mr. Black", "Sherlock Holmes", "Miss Marple", "Wadsworth", "Mrs. Brown"],
  },
  "chess-pieces": {
    ok: {"king": "King", "queen": "Queen", "rook": "Rook", "castle": "Rook", "rooks": "Rook", "bishop": "Bishop", "bishops": "Bishop", "knight": "Knight", "horse": "Knight", "knights": "Knight", "pawn": "Pawn", "pawns": "Pawn", "bisohp": "Bishop"},
    no: ["Jester", "Jack", "Checker", "Prince", "Soldier", "Duke", "Ace"],
  },
  "catan-resources": {
    ok: {"brick": "Brick", "bricks": "Brick", "clay": "Brick", "lumber": "Lumber", "wood": "Lumber", "timber": "Lumber", "logs": "Lumber", "wool": "Wool", "sheep": "Wool", "grain": "Grain", "wheat": "Grain", "ore": "Ore", "rock": "Ore", "stone": "Ore", "rocks": "Ore", "lumebr": "Lumber"},
    no: ["Gold", "Water", "Fish", "Coal", "Desert", "Iron", "Cloth"],
  },
  "scrabble-single-tiles": {
    ok: {"j": "J", "k": "K", "q": "Q", "x": "X", "z": "Z"},
    no: ["V", "W", "Y", "H", "F", "B", "P", "C", "M"],
  },
  "six-nations-rugby": {
    ok: {"england": "England", "france": "France", "ireland": "Ireland", "italy": "Italy", "scotland": "Scotland", "wales": "Wales", "engalnd": "England"},
    no: ["New Zealand", "South Africa", "Australia", "Spain", "Argentina", "Georgia", "Northern Ireland", "Germany"],
  },
  "mens-gymnastics-events": {
    ok: {"floor exercise": "Floor exercise", "floor": "Floor exercise", "floor routine": "Floor exercise", "floor exercises": "Floor exercise", "pommel horse": "Pommel horse", "pommel": "Pommel horse", "pommels": "Pommel horse", "horse": "Pommel horse", "still rings": "Still rings", "rings": "Still rings", "ring": "Still rings", "vault": "Vault", "vaulting": "Vault", "parallel bars": "Parallel bars", "p-bars": "Parallel bars", "horizontal bar": "Horizontal bar", "high bar": "Horizontal bar"},
    no: ["Balance beam", "Uneven bars", "Trampoline", "Beam", "Pole vault", "Bars", "Ribbon", "Rope"],
  },
  "chicago-hot-dog": {
    ok: {"yellow mustard": "Yellow mustard", "mustard": "Yellow mustard", "chopped onions": "Chopped onions", "onion": "Chopped onions", "onions": "Chopped onions", "white onion": "Chopped onions", "white onions": "Chopped onions", "diced onions": "Chopped onions", "sweet pickle relish": "Sweet pickle relish", "relish": "Sweet pickle relish", "green relish": "Sweet pickle relish", "neon green relish": "Sweet pickle relish", "sweet relish": "Sweet pickle relish", "neon relish": "Sweet pickle relish", "dill pickle spear": "Dill pickle spear", "pickle": "Dill pickle spear", "pickles": "Dill pickle spear", "dill pickle": "Dill pickle spear", "pickle spear": "Dill pickle spear", "tomato slices": "Tomato slices", "tomato": "Tomato slices", "tomatoes": "Tomato slices", "sport peppers": "Sport peppers", "peppers": "Sport peppers", "pepper": "Sport peppers", "sport pepper": "Sport peppers", "pickled peppers": "Sport peppers", "hot peppers": "Sport peppers", "celery salt": "Celery salt", "celery": "Celery salt"},
    no: ["Ketchup", "Cheese", "Sauerkraut", "Chili", "Mayo", "Giardiniera", "Lettuce", "Bacon", "Salt"],
  },
  "bulls-title-years": {
    ok: {"1991": "1991", "91": "1991", "1992": "1992", "92": "1992", "1993": "1993", "93": "1993", "1996": "1996", "96": "1996", "1997": "1997", "97": "1997", "1998": "1998", "98": "1998"},
    no: ["1990", "1994", "1995", "1999", "2011", "1989", "95"],
  },
  "mm-colors": {
    ok: {"red": "Red", "orange": "Orange", "yellow": "Yellow", "green": "Green", "blue": "Blue", "brown": "Brown", "oragne": "Orange"},
    no: ["Purple", "Pink", "Tan", "White", "Black", "Gray", "Violet"],
  },
  "original-skittles": {
    ok: {"strawberry": "Strawberry", "red": "Strawberry", "orange": "Orange", "lemon": "Lemon", "yellow": "Lemon", "lime": "Lime", "green": "Lime", "grape": "Grape", "purple": "Grape", "strwaberry": "Strawberry"},
    no: ["Cherry", "Blue raspberry", "Watermelon", "Green apple", "Banana", "Tangerine", "Blueberry", "Pineapple"],
  },
  "magnificent-seven-stocks": {
    ok: {"alphabet": "Alphabet", "google": "Alphabet", "googl": "Alphabet", "goog": "Alphabet", "amazon": "Amazon", "amzn": "Amazon", "apple": "Apple", "aapl": "Apple", "meta": "Meta", "facebook": "Meta", "meta platforms": "Meta", "fb": "Meta", "microsoft": "Microsoft", "msft": "Microsoft", "nvidia": "Nvidia", "nvda": "Nvidia", "tesla": "Tesla", "tsla": "Tesla", "alpahbet": "Alphabet"},
    no: ["Netflix", "Intel", "Oracle", "Broadcom", "IBM", "AMD", "Samsung", "OpenAI"],
  },
  "facebook-reactions": {
    ok: {"like": "Like", "thumbs up": "Like", "likes": "Like", "love": "Love", "heart": "Love", "loves": "Love", "care": "Care", "hug": "Care", "hugging": "Care", "caring": "Care", "haha": "Haha", "laugh": "Haha", "laughing": "Haha", "ha ha": "Haha", "funny": "Haha", "lol": "Haha", "wow": "Wow", "surprised": "Wow", "shocked": "Wow", "surprise": "Wow", "amazed": "Wow", "sad": "Sad", "cry": "Sad", "crying": "Sad", "tear": "Sad", "sadness": "Sad", "angry": "Angry", "mad": "Angry", "anger": "Angry"},
    no: ["Dislike", "Thumbs down", "Fire", "Poop", "Clap", "Wink", "Yay", "Party"],
  },
  "deadly-sins": {
    ok: {"pride": "Pride", "vanity": "Pride", "greed": "Greed", "avarice": "Greed", "lust": "Lust", "envy": "Envy", "jealousy": "Envy", "gluttony": "Gluttony", "gluttonous": "Gluttony", "wrath": "Wrath", "anger": "Wrath", "rage": "Wrath", "sloth": "Sloth", "laziness": "Sloth"},
    no: ["Murder", "Theft", "Lying", "Adultery", "Hatred", "Blasphemy", "Cruelty", "Revenge"],
  },
  "twelve-days-birds": {
    ok: {"partridge": "Partridge", "partridge in a pear tree": "Partridge", "partridges": "Partridge", "turtle doves": "Turtle doves", "turtle dove": "Turtle doves", "dove": "Turtle doves", "doves": "Turtle doves", "french hens": "French hens", "french hen": "French hens", "hen": "French hens", "hens": "French hens", "calling birds": "Calling birds", "calling bird": "Calling birds", "colly birds": "Calling birds", "collie birds": "Calling birds", "blackbirds": "Calling birds", "geese": "Geese", "goose": "Geese", "geese a-laying": "Geese", "geese laying": "Geese", "swans": "Swans", "swan": "Swans", "swans a-swimming": "Swans", "swans swimming": "Swans", "parrtidge": "Partridge"},
    no: ["Turkey", "Golden rings", "Cardinal", "Robin", "Chicken", "Duck", "Maids a-milking", "Pigeon", "Birds"],
  },
};

/**
 * The artist categories ("Rihanna's most-streamed songs on Spotify"): for each, a few of the artist's songs that
 * are NOT in their top 8, which must be rejected. That the 8 answers themselves are accepted, with typos and a
 * missing "the", is checked for every one of them in categories.test.ts.
 */
export const ARTIST_SONGS_OUTSIDE_TOP_8: Record<string, string[]> = {
  "spotify-rihanna": ["Needed Me", "Don't Stop the Music", "S&M", "Work", "Rude Boy"],
  "spotify-taylor-swift": ["August", "Love Story", "Delicate", "Wildest Dreams", "The Fate of Ophelia"],
  "spotify-beyonce": ["If I Were a Boy", "Texas Hold 'Em", "Drunk in Love", "Run the World", "Formation"],
  "spotify-drake": ["Nice for What", "Hold On, We're Going Home", "Nonstop", "Started from the Bottom", "Life Is Good"],
  "spotify-the-weeknd": ["Can't Feel My Face", "Earned It", "Creepin'", "Timeless", "Often"],
  "spotify-bruno-mars": ["Grenade", "24K Magic", "Leave the Door Open", "The Lazy Song", "Marry You"],
  "spotify-adele": ["Send My Love", "Love in the Dark", "Chasing Pavements", "All I Ask", "Rumour Has It"],
  "spotify-michael-jackson": ["They Don't Care About Us", "Man in the Mirror", "Bad", "Remember the Time", "Black or White"],
  "spotify-queen": ["We Are the Champions", "Radio Ga Ga", "I Want to Break Free", "Love of My Life", "The Show Must Go On"],
  "spotify-the-beatles": ["I Want to Hold Your Hand", "Something", "Help!", "Eleanor Rigby", "Love Me Do"],
  "spotify-eminem": ["Stan", "The Monster", "Superman", "Not Afraid", "Rap God"],
  "spotify-coldplay": ["Paradise", "Adventure of a Lifetime", "Clocks", "My Universe", "Magic"],
  "spotify-billie-eilish": ["What Was I Made For?", "I Love You", "Bored", "Chihiro", "Bellyache"],
  "spotify-sabrina-carpenter": ["Juno", "Tears", "Because I Liked a Boy", "Busy Woman", "Good Graces"],
  "spotify-lady-gaga": ["Telephone", "Paparazzi", "Million Reasons", "Abracadabra", "Born This Way"],
  "spotify-21-savage": ["Knife Talk", "Glock in My Lap", "Redrum", "Surround Sound", "X"],
  "spotify-red-hot-chili-peppers": ["Dark Necessities", "Give It Away", "The Zephyr Song", "Around the World", "Soul to Squeeze"],
  "spotify-doja-cat": ["I Like You", "Agora Hills", "Ain't Shit", "Candy", "Get Into It (Yuh)"],
  "spotify-ariana-grande": ["Bang Bang", "Dangerous Woman", "No Tears Left to Cry", "Love Me Harder", "Santa Tell Me"],
  "spotify-justin-bieber": ["Peaches", "Baby", "Despacito", "Cold Water", "Bad Guy"],
  "spotify-dua-lipa": ["Scared to Be Lonely", "Dance the Night", "Physical", "Houdini", "Be the One"],
  "spotify-harry-styles": ["Fine Line", "Lights Up", "Sweet Creature", "Kiwi", "Cherry"],
  "spotify-olivia-rodrigo": ["All I Want", "Brutal", "Bad Idea Right?", "1 Step Forward, 3 Steps Back", "Get Him Back!"],
  "spotify-katy-perry": ["I Kissed a Girl", "Teenage Dream", "Unconditionally", "Wide Awake", "E.T."],
  "spotify-miley-cyrus": ["Prisoner", "Midnight Sky", "When I Look at You", "Adore You", "See You Again"],
  "spotify-kendrick-lamar": ["Family Ties", "Pray for Me", "PRIDE.", "Alright", "LOYALTY."],
  "spotify-kanye-west": ["Runaway", "Power", "I Wonder", "All Falls Down", "Jesus Walks"],
  "spotify-travis-scott": ["Love Galore", "Open Arms", "I Know ?", "90210", "Antidote"],
  "spotify-post-malone": ["I Had Some Help", "Goodbyes", "White Iverson", "Fortnight", "Take What You Want"],
  "spotify-nicki-minaj": ["Where Them Girls At", "FEFE", "Super Freaky Girl", "MotorSport", "Anaconda"],
  "spotify-jay-z": ["Monster", "Holy Grail", "Clique", "Otis", "99 Problems"],
  "spotify-cardi-b": ["Up", "No Limit", "Money", "MotorSport", "Be Careful"],
  "spotify-nirvana": ["Dumb", "All Apologies", "Drain You", "Polly", "Breed"],
  "spotify-linkin-park": ["Bleed It Out", "The Emptiness Machine", "Papercut", "Burn It Down", "Breaking the Habit"],
  "spotify-ac-dc": ["It's a Long Way to the Top", "Rock N Roll Train", "For Those About to Rock", "Moneytalks", "Whole Lotta Rosie"],
  "spotify-fleetwood-mac": ["Gypsy", "Silver Springs", "Never Going Back Again", "You Make Loving Fun", "Songbird"],
  "spotify-imagine-dragons": ["Bad Liar", "Sucker for Pain", "On Top of the World", "It's Time", "Follow You"],
  "spotify-arctic-monkeys": ["Arabella", "I Bet You Look Good on the Dancefloor", "Knee Socks", "When the Sun Goes Down", "Mardy Bum"],
  "spotify-bad-bunny": ["Callaita", "BAILE INoLVIDABLE", "Efecto", "Yonaguni", "Safaera"],
  "spotify-sza": ["Saturn", "Love Galore", "Open Arms", "Broken Clocks", "The Weekend"],
  "spotify-ed-sheeran": ["Galway Girl", "Happier", "The A Team", "I See Fire", "Beautiful People"],
  "spotify-lana-del-rey": ["Born to Die", "Diet Mountain Dew", "Doin' Time", "Radio", "Ultraviolence"],
  "spotify-shakira": ["La Tortura", "Te Felicito", "Girl Like Me", "She Wolf", "Loca"],
  "spotify-metallica": ["Fade to Black", "Fuel", "Seek & Destroy", "Wherever I May Roam", "The Unforgiven II"],
  "spotify-justin-timberlake": ["4 Minutes", "Give It To Me", "Ayo Technology", "Love Never Felt So Good", "Suit & Tie"],
};

/**
 * Pick-from-a-list categories: list options (by name, as the dropdown shows them) that must count as an answer, and
 * ones that must not. Every pick-list category needs an entry, with at least 3 `no`: the real answers just below the
 * top 8 and common wrong guesses. `ok` covers tied answers, where several options share one slice.
 */

export const PICK_EXPECTATIONS: Record<string, Expectation> = {
  "populous-countries": {
    ok: {"India":"India","China":"China","United States":"United States"},
    no: ["Russia","Mexico","Ethiopia","Japan","Philippines"],
  },
  "biggest-countries": {
    ok: {"Russia":"Russia","Canada":"Canada","United States":"United States"},
    no: ["Kazakhstan","Algeria","Mexico","Indonesia"],
  },
  "spoken-languages": {
    ok: {"English":"English","Mandarin Chinese":"Mandarin Chinese","Hindi":"Hindi"},
    no: ["Russian","Urdu","Indonesian","German","Japanese"],
  },
  "olympic-golds": {
    ok: {"United States":"United States","Soviet Union":"Soviet Union","China":"China"},
    no: ["Hungary","Australia","Sweden","Netherlands"],
  },
  "populous-states": {
    ok: {"California":"California","Texas":"Texas","Florida":"Florida"},
    no: ["North Carolina","Michigan","New Jersey","Virginia","Washington"],
  },
  "biggest-states": {
    ok: {"Alaska":"Alaska","Texas":"Texas","California":"California"},
    no: ["Wyoming","Oregon","Michigan","Minnesota","Utah"],
  },
  "visited-countries": {
    ok: {"France":"France","Spain":"Spain","United States":"United States"},
    no: ["Germany","China","Thailand","Austria","Canada"],
  },
  "least-populous-countries": {
    ok: {"Vatican City":"Vatican City","Tuvalu":"Tuvalu","Nauru":"Nauru"},
    no: ["Saint Kitts and Nevis","Andorra","Dominica","Malta"],
  },
  "smallest-countries": {
    ok: {"Vatican City":"Vatican City","Monaco":"Monaco","Nauru":"Nauru"},
    no: ["Malta","Maldives","Grenada","Singapore"],
  },
  "least-populous-states": {
    ok: {"Wyoming":"Wyoming","Vermont":"Vermont","Alaska":"Alaska"},
    no: ["Maine","New Hampshire","Hawaii","West Virginia","Idaho"],
  },
  "smallest-states": {
    ok: {"Rhode Island":"Rhode Island","Delaware":"Delaware","Connecticut":"Connecticut"},
    no: ["Maryland","West Virginia","Maine","Indiana","South Carolina"],
  },
  "world-cup-wins": {
    ok: {"Brazil":"Brazil","Germany":"Germany","Italy":"Italy"},
    no: ["Netherlands","Portugal","Croatia","Hungary"],
  },
  "largest-economies": {
    ok: {"United States":"United States","China":"China","Germany":"Germany"},
    no: ["Italy","Canada","Brazil","South Korea","Australia"],
  },
  "world-heritage-sites": {
    ok: {"Italy":"Italy","China":"China","France":"France"},
    no: ["Russia","Iran","Japan","United States","Brazil"],
  },
  "winter-golds": {
    ok: {"Norway":"Norway","United States":"United States","Germany":"Germany"},
    no: ["Netherlands","Italy","Finland","South Korea","France"],
  },
  "oil-producers": {
    ok: {"United States":"United States","Saudi Arabia":"Saudi Arabia","Russia":"Russia","Iran":"Iran"},
    no: ["United Arab Emirates","Kuwait","Kazakhstan","Mexico","Norway","Venezuela"],
  },
  "coffee-producers": {
    ok: {"Brazil":"Brazil","Vietnam":"Vietnam","Colombia":"Colombia"},
    no: ["Peru","Mexico","Guatemala","Nicaragua","Kenya"],
  },
  "highest-states": {
    ok: {"Alaska":"Alaska","California":"California","Colorado":"Colorado"},
    no: ["Nevada","Idaho","Montana","Arizona","Oregon"],
  },
  "crust-elements": {
    ok: {"Oxygen":"Oxygen","Silicon":"Silicon","Aluminum":"Aluminum"},
    no: ["Titanium","Hydrogen","Carbon","Phosphorus","Manganese"],
  },
  "densest-elements": {
    ok: {"Osmium":"Osmium","Iridium":"Iridium","Platinum":"Platinum"},
    no: ["Uranium","Lead","Mercury","Silver","Iron"],
  },
  "largest-moons": {
    ok: {"Ganymede":"Ganymede","Titan":"Titan","Callisto":"Callisto"},
    no: ["Rhea","Oberon","Iapetus","Charon","Enceladus"],
  },
  "oldest-presidents": {
    ok: {"Joe Biden":"Joe Biden","Donald Trump":"Donald Trump","Ronald Reagan":"Ronald Reagan"},
    no: ["Andrew Jackson","Gerald Ford","Barack Obama","John F. Kennedy"],
  },
  "youngest-presidents": {
    ok: {"Theodore Roosevelt":"Theodore Roosevelt","John F. Kennedy":"John F. Kennedy","Bill Clinton":"Bill Clinton"},
    no: ["James K. Polk","Millard Fillmore","John Tyler","Joe Biden"],
  },
  "best-selling-consoles": {
    ok: {"PlayStation 2":"PlayStation 2","Nintendo Switch":"Nintendo Switch","Nintendo DS":"Nintendo DS"},
    no: ["Game Boy Advance","Xbox 360","PlayStation 3","Nintendo 3DS"],
  },
  "world-series-titles": {
    ok: {"New York Yankees":"New York Yankees","St. Louis Cardinals":"St. Louis Cardinals","Los Angeles Dodgers":"Los Angeles Dodgers"},
    no: ["Detroit Tigers","Atlanta Braves","Chicago Cubs","Baltimore Orioles","Houston Astros"],
  },
  "career-home-runs": {
    ok: {"Barry Bonds":"Barry Bonds","Hank Aaron":"Hank Aaron","Babe Ruth":"Babe Ruth"},
    no: ["Sammy Sosa","Frank Robinson","Mark McGwire","Mickey Mantle"],
  },
  "grand-slam-titles": {
    ok: {"Novak Djokovic":"Novak Djokovic","Rafael Nadal":"Rafael Nadal","Roger Federer":"Roger Federer"},
    no: ["Andre Agassi","Jimmy Connors","Ivan Lendl","Ken Rosewall"],
  },
  "f1-race-wins": {
    ok: {"Lewis Hamilton":"Lewis Hamilton","Michael Schumacher":"Michael Schumacher","Max Verstappen":"Max Verstappen"},
    no: ["Jackie Stewart","Jim Clark","Niki Lauda","Nelson Piquet"],
  },
  "champions-league-titles": {
    ok: {"Real Madrid":"Real Madrid","AC Milan":"AC Milan","Bayern Munich":"Bayern Munich"},
    no: ["Juventus","Benfica","Chelsea","Porto"],
  },
  "wine-producers": {
    ok: {"Italy":"Italy","France":"France","Spain":"Spain"},
    no: ["Germany","Portugal","Russia","China","Brazil"],
  },
  "cocoa-producers": {
    ok: {"Ivory Coast":"Ivory Coast","Indonesia":"Indonesia","Ghana":"Ghana"},
    no: ["Colombia","Dominican Republic","Mexico","Venezuela"],
  },
  "mcdonalds-countries": {
    ok: {"United States":"United States","China":"China","Japan":"Japan"},
    no: ["Italy","Spain","Russia","India","Mexico"],
  },
  "longest-coastlines": {
    ok: {"Canada":"Canada","Norway":"Norway","Indonesia":"Indonesia"},
    no: ["New Zealand","China","Greece","United Kingdom","Brazil"],
  },
  "paris-2024-medals": {
    ok: {"United States":"United States","China":"China","United Kingdom":"Great Britain"},
    no: ["Germany","South Korea","Canada","Brazil","New Zealand"],
  },
  "nobel-countries": {
    ok: {"United States":"United States","United Kingdom":"United Kingdom","Germany":"Germany"},
    no: ["India","China","Israel","Italy","Spain"],
  },
  "presidential-vetoes": {
    ok: {"Franklin D. Roosevelt":"Franklin D. Roosevelt","Grover Cleveland":"Grover Cleveland","Harry S. Truman":"Harry S. Truman"},
    no: ["George H. W. Bush","Calvin Coolidge","Richard Nixon","Bill Clinton","Barack Obama"],
  },
  "national-park-visits": {
    ok: {"Great Smoky Mountains":"Great Smoky Mountains","Zion":"Zion","Yellowstone":"Yellowstone"},
    no: ["Olympic","Glacier","Joshua Tree","Arches","Bryce Canyon"],
  },
  "busiest-airports": {
    ok: {"Atlanta":"Atlanta","Dubai":"Dubai","Tokyo":"Tokyo Haneda"},
    no: ["Denver","Los Angeles","Delhi","Guangzhou","Paris"],
  },
  "populous-us-cities": {
    ok: {"New York":"New York","Los Angeles":"Los Angeles","Chicago":"Chicago"},
    no: ["Dallas","San Jose","Austin","Jacksonville","Fort Worth"],
  },
  "concert-tours": {
    ok: {"Taylor Swift":"Taylor Swift","Coldplay":"Coldplay","The Weeknd":"The Weeknd"},
    no: ["Madonna","Drake","Billy Joel","Garth Brooks"],
  },
  "us-home-languages": {
    ok: {"Mandarin Chinese":"Chinese","Tagalog":"Tagalog","Vietnamese":"Vietnamese","Cantonese":"Chinese","Hindi":"Hindi"},
    no: ["Russian","German","Japanese","Italian","Polish"],
  },
  "highest-rent-cities": {
    ok: {"New York":"New York","San Francisco":"San Francisco","Boston":"Boston"},
    no: ["Washington, D.C.","Los Angeles","Seattle","San Diego","Oakland"],
  },
  "beer-per-person": {
    ok: {"Czechia":"Czech Republic","Lithuania":"Lithuania","Austria":"Austria"},
    no: ["Belgium","Netherlands","United States","Mexico"],
  },
  "wine-drinkers": {
    ok: {"United States":"United States","France":"France","Italy":"Italy"},
    no: ["China","Portugal","Australia","Canada","Japan"],
  },
  "billionaire-countries": {
    ok: {"United States":"United States","China":"China","India":"India"},
    no: ["United Kingdom","Switzerland","France","Japan"],
  },
  "gdp-per-person": {
    ok: {"Liechtenstein":"Liechtenstein","Luxembourg":"Luxembourg","Ireland":"Ireland"},
    no: ["Qatar","Denmark","Australia","Netherlands","Sweden"],
  },
  "life-expectancy": {
    ok: {"Japan":"Japan","South Korea":"South Korea","Andorra":"Andorra"},
    no: ["France","Norway","Sweden","Canada","Israel"],
  },
  "richest-states": {
    ok: {"Massachusetts":"Massachusetts","New Jersey":"New Jersey","Maryland":"Maryland","Connecticut":"Connecticut"},
    no: ["Utah","Colorado","Virginia","Alaska","Minnesota"],
  },
  "home-prices": {
    ok: {"Hawaii":"Hawaii","California":"California","Massachusetts":"Massachusetts"},
    no: ["Oregon","Rhode Island","Connecticut","Maryland","Arizona"],
  },
  "spotify-artists": {
    ok: {"Drake":"Drake","Taylor Swift":"Taylor Swift","Bad Bunny":"Bad Bunny"},
    no: ["Ed Sheeran","Coldplay","Rihanna","Eminem"],
  },
  "spotify-listeners": {
    ok: {"Bruno Mars":"Bruno Mars","The Weeknd":"The Weeknd","Rihanna":"Rihanna"},
    no: ["Ed Sheeran","Coldplay","Bad Bunny","Eminem"],
  },
  "riaa-artists": {
    ok: {"Garth Brooks":"Garth Brooks","The Beatles":"The Beatles","Elvis Presley":"Elvis Presley"},
    no: ["Elton John","Madonna","Metallica","Bruce Springsteen"],
  },
  "hot-100-top-10s": {
    ok: {"Drake":"Drake","Taylor Swift":"Taylor Swift","Madonna":"Madonna"},
    no: ["Bruno Mars","Lady Gaga","Ariana Grande","Kanye West"],
  },
  "halftime-shows": {
    ok: {"Kendrick Lamar":"Kendrick Lamar","Michael Jackson":"Michael Jackson","Usher":"Usher"},
    no: ["The Weeknd","Bruno Mars","Madonna","Justin Timberlake"],
  },
  "most-cattle": {
    ok: {"Brazil":"Brazil","India":"India","United States":"United States","Chad":"Chad"},
    no: ["Mexico","Australia","Colombia","Russia","Tanzania"],
  },
  "most-sheep": {
    ok: {"China":"China","India":"India","Australia":"Australia"},
    no: ["Sudan","United Kingdom","New Zealand","Pakistan","Russia"],
  },
  "most-goats": {
    ok: {"India":"India","China":"China","Nigeria":"Nigeria"},
    no: ["Bangladesh","Sudan","Niger","Mongolia","Somalia"],
  },
  "most-poultry": {
    ok: {"China":"China","Indonesia":"Indonesia","Pakistan":"Pakistan"},
    no: ["Russia","Turkey","Bangladesh","Vietnam","Egypt"],
  },
  "honey-producers": {
    ok: {"China":"China","Türkiye":"Turkey","Iran":"Iran","Brazil":"Brazil","Ethiopia":"Ethiopia"},
    no: ["United States","Mexico","Ukraine","Canada","Spain"],
  },
  "mammal-species": {
    ok: {"Indonesia":"Indonesia","Brazil":"Brazil","China":"China"},
    no: ["Australia","India","Ecuador","Tanzania"],
  },
  "largest-cities-world": {
    ok: {"Jakarta":"Jakarta","Dhaka":"Dhaka","Tokyo":"Tokyo"},
    no: ["Mumbai","São Paulo","Beijing","Kolkata","Karachi"],
  },
  "most-visited-cities": {
    ok: {"Bangkok":"Bangkok","Hong Kong":"Hong Kong","London":"London"},
    no: ["Rome","Barcelona","Amsterdam","Prague"],
  },
  "us-metro-areas": {
    ok: {"New York":"New York","Los Angeles":"Los Angeles","Chicago":"Chicago","Fort Worth":"Dallas–Fort Worth"},
    no: ["Philadelphia","Phoenix","Boston","San Francisco","Seattle"],
  },
  "most-counties": {
    ok: {"Texas":"Texas","Georgia":"Georgia","Kentucky":"Kentucky"},
    no: ["Virginia","Tennessee","Nebraska","Indiana","California"],
  },
  "biggest-exporters": {
    ok: {"China":"China","United States":"United States","Germany":"Germany"},
    no: ["South Korea","Italy","India","Canada"],
  },
  "tea-producers": {
    ok: {"China":"China","India":"India","Kenya":"Kenya"},
    no: ["Argentina","Japan","Iran","Uganda"],
  },
  "rice-producers": {
    ok: {"India":"India","China":"China","Bangladesh":"Bangladesh"},
    no: ["Pakistan","Brazil","Japan","Cambodia","Nigeria"],
  },
  "cheese-producers": {
    ok: {"United States":"United States","Germany":"Germany","France":"France"},
    no: ["United Kingdom","Canada","Argentina","Denmark"],
  },
  "banana-producers": {
    ok: {"India":"India","China":"China","Indonesia":"Indonesia"},
    no: ["Costa Rica","Honduras","Colombia","Vietnam"],
  },
  "most-electoral-votes": {
    ok: {"Ronald Reagan":"Ronald Reagan","Franklin D. Roosevelt":"Franklin D. Roosevelt","Richard Nixon":"Richard Nixon"},
    no: ["Bill Clinton","Calvin Coolidge","Barack Obama","Donald Trump","John F. Kennedy"],
  },
  "busiest-ports": {
    ok: {"Shanghai":"Shanghai","Singapore":"Singapore","Ningbo":"Ningbo-Zhoushan"},
    no: ["Rotterdam","Hong Kong","Port Klang","Antwerp","Xiamen"],
  },
  "car-producers": {
    ok: {"China":"China","United States":"United States","Japan":"Japan"},
    no: ["Spain","Thailand","Canada","France","Turkey"],
  },
  "potato-producers": {
    ok: {"China":"China","India":"India","Ukraine":"Ukraine"},
    no: ["Poland","Netherlands","Peru","Canada"],
  },
  "wheat-producers": {
    ok: {"China":"China","India":"India","Russia":"Russia"},
    no: ["Ukraine","Argentina","Turkey","Germany","Iran"],
  },
  "largest-national-parks": {
    ok: {"Wrangell–St. Elias":"Wrangell–St. Elias","Gates of the Arctic":"Gates of the Arctic","Denali":"Denali"},
    no: ["Grand Canyon","Everglades","Kobuk Valley","Glacier","Olympic"],
  },
  "busiest-us-airports": {
    ok: {"Atlanta":"Atlanta","Dallas":"Dallas/Fort Worth","Chicago":"Chicago O'Hare","Fort Worth":"Dallas/Fort Worth"},
    no: ["Seattle","Charlotte","Miami","San Francisco","Phoenix"],
  },
  "soybean-producers": {
    ok: {"Brazil":"Brazil","United States":"United States","Argentina":"Argentina"},
    no: ["Bolivia","Ukraine","Uruguay","Indonesia"],
  },
  "populous-african-countries": {
    ok: {"Nigeria":"Nigeria","Ethiopia":"Ethiopia","Egypt":"Egypt"},
    no: ["Uganda","Algeria","Morocco","Angola","Ghana"],
  },
  "populous-eu-countries": {
    ok: {"Germany":"Germany","France":"France","Italy":"Italy"},
    no: ["Czech Republic","Sweden","Portugal","Greece","Hungary"],
  },
  "largest-african-countries": {
    ok: {"Algeria":"Algeria","DR Congo":"DR Congo","Sudan":"Sudan"},
    no: ["Ethiopia","South Africa","Mauritania","Egypt","Tanzania"],
  },
  "populous-americas": {
    ok: {"United States":"United States","Brazil":"Brazil","Mexico":"Mexico"},
    no: ["Chile","Guatemala","Ecuador","Bolivia","Cuba"],
  },
  "dense-states": {
    ok: {"New Jersey":"New Jersey","Rhode Island":"Rhode Island","Massachusetts":"Massachusetts"},
    no: ["Pennsylvania","Ohio","California","Illinois","Hawaii"],
  },
  "largest-state-capitals": {
    ok: {"Phoenix":"Phoenix","Austin":"Austin","Columbus":"Columbus"},
    no: ["Sacramento","Raleigh","Honolulu","Atlanta"],
  },
  "largest-cities-1900": {
    ok: {"New York":"New York","Chicago":"Chicago","Philadelphia":"Philadelphia"},
    no: ["San Francisco","Cincinnati","Pittsburgh","New Orleans","Detroit"],
  },
  "highest-capitals": {
    ok: {"La Paz":"La Paz","Quito":"Quito","Sucre":"Sucre"},
    no: ["Mexico City","Kabul","Nairobi","Tehran"],
  },
  "native-speakers": {
    ok: {"Mandarin Chinese":"Mandarin Chinese","Spanish":"Spanish","English":"English"},
    no: ["German","French","Urdu","Korean","Vietnamese"],
  },
  "beer-producers": {
    ok: {"China":"China","United States":"United States","Brazil":"Brazil"},
    no: ["United Kingdom","Poland","South Africa","Netherlands"],
  },
  "sugarcane-producers": {
    ok: {"Brazil":"Brazil","India":"India","China":"China","Indonesia":"Indonesia"},
    no: ["Australia","Philippines","Guatemala","Egypt","United States"],
  },
  "starbucks-countries": {
    ok: {"United States":"United States","China":"China","South Korea":"South Korea"},
    no: ["Indonesia","Philippines","Thailand","Germany","India"],
  },
  "nba-career-points": {
    ok: {"LeBron James":"LeBron James","Kareem Abdul-Jabbar":"Kareem Abdul-Jabbar","Karl Malone":"Karl Malone"},
    no: ["Shaquille O'Neal","Carmelo Anthony","Allen Iverson","Tim Duncan"],
  },
  "nfl-passing-yards": {
    ok: {"Tom Brady":"Tom Brady","Drew Brees":"Drew Brees","Peyton Manning":"Peyton Manning"},
    no: ["Dan Marino","Eli Manning","Matt Ryan","John Elway","Patrick Mahomes"],
  },
  "nhl-career-goals": {
    ok: {"Alexander Ovechkin":"Alexander Ovechkin","Wayne Gretzky":"Wayne Gretzky","Gordie Howe":"Gordie Howe"},
    no: ["Steve Yzerman","Mario Lemieux","Mark Messier","Sidney Crosby","Teemu Selanne"],
  },
  "milan-cortina-2026-medals": {
    ok: {"Norway":"Norway","United States":"United States","Italy":"Italy"},
    no: ["Netherlands","Austria","Sweden","China","South Korea"],
  },
  "valuable-soccer-clubs": {
    ok: {"Real Madrid":"Real Madrid","Barcelona":"Barcelona","Manchester United":"Manchester United"},
    no: ["Juventus","Chelsea","Tottenham Hotspur","Atlético Madrid"],
  },
  "valuable-nfl-teams": {
    ok: {"Dallas Cowboys":"Dallas Cowboys","Los Angeles Rams":"Los Angeles Rams","New York Giants":"New York Giants"},
    no: ["Philadelphia Eagles","Washington Commanders","Chicago Bears","Houston Texans","Green Bay Packers"],
  },
  "mlb-strikeouts": {
    ok: {"Nolan Ryan":"Nolan Ryan","Randy Johnson":"Randy Johnson","Roger Clemens":"Roger Clemens"},
    no: ["Walter Johnson","Greg Maddux","Phil Niekro","Clayton Kershaw"],
  },
  "longest-lived-presidents": {
    ok: {"Jimmy Carter":"Jimmy Carter","George H. W. Bush":"George H. W. Bush","Gerald Ford":"Gerald Ford"},
    no: ["Thomas Jefferson","Richard Nixon","John Quincy Adams","Dwight D. Eisenhower"],
  },
  "womens-grand-slam-titles": {
    ok: {"Margaret Court":"Margaret Court","Serena Williams":"Serena Williams","Steffi Graf":"Steffi Graf","Monica Seles":"Maureen Connolly / Monica Seles"},
    no: ["Venus Williams","Justine Henin","Martina Hingis","Evonne Goolagong"],
  },
  "most-volcanoes": {
    ok: {"United States":"United States","Japan":"Japan","Indonesia":"Indonesia","Mexico":"Ecuador / Mexico","Ecuador":"Ecuador / Mexico"},
    no: ["Italy","Iceland","Philippines","Guatemala","New Zealand"],
  },
  "most-islands": {
    ok: {"Sweden":"Sweden","Norway":"Norway","Finland":"Finland"},
    no: ["Philippines","United Kingdom","Greece","Croatia"],
  },
  "most-forest": {
    ok: {"Russia":"Russia","Brazil":"Brazil","Canada":"Canada"},
    no: ["Peru","India","Angola","Colombia","Bolivia"],
  },
  "populous-european-cities": {
    ok: {"Istanbul":"Istanbul","Moscow":"Moscow","London":"London"},
    no: ["Paris","Bucharest","Minsk","Vienna","Hamburg"],
  },
  "busiest-metros": {
    ok: {"Shanghai":"Shanghai Metro","Beijing":"Beijing Subway","Guangzhou":"Guangzhou Metro"},
    no: ["Paris","Mexico City","London","New York","Hong Kong"],
  },
  "us-cities-overseas-visitors": {
    ok: {"New York":"New York","Miami":"Miami","Orlando":"Orlando"},
    no: ["Washington, D.C.","Chicago","Seattle","Atlanta"],
  },
  "gold-reserves": {
    ok: {"United States":"United States","Germany":"Germany","Italy":"Italy"},
    no: ["Japan","Netherlands","Turkey","Portugal"],
  },
  "natural-gas-producers": {
    ok: {"United States":"United States","Russia":"Russia","Iran":"Iran"},
    no: ["Saudi Arabia","Algeria","Turkmenistan","Malaysia","Egypt"],
  },
  "nuclear-power": {
    ok: {"United States":"United States","China":"China","France":"France"},
    no: ["Sweden","United Kingdom","Germany","Finland","Belgium"],
  },
  "milk-producers": {
    ok: {"India":"India","United States":"United States","Pakistan":"Pakistan"},
    no: ["New Zealand","Turkey","United Kingdom","Poland","Uzbekistan"],
  },
  "avocado-producers": {
    ok: {"Mexico":"Mexico","Colombia":"Colombia","Dominican Republic":"Dominican Republic"},
    no: ["Chile","Haiti","Ethiopia","Spain","Guatemala","South Africa"],
  },
  "cotton-producers": {
    ok: {"China":"China","India":"India","United States":"United States"},
    no: ["Argentina","Mali","Egypt","Greece","Burkina Faso"],
  },
  "gold-mining": {
    ok: {"China":"China","Russia":"Russia","Australia":"Australia","Kazakhstan":"Kazakhstan / Uzbekistan","Uzbekistan":"Kazakhstan / Uzbekistan"},
    no: ["Peru","Indonesia","South Africa","Brazil"],
  },
  "silver-mining": {
    ok: {"Mexico":"Mexico","China":"China","Peru":"Peru"},
    no: ["Argentina","Kazakhstan","Australia","India","Canada"],
  },
  "highest-average-elevation": {
    ok: {"Bhutan":"Bhutan","Nepal":"Nepal","Tajikistan":"Tajikistan"},
    no: ["Armenia","Bolivia","Ethiopia","Mongolia","Switzerland"],
  },
  "oldest-populations": {
    ok: {"Monaco":"Monaco","Japan":"Japan","Andorra":"Andorra"},
    no: ["Croatia","Bulgaria","Slovenia","Austria","Latvia"],
  },
  "state-gdp": {
    ok: {"California":"California","Texas":"Texas","New York":"New York"},
    no: ["Washington","New Jersey","North Carolina","Massachusetts","Virginia"],
  },
  "electoral-votes": {
    ok: {"California":"California","Texas":"Texas","Florida":"Florida","North Carolina":"Georgia / North Carolina","Georgia":"Georgia / North Carolina"},
    no: ["Michigan","New Jersey","Virginia","Washington","Arizona"],
  },
  "executive-orders": {
    ok: {"Franklin D. Roosevelt":"Franklin D. Roosevelt","Woodrow Wilson":"Woodrow Wilson","Calvin Coolidge":"Calvin Coolidge","William Howard Taft":"William Howard Taft"},
    no: ["Warren G. Harding","Donald Trump","Dwight D. Eisenhower","Barack Obama","Ronald Reagan","Bill Clinton"],
  },
  "super-bowl-wins": {
    ok: {"New England Patriots":"New England Patriots","Pittsburgh Steelers":"Pittsburgh Steelers","San Francisco 49ers":"San Francisco 49ers","Denver Broncos":"Broncos / Raiders / Commanders","Las Vegas Raiders":"Broncos / Raiders / Commanders","Washington Commanders":"Broncos / Raiders / Commanders"},
    no: ["Seattle Seahawks","Baltimore Ravens","Philadelphia Eagles","Miami Dolphins","Indianapolis Colts"],
  },
  "mlb-career-hits": {
    ok: {"Pete Rose":"Pete Rose","Ty Cobb":"Ty Cobb","Hank Aaron":"Hank Aaron"},
    no: ["Carl Yastrzemski","Paul Molitor","Eddie Collins","Willie Mays"],
  },
  "valuable-nba-teams": {
    ok: {"Golden State Warriors":"Golden State Warriors","Los Angeles Lakers":"Los Angeles Lakers","New York Knicks":"New York Knicks","Brooklyn Nets":"Brooklyn Nets"},
    no: ["Dallas Mavericks","Philadelphia 76ers","Toronto Raptors","Miami Heat","Phoenix Suns"],
  },
  "valuable-mlb-teams": {
    ok: {"New York Yankees":"New York Yankees","Los Angeles Dodgers":"Los Angeles Dodgers","Boston Red Sox":"Boston Red Sox"},
    no: ["Los Angeles Angels","Houston Astros","San Diego Padres","Texas Rangers","St. Louis Cardinals","Seattle Mariners"],
  },
  "florida-cities": {
    ok: { Jacksonville: "Jacksonville", Miami: "Miami", Tampa: "Tampa", Orlando: "Orlando", "Port St. Lucie": "Port St. Lucie", "St. Petersburg": "St. Petersburg", "Cape Coral": "Cape Coral", Hialeah: "Hialeah" },
    no: ["Tallahassee", "Fort Lauderdale", "Gainesville", "Key West", "Pensacola"],
  },
  "us-cities-1950": {
    ok: { "New York": "New York", Chicago: "Chicago", Detroit: "Detroit", Baltimore: "Baltimore", Cleveland: "Cleveland", "St. Louis": "St. Louis" },
    no: ["Washington, D.C.", "Boston", "Houston", "San Francisco", "Pittsburgh", "Milwaukee"],
  },
  "largest-armies": {
    ok: { China: "China", India: "India", "United States": "United States", "North Korea": "North Korea", Russia: "Russia", Ukraine: "Ukraine", Pakistan: "Pakistan", Iran: "Iran" },
    no: ["South Korea", "Ethiopia", "Vietnam", "Egypt", "Turkey", "Israel"],
  },
  "nba-three-pointers": {
    ok: { "Stephen Curry": "Stephen Curry", "James Harden": "James Harden", "Ray Allen": "Ray Allen", "Klay Thompson": "Klay Thompson", "Reggie Miller": "Reggie Miller", "Paul George": "Paul George" },
    no: ["Kyle Korver", "Kevin Durant", "Vince Carter", "Dirk Nowitzki", "Larry Bird"],
  },
  "nba-championships": {
    ok: { "Boston Celtics": "Boston Celtics", "Los Angeles Lakers": "Los Angeles Lakers", "Detroit Pistons": "76ers / Pistons / Heat / Knicks", "Miami Heat": "76ers / Pistons / Heat / Knicks", "New York Knicks": "76ers / Pistons / Heat / Knicks", "Philadelphia 76ers": "76ers / Pistons / Heat / Knicks" },
    no: ["Houston Rockets", "Milwaukee Bucks", "Denver Nuggets", "Oklahoma City Thunder"],
  },
  "nba-assists": {
    ok: { "John Stockton": "John Stockton", "Jason Kidd": "Jason Kidd", "Mark Jackson": "Mark Jackson", "LeBron James": "LeBron James" },
    no: ["Isiah Thomas", "Gary Payton", "Oscar Robertson", "Bob Cousy"],
  },
  "nba-rebounds": {
    ok: { "Wilt Chamberlain": "Wilt Chamberlain", "Bill Russell": "Bill Russell", "Robert Parish": "Robert Parish" },
    no: ["Dennis Rodman", "Shaquille O'Neal", "Hakeem Olajuwon", "Kevin Garnett", "Dwight Howard"],
  },
  "hot-100-number-ones": {
    ok: { "The Beatles": "The Beatles", "Mariah Carey": "Mariah Carey", Madonna: "The Supremes / Madonna", "The Supremes": "The Supremes / Madonna" },
    no: ["Whitney Houston", "Stevie Wonder", "The Temptations", "Boyz II Men", "Janet Jackson"],
  },
  "populous-asian-countries": {
    ok: { India: "India", China: "China", Japan: "Japan", Vietnam: "Vietnam" },
    no: ["Russia", "Thailand", "Iran", "Turkey", "Myanmar"],
  },
  "latin-american-metros": {
    ok: { "São Paulo": "São Paulo", "Mexico City": "Mexico City", "Bogotá": "Bogotá", "Belo Horizonte": "Belo Horizonte" },
    no: ["Caracas", "Brasília", "Medellín", "Guadalajara", "Monterrey", "Havana"],
  },
  "texas-cities": {
    ok: { Houston: "Houston", Dallas: "Dallas", "Fort Worth": "Fort Worth", Austin: "Austin" },
    no: ["El Paso", "Arlington, Texas", "Corpus Christi", "Plano", "Frisco"],
  },
  "california-cities": {
    ok: { "Los Angeles": "Los Angeles", "San Jose": "San Jose", "Long Beach": "Long Beach", Oakland: "Oakland" },
    no: ["Bakersfield", "Anaheim", "Santa Ana", "Riverside", "Irvine"],
  },
  "time-zones": {
    ok: { France: "France", Russia: "Russia", "New Zealand": "Denmark / New Zealand", Denmark: "Denmark / New Zealand" },
    no: ["China", "Brazil", "India", "Mexico"],
  },
  "land-neighbors": {
    ok: { China: "China", Russia: "Russia", France: "Austria / France / Serbia / Tanzania / Turkey / Zambia", Zambia: "Austria / France / Serbia / Tanzania / Turkey / Zambia", Turkey: "Austria / France / Serbia / Tanzania / Turkey / Zambia" },
    no: ["United States", "India", "Hungary", "Sudan", "Niger"],
  },
  "coffee-per-person": {
    ok: { Finland: "Finland", Iceland: "Iceland", Belgium: "Belgium" },
    no: ["Brazil", "Italy", "United States", "Colombia", "Germany"],
  },
  "orange-producers": {
    ok: { Brazil: "Brazil", "United States": "United States", Indonesia: "Indonesia" },
    no: ["Italy", "Morocco", "South Africa", "Turkey", "Pakistan"],
  },
  // ── Chicago ──
  "chicago-community-areas-population": {
    ok: { "Near North Side": "Near North Side", "Gold Coast": "Near North Side", Lakeview: "Lake View", Wrigleyville: "Lake View", Austin: "Austin", "Wicker Park": "West Town", "Little Village": "South Lawndale" },
    no: ["Lincoln Park", "Uptown", "Edgewater", "Rogers Park", "Pilsen", "Hyde Park"],
  },
  "chicago-community-areas-size": {
    ok: { "O'Hare": "O'Hare", "South Deering": "South Deering", "West Loop": "Near West Side", "Back of the Yards": "New City", Roseland: "Roseland" },
    no: ["West Town", "South Lawndale", "Garfield Ridge", "Loop", "Lake View"],
  },
  "chicago-community-areas-income": {
    ok: { "North Center": "North Center", "Roscoe Village": "North Center", "Wicker Park": "West Town", Streeterville: "Near North Side", Loop: "Loop", Beverly: "Beverly" },
    no: ["Lake View", "Near South Side", "Mount Greenwood", "Hyde Park", "Near West Side", "Edgewater"],
  },
  // ── Added to reach 300 ──
  "eurovision-wins": {
    ok: { Ireland: "Ireland", Sweden: "Sweden", Luxembourg: "Luxembourg", "United Kingdom": "United Kingdom", Israel: "Israel", Ukraine: "Austria / Denmark / Italy / Norway / Switzerland / Ukraine", Norway: "Austria / Denmark / Italy / Norway / Switzerland / Ukraine" },
    no: ["Bulgaria", "Germany", "Spain", "Finland", "Greece", "Russia"],
  },
  "tornado-states": {
    ok: { Texas: "Texas", Kansas: "Kansas", Oklahoma: "Oklahoma", Florida: "Florida", Alabama: "Mississippi / Alabama", Mississippi: "Mississippi / Alabama" },
    no: ["Missouri", "Colorado", "Louisiana", "Arkansas", "South Dakota", "Tennessee"],
  },
  "fortune-500-states": {
    ok: { Texas: "Texas", California: "California", "New York": "New York", Ohio: "Ohio", Pennsylvania: "Pennsylvania" },
    no: ["Minnesota", "Georgia", "New Jersey", "Massachusetts", "Washington", "Michigan"],
  },
  "michelin-countries": {
    ok: { France: "France", Japan: "Japan", "United States": "United States", "United Kingdom": "United Kingdom", China: "China" },
    no: ["Switzerland", "Belgium", "Netherlands", "Austria", "Portugal", "Mexico"],
  },
  "longest-ruling-leaders": {
    ok: { Cameroon: "Cameroon", "Equatorial Guinea": "Equatorial Guinea", Uganda: "Uganda", Belarus: "Belarus", "Republic of the Congo": "Republic of the Congo", Djibouti: "Djibouti" },
    no: ["Russia", "DR Congo", "Rwanda", "Turkey", "North Korea", "Brunei", "Venezuela"],
  },
  // ── Past 300 ──
  "ikea-countries": {
    ok: { Germany: "Germany", "United States": "United States", China: "China", Sweden: "Sweden" },
    no: ["Canada", "Netherlands", "Japan", "Poland", "Russia", "Australia"],
  },
  "olympic-hosts": {
    ok: { "United States": "United States", France: "France", Italy: "Italy", Japan: "Japan", Germany: "Germany" },
    no: ["Greece", "Australia", "China", "Norway", "South Korea"],
  },
  "longest-land-borders": {
    ok: { China: "China", Russia: "Russia", Brazil: "Brazil", "DR Congo": "DR Congo" },
    no: ["Canada", "Mongolia", "Pakistan", "Mali"],
  },
  "rainiest-countries": {
    ok: { Colombia: "Colombia", "Papua New Guinea": "Papua New Guinea", Malaysia: "Malaysia" },
    no: ["Brunei", "Indonesia", "Bangladesh", "India"],
  },
  "hottest-countries": {
    ok: { "Burkina Faso": "Burkina Faso", Mali: "Mali", "United Arab Emirates": "United Arab Emirates" },
    no: ["Maldives", "Niger", "Qatar", "Saudi Arabia"],
  },
  "coldest-countries": {
    ok: { Canada: "Canada", Russia: "Russia", Sweden: "Sweden" },
    no: ["Tajikistan", "Estonia", "Switzerland", "Kazakhstan"],
  },
  "president-birth-states": {
    ok: { Virginia: "Virginia", Ohio: "Ohio", "New York": "New York", Texas: "North Carolina / Pennsylvania / Texas / Vermont", Vermont: "North Carolina / Pennsylvania / Texas / Vermont" },
    no: ["South Carolina", "Kentucky", "New Jersey", "Illinois"],
  },
  "highest-minimum-wage": {
    ok: { Luxembourg: "Luxembourg", Australia: "Australia", "United Kingdom": "United Kingdom", Belgium: "Belgium" },
    no: ["Canada", "France", "Israel", "United States", "Switzerland"],
  },
  "skyscraper-cities": {
    ok: { "Hong Kong": "Hong Kong", Shenzhen: "Shenzhen", "New York": "New York", Dubai: "Dubai" },
    no: ["Bangkok", "Kuala Lumpur", "Tokyo", "Chongqing", "Chicago"],
  },
  "english-league-titles": {
    ok: { Liverpool: "Liverpool", "Manchester United": "Manchester United", Arsenal: "Arsenal", Sunderland: "Sunderland", Chelsea: "Chelsea" },
    no: ["Sheffield Wednesday", "Newcastle United", "Blackburn Rovers", "Tottenham Hotspur", "Leeds United"],
  },
  "german-league-titles": {
    ok: { "Bayern Munich": "Bayern Munich", "Nürnberg": "Nürnberg", "Borussia Dortmund": "Borussia Dortmund", "Werder Bremen": "Werder Bremen / Kaiserslautern", Kaiserslautern: "Werder Bremen / Kaiserslautern" },
    no: ["FC Köln", "Greuther Fürth", "Lokomotive Leipzig", "Bayer Leverkusen", "RB Leipzig"],
  },
  "french-league-titles": {
    ok: { "Paris Saint-Germain": "Paris Saint-Germain", "Saint-Étienne": "Saint-Étienne", Marseille: "Marseille", Reims: "Reims" },
    no: ["Lille", "Nice", "Sochaux", "Sète", "Lens"],
  },
  "la-liga-titles": {
    ok: { "Real Madrid": "Real Madrid", Barcelona: "Barcelona", "Athletic Bilbao": "Athletic Bilbao", Sevilla: "Deportivo La Coruña / Sevilla / Real Betis", "Real Betis": "Deportivo La Coruña / Sevilla / Real Betis", "Deportivo La Coruña": "Deportivo La Coruña / Sevilla / Real Betis" },
    no: ["Villarreal", "Espanyol", "Real Zaragoza", "Celta Vigo"],
  },
  "serie-a-titles": {
    ok: { Juventus: "Juventus", "Inter Milan": "Inter Milan", "AC Milan": "AC Milan", "Pro Vercelli": "Pro Vercelli", Napoli: "Napoli" },
    no: ["Roma", "Lazio", "Fiorentina", "Casale", "Sampdoria"],
  },
  "nuclear-reactors": {
    ok: { "United States": "United States", China: "China", France: "France", Japan: "Japan / Ukraine", Ukraine: "Japan / Ukraine" },
    no: ["United Kingdom", "Spain", "Sweden", "Germany", "Pakistan"],
  },
  "elephant-countries": {
    ok: { Botswana: "Botswana", Gabon: "Gabon", India: "India" },
    no: ["Namibia", "Mozambique", "Uganda", "Sri Lanka", "Thailand"],
  },
  "populous-states-1790": {
    ok: { Virginia: "Virginia", Pennsylvania: "Pennsylvania", Connecticut: "Connecticut" },
    no: ["New Jersey", "New Hampshire", "Georgia", "Maine", "Delaware"],
  },
  "national-parks-by-state": {
    ok: { California: "California", Alaska: "Alaska", Washington: "Washington" },
    no: ["Hawaii", "Texas", "Wyoming", "New Mexico", "Montana"],
  },
  "meat-per-person": {
    ok: { "United States": "United States", Australia: "Australia", Canada: "Canada" },
    no: ["Russia", "United Kingdom", "Germany", "Mongolia", "South Korea"],
  },
  "f1-titles-by-country": {
    ok: { "United Kingdom": "United Kingdom", Germany: "Germany", Austria: "Australia / Austria / Finland / France / Italy / Netherlands", Netherlands: "Australia / Austria / Finland / France / Italy / Netherlands", Italy: "Australia / Austria / Finland / France / Italy / Netherlands" },
    no: ["United States", "Spain", "Canada", "New Zealand", "Belgium"],
  },
  "fastest-home-internet": {
    ok: { Singapore: "Singapore", "United Arab Emirates": "United Arab Emirates", Iceland: "Iceland" },
    no: ["Switzerland", "Denmark", "Romania", "South Korea", "Japan"],
  },
  "record-highs": {
    ok: { "United States": "United States", Kuwait: "Kuwait", Mexico: "Saudi Arabia / Mexico", "Saudi Arabia": "Saudi Arabia / Mexico" },
    no: ["Oman", "Algeria", "India", "Egypt", "Australia"],
  },
  "hurricane-states": {
    ok: { Florida: "Florida", "North Carolina": "North Carolina", Mississippi: "Mississippi" },
    no: ["New York", "Virginia", "Massachusetts", "Hawaii", "California"],
  },
  "lightning-states": {
    ok: { Texas: "Texas", Arkansas: "Arkansas", Nebraska: "Nebraska" },
    no: ["Georgia", "Alabama", "South Dakota", "Missouri", "Arizona"],
  },
  "big-quake-countries": {
    ok: { Chile: "Chile", Indonesia: "Indonesia", "Papua New Guinea": "Papua New Guinea" },
    no: ["Philippines", "New Zealand", "Tonga", "Ecuador", "China"],
  },
  "deadliest-quake-countries": {
    ok: { China: "China", Haiti: "Haiti", Turkmenistan: "Turkmenistan" },
    no: ["Turkey", "Iran", "Mexico", "India", "Syria"],
  },
  "rail-networks": {
    ok: { "United States": "United States", China: "China", "South Africa": "South Africa", Australia: "Australia" },
    no: ["Brazil", "France", "Japan", "Argentina", "Mexico"],
  },
  "road-networks": {
    ok: { India: "India", "United States": "United States", Japan: "Japan", Canada: "Canada" },
    no: ["Australia", "Mexico", "Germany", "Indonesia", "Spain"],
  },
  "students-abroad": {
    ok: { China: "China", India: "India", Nigeria: "Nigeria", Nepal: "Nepal", "United States": "United States" },
    no: ["France", "Syria", "Uzbekistan", "Iran", "South Korea"],
  },

  "farms-by-state": {
    ok: { Texas: "Texas", Missouri: "Missouri", Iowa: "Iowa", Minnesota: "Minnesota" },
    no: ["California", "Tennessee", "Wisconsin", "Nebraska", "Kansas"],
  },
  "international-feature-oscars": {
    ok: { Italy: "Italy", France: "France", Germany: "Germany", "West Germany": "Germany", "Soviet Union": "Soviet Union", Netherlands: "Netherlands" },
    no: ["Japan", "Hungary", "Argentina", "Russia", "Mexico", "Iran"],
  },
  "nobel-literature-countries": {
    ok: { France: "France", "United Kingdom": "United Kingdom", Sweden: "Sweden", Poland: "Poland" },
    no: ["Russia", "Ireland", "Norway", "Canada", "Denmark"],
  },
  "chess-grandmasters": {
    ok: { Russia: "Russia", "United States": "United States", India: "India", Serbia: "Serbia" },
    no: ["China", "Poland", "Hungary", "Israel", "Netherlands", "Norway"],
  },
  "borders-france": {
    ok: {"Andorra": "Andorra", "Belgium": "Belgium", "Germany": "Germany", "Italy": "Italy", "Luxembourg": "Luxembourg", "Monaco": "Monaco", "Spain": "Spain", "Switzerland": "Switzerland"},
    no: ["Netherlands", "Austria", "Portugal", "United Kingdom", "Liechtenstein", "Brazil", "Suriname"],
  },
  "borders-turkey": {
    ok: {"Armenia": "Armenia", "Azerbaijan": "Azerbaijan", "Bulgaria": "Bulgaria", "Georgia": "Georgia", "Greece": "Greece", "Iran": "Iran", "Iraq": "Iraq", "Syria": "Syria"},
    no: ["Lebanon", "Cyprus", "Russia", "Romania", "Ukraine", "North Macedonia"],
  },
  "borders-iran": {
    ok: {"Afghanistan": "Afghanistan", "Armenia": "Armenia", "Azerbaijan": "Azerbaijan", "Iraq": "Iraq", "Pakistan": "Pakistan", "Turkey": "Turkey", "Turkmenistan": "Turkmenistan"},
    no: ["Kuwait", "Syria", "Saudi Arabia", "Uzbekistan", "Georgia", "Tajikistan"],
  },
  "borders-poland": {
    ok: {"Belarus": "Belarus", "Czechia": "Czechia", "Germany": "Germany", "Lithuania": "Lithuania", "Russia": "Russia", "Slovakia": "Slovakia", "Ukraine": "Ukraine", "Czech Republic": "Czechia"},
    no: ["Latvia", "Hungary", "Austria", "Denmark", "Estonia", "Slovenia"],
  },
  "borders-tennessee": {
    ok: {"Alabama": "Alabama", "Arkansas": "Arkansas", "Georgia": "Georgia", "Kentucky": "Kentucky", "Mississippi": "Mississippi", "Missouri": "Missouri", "North Carolina": "North Carolina", "Virginia": "Virginia"},
    no: ["South Carolina", "West Virginia", "Illinois", "Louisiana", "Indiana"],
  },
  "borders-colorado": {
    ok: {"Arizona": "Arizona", "Kansas": "Kansas", "Nebraska": "Nebraska", "New Mexico": "New Mexico", "Oklahoma": "Oklahoma", "Utah": "Utah", "Wyoming": "Wyoming"},
    no: ["Texas", "South Dakota", "Idaho", "Nevada", "Montana"],
  },
  "persian-gulf-countries": {
    ok: {"Bahrain": "Bahrain", "Iran": "Iran", "Iraq": "Iraq", "Kuwait": "Kuwait", "Oman": "Oman", "Qatar": "Qatar", "Saudi Arabia": "Saudi Arabia", "United Arab Emirates": "United Arab Emirates", "UAE": "United Arab Emirates"},
    no: ["Yemen", "Jordan", "Pakistan", "Syria", "Egypt"],
  },
  "black-sea-countries": {
    ok: {"Bulgaria": "Bulgaria", "Georgia": "Georgia", "Romania": "Romania", "Russia": "Russia", "Turkey": "Turkey", "Ukraine": "Ukraine"},
    no: ["Moldova", "Greece", "Armenia", "Azerbaijan", "Serbia"],
  },
  "alps-countries": {
    ok: {"Austria": "Austria", "France": "France", "Germany": "Germany", "Italy": "Italy", "Liechtenstein": "Liechtenstein", "Monaco": "Monaco", "Slovenia": "Slovenia", "Switzerland": "Switzerland"},
    no: ["Spain", "Croatia", "Slovakia", "Andorra", "Czechia", "Norway"],
  },
  "central-america-countries": {
    ok: {"Belize": "Belize", "Costa Rica": "Costa Rica", "El Salvador": "El Salvador", "Guatemala": "Guatemala", "Honduras": "Honduras", "Nicaragua": "Nicaragua", "Panama": "Panama"},
    no: ["Mexico", "Colombia", "Cuba", "Dominican Republic", "Venezuela"],
  },
  "great-lakes-states": {
    ok: {"Illinois": "Illinois", "Indiana": "Indiana", "Michigan": "Michigan", "Minnesota": "Minnesota", "New York": "New York", "Ohio": "Ohio", "Pennsylvania": "Pennsylvania", "Wisconsin": "Wisconsin"},
    no: ["Iowa", "Vermont", "Kentucky", "West Virginia", "North Dakota"],
  },
  "route-66-states": {
    ok: {"Illinois": "Illinois", "Missouri": "Missouri", "Kansas": "Kansas", "Oklahoma": "Oklahoma", "Texas": "Texas", "New Mexico": "New Mexico", "Arizona": "Arizona", "California": "California"},
    no: ["Nevada", "Colorado", "Arkansas", "Iowa", "Utah"],
  },
  "peso-countries": {
    ok: {"Argentina": "Argentina", "Chile": "Chile", "Colombia": "Colombia", "Cuba": "Cuba", "Dominican Republic": "Dominican Republic", "Mexico": "Mexico", "Philippines": "Philippines", "Uruguay": "Uruguay"},
    no: ["Peru", "Bolivia", "Spain", "Paraguay", "Venezuela", "Costa Rica", "Ecuador"],
  },
  "un-languages": {
    ok: {"Arabic": "Arabic", "Chinese": "Chinese", "English": "English", "French": "French", "Russian": "Russian", "Spanish": "Spanish", "Mandarin": "Chinese", "Cantonese": "Chinese"},
    no: ["German", "Portuguese", "Hindi", "Japanese", "Italian"],
  },
  "presidents-died-in-office": {
    ok: {"William Henry Harrison": "William Henry Harrison", "Zachary Taylor": "Zachary Taylor", "Abraham Lincoln": "Abraham Lincoln", "James A. Garfield": "James A. Garfield", "William McKinley": "William McKinley", "Warren G. Harding": "Warren G. Harding", "Franklin D. Roosevelt": "Franklin D. Roosevelt", "John F. Kennedy": "John F. Kennedy"},
    no: ["Theodore Roosevelt", "Woodrow Wilson", "Benjamin Harrison", "Andrew Jackson", "George Washington"],
  },
  "presidents-lost-popular-vote": {
    ok: {"John Quincy Adams": "John Quincy Adams", "Rutherford B. Hayes": "Rutherford B. Hayes", "Benjamin Harrison": "Benjamin Harrison", "George W. Bush": "George W. Bush", "Donald Trump": "Donald Trump"},
    no: ["Abraham Lincoln", "Bill Clinton", "John F. Kennedy", "Richard Nixon", "John Adams", "George H. W. Bush"],
  },
  "nfl-bird-teams": {
    ok: {"Arizona Cardinals": "Arizona Cardinals", "Atlanta Falcons": "Atlanta Falcons", "Baltimore Ravens": "Baltimore Ravens", "Philadelphia Eagles": "Philadelphia Eagles", "Seattle Seahawks": "Seattle Seahawks", "Ravens": "Baltimore Ravens"},
    no: ["Miami Dolphins", "New York Jets", "Detroit Lions", "Buffalo Bills", "Denver Broncos"],
  },
  "repeat-summer-olympic-cities": {
    ok: {"Athens": "Athens", "London": "London", "Los Angeles": "Los Angeles", "Paris": "Paris", "Tokyo": "Tokyo"},
    no: ["Rome", "Beijing", "Sydney", "Berlin", "Atlanta"],
  },
  "borders-austria": {
    ok: {"Czechia": "Czechia", "Germany": "Germany", "Hungary": "Hungary", "Italy": "Italy", "Liechtenstein": "Liechtenstein", "Slovakia": "Slovakia", "Slovenia": "Slovenia", "Switzerland": "Switzerland"},
    no: ["Poland", "Croatia", "France", "Romania"],
  },
  "borders-hungary": {
    ok: {"Austria": "Austria", "Croatia": "Croatia", "Romania": "Romania", "Serbia": "Serbia", "Slovakia": "Slovakia", "Slovenia": "Slovenia", "Ukraine": "Ukraine"},
    no: ["Czechia", "Poland", "Bulgaria", "Germany"],
  },
  "borders-ukraine": {
    ok: {"Belarus": "Belarus", "Hungary": "Hungary", "Moldova": "Moldova", "Poland": "Poland", "Romania": "Romania", "Russia": "Russia", "Slovakia": "Slovakia"},
    no: ["Bulgaria", "Lithuania", "Turkey", "Czechia"],
  },
  "borders-saudi-arabia": {
    ok: {"Bahrain": "Bahrain", "Iraq": "Iraq", "Jordan": "Jordan", "Kuwait": "Kuwait", "Oman": "Oman", "Qatar": "Qatar", "United Arab Emirates": "United Arab Emirates", "Yemen": "Yemen"},
    no: ["Iran", "Egypt", "Israel", "Syria"],
  },
  "borders-south-africa": {
    ok: {"Botswana": "Botswana", "Eswatini": "Eswatini", "Lesotho": "Lesotho", "Mozambique": "Mozambique", "Namibia": "Namibia", "Zimbabwe": "Zimbabwe"},
    no: ["Zambia", "Angola", "Malawi", "Madagascar"],
  },
  "borders-argentina": {
    ok: {"Bolivia": "Bolivia", "Brazil": "Brazil", "Chile": "Chile", "Paraguay": "Paraguay", "Uruguay": "Uruguay"},
    no: ["Peru", "Ecuador", "Colombia", "Venezuela"],
  },
  "caspian-sea-countries": {
    ok: {"Azerbaijan": "Azerbaijan", "Iran": "Iran", "Kazakhstan": "Kazakhstan", "Russia": "Russia", "Turkmenistan": "Turkmenistan"},
    no: ["Georgia", "Turkey", "Uzbekistan", "Armenia"],
  },
  "mekong-countries": {
    ok: {"Cambodia": "Cambodia", "China": "China", "Laos": "Laos", "Myanmar": "Myanmar", "Thailand": "Thailand", "Vietnam": "Vietnam"},
    no: ["India", "Malaysia", "Bangladesh", "Indonesia"],
  },
  "rhine-countries": {
    ok: {"Austria": "Austria", "France": "France", "Germany": "Germany", "Liechtenstein": "Liechtenstein", "Netherlands": "Netherlands", "Switzerland": "Switzerland"},
    no: ["Belgium", "Luxembourg", "Italy", "Poland"],
  },
  "adriatic-countries": {
    ok: {"Albania": "Albania", "Bosnia and Herzegovina": "Bosnia and Herzegovina", "Croatia": "Croatia", "Italy": "Italy", "Montenegro": "Montenegro", "Slovenia": "Slovenia"},
    no: ["Greece", "Serbia", "North Macedonia", "Austria"],
  },
  "andes-countries": {
    ok: {"Argentina": "Argentina", "Bolivia": "Bolivia", "Chile": "Chile", "Colombia": "Colombia", "Ecuador": "Ecuador", "Peru": "Peru", "Venezuela": "Venezuela"},
    no: ["Brazil", "Paraguay", "Uruguay", "Guyana"],
  },
  "equator-africa-countries": {
    ok: {"Gabon": "Gabon", "DR Congo": "DR Congo", "Kenya": "Kenya", "Republic of the Congo": "Republic of the Congo", "São Tomé and Príncipe": "São Tomé and Príncipe", "Somalia": "Somalia", "Uganda": "Uganda"},
    no: ["Equatorial Guinea", "Cameroon", "Tanzania", "Ethiopia", "Rwanda", "Brazil"],
  },
  "nordic-countries": {
    ok: {"Denmark": "Denmark", "Finland": "Finland", "Iceland": "Iceland", "Norway": "Norway", "Sweden": "Sweden"},
    no: ["Estonia", "Germany", "Netherlands", "Latvia"],
  },
  "borders-missouri": {
    ok: {"Arkansas": "Arkansas", "Illinois": "Illinois", "Iowa": "Iowa", "Kansas": "Kansas", "Kentucky": "Kentucky", "Nebraska": "Nebraska", "Oklahoma": "Oklahoma", "Tennessee": "Tennessee"},
    no: ["Indiana", "Texas", "Mississippi", "South Dakota"],
  },
  "borders-kentucky": {
    ok: {"Illinois": "Illinois", "Indiana": "Indiana", "Missouri": "Missouri", "Ohio": "Ohio", "Tennessee": "Tennessee", "Virginia": "Virginia", "West Virginia": "West Virginia"},
    no: ["North Carolina", "Arkansas", "Pennsylvania", "Georgia"],
  },
  "borders-pennsylvania": {
    ok: {"Delaware": "Delaware", "Maryland": "Maryland", "New Jersey": "New Jersey", "New York": "New York", "Ohio": "Ohio", "West Virginia": "West Virginia"},
    no: ["Virginia", "Connecticut", "Michigan", "Kentucky"],
  },
  "new-england-states": {
    ok: {"Connecticut": "Connecticut", "Maine": "Maine", "Massachusetts": "Massachusetts", "New Hampshire": "New Hampshire", "Rhode Island": "Rhode Island", "Vermont": "Vermont"},
    no: ["New York", "New Jersey", "Pennsylvania", "Delaware"],
  },
  "gulf-coast-states": {
    ok: {"Alabama": "Alabama", "Florida": "Florida", "Louisiana": "Louisiana", "Mississippi": "Mississippi", "Texas": "Texas"},
    no: ["Georgia", "South Carolina", "Arkansas", "Tennessee"],
  },
  "pacific-states": {
    ok: {"Alaska": "Alaska", "California": "California", "Hawaii": "Hawaii", "Oregon": "Oregon", "Washington": "Washington"},
    no: ["Nevada", "Idaho", "Arizona", "Utah"],
  },
  "no-sales-tax-states": {
    ok: {"Alaska": "Alaska", "Delaware": "Delaware", "Montana": "Montana", "New Hampshire": "New Hampshire", "Oregon": "Oregon"},
    no: ["Florida", "Texas", "Nevada", "Wyoming", "Washington", "Tennessee"],
  },
  "g7-countries": {
    ok: {"Canada": "Canada", "France": "France", "Germany": "Germany", "Italy": "Italy", "Japan": "Japan", "United Kingdom": "United Kingdom", "United States": "United States"},
    no: ["Russia", "China", "Spain", "Australia", "India"],
  },
  "yugoslavia-republics": {
    ok: {"Bosnia and Herzegovina": "Bosnia and Herzegovina", "Croatia": "Croatia", "North Macedonia": "North Macedonia", "Montenegro": "Montenegro", "Serbia": "Serbia", "Slovenia": "Slovenia"},
    no: ["Albania", "Bulgaria", "Slovakia", "Hungary", "Romania"],
  },
  "arctic-council-countries": {
    ok: {"Canada": "Canada", "Denmark": "Denmark", "Finland": "Finland", "Iceland": "Iceland", "Norway": "Norway", "Russia": "Russia", "Sweden": "Sweden", "United States": "United States"},
    no: ["United Kingdom", "China", "Estonia", "Japan", "Germany"],
  },
  "eu-founding-countries": {
    ok: {"Belgium": "Belgium", "France": "France", "Germany": "Germany", "Italy": "Italy", "Luxembourg": "Luxembourg", "Netherlands": "Netherlands"},
    no: ["United Kingdom", "Spain", "Denmark", "Austria", "Ireland"],
  },
  "vps-took-over": {
    ok: {"John Tyler": "John Tyler", "Millard Fillmore": "Millard Fillmore", "Andrew Johnson": "Andrew Johnson", "Chester A. Arthur": "Chester A. Arthur", "Theodore Roosevelt": "Theodore Roosevelt", "Calvin Coolidge": "Calvin Coolidge", "Harry S. Truman": "Harry S. Truman", "Lyndon B. Johnson": "Lyndon B. Johnson"},
    no: ["Gerald Ford", "Richard Nixon", "Joe Biden", "George H. W. Bush", "John Adams"],
  },
  "never-elected-presidents": {
    ok: {"John Tyler": "John Tyler", "Millard Fillmore": "Millard Fillmore", "Andrew Johnson": "Andrew Johnson", "Chester A. Arthur": "Chester A. Arthur", "Gerald Ford": "Gerald Ford"},
    no: ["Theodore Roosevelt", "Calvin Coolidge", "Harry S. Truman", "Lyndon B. Johnson", "Rutherford B. Hayes"],
  },
  "presidents-born-in-virginia": {
    ok: {"George Washington": "George Washington", "Thomas Jefferson": "Thomas Jefferson", "James Madison": "James Madison", "James Monroe": "James Monroe", "William Henry Harrison": "William Henry Harrison", "John Tyler": "John Tyler", "Zachary Taylor": "Zachary Taylor", "Woodrow Wilson": "Woodrow Wilson"},
    no: ["John Adams", "Andrew Jackson", "Abraham Lincoln", "James K. Polk"],
  },
  "presidents-born-in-ohio": {
    ok: {"Ulysses S. Grant": "Ulysses S. Grant", "Rutherford B. Hayes": "Rutherford B. Hayes", "James A. Garfield": "James A. Garfield", "Benjamin Harrison": "Benjamin Harrison", "William McKinley": "William McKinley", "William Howard Taft": "William Howard Taft", "Warren G. Harding": "Warren G. Harding"},
    no: ["William Henry Harrison", "Abraham Lincoln", "Herbert Hoover", "Harry S. Truman"],
  },
  "noble-gases": {
    ok: {"Helium": "Helium", "Neon": "Neon", "Argon": "Argon", "Krypton": "Krypton", "Xenon": "Xenon", "Radon": "Radon", "Oganesson": "Oganesson"},
    no: ["Hydrogen", "Nitrogen", "Oxygen", "Chlorine", "Fluorine"],
  },
  "california-mlb-teams": {
    ok: {"Athletics": "Athletics", "Los Angeles Angels": "Los Angeles Angels", "Los Angeles Dodgers": "Los Angeles Dodgers", "San Diego Padres": "San Diego Padres", "San Francisco Giants": "San Francisco Giants"},
    no: ["Seattle Mariners", "Arizona Diamondbacks", "Colorado Rockies", "Texas Rangers"],
  },
};
