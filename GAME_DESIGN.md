# Dragonhold — Game Design

A **simple single-player** kingdom game: **Dungeons & Dragons for a mixed-age table**. Short, kind, and playable by a younger sibling and an older one in the same session.

This game was called **Little Keep** until December 2026. It is now **Dragonhold**. Saves still use the `little-keep-save-v1` key so nobody loses their keep.

Inspired by Kingshot’s fun loop (build → gather → recruit → quest) without dark themes, PvP, or complex systems.

## Pitch

You are the young ruler of **Dragonhold**. Grow the castle, gather food and wood, recruit a party of elves, a fairy, and a knight, then walk out the gate to shoo trolls and ogres — never slay them — and earn stars.

## Who it’s for

- **Multi-age**, roughly **6–14** (not toddlers, not a teen grimdark game)
- A 7-year-old and a 12-year-old should both get the fantasy
- Short sessions (5–15 minutes)
- One device, offline, no chat / no strangers
- Copy: clear and adventurous. No baby-talk (“yummy”), no gore, no slaughter

## Simplified Kingshot loop

| Kingshot idea | Dragonhold |
|---------------|-------------|
| Town building | Castle + a few workshops |
| Many resources | Food, Wood, Stars |
| Hero roster | 4 friendly heroes |
| Troop training | Skip — heroes do the quests |
| Research / laws | Skip |
| Hard combat math | Star check + simple power compare |
| Alliances / PvP | None |

## Core loop (map crawler · gather · base · horde)

A **3×3** overworld (9 tiles). Center tile is **camp**. The eight around it are tall **pine forest**. Feel is Command & Conquer / Dune for mixed-age: start tiny, harvest, expand, hold the line.

1. **Camp** — a small hut and a big Storage Hall, and four **squares** at the corners.  
2. **Gather** — every pine can be chopped, and one chop fells one tree. A gold ring marks the tree you will hit. Big bright pines give 3–4 wood, small ones 1. Some big pines hide something, and a die decides what, see "The roll in the woods". Wood stays **on you**. Two **gold mines** lie hidden under pines that sparkle: one just south of the camp and one far out. See "The gold mine by the camp".  
3. **Horde** — shoo trolls and they **turn into coins on the grass**. Walk over them. Wood and coins go into the **backpack** on your hero's back (`Backpack.tsx`): logs stand in it, coins heap up in its mouth, and both grow with the load, up to 20 each for a hero at level 1 (`CARRY_MAX`), and one more of each with every hero level (`carryMax`, by the level of the hero being played; `packMax` in the store). A pack full of wood doesn't stop you picking up coins, or the other way round. Two full piles slow the hero as much as one full back used to.  
4. **Store and build** — the **Storage Hall** in the middle of the camp holds your wood and coins. Stand on the square in front of it and your back empties. Every plot and every building that can grow has its own **square showing what it still needs**. Stand on it and it fills, from your back first and then from the hall. Leave early and what went in stays in. When it is full the building goes up. One stop pays for one level: step off and on again for the next. Walking across a square takes nothing.  
5. **Keep rank** — find and plant **all four towers**, then the wood wall comes up, then the hut can grow. After the hut grows, the towers can be upgraded again. After hut 2 the workshop pad opens; after hut 3 a mill pad opens **inside the west wall**. Camp buildings sit inside the ring so hordes must break a wall first.  
6. **Towers** — each gold square is a security tower. Rank them one at a time up to the hut’s current level. When all four match, the wall goes up a step: log palisade → knight's wall → ironthorn wall → rune wall (the towers: wood → stone → ironthorn → moonstone). An archer stands on top of every tower, a new one for each rank (ranger, knight, rogue, elf with a magic bow): on watch, then aiming and shooting when a troll comes near. The towers take turns to shoot. A broken tower has no archer until it is repaired.  
7. **Defend** — walls block hordes. Buildings, towers, and each wall side have hit points. Trolls bash until a side gives way. Walk up to a damaged wall, tower or building and press **Repair**, or tap it, to patch it with wood from your back or the store. Beside a damaged tower the button repairs the tower first, then the wall. A repaired tower keeps its level, and the square for its next level takes nothing until it is repaired. Each campaign chapter sends a set number of hordes, then small patrols keep coming, about 45 seconds after the last troll is gone. A troll that gets into the camp takes a little wood once and stays until it is shooed. Red markers lead to every troll out of view.  
8. **Action button** — lights up gold beside anything the hero can use and names what it will do: Fight, Build, Upgrade, Store, Repair, Collect, Meet, Quest, Mine, Chop or Look in. It is dim when nothing is near. The bar under it shows how full the back is.  
9. Swap Pip / Mira / Blink / Nana from the portrait strip.

## Party (MVP)

Classic tabletop roles, kinder faces:

1. **Pip the Knight** — human fighter, brave and sturdy  
2. **Mira the Ranger** — wood elf, quick and clever  
3. **Blink the Fairy** — fairy wizard, sparkly helper  
4. **Nana the Cleric** — high elf healer, kind and prepared  

### Heroes level up

Rules and numbers are in `src/game/heroes.ts`. A **hero level** is not a map; maps are called levels in the game too, so the text always says "hero level".

- **XP** comes from shooing trolls (4, a boss 20, 2 when a tower does it), big pines (1), quests (20) and won maps (30). The hero being played gets all of it for trolls and pines and the others half. Towers, quests and maps pay everyone in full.
- Level 2 takes 20 XP and every step 20 more than the last, up to level 30. That is meant to last about 50 maps.
- Every level hits 10% harder (of a first-level hit) and a little faster, adds 2 power, which quests ask for, and lets the hero carry one more wood and one more gold.
- Each hero learns one skill at level 3 that grows at 8, 15 and 25: Pip's **Big Sweep** hits more trolls at once, Mira's **Long Shot** reaches further, Blink's **Dazzle** makes trolls stand still, Nana's **Mending** gives the camp health back for every troll she shoos.
- A new friend joins one level behind the best. Saves from before this get 80 XP for every won map.
- Trolls get tougher from map to map faster than heroes do, see "Raids and monsters".

