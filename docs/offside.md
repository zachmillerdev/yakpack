# Offside

Rooms, TVs, switching games and names work the same in every game: [rooms.md](rooms.md). The Daily's days, picking and Top %: [dailies.md](dailies.md).

Get the biggest number you can of one stat, keeping to the round's one rule: a max on another stat ("Max 3 league titles"), or a filter on what kind of player counts ("Spanish players only", "Played for Real Madrid or Inter"). The UI says "Max", not "limit". Everything counts from 2012–13 to 2025–26, in the big five leagues (the Premier League, La Liga, Serie A, the Bundesliga and Ligue 1) together, plus the Champions League: the help sheet says so once, and the stats just say "league goals".

The stats (`STATS` in `settings.ts`): league goals, appearances, assists, titles (5+ league games for the champions), clubs and seasons; Champions League appearances, goals and titles (played in it for the winners that season); league clean sheets (keepers who played the whole game; the question says "keepers only"), wins, hat-tricks, yellow cards, and penalty and headed goals (from how each goal went in, in the match events); seasons with 10+ league goals and the most goals in one season (the season shows under the pick's name); and market value at their peak.

Transfer fees are in the data, but no round asks about them: the dataset has no transfers for anyone whose last season was 2022 or earlier. They're shown in words, not icons: in full in the question and limit ("league goals"), and as short column headings over a team's numbers ("goals", "CL apps").

An offside pick scores nothing: one that doesn't fit the filter, or one that would take you over the max (in the Daily, its share of the max doesn't count either, so the next pick has the same room).

## Filters

