# Sound of the big screen

Everything here was arranged or synthesized for this game. Instruments are rendered with the FluidR3 GM soundfont by Frank Wen (MIT license). The melodies are in the public domain. Sound plays on `/display` only.

- `countdown.mp3`: the last 10 seconds of every clock, one bar per second. "Carol of the Bells" (Mykola Leontovych, 1916).
- `time-up.mp3`: time runs out. The blast comes 0.44 s in, matching `--hit` in `src/styles/timeAlarm.css`.
- `sfx/`: sound effects, listed in `src/utils/sound.ts`.
- `music/`: loops, picked by `src/logic/bgmCues.ts`. `-calm` plays during rules, waiting and answers, `-tense` while a clock runs. Tense loops are in G minor, like the countdown, and build up to its first bar. To replace one, keep its name and update its length in `src/utils/bgm.ts`.

| Music | Where | Melody |
| :--- | :--- | :--- |
| `lobby` | Opening, breaks | Greensleeves (traditional) |
| `doors1`–`doors3` | Game 1 | God Rest Ye Merry, Gentlemen (traditional) |
| `cinema1`–`cinema3` | Game 2 | Original |
| `toys` | Game 3 | Dance of the Sugar Plum Fairy (Tchaikovsky, 1892) |
| `gallows` | Game 4 questions | Dies irae (medieval chant) |
| `dice`, `wine`, `split` | Game 4 minigames | Original |
| `ladder` | Game 4 minigame | Jingle Bells in a minor key (Pierpont, 1857) |
| `dare` | Game 4 minigame | Habanera from Carmen (Bizet, 1875) |
| `stairs`, `stairs-close` | The stairs | In the Hall of the Mountain King (Grieg, 1875) |
| `money` | Money page, auction | Jingle Bells (Pierpont, 1857) |
| `finale` | Champion | Joy to the World (Mason, 1848) |