### Jobs in the camp

Daniel agreed to this on 2026-12-23: the heroes nobody plays are in the camp and work by themselves. Rules and numbers are first choices, in `src/game/helpers.ts`; `CampHelper` draws them.

| Hero | Job | With levels |
|---|---|---|
| Pip | stands outside the gate and shoos raiders near it or inside the walls | hits harder, sweeps |
| Mira | runs along the inside of the wall to the nearest raider, for the gaps between the archers | hits harder, shoots further |
| Blink | flies over the wall for small pines near the camp and puts the wood in the hall | 3 logs a trip, one more every 4 levels |
| Nana | mends walls, towers and buildings for free; broken ones wait until the raid is over | 2 health at a time, one more every 5 levels |

- They hit half as hard as when they are played, and slower. A troll they shoo gives everyone half XP, like one a tower shoos.
- Big pines, pines on gold and pines the goal asks for are left to the player. So are the trolls that guard a place in the woods.
- Tapping a portrait swaps at once: the new hero is where the player stands, and the old one walks off to work. Tapping the hero being played opens their card. Who is played is saved (`avatar`).
- Those on foot use the gate, and it opens only while they walk through. Raiders are stopped at the wall all the same.

## Quests (gentle)

Baddies are **trolls, ogres, and other lumpy mischief** — shoo, trick, or send home. No killing.

- Help the baker find flour  
- Shoo garden **trolls** off the veggies  
- Rescue a lost kitten  
- Shoo a sleepy **ogre** from the sunny woods path  
- Celebrate the Star Fair  

### Quests as mini games

A quest is played, not tapped. Which game a quest has, its words and its rules are in `src/data/miniGames.ts`; a quest that isn't listed there is still done with one tap. The supplies are paid only on a win, leaving or losing costs nothing, the field holds still meanwhile, and a finished game can be played again for fun without a reward.

- **Path puzzle** (Help the Baker): turn stones until one path runs from the camp to the bakery past the flour and the firewood. It can't be lost, and a hint puts one stone right. Logic: `src/game/roadPuzzle.ts`.
- **Escape** (Firewood Run, optional, from map 1): Pip rides a sled away from the camera on three lanes, for about 40 seconds. Swipe or tap to steer, swipe up or press Jump to jump. Rocks, pines and trolls have to be steered round; ice and fallen trees can be jumped, and a tree across the whole road must be. Three bumps and the trolls have the wood. Every lost run makes the next one 10% slower, down to 60%. A way through always exists, and the tests play 200 runs to prove it. Logic: `src/game/escapeRun.ts`. Pictures: `scripts/build-run-art.py`, sizes in `src/data/runArt.ts`.
- **Golden logs** in Firewood Run (asked for by Daniel on 2026-12-31): now and then, four or five times in most runs, a golden log lies in the lane beside the free one, just past ice or a small tree that has to be jumped. It comes into view with everything else, about two seconds ahead at full speed. The free lane of that row is always empty, so the safe way still wins the run and its normal reward. Each golden log is 3 extra wood (`goldWood`; a normal log is 1), paid only on a win and only when the quest pays out. It is never an extra life. The tests play the safe way without taking one, and a greedy way that takes them all without a bump. The numbers are first choices.
- **How close you got** (asked for by Daniel on 2026-12-31): losing any of the five games that can be lost shows one bar with the hero where this try got, a star at the best try and a picture of the goal, and Try again right under it (`HowClose.tsx`, `src/game/tries.ts`). What is counted: the share of the road (sled), locks broken (jewels), seconds until sunrise (scarecrow), the share of his grumps (Mossbeard, who has fewer after each lost try) and the farthest step (Tiptoe). Numbers are rounded down, so a lost try never shows the goal. "So close!" is only said from 85% of the way on; otherwise it is "Your best yet!", "Good try!" or "Nice start!".
- The best try of each game is saved in `bestTries` as a share of the way, and a win is 1. An older save has none: games it has already won count as 1 and the rest start empty. A game opened with `/home?play=` saves nothing.

### Old Quill's side quests

Asked for by Daniel on 2026-12-23: one mini game per level, some of them jewel games that save somebody, handed out like a dungeon master's side quests, and needed to finish the level. The plan for maps 1 to 10 is the Claude Doc "Dragonhold: a mini game for each level". Maps 2, 3 and 4 are built. Who Quill is, the die, and the numbers are first choices.

- **Old Quill**, the Quest Master, is an old bard: feathered hat, long white beard, a lute, the big book of tales and a campfire under the red flag. Quill plays music, and tells a tale with the die floating over one hand while a quest can be started (`src/components/Quill.tsx`). The place is the village square in front of the hut, across from where the hero starts (`FLAG`). Daniel asked for both on 2026-12-23: Quill used to cover the mill's square, just above the farm. The tests keep the picture off every square on every map. A side quest is a quest in `winQuests` with no cost. While one is open, the strip and the gold arrow lead to it before anything else (`first` in `errandOf`).
- **The baker** stands beside the bakery once it is built, on every map whose town has one (2, 3, 5 and 7): red plaits, a tall hat, a bread paddle and a basket of loaves. She breathes, blinks and lets the basket swing, and does nothing else yet. Daniel picked her on 2026-12-29. Her place is `baker` in `src/data/lands.json`, and a test keeps it off every square. Pictures: `scripts/build-baker.py`, all drawn in code. Component: `src/components/Baker.tsx`.
- **Quill's voice**: he reads the tale when its card opens, and says what the die did when it lies still. Daniel picked the voice, the "jolly grandfather", out of four on 2026-12-23. The 🔊 button beside Leave turns the sounds off and on, his voice with them, and that is saved. Turning it on also says the open card again. Words: `src/data/quillTales.json`, which a test keeps the same as `miniGames.ts`. Recordings: `scripts/build-quill-voice.py`, from the free Kokoro voices (Apache-2.0). Playing: `src/audio/clip.ts`, and `clip.web.ts` for browsers. iPhone browsers only start a sound during a tap, so each clip starts on one, and lute fills the time the die rolls.
- **The die** (`src/game/luck.ts`): a game with `die` texts rolls 1 to 20 before every try. 1 to 5 is a twist, 6 to 15 helps, 16 to 20 helps a lot. No roll can lose the game.
- **Free Mira** (map 2, `src/game/jewels.ts`): match three to break the rune locks before the moves run out. Four in a row makes a star that clears its row and column. Winning is the only way Mira joins (`frees` and `heldBy`). Every lost try adds 3 moves.
- **Save the Scarecrow** (map 3, `src/game/strawThieves.ts`): 40 seconds of trolls popping up. A pot needs two taps, a squashed carrot costs straw. Every lost try gives 10% more time for each troll. The wood it pays is what the fence costs.
- **Free the Dragon Stone** (map 4, `src/game/rockSlide.ts`): slide rocks along their long side. Piles take 8 to 12 slides, or 13 to 17 after a low roll. It can't be lost, and there is a hint every 8 seconds.
- Older saves: a map that is already won stays won, its side quest is offered as an extra, and a save with Mira in the party counts her as freed.
- Pictures: Old Quill in `scripts/build-quill.py`; `die`, the jewels and the rest in `scripts/build-art.py`, kept in `assets/game/quests`.

