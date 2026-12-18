# Test tools

Scripts to test the port. **They are not needed to play**: the game is only
`Doom.htm` and `Doom.js`. They need [Node.js](https://nodejs.org/) (18 or
newer). The test browser is Google Chrome, and the reference engine needs a
C compiler (`cc`, `make` and `patch`).

`node_modules/` already has `acorn`, the JavaScript parser used by
`check.js` and `browser.js`. If it is missing, install it with
`npm install` inside `tools/`.

The results (screenshots, WAV files) go to `tools/out/`.

| Script             | What it is for                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `check.js`         | Checks that `Doom.js` is ES5, that there are no duplicate globals or undeclared names, and that the code that runs while the file loads only uses what the sections before it define. It also rejects what the standard library added after ES5 (`Math.imul`, `Object.assign`, `.fill`, `.includes`, the `.then` of a Promise outside `I_WhenDone`...), even inside code kept in strings and in the script of `Doom.htm`, and the APIs that store data in the browser (`localStorage`, `sessionStorage`, IndexedDB, cookies): the port must remember nothing. It checks that `Doom.js` is `"use strict";` and its function, nothing else. Each problem is reported with its section and line of `Doom.js`. With `--load` it also runs `Doom.js`, and then runs it as it is, which must give the page its five functions (`embedDoom`, `requestEmulatorFullscreenDoom`, `downloadSavegameDoom`, `uploadSavegameDoom`, `toggleSoundDoom`) and nothing else.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `headless.js`      | Runs the game in Node, without a browser, with an exact clock (one tic per frame) and with the ES5 library only: before loading `Doom.js` it deletes everything later (`Map`, `Promise`, `Math.imul`, the newer typed array methods...), so if the game used any of it, it would fail as in an ES5 engine. It takes PNG screenshots, sends keys, runs code in the game and writes the per-tic trace. With `--hz N` it simulates an N Hz monitor (240, for example) and reports tics and drawn frames per second at the end.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `browser.js`       | Opens `Doom.htm` from `file://` (or the address given with `--url`) in headless Chrome, picks the IWAD in the file input of the page (`#wadfile-input`; the page then calls `embedDoom`; a step `{"files": false}` keeps it from picking one), presses keys (also with Ctrl, Cmd, Alt or Shift held: `"Control+f"`), takes screenshots and shows the console errors. By default it opens a copy of the page (in `out/browser/page`) whose `Doom.js` has its names as globals (see `doomsource.js`), so that the steps can read and change the game (`gametic`, `players`...); for that copy it also checks that no global clashes with a property of `window` (a name that every new window has, like `open`, or one the page could not set) or with a name of the page's own script. With `--wrapped` it opens the page of the project as it is, and prints the names that `Doom.js` gives the page (only its five functions), apart from those of the page's own script. The game's downloads (the saved games) go to `tools/out/downloads`, and when the game opens the file chooser, it gives it the file of the `nextFile` step (or closes it without a file). With `--es5` it deletes from the page everything later than ES5 before `Doom.js` loads, to play as in a browser that only has ES5. The page gives the game no command line options; for the tests, `--args "-warp 2"` puts them in `myargv` of the copy (not with `--wrapped`). |
| `savegame.js`      | Checks the save game format: plays a demo, saves at some tics, and reads every field of the file at the offset the C struct has in linuxdoom compiled for a 32-bit PC, comparing it with the game. Then it loads the save and saves again: the bytes must be the same.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `doomsource.js`    | Reads `Doom.js` for the other tools. Its code is inside one function, so that a page only gets its five functions (`embedDoom`, `requestEmulatorFullscreenDoom`, `downloadSavegameDoom`, `uploadSavegameDoom`, `toggleSoundDoom`); this blanks the two lines of that function, so that the names inside are globals for the tools (the line numbers do not change). It also gives the code of the page's own script (the inline `<script>` of `Doom.htm`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `es5only.js`       | The list of what ES5 has. `headless.js` and `browser.js --es5` use it to delete everything else.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `demotest.js`      | Plays every demo of an IWAD with the original C engine and with the port, and compares the trace of each tic.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `cmptrace.js`      | Compares two traces and shows the first tic that differs.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `render-stress.js` | Draws each map from hundreds of positions and angles, in high and low detail, looking for renderer errors.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `render-music.js`  | Turns a music lump of the WAD into a WAV file with the OPL2 emulator, to listen to it without a browser.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `refdoom/`         | The reference engine: linuxdoom-1.10 without video, sound or network, writing a per-tic trace.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `steps/`           | Example step lists for `browser.js`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

Each script explains its options in the comments at its top.

## Quick use

From the project folder:

