# Sound of the big screen

Everything here was arranged or synthesized for this game. Instruments are rendered with the FluidR3 GM soundfont by Frank Wen (MIT license). The melodies are in the public domain. Sound plays on `/display` only.

- `countdown.mp3`: the last 10 seconds of every clock, one bar per second. "Carol of the Bells" (Mykola Leontovych, 1916).
- `time-up.mp3`: time runs out. The blast comes 0.44 s in, matching `--hit` in `src/styles/timeAlarm.css`.
- `sfx/`: sound effects, listed in `src/utils/sound.ts`.
  The voices in `sfx/stairs-*` and of the crowd in `sfx/bid`, `sold`, `gang-here` and `gangs-all-here` are cut, slowed down and mixed from [Teeworlds](https://github.com/teeworlds/teeworlds) (zlib license, altered here) and [Freedoom](https://github.com/freedoom/freedoom) (BSD license, altered here). Their notices are in `LICENSES.txt`.
- `music/`: loops, picked by `src/logic/bgmCues.ts`. `-calm` plays during rules and waiting, `-think` while a question is read, `-tense` while a clock runs, `-result` and `-show` after the answer. Tense loops are in G minor, like the countdown, and build up to its first bar. To replace one, keep its name and update its length in `src/utils/bgm.ts`.

| Music | Where | Melody |
| :--- | :--- | :--- |
| `lobby` | Opening | Greensleeves (traditional) |
| `guests` | Gangs sign in after the auction | I Saw Three Ships (traditional) in a minor key |
| `mansion` | In front of the castle | O Come, O Come, Emmanuel (traditional) |
| `doors1`–`doors3` | Game 1 | God Rest Ye Merry, Gentlemen (traditional) |
| `cinema1`–`cinema3` | Game 2 | Original |
| `toys` | Game 3 | Dance of the Sugar Plum Fairy (Tchaikovsky, 1892) |
| `gallows` | Game 4 questions | Dies irae (medieval chant) |
| `dice`, `wine`, `split` | Game 4 minigames | Original |
| `ladder` | Game 4 minigame | Jingle Bells in a minor key (Pierpont, 1857) |
| `dare` | Game 4 minigame | Habanera from Carmen (Bizet, 1875) |
| `stairs`, `stairs-close` | The stairs | In the Hall of the Mountain King (Grieg, 1875) |
| `stairs-run`, `stairs-hunt` | The stairs after an answer: gangs run, then Krampus | Carol of the Bells (Leontovych, 1916) |
| `money` | Money page | Jingle Bells (Pierpont, 1857) |
| `finale` | Champion | Joy to the World (Mason, 1848) |
| `map` | Castle map | Good King Wenceslas (traditional) in a minor key |
| `break` | Breaks | Silent Night (Gruber, 1818) |
| `elf`, `elf-draw` | Elves | Deck the Halls (traditional) |
| `auction` | Elf auction | We Wish You a Merry Christmas (traditional) in a minor key |
| `slots` | Event reel in 2.2 | Galop infernal, the can-can (Offenbach, 1858) |
| `podium` | Before the champion | Dies irae |

Every other track uses the melody of its room.