### The roll in the woods

Daniel asked on 2026-12-26 for a dice roll when chopping trees: "treasure or creature to fight or nothing". Minutes later: "Maybe not each random randomised", so only some trees roll. The numbers are first choices (`src/game/chopLuck.ts`).

- Daniel on 2026-12-27, after playing the first version with a twenty-sided die over the stump: "very not clear just seems to roll and then a result. Could it be clearer what is happening? Does it always have to be a D20?" So it is now a six-sided die with pictures on its sides, on a card (`TreeFind.tsx`). In D&D a d20 decides whether something happens or a check succeeds, and small dice such as a d6 how much is found. The d20 stays for the side quests and the boss.
- Daniel later on 2026-12-27, on that card: "Can't we make a bit more graphical these cards, maybe like a DnD card and maybe less reading for under 6 year olds". So a card now lies face down under six small pictures of what it can be. A tap on the card or the die rolls, the side that landed lights up, and the card turns over: a painted picture, one word, and hearts for a creature's strength or the number of coins. Old Quill says it aloud (`findLines.json`). The round button has crossed swords for a fight and a tick for anything else. Cards: `scripts/build-find-cards.mjs`.
- About one in five of the **big** pines the player fells, picked by chance, hides something. The field waits while the card is up: it shows all six sides first, and the player rolls.
- **One side** is a creature, a troll on map 1 and a goblin after that. It stands by the hero for two seconds, then goes for the camp unless it is shooed, and drops its usual coins. It is no raid (`wild`), so it never counts for a goal. **Two sides** are leaves, **two** are 5 coins and **one** is 15 coins. The wood falls whatever the roll.
- Small pines never roll, nor do pines on gold or on the map's place, nor what helpers chop, nor any pine while raiders are about. The first big pine of a new game always rolls, and finds 5 coins.

### The boss fight, the dice and the spells

Daniel asked on 2026-12-23 for a boss fight and for "DnD concepts like dice rolling for damage and luck and spells". This is a first version; which boss, where, and all numbers are first choices.

- **Mossbeard**, the stone golem who guards the dragon stone, is a quest (`golem`, "Grumpy Golem") that Old Quill offers from map 5. It isn't needed to finish the map. He isn't slain: his **grumps** are knocked out of him until he sees that you are friends of the dragon.
- **A turn**: the card under his bar shows what he does next and with how many dice. The player picks one of four moves, the dice roll, and then he does what he showed. At half his grumps he turns cross and his order of moves changes.
- **A throw** (`src/game/dice.ts`): six-sided dice are added up, and Old Quill's twenty-sided die is luck, with the same steps as in the side quests: 1 to 5 takes a die away, 16 to 20 adds one, and a 20 counts double. Every four hero levels add 1, up to 3. A boss throws plain red dice.
- **Moves** (`src/game/spells.ts`): Attack is free, throws 2 dice and earns a **spark** (up to 4). Fire Bolt (2 sparks) throws 4 dice and breaks stone skin, which halves two attacks. Bubble (1 spark) stops the next hit. Heal (2 sparks) throws 3 dice.
- Every friend in the party brings 3 more hearts. Every lost try takes a tenth of his grumps away and adds 4 hearts, up to four times.
- **How hard it is**: `bossFight.test.ts` plays 600 fights each way. Somebody who follows the hints wins about 8 of 10 first tries alone and more with a friend; somebody who only attacks wins about 1 of 10 first tries and nearly every one after four losses. No person has tested it.
- **For another game with dice**: `toss` and `tossPlain`, `MOVES` and the sparks, `DiceThrow`, `RollingDie`, `SixDie` and `LuckDie` (`src/components/games/Dice.tsx`) know nothing of the golem. `bossFight.ts` takes its numbers from `BossRules` in `miniGames.ts`; the golem's pictures are named in `BossFight.tsx`.
- **To try any mini game on any map**: `/home?play=golem` (or `gate`, `scarecrow`, `stone`, `tiptoe`, `sled`, `baker`) in a browser with a started game. It gives and costs nothing (`trying` in the store).
- Pictures: `scripts/build-golem.py`, kept in `assets/game/boss`.

### Tiptoe for the Scale

A second game with dice, played by nerve instead of in turns. It takes the "sneaking escape" that the plan had for map 6 and plays it with a die. Everything here is a first choice, not asked for by Daniel.

- **Where**: a quest (`tiptoe`) that Old Quill offers from map 7, not needed to finish the map. On map 6 it would give away where Whiskers is, because the scale is only found at the end of that map. `/home?play=tiptoe` opens it on any map.
- **How it goes** (`src/game/tiptoe.ts`): one six-sided die says how many of the 35 steps you sneak. A 1 snaps a twig, and within two steps of a troll (the red stones) a 2 does too. A snap brings you back to your last bush, and the third one wakes them all and ends the try. **Hide** puts a bush where you stand, four times in a game. A 6 finds a spark, and a **Bubble** (1 spark, the same as in the boss fight) hushes one snap.
- **Old Quill's die**: a low roll takes one bush, a middling one gives a spark, and a high one gives two sparks and five steps ahead. No roll can lose the game. Every lost try allows one more snap, up to two more.
- **How hard it is**: `tiptoe.test.ts` plays 2,000 games each way. Somebody who follows the hints wins between 7 and 9 of 10 first tries, and somebody who never hides fewer than 4. No person has tested it.
- Screen: `src/components/games/Tiptoe.tsx`. Pictures: `scripts/build-tiptoe.py`, kept in `assets/game/tiptoe`.