In `filters.ts`; the list is `filters.json` and the nations `nations.json`, both by hand. A filter is a nation (Transfermarkt's citizenship: one per player), a main position (a winger is a midfielder and a forward), born before 1985, 1985–89 or in a decade, under 5′8″ or 6′3″ and taller, played in or never played in one of the big five leagues, a star's club teammate (`teammate`: a season at the same club, both playing in its league games: Lewandowski, Mbappé, Kane; Messi, Ronaldo, Zlatan, Neymar and Haaland are `retired`, kept for past games, because they played outside the data, where players would expect teammates to count), played under a manager (`manager`: Guardiola, Klopp, Mourinho, Ancelotti, Simeone, Conte, Zidane, Allegri, Tuchel, Luis Enrique), wore the number 7, 9 or 10 in a league game (`number`, from the line-ups, which start in 2013–14), or played for a club: 25 big ones from the big five, or either of two ("Real Madrid or Inter", rivals and famous pairs).

**Seasons rounds** are filters that count only some seasons, for goals, appearances or assists: a single season (goals and assists only: too many players play every game), 3 or 5 seasons, a big club's ("Real Madrid only") or a league's ("La Liga only"), by age ("Before turning 21", "After turning 33", their age when the season started on 1 August) and title-winning seasons. A pick scores only what they did in those seasons (`statOf` in `data.ts`, `windowRows` in `filters.ts`), and one who didn't play in them is offside; the column shows the club for a single season, the seasons played in for a span, or how many title seasons. A room counts single seasons, spans and club or league seasons as three pairings.

The search (`search.ts`) puts the best-known players first and takes short names, nicknames and other spellings ("Dani Carvajal", "CR7", "Mueller"), leaving out any that could mean two players. It lists everyone we can judge (a player Transfermarkt gives no height for sits out height rounds); a pick that doesn't fit scores nothing, which is offside.

The rule box shows the filter with its icon ("🇪🇸 Spanish players only", "👕 Played for Inter"), and the team's last column what each pick is (Nation 🇪🇸, Position DEF, Born 1994, Height 5′7″, Leagues 🇪🇸🇮🇹, Played for Inter, Together at Barcelona / PSG, Under him at Barcelona, Numbers 10): red when it doesn't fit, with the pick's number struck through.

## Daily lineup

One round for everyone ("most goals, max 3 titles" or "most goals, Spanish players only"; on screen it's a round, in the code a question), a team of 5 under a shared limit or filter.

Each pick is final, and its numbers show as soon as it's added; the limit bar fills up, and an offside pick is struck through, with a toast for a moment ("🚩 Offside! Thierry Henry scores nothing"). The rule always stays yellow.

No room: the browser keeps your picks in `localStorage` (a reload carries on) and `POST /api/offside/daily/:day/finish` sends the team; the server checks the players and works out the score (`worker/offside.ts`). `GET …/question` gives the question without starting it, for the home card.

The results show the score with Top % beside it (just the number: the question's chips above it say what it counts), your team with a square per pick (🟩 as good as a pick in the best team or at least 75% of its average pick, 🟨 at least 40%, 🟥 less), and the best possible team underneath.

The share text is "Offside #12 · Top 8%" and the squares, with 🚩 in place of each offside pick's: no numbers, so it doesn't give the question away.

Each day picks a kind of round first (`kindOf` in `data.ts`: goals, appearances, assists, goal types, Europe, honours, keepers, cards, money, a club, a league, some seasons…), one not used in the last 7 days, then one of its questions not used in the last 60 (`concrete` in `worker/offside-daily.ts`), so goals don't take over.

The home card shows the lineup's name beside a small pitch (on a phone; a big one on the left on wider screens), and keeps the question hidden until you've started: it doesn't even ask for it.

## Play with friends

Rooms of up to 8 (`OffsideRoom`). The host picks 3, 5 or 10 rounds and 30, 45 or 60 seconds each, or unlimited (a round then waits for everyone). Everyone picks one player a round (the same player is fine); picks stay hidden, with a ✓ for who's answered, until everyone's in or time's up.

Then the reveal: each pick, its numbers and its points out of 100 (against the best possible answer; 0 if offside), and the best answer. The host moves on to the standings, on a screen of their own ([rooms.md](rooms.md#after-a-round)), then the next round; after the last round, the standings are saved, with each round's picks, for `/offside/results/:id`.

## The scenery

On a computer, the pitch from behind the goal is behind every page, in pale shades of its green (`components/Stands.tsx`, in the shared `lib/ui/Scenery.tsx`; [adding-a-game.md](adding-a-game.md) has its rules). Phones have mowing stripes seen from above: the two never show together.

## On a TV

The TV (`components/Tv.tsx`) shows each round big, its rule in referee yellow, its clock and who's picked (never who), then the reveal as a VAR check (`lib/var.ts`): each pick in turn, lowest points first, "Checking…" for a second and then the call ("✓ Onside · +82", "🚩 Offside · +0" or "No pick"), then the best answer, then a scoreboard of everyone's pick, its numbers and points, ranked by total. Then the final standings.

Phones leave the reveal to the TV: they show "Watch the TV", and the host's phone has Next round, which comes on once the TV says its check is over (`revealDone`, which only a TV can send), or 5 seconds after it should have been, if the TV never says.

Only the TV plays sounds, and Offside has its own (in `src/lib/sound/effects.ts`): a referee's whistle for kick-off, two blasts and a thud for an offside call, a flick and a bright "yes" for an onside one (bigger for a better pick), a drum roll for the best answer, and short-short-long into the winner's chord at full time. Joining, the next round and the last 5 seconds' ticks use the shared sounds. Phones have none in Offside.

## Rounds

Called questions in the code, and kept in `data/questions.json`. They're pairs like goals/titles, appearances/clubs, goals/Champions League appearances (scorers who rarely played in Europe), Champions League goals/titles, clean sheets/titles and yellow cards/appearances; with friends also a few that suit one player, like appearances/goals (defenders who never scored). A room game uses a different kind of round, then a different pairing, each round before any comes back.

Each limit's best answer is worked out exactly at build time (a small DP over the players), and a limit is skipped when it wouldn't change the best answer.

Filter rounds (`goals-only-spanish`, `clGoals-only-played-for-inter`) ask for the most of a stat with a filter: the best answer is the top of the filtered list, and a filter is skipped when it doesn't change the best answer or leaves fewer than 30 players. About 1,300 for the Daily and 910 with friends.

Rounds that wouldn't be fun are skipped too:

- A "most goals in one season" round whose best 5 add up to under 70 (Morocco, Ireland: it needs a big season to aim for).
- One whose best pick is worth under 3 (dozens tie at the top, like Champions League titles for Barcelona).
- A Daily one where one player is over 45% of the best team (Lewandowski for Poland: after him the rest hardly score).
- Keepers' goals and assists.
- A nation without enough players people know (10 who were worth €40m+ at their peak for the Daily, which needs five who fit: Spain, England, France, Brazil, Germany, Italy, the Netherlands, Argentina, Portugal, Belgium, Uruguay and Croatia; 6 with friends, adding the likes of Morocco, Senegal and Serbia).
- A pair of clubs, a star, a manager or a shirt number whose best answer is one club's alone or a whole league's (Liverpool or Everton; Simeone and Atlético).

Rounds can't ask for the most red cards (too few, and little-known players) or the most clubs (journeymen), though clubs is still a max with friends. The Daily's rounds with a max on clubs are retired (`DAILY_QUESTIONS` in `data.ts`): "Max 7 clubs" added up how many each player had, but read like 7 different ones. They stay in the data, so the past days that used them still play. A room counts each kind of filter (nation, club…) as one pairing.

## The data

`node scripts/offside/build.mjs` reads [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets) (CC0; `transfermarkt.mjs`), whose CSV files are downloaded into `scripts/offside/.cache/transfermarkt/` (git-ignored, about 230 MB; `--refresh` downloads them again).

It has every game of the big five leagues and the Champions League from 2012–13, and stopped updating in July 2026, so everything ends with 2025–26 (the 2025–26 Champions League final isn't in it: `build.mjs` adds PSG's win by hand, so its players get the title, though not that game).

It writes `data/players.json` (one player per line, left alone by Prettier): everyone with 20+ big-five league games, their stats, and their traits for filters (nation, main position, birth year and day, height, and every season's club, games, goals and assists, compact: five numbers a season, with the clubs, each club's league and each league season's champions in `data/clubs.json`; and the listed managers they played under, stars they played with, and the shirt numbers they wore). About 6,600 players.

Each league's champions are worked out from the results (points, then goal difference, then goals), as is each player's every game: from the dataset's appearances, and where those miss a player's games (a few whole team seasons, like Atlético Madrid's 2014–15 and Real Madrid's 2020–21), from its line-ups (starters, and subs who came on) and match events (goals, own goals aside, assists, cards); goals read that way match the appearances exactly.

Clubs get the game's own names (`CLUB_NAMES` in `build.mjs`, by Transfermarkt id: "Lazio", not "Società Sportiva Lazio S.p.A."), and nations their flags and adjectives from `nations.json` (with Transfermarkt's names for each). Two players with the same name get their birth year after it ("Danilo (born 1991)"). Players are saved by their Transfermarkt id, which a rebuild doesn't change.

The Premier League's own stats can't be used: its terms forbid building a database from its site.

Rebuild only if the dataset comes back to life, then run the tests: `data.test.ts` checks well-known players against their real numbers.