```
node tools/check.js --load
node tools/headless.js --wad doom1.wad --every 350 -- -timedemo demo1
node tools/browser.js --wad doom1.wad
node tools/browser.js --wrapped --wad doom1.wad
node tools/browser.js --wad doom2.wad --args "-warp 2" --steps tools/steps/doom2-automap.json
node tools/browser.js --wad doom1.wad --steps tools/steps/save-load-quit.json
node tools/savegame.js --wad doom1.wad --demo demo1 --specials
node tools/browser.js --es5 --wad doom1.wad --steps tools/steps/music.json
node tools/browser.js --wad doom1.wad --steps tools/steps/focus.json
node tools/browser.js --wrapped --wad doom1.wad --steps tools/steps/fullscreen.json
node tools/browser.js --wad doom1.wad --steps tools/steps/page-keys.json
node tools/browser.js --url "http://127.0.0.1:8001/Doom.htm?demo" --wad doom1.wad --steps tools/steps/demo-button.json
node tools/browser.js --wad doom1.wad --args "-playdemo demo1" --steps tools/steps/refresh-rate.json
node tools/headless.js --wad doom1.wad --hz 240 --frames 4800 --quiet -- -playdemo demo1
node tools/render-stress.js doom1.wad shareware "[[1,1],[1,2]]"
node tools/render-music.js doom1.wad D_E1M1 30 tools/out/e1m1.wav
```

### Speed on high refresh rate monitors

The game must run at 35 tics per second and draw at most 35 frames per
second on any monitor. There are two tests:

- `headless.js --hz N` simulates an N Hz monitor, without a browser and
  with an exact clock, and reports tics and drawn frames per second at the
  end. The per-tic trace (`--dtrace`) must be the same with any `--hz`.
- `steps/refresh-rate.json` replaces, in Chrome, `requestAnimationFrame`
  with a 120, 144 and 240 Hz clock and measures loop frames, drawn frames
  and tics per second. They must always give 35 drawn frames and 35 tics
  per second. (With a timer, Chrome does not go past about 200 loop frames
  per second; that is enough for the test.)

### Music

`steps/music.json` clicks (so that the browser lets the audio play) and
measures the music on the title screen and when a game starts (wipe,
level load, E1M1 music): how many blocks are scheduled per second (about
6), how many times the music ran out of scheduled samples and had to start
again (must be 0), the smallest margin scheduled ahead (about 100 ms) and
the output level. With `--es5` it measures the same without anything later
than ES5. The steps do not use `Promise`, so that they work with `--es5`.

### Pause on focus loss

`steps/focus.json` enters a level, walks, and simulates the window losing
the focus (`blur`) and getting it back (`focus`). While it does not have
the focus, no tic must run and the audio must be suspended; when it comes
back, the game goes on at 35 tics per second without running the missed
tics at once, and the key that was held down is released.

### The play button of the demo

`steps/demo-button.json` checks the button that plays `DEMO.wad` (the
page shows it with `?demo` in its address). Serve the project from its folder with
`python3 -m http.server 8001 --bind 127.0.0.1` and run it with
`--url "http://127.0.0.1:8001/Doom.htm?demo"` (the `--wad` it still needs
is not chosen: the step `{"files": false}`). The play button must show
and the file button not; after a click on it, the page must read
`DEMO.wad` and start the game (one canvas in `#game`, the button and the
spinner hidden: the spinner goes when `embedDoom` calls the `cbStarted`
of the page, at the first picture of the game), and a new game must
start. From `file://` the browser refuses to read `DEMO.wad` (an error in
the console), so this test only works with a web server.

### The keys of the page

`steps/page-keys.json` presses the keys that `Doom.htm` gives to the
functions of `Doom.js`: Ctrl+1 (`downloadSavegameDoom`, the quicksave
key F6), Ctrl+2 (`uploadSavegameDoom`, F9) and Ctrl+3
(`toggleSoundDoom`). On the title screen (where the Ctrl opens the menu,
as any key during the demos), Ctrl+1 must play "oof" and download
nothing. In a game it must download `Doom.dsg` with the sound of the
quicksave (`swtchx`). The keys also reach the game: the Ctrl key held
down may fire one shot, and the `1` may choose the fist (it prints the
weapon and the bullets; the short presses of the test can fall between
two tics). Ctrl+2, with
`Doom.dsg` given to the chooser, must bring the player back where the
game was saved. Ctrl+3 must set the gain of the output to 0 and then back
to 1, with the volumes of the menu as they were and the music still
scheduled. With the menu open, Ctrl+1 must still save. At the end it ends
the game (F7, y) and loads `Doom.dsg` with Ctrl+2 from the title screen:
the game must be back where it was saved, with the menu closed.