## Visual direction

- Soft sky blue → meadow green → warm gold accents  
- Big tap targets, short sentences, cheerful motion  
- Display: Fredoka · Body: Nunito  
- Avoid dark/grim UI, purple-glow defaults, and dense dashboards  

## Playing field (Sprint 1 — Producer lock)

Home is a **keep you look down on**, not a dashboard. Spatial reference is Kingshot’s town screens ([Play Store](https://play.google.com/store/apps/details?id=com.run.tower.defense&hl=en_ZA)) — steal the 3/4 field, dirt paths, chunky buildings, and people standing on the grass. Do **not** steal PvP, IAP, gacha, grim war, or a tower-defense wave manager.

**This Sprint 1 page replaces Home’s current card dashboard** (title, “Collect Supplies” button, Star Goals list). Those lists stay on Build / Friends / Quests tabs as backups. The field is the play.

### Loop (MDA)

**Mechanics** are one-thumb taps on named things on the grass: sparkle-collect on Farm and Forest Hut, a bottom sheet to grow Castle or the Workshop slot, misty woods that spend wood to clear and reveal the next watch tower, a friend sheet on each hero who is standing there, a quest sheet on the gate flag. **Dynamics** are a 30–90 second “see sparkle → poke it → numbers jump → poke the castle, the fog, or the flag” cycle a kid can drop and resume. **Aesthetics** are a small D&D session on the lawn — *my keep, my party, a troll to shoo, woods to clear* — not toddler toys, not grim war, not a menu to clear.

### Portrait field layout

Phone portrait. The keep is a **world larger than the screen** (Kingshot town map, not a poster). One-finger **drag to pan**. Tap a friend to pick them, tap revealed grass to **walk**. Twin-stick and pinch-zoom stay out. The playable field sits **under the resource HUD** and **above the tab bar**. Positions are percent of that world (0,0 = top-left).

| Tap target | Approx. position | What you see |
|------------|------------------|--------------|
| **Resource HUD** | Top chrome (not in the grass) | Food · Wood · Stars. Read-only this sprint. |
| **Castle** | Center-back, **x 50% · y 22%** | Biggest building. Dirt paths leave its doors. |
| **Farm** | Left-mid, **x 22% · y 48%** | Fields + barn. Sparkles when food is ready. |
| **Forest Hut** | Right-mid, **x 78% · y 46%** | Woodpile hut. Sparkles when wood is ready. |
| **Courtyard** | In front of the castle, **y 54–68%** | Recruited heroes stand on the grass here. |
| **Pip** | Courtyard left, **x 38% · y 58%** | Always on the field (starts recruited). |
| **Mira** | Courtyard center, **x 50% · y 62%** | Only after she joins. |
| **Blink** | Courtyard right, **x 62% · y 58%** | Only after they join. |
| **Nana** | Courtyard front, **x 50% · y 68%** | Only after she joins. |
| **Workshop slot** | Lower-right, **x 78% · y 74%** | Dashed outline until Castle 2, then a real shop. |
| **Near woods** | Left-back trees, **x 14% · y 30%** | Fog until cleared. Then Watch Tower 1. |
| **Deeper woods** | Right-back pines, **x 88% · y 26%** | Next fog. Clears only after the near woods. Then Watch Tower 2. |
| **Quest flag** | Gate, bottom path, **x 50% · y 88%** | Flag at the dirt-road exit. |

Dirt paths: castle doors down the middle to the gate; a fork left to Farm; a fork right to Hut (and on to the Workshop slot). Sky band fills roughly the top **18%** behind the castle. Meadow fills the rest. Every target is **≥ 48pt**.

### What a tap does

One tap. If a sheet opens, it is a **bottom sheet** with one kid sentence, one primary button, and a big Close. Tap empty grass does nothing.

| Target | Ready / state | Tap does |
|--------|---------------|----------|
| **Castle** | Always | Opens **upgrade sheet**: name, level, “Make the castle bigger,” cost, Upgrade. Does **not** collect. |
| **Farm** | Sparkling | Collects **food**. Floating `+N` rises off the barn. HUD food ticks up. Sparkle clears until the short wait is over. |
| **Farm** | Not sparkling | Opens **farm sheet**: “Food is growing.” Upgrade if they want; no collect. Soft “wait a bit” if they mash. |
| **Forest Hut** | Sparkling | Collects **wood**. Floating `+N` off the hut. Same wait rules as Farm (each building has its own sparkle). |
| **Forest Hut** | Not sparkling | Opens **hut sheet**: “Wood is stacking.” Upgrade or wait. |
| **Workshop slot** | Dashed (Castle &lt; 2) | Opens a **locked sheet**: “Need a bigger castle first.” No build. |
| **Workshop slot** | Empty, Castle 2+ | Opens **build sheet**: “Build a Workshop.” One Build button. |
| **Workshop slot** | Built | Opens **upgrade sheet** (cheaper builds). Does **not** sparkle or collect. |
| **Pip** | Always on field | Opens **friend sheet**: Pip the Knight (human). Already in the party — no recruit button. |
| **Mira** | On field only if recruited | Friend sheet (wood elf ranger). Recruit still lives on the Friends tab this sprint. |
| **Blink** | On field only if recruited | Friend sheet (fairy wizard). |
| **Nana** | On field only if recruited | Friend sheet (high elf cleric). |
| **Near woods** | Fogged (lookout 0) | Opens **woods sheet**: “These woods hide the next watch tower.” Spend wood → **Clear the woods**. Fog lifts; Watch Tower 1 stands in the clearing. |
| **Deeper woods** | Fogged, near woods not cleared | Locked sheet: “Clear the nearer woods first.” No skip. |
| **Deeper woods** | Fogged, lookout 1 | Woods sheet for the next tower. Clear → Watch Tower 2. |
| **Watch Tower** | After a clear | Flavor sheet: “The watch tower looks over the trees.” No combat, no waves. |
| **Quest flag** | Always | Opens **quest sheet** for the next undone, unlocked quest (name, blurb, power need, Go Adventure). Done quests are not a pile on the grass. |

Collect is **per building**, not one global “Collect Supplies” button. Keep the existing short wait (~4s) so a 30–90s session is a few sparkle-taps, not a slot machine.

### First-run (20 seconds, mixed ages)

No speech dump, no toddler voiceover. After they give a name, they **land on the field**.

1. **0–5s** — Sky, grass, a real keep. This is a place, not a list.  
2. **5–10s** — Pip the Knight is on the lawn. You have a party of one.  
3. **10–20s** — Farm is sparkling. They poke it. `+food` floats. The HUD ticks.

That is the tutorial. Older kids will tap the gate flag or the misty woods next; younger kids can stay on sparkles. If they tap Pip first, the friend sheet is a hello, not a fail. Clearing woods is optional in the first minute — start bags already have enough wood for the first tower. Farm sparkles on landing (`lastCollectAt` starts at 0); the 4s wait begins after the first collect.

### First level (playable slice)

**Name:** Dragonhold Wakes. **Length:** about 90 seconds. **Win:** the baker quest is done and a watch tower stands in the near woods.

| Beat | What the player does | Passes if |
|------|----------------------|-----------|
| 1 Title | Type a ruler name, Start Playing | Lands on the field, not a dashboard |
| 2 Keep | Look | Castle, farm, hut, Pip, two mist patches, gate flag |
| 3 Collect | Tap a sparkling Farm or Hut | HUD ticks; `+food` and `+wood` both float |
| 4 Hello | Tap Pip | Friend sheet, no recruit button |
| 5 Fog | Tap deeper woods first | Locked: clear the nearer woods first |
| 6 Tower | Tap near woods → Clear the woods (18 wood) | Fog lifts; Watch Tower 1 on the grass |
| 7 Gate | Tap the flag → Help the Baker → Go Adventure | +2 stars. Pip’s 12 power is enough |

**Level 1 does not include** Mira, Castle 2, Workshop, Garden Trolls (needs 18 power), or the second watch tower. Those are the next-session hook: tap the flag again and the trolls ask for more friends.

Start bags: 40 food · 30 wood · 0 stars. Baker costs 5 food. First tower costs 18 wood. Both fit the opening bag.

### The story: 50 maps, of which 1 to 10 are built

The outline of all 50 maps is the Claude Doc "Dragonhold: 50-map story line". `src/data/campaign.ts` holds the maps that are built, in play order: their story text, goals, woods and places. A **level** is one map.

Every map is a new land with an empty town to build (Daniel picked "New town every level" on 2026-12-27). The heroes, their levels and skills, the stars, the finished quests and everything gathered (wood, gold, food) come along; buildings, walls and towers do not. Each land has its own woods (`forestOf` in `src/game/forest.ts`), hidden gold and, on some maps, a **spot**: a place with its own goal. Map 1 keeps the woods that older saves were played in.

| n | name | win |
|---|------|-----|
| 1 | Dragonhold Wakes | Four towers + Help the Baker |
| 2 | Ranger at the Gate | 2 towers + bakery + 2 raids shooed + side quest: Free Mira |
| 3 | Trolls in the Patch | 3 towers + cottages + spot: shoo the garden trolls, fence the patch + side quest: Save the Scarecrow |
| 4 | Stones Go Higher | Hut 2 + stone wall + side quest: Free the Dragon Stone |
| 5 | Shop on the Path | Four towers + workshop |
| 6 | Whiskers in the Weeds | Four towers + stable + spot: find Whiskers, carry the kitten home |
| 7 | Fairy on the Lawn | Four towers + fountain + Blink joins + the hidden gold is found |
| 8 | Watch in the Pines | Four towers + archery range + spot: chop the ringed pines, build the far tower |
| 9 | Higher Halls | Hut 3 + 5 raids shooed, the last led by Thump |
| 10 | Ogre on the Path | Four towers + inn + spot: cook breakfast for Bumble |

- Goals are read from the win rules by `levelGoals` in `src/game/progress.ts`. A new kind of rule needs a case there.
- The save keeps `levelsSeen` (maps won and left behind) and, for the map being played, `raidsShooed`, `spotStage`, `spotFund`, the chopped trees and the trolls. The map's own part starts over in `freshMap` when its story card is closed.
- A save from before the story maps goes to the first map with something left to do (`mapsWonByOldSave`).
- Friends, quests, the workshop and hut levels wait for their map (`fromMap`, `HUT_FROM`), so nobody finishes a map before reaching it. After map 10 the camp stays open to play in, and Nana can join.
- The goal's trees can be chopped with a full back, or a player with a full back would be stuck.

### Ending scenes: the dragon stone of map 4

A map can end on a scene that is watched on the field itself, before its story card. Map 4 is the first and the test; Daniel said "Yes, build it" on 2026-12-23 after a storyboard. The other maps still end on the card alone.

- **What happens**, in about 22 seconds: the ground shakes and the dragon stone comes up, a boulder on two worn steps with the keeper's sword standing in it. The view goes close, the sword trembles and slides up out of the stone, and with a flash and horns the dragon's head and DRAGONHOLD light up. The sword hangs in a shaft of light, then flies to the hero who stands beside the stone, and they keep it. Then the view comes back with the game's name over the camp, and ends at dusk on the broken lantern at the gate, which is what map 5 is about. A tap anywhere skips it. The story card follows. Daniel asked on 2026-12-27 for it to feel "epic like the pulling of excalibur from the stone"; that the sword rises by itself for the hero is Claude's choice. Since Daniel's "lets allow the character to wield the sword" of the same day, the hero keeps it: see "The Keeper's Sword" below.
- **The Keeper's Sword** (`src/game/sword.ts`, `KeeperSword.tsx`): when the scene ends the save gets `hasSword`, and the stone stands empty. The hero being played holds the sword in their hand by its hilt, point up, whoever that is; a save that has already left map 4 has it too. For Pip it takes the place of his small sword. The others put it away for their own bow, wand or kind heart while they fight, and swing it for Dragonfire (`swordOut`). It is painted into second sheets, `<name>-sword.webp`, by `scripts/animate-characters.py --sword`. `SWORD_POWER` says what it gives, and is one word to change:
  - `dragonfire` (now): a 🔥 button above the big one. A press hits every enemy within 13% of the world with four of the hero's hits, and what it beats drops double gold. It needs 20 seconds to come back, and is not spent when nobody is near.
  - `carry`: the pack holds twice as much, and there is no button. This was Daniel's first idea ("double the wood or gold"); Dragonfire is Claude's suggestion after Daniel asked for a second thought, as the version to try.
- **Old Quill** says three lines, in his voice and as words on the screen (`src/data/sceneLines.json`, recorded by `scripts/build-quill-voice.py`). The 🔊 button in the scene is the same switch as in the quest games.
- **Afterwards** the party moves on, and the stone stays behind on map 4. In a browser, `/home?scene=stone` plays it on any started save.
- **Where things are**: `src/game/scenes.ts` has which map ends on which scene, where the stone stands and the time of each beat. `src/components/StoneScene.tsx` has one clock that the field's camera, the stone and the cover (bars, words, name, skip) all read, so they can't drift apart. `KeepField` holds still and hides its buttons, squares and name tags while `scene` is set in the store.
- **The save** keeps nothing of it: `scene` and `sceneSeenAt` start empty on every load, so a scene whose card was not closed plays again.
- **The pictures** (`assets/game/story/stone-*.webp`, `sword*.webp`, `dragon-stone.webp`) are made by `scripts/build-dragon-stone.py` from the same kit of parts as the buildings, so the stone looks like it belongs in the camp. The two earlier stones, a flat slab and a photo-like carved one, both read as "amateur" to Daniel next to the buildings. The scene's three sounds (rumble, ring of steel, horns) are worked out by `scripts/build-scene-sounds.py`.
- A browser on an iPhone only lets a sound start by itself after a tap has started one. Every touch asks for it until one is accepted (`src/audio/webAudio.ts`; a drag on the joystick is not). If none has been when the scene should start, as after opening it by its link, the scene waits behind a "Watch the scene" button. With the voice off it doesn't wait.
- **Music and sounds** are two switches, on the card behind the 🔊 at the top of every tab. Music is the camp's tune. Sounds are everything else, Old Quill's voice too. Neither may stop the music the player has on in another app: in a browser everything goes through one Web Audio context and never an `<audio>` element, because an iPhone treats an element as a music player and stops the other app. The installed app asks for `mixWithOthers`. Both also keep quiet when the phone is on silent.

### A new land and town on every map

Daniel asked for this on 2026-12-27: "each map and town layout is identical", and picked a new town every level from a storyboard. Names, shapes and looks are first choices.

- `src/data/lands.json` holds the ten lands: the wall, the gate, every plot and its square, Old Quill, the friends, the roads, water, rocks, the colours and the kinds of trees. `landOf` and `townOf` in `src/game/town.ts` read it, and `scripts/build-ground.py --land N` paints the ground from the same file, so both always agree. After a change to a land, draw its ground again. Tests check that nothing in a town overlaps.
- The lands: 1 the clearing, 2 river bend, 3 farmland, 4 quarry hill, 5 the crossroads, 6 lakeside, 7 fairy glade, 8 high ridge, 9 frozen lake, 10 the mountain road.
- A town has plots for some of the buildings, not all (`onMap`). The one a map brings (`fromMap` in `src/data/catalog.ts`) is there and is a goal of that map.
- Lakes and boulders are walked round by heroes and raiders (`src/game/terrain.ts`). Brooks are shallow and the frozen lake holds.
- A new land starts with the hut and the Storage Hall, a few supplies (`supplies` in `src/store/kidsStore.ts`) on top of what the party takes along, and raids that wait 40 seconds longer. Building is 5% cheaper for each map won, up to 40%, so the later towns go up faster.
- Daniel, 2026-12-28: "carry over any collected wood. Treasure and gold etc". The Storage Hall comes along whole (`takenAlong`), with what lay in half-paid squares and on the grass, and the backpack stays packed. The level card says how much. Spent wood and gold stay behind with the town.
- Saves: a map being played goes on with the town it has, on the new layout. Buildings without a plot there stay in the save and out of sight, and the next map starts empty.
- Once the wall takes in the gold mine, the camp opens up: buildings, walls, trees, heroes and monsters are drawn at 78% (`OPEN_SCALE`, `drawScale` in `src/game/town.ts`) on the same land, so there is more ground between them. Places, walking, reach, archer range and raids stay as they were. Names keep their size on the screen, and a square takes taps on at least 52 px. Daniel picked this on 2026-12-23 over only spreading out or only panning out.

| map | new | per level (up to 3) |
|-----|-----|---------------------|
| 2 | Bakery | 5 more food from the farm |
| 3 | Cottages | 1 coin from the farm |
| 4 | Stonecutter | each piece of wood mends 5 more health |
| 5 | Workshop | builds cost less |
| 6 | Stable | heroes walk 8% faster |
| 7 | Fairy Fountain | 25% more XP |
| 8 | Archery Range | towers shoot 0.75% of the world farther |
| 9 | Mill (hut 3) | 3 more food from the farm |
| 10 | Inn | 3 more food and 1 coin from the farm |

- Trees other than pines are drawn by `scripts/build-trees.py`, and the coloured pines by `scripts/build-seasons.py`.
- When all a map still needs is a quest or a friend, the strip and the gold arrow lead there (`errandOf` in `src/game/quests.ts`) and not to the next building.

### Not on the field this sprint

- Home’s current dashboard: hero title, power/goals line, **Collect Supplies** button, **Star Goals** checklist, “Last:” hint.  
- Pinch-zoom, pan, drag-to-walk, twin-stick, minimap.  
- Enemies, walls, waves, a tower-defense manager, grim night, combat VFX.  
- Unrecruited Mira / Blink / Nana wandering the grass (Friends tab until they join).  
- Extra buildings beyond Watch Tower, empty hero pads, a second flag.  
- Twin-stick, pinch-zoom, PvP world map, troop marches. Kid fog is regional mist on **this** keep, lifted by walking to it and clearing.  
- Energy, ads, IAP, speed-ups, hour-long upgrade timers.  
- Chat, other players, alliances.  
- Live Ops badges, ASO popups, cloud accounts.

| Steal | Soften | Refuse |
|-------|--------|--------|
| Isometric keep field | Gentle quests, not slaughter | PvP / alliances / chat |
| Tappable buildings + empty slots | Heroes are friends | IAP / energy / loot boxes |
| Characters on the map | Shoo trolls and ogres | Hours-long timers |
| Top resource HUD | Short kid copy | New engine / cloud accounts |  

## Tech constraints

Stack stays **Expo SDK 57** + React Native 0.86 + Expo Router + Zustand + AsyncStorage. Docs: https://docs.expo.dev/versions/v57.0.0/. Mid-range Android, iOS, and web (`w`) must still start. New Architecture is already on (`newArchEnabled: true`) — do not add native modules this sprint.

### Render approach — `react-native` `Image`, not `expo-image`

Use RN `Image` with bundled `require()` for `assets/game/*.png`.

`expo-image` exists in the [v57 Image docs](https://docs.expo.dev/versions/v57.0.0/sdk/image/) for **remote** load, disk/memory cache, BlurHash, and source transitions. It is **not** in `package.json` today and needs `npx expo install expo-image` plus a native rebuild. A static local map plus a handful of sprites does not need that. Do not add it.

Field recipe:

1. `View` (flex, under `TopBar`, above the tab bar) as the field box.
2. One `Image` (`field.png`) with `StyleSheet.absoluteFill` and **`resizeMode: 'contain'`** so Designer’s percent positions stay on the painted buildings. Letterbox with meadow (`#6FBF73` / `#B8E0A8`). Do **not** `cover`-crop — percents will drift.
3. Absolutely positioned `Pressable` nodes (`left` / `top` as `%` of that same box, `transform: [{ translateX: -half }, { translateY: -half }]` so the `%` is the center).
4. **One** bottom sheet: local `useState` + RN `Modal` or an absolute panel. No `@gorhom/bottom-sheet`, no Expo UI.
5. Floating `+N` is a short-lived `Text`, not particles.

No `ScrollView` on the field. No pan, pinch, or drag.

### Node hit-target sizes

Kids skill and the field spec: **≥ 48pt**. Existing `BigButton` is 52.

| Node | Min hit box | Notes |
|------|-------------|--------|
| Castle, Farm, Hut, Workshop | **56×56** (prefer 64×64) | Larger than the sprite if the art is small |
| Pip, Mira, Blink, Nana | **48×48** | Invisible slop is fine |
| Quest flag | **48×48** | Emoji/`Text` is OK if Art does not ship a PNG |
| Sheet primary + Close | **52** min height | Match `BigButton` |

If hit boxes overlap, the **building** wins over a hero. Tap empty grass: no-op.

### Asset budget

**Cap: 12 local game PNGs** in `assets/game/`. Sprint 1 files: `field`, 4 heroes, `lookout` (shared by both watch towers). Fog is a View overlay, not a PNG. Flag stays emoji. No per-level building variants, no atlas, no Lottie, no remote URLs.

- `field.png`: 3:4, **≤ ~1.5 MB**
- Sprites: **≤ ~200 KB** each
- One resolution per file (no 1x/2x/3x triples)
- HUD stays emoji/`TopBar` text — no extra icon PNGs

### Save compatibility — `little-keep-save-v1`

`kidsStore` persist name stays `'little-keep-save-v1'`. No `version`, no `migrate`, no new persist key. `lookout` is a new key on the existing `buildingLevels` record (0–2). Persist `merge` fills it with `0` on old saves. No other new `KidsState` fields.

Wire the field to the **existing** API only:

- `collect()` — Farm **and** Hut sparkles share **one** `lastCollectAt` (4s). Do not add `collectFarm` / `collectHut`. Both nodes sparkle together; one tap runs the current collect (food **and** wood). Show both `+food` / `+wood` floats. Per-building collect is a later store change, not this sprint.
- `upgrade(id)` — Castle / Farm / Hut / Workshop sheets. Workshop 0→1 **is** “build.” Lookout 0→1 and 1→2 **are** “clear the woods.”
- `recruit` / `doQuest` — Friends and Quests tabs still own those buttons; field hero taps are friend sheets; flag filters `QUESTS` and calls `doQuest(id)`.
- Sheet open + selected node = **React state only**. Never persist them.

Do not rename `BuildingId` / `HeroId` / `QuestId` / `Resources`.

### Gameplay Coder must not add this sprint

- Tile / hex / isometric engine, Skia canvas world, SVG-as-the-map
- Unity, Godot, or any engine rewrite
- `expo-image`, Expo UI, analytics, auth, chat, cloud accounts
- Pinch-zoom, map pan, drag-to-walk, twin-stick
- Particle soup or looping Reanimated field effects
- A second sheet or stacked modals
- New Zustand actions or a save migration
- Per-level art swaps
- Replacing Build / Friends / Quests tabs (they stay list backups)
- Economy / cooldown edits (Systems owns numbers)
- Gesture-handler on the field beyond `Pressable` tap

Home becomes the field. Do not invent a second economy.

## Home screen space

**The player can always tell what to do.** Daniel asked for this on 2026-12-25. The strip on Home always shows one short line that says what to do now, and the gold arrow points to it (`nowOf` in `src/game/guide.ts`). In order: raiders, how to walk (a hand drags the joystick until the first step), a fallen tower or wall, the side quest, the map's place, the last quest or friend, then the next building. When something is missing, it leads to where that comes from: a tree, the gold mine, the farm, or the Store when the pack is full. Lines are at most 40 characters. What a map's goals ask for is suggested before anything else (`nextForGoals`). In a game, a "How to play" card with an aim and three or four pictures comes just before the start (`aim` and `steps` in `src/data/miniGames.ts`), and the ? button opens it again and pauses the games that run against time.

The map gets the room. The header is one row, and what to do now, the level goals and what to build next share one strip. It starts rolled up, and rolls up again when the hero walks (`GuideStrip`, saved as `goalsRolledUp`). Only recruited heroes have a portrait on the map, and the Camp button shows only away from the camp. Labels, squares and controls should not overlap on a phone 390 px wide or more.

## Raids and monsters

Daniel asked on 2026-12-23 for archers with a certain range, tougher trolls, and bigger and different monsters. Which monsters, numbers and maps are first choices, all in `src/game/monsters.ts` and `src/game/towers.ts`.

- **Archers** reach 8.75% of the world from a level 1 tower and 2% more with every tower level (10.75, 12.75, 14.75), plus 0.75 per archery range level (`towerRange`). Daniel asked on 2026-12-26 for the range to grow as archers upgrade; the numbers are a first choice. A level 1 tower leaves the middle of each wall uncovered, so heroes have to defend it until the towers grow. A blue ring shows the range: clearly beside a tower or with its sheet open, faintly for every tower during a raid. Better towers also hit harder (`arrowHit`).
- **Trolls** have 3 health on map 1 and 10 on map 10 (`trollHp`). At the usual hero level that is 3 hits early on and 5 later. Thump has 40.

| monster | from map | health | pace | bash | what it does |
|---------|----------|--------|------|------|--------------|
| Troll | 1 | 1x | 1x | 1 | takes wood |
| Goblin | 2 | half | 1.7x | 1 | comes in twos and takes coins |
| Kobold | 3 | 0.8x | 1.1x | 1 | digs under the camp wall; shoo it while it digs |
| Giant | 4 | 4x | 0.62x | 3 | twice as tall, breaks walls fast |
| Imp | 5 | half | 1.4x | 1 | flies over walls, water and rocks |
| Bog slime | 6 | 0.8x | 0.8x | 1 | splits into two small ones |
| Wisp | 7 | 0.6x | 1.1x | 1 | out of sight until a hero is near |
| Hobgoblin | 8 | 1.4x | 0.85x | 2 | arrows bounce off its shield |
| Frost wolf | 9 | half | 2.1x | 1 | fast, and comes in twos |
| Frost shaman | 10 | 1.1x | 0.75x | 1 | freezes a tower for 6 seconds |

- `raidParty` says who comes: a map's first group is trolls alone, later groups swap a troll for two goblins, and from map 4 the last group brings a giant (from map 7 the last two). Every third patrol after that has one too.
- Like the trolls they are shooed, never slain, and the cold is what drives them down from the mountain.
- Pictures: `scripts/build-monsters.py` draws the goblin and the giant with their movements, and `scripts/build-foes.py` the later ones. What they can do is in `src/game/tricks.ts`. Every map after the first brings one new kind, in place of a troll, so the raids are not bigger. A trolls-only save still loads: a foe without a `kind` is a troll.

## The gold mine by the camp

- The camp's mine (`mine` of a `Land`) lies outside the south gate, east or west of it, under three pines that sparkle. It has to be found again on every map.
- A dig there pays 3 coins, against 10 for the far mine, because it is so close to the Storage Hall. The hero's backpack still has to be emptied.
- Two **mine towers** can be built south of it (`posts` of a `Land`, 9 wood and 9 coins each). Each one shoots trolls and adds 2 coins to every dig. They are built once, and take the camp wall's material by themselves. Trolls don't attack them.
- Once **both mine towers and a camp wall** stand, the wall grows round the mine (`MINE_YARDS` and `openYards` in `src/game/town.ts`). It costs nothing more, and saves that already have both towers get it at once. A door in the south wall leads to it; the gate stays on the road. It has its own health and is mended on its own, so a hole there leaves the camp shut. Mine towers never count towards the wall's level. Finding the mine clears the ground for the towers, and the yard loses its pines and gets its own ground picture (`scripts/build-ground.py --yard`). Another mine needs one more line in `MINE_YARDS`.
- `src/game/walls.ts` says where the wall runs, how it looks when hurt or broken, and what the next wall takes (shown on Home). `src/data/wallArt.ts` holds one set of pictures for each wall rank.

### The four walls

Daniel chose these on 2026-12-23. The wall has the rank of the weakest corner tower, costs nothing, and keeps the powers of the walls before it. The numbers are worked out, not play tested.

| Wall | Towers | Health of a side | New power |
|---|---|---|---|
| Log palisade | wood, ranger | 46 | none |
| Knight's wall | stone, knight | 70 | a goblin's bash counts half |
| Ironthorn wall | ironthorn, rogue | 100 | thorns take 0.25 health off whoever bashes it, each time |
| Rune wall | moonstone, elf | 140 | when a side is bashed its runes flash, at most every 8 seconds, and daze everyone at that side for 2 seconds |

- Rules: `src/game/walls.ts`, health in `maxWallEdgeHp`. Below half health a side looks hurt, and at none only rubble is left.
- `wallHp` has the camp's four sides (north, west, east, south) and then one for each mine yard. Saves from before the new walls have four numbers and lower limits; `savedWallHp` keeps the same share of their health.
- Every wall has its own gate, at the camp and, smaller, at the door to a mine yard: log doors, oak doors with shields, an iron portcullis that sinks into the ground, and bars of rune light. Gates open when the hero comes near and stay shut on raiders (`gateOpen`). They share the health of the south side, so they crack and break with it, and raiders get in only once it is broken. The square of the Storage Hall lies beside the hall, inside the wall. Below the hall it would lie under the gate.
- Pictures: `scripts/build-walls.py`, about a minute and a half for all four; `--doors` draws only the gates. Towers: `scripts/build-art.py`, then `scripts/build-tower-anim.py`.
- The far mine changes place on every map, and is the one map 7 asks for (`farGoldFound`).