### Full screen

`steps/fullscreen.json` runs on the page as it is (`--wrapped`): it
watches `requestFullscreen` and presses Ctrl+F before the game, then F
alone, Ctrl+F and Cmd+F (`"press": "Control+f"`, `"Meta+f"`) in the game,
and calls `requestEmulatorFullscreenDoom()` with no key pressed for 6 s.
Ctrl+F and Cmd+F must ask for the element `game` and keep the browser
from doing its own Ctrl+F (prevented); F alone, Ctrl+F before the game
and the call without a gesture must ask for nothing. It also prints
whether each key reached the game (the F does). Headless Chrome always refuses
full screen, so the page never really goes to the whole screen: the test
only shows that it is asked for, and that the refusal leaves the console
clean. (Chrome counts a key press as a gesture for about 5 s, hence the
wait.)

### Saved games

`steps/save-load-quit.json` starts a game and saves it with SAVE GAME in
the menu: `Doom.dsg` must be downloaded (`downloaded` step). Then the
player walks and loads the game with LOAD GAME, with F3 and with F9,
giving `Doom.dsg` to the file chooser (`nextFile` step): the player must
be back at the same spot, and F9 must play the sound of the C quickload
confirmation (`swtchx`). It also gives a file that is not a saved game (the
message must show) and closes the chooser without a file (the menu stays
open). At the end it quits the game: half a second after the "y", the game
must be waiting with the quit sound playing (as the C code sleeps 1.5 s
before it exits), and no tic must run; then "Thanks for playing." shows.
Then it reloads the page and checks that nothing was kept. Chrome does not
show the real chooser: `browser.js` intercepts it and answers for the user.

`savegame.js` checks the bytes of the file. They must be laid out as
linuxdoom writes them on a 32-bit PC, so that its save games load in the
port and the other way round (the fields that C never sets for some kinds
of thinkers are 0 in the port's files). The tool knows the offset of every field of the C structs
(`player_t`, `mobj_t`, `ceiling_t`...), as clang gives them for linuxdoom
compiled for i386 (the top of the script says how they were obtained). It
plays a demo, saves at the given tics and compares every field of the file
with the game, the padding and the pointers (0) included. `--specials`
starts moving floors and ceilings first (one in stasis), so that every kind
of thinker is in the file. Then it loads the last save and saves again: the
bytes must be the same, except `floorz` and `ceilingz` of some things, which
the C code also recomputes on load. Run it with several IWADs and demos;
demos of Freedoom reach levels whose save games are larger than the
180,224 bytes of the C buffer.

## Sync test against the original

The most important test: if the game logic is the same as the C code's,
demos recorded with the original DOOM play exactly the same. To check it,
the C engine and the port write down on every tic the position, angle,
momentum and health of the player, the index of the random number
generator and a checksum of every object of the level. The two traces must
be identical.

1. Build the reference engine (once). It needs the original source code
   (repository `id-Software/DOOM`). It is copied to `tools/refdoom/build/`
   and `refdoom.patch` is applied there. The original folder is not
   modified.

   ```
   sh tools/refdoom/build.sh /path/to/DOOM/linuxdoom-1.10
   ```

2. Compare the demos of an IWAD:

   ```
   node tools/demotest.js --wad doom1.wad
   node tools/demotest.js --wad freedoom2.wad --render
   ```

   `--render` also runs the port's renderer (it is slower, and the result
   must not change). `--keep folder` keeps the traces.

Current result: the 3 demos of DOOM 1.9 shareware and the 8 of Freedoom
0.13.0 (1 and 2) match on every tic (49,893 tics).

### What `refdoom.patch` changes

- `i_video.c`, `i_sound.c` and `i_net.c` are replaced with empty versions
  (no window, no sound, single player).
- `trace.c` (new) writes the trace when the environment variable
  `DOOMTRACE` is set. It is called after each `G_Ticker()`.
- Demos of version 109 (1.9) are accepted besides 110, as in the port.
- Fixes so that the 32-bit code works on a 64-bit machine (pointers stored
  in `int`, sizes computed with `* 4`) and two memory errors of the
  original found by AddressSanitizer (a `malloc` one byte short in
  `d_main.c` and `sprnames` without a `NULL` at the end). None of them
  changes the game logic.

### Things to keep in mind

- `-timedemo demoN` always ends with `Error: timed N gametics...`; that is
  the normal end of the test.
- linuxdoom-1.10 bounces the Lost Soul off the floor and the ceiling in
  DOOM 2 too, which `doom2.exe` 1.9 does not do. The port copies linuxdoom,
  so a DOOM 2 demo with Lost Souls may not match the DOS executable even
  if it matches `refdoom`.
