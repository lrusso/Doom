# doomjs — linuxdoom-1.10 in JavaScript (ES5)

A port to plain ES5 JavaScript of the DOOM source code that id Software
released under the GPL (`linuxdoom-1.10`, repository `id-Software/DOOM`).

* 100% frontend: `Doom.htm` is opened straight from the disk (`file://`),
  with no server, nothing to install and no internet connection.
* No build, no modules, no libraries: all the code is in `Doom.js`, with one
  section for each `.c` file of the original (with the same name), the same
  function and variable names, and the original comments. It can be read
  side by side with the C code.
* Single player (no network). Demos recorded with several players still
  play.

## Game data

This repository **does not include** the game data (graphics, sounds,
music, levels). It comes in an IWAD file that you must provide:

* `doom1.wad` (shareware), `doom.wad` / `doomu.wad` (registered / Ultimate),
  `doom2.wad`, `plutonia.wad`, `tnt.wad`, if you own the game, or
* **Freedoom** (`freedoom1.wad`, `freedoom2.wad`), a free replacement:
  <https://freedoom.github.io/>.

The name of the file does not matter: the game tells the shareware, full
and Ultimate DOOM and DOOM II apart by their levels. The old DOOM 1.1 IWAD
works too (the original program can not load it): its status bar is put
together from its two halves, and its skill menu has no Nightmare, as in
1.1 (`-skill 5` still gives it). Its own demos are not played, because
they were recorded in an older format.

When you open `Doom.htm`, pick the IWAD with the file chooser. The page
takes one file, the IWAD: PWADs (extra levels) can not be added. The file
is only read into memory: the port stores nothing in the browser, so you
pick it again every time you open the page. Nothing leaves your computer.

## Controls (those of the original)

| Action | Key |
|---|---|
| Move / turn | arrows |
| Fire | Ctrl (or left click) |
| Use / open | Space |
| Run | Shift |
| Strafe | Alt + arrows, or `,` and `.` |
| Weapons | 1 to 7 (8 is the chainsaw too) |
| Map | Tab |
| Menu | Esc |
| Help, save, load, volume... | F1, F2, F3, F4... |
| Pause | Pause |
| Full screen | Ctrl+F (Cmd+F on a Mac); Esc leaves it |

A click on the screen captures the mouse (the browser's Esc releases it).
Ctrl+F is not a key of the original: `Doom.htm` adds it (see "Putting the
game in a page"). Ctrl and F are still game keys: Ctrl+F also fires
during a level, and in the map it also switches the follow mode.
If you switch to another window or tab, the game pauses, with its sound,
and goes on from the same point when you come back.
The game starts with screen size 10: the view is as wide as the screen,
with the status bar below. The `-` and `=` keys make it smaller or larger
(11 is full screen, without the status bar).
What you change in the menu (volume, screen size, mouse sensitivity...)
lasts while the page is open: it is not saved. The keys are those of the
original. In the original they were changed by editing `default.cfg`; here
the page gives them to the game (see "Putting the game in a page" below):
to change them, change them in `Doom.htm`.

`Doom.htm` gives every game key by its place on the keyboard: the place it
has on a US keyboard. So the keys of the table work at those places on any
keyboard layout: the digits choose weapons on a French keyboard too, and
the key right of `0` makes the screen smaller even where it does not type
`-`. The other keys (the letters of the cheats, `y` and `n`, Enter...)
follow your keyboard layout, as in the original for Linux: a key counts as
what it types without Shift. The keypad keys are not game keys, as in the
original, whether Num Lock is on or not. The exceptions are the keypad
`-`, and the keypad `=` that some keyboards have (Mac keyboards with a
keypad): they change the screen size like `-` and `=`.

## Command line parameters

They go in the address of the page, after `?`:

```
Doom.htm?-warp 1 3 -skill 4
Doom.htm?-nomonsters -fast
Doom.htm?-playdemo demo2
Doom.htm?-timedemo demo1
Doom.htm?-record mydemo -warp 1 1
```

With DOOM II, `-warp` takes the map number alone: `Doom.htm?-warp 15`.

`-record NAME` records a demo; press `q` to end it. The game then stops
with the message "Demo NAME.lmp recorded", and the browser downloads the
file `NAME.lmp`. The page takes the IWAD alone, so such a file can not be
played back here; `-playdemo` and `-timedemo` play the demos of the IWAD
(`demo1`, `demo2`...).

The game runs at 35 tics per second, like the original, on any monitor
(60, 120, 144, 240 Hz...): the screen is drawn at most 35 times per
second. The exception is `-timedemo`, which measures the speed by running
one tic per monitor frame, so its result depends on the refresh rate of
the monitor.

## Saved games

Saved games are files on your computer. There are no six slots in the
menu as in the original:

* **Save**: with a game in progress, SAVE GAME in the menu (or F2, or F6)
  saves at once, and the browser downloads the file `Doom.dsg`. If there
  already is one, the browser may call it `Doom (1).dsg`.
* **Load**: LOAD GAME in the menu (or F3, or F9) opens the browser's file
  chooser. Pick a `.dsg` file (any name works) and the game is loaded. If
  the file is not a saved game of this version, or was saved with other
  WAD files (a DOOM saved game in DOOM II, for example), the game says so
  and goes on as it was.

The files are the same as those of linuxdoom-1.10 on a 32-bit PC, so its
saved games load here and the other way round. Like linuxdoom, the port
refuses the saved games of DOS DOOM 1.9 (they say "version 109", not
"version 110").

The port does not keep saved games in the browser: if you did not download
the file, the game is lost when the page is closed or reloaded. Demos
recorded with `-record` are downloaded too. Screenshots (F1 with
`-devparm`, as in the original) are downloaded as PCX files.

## Putting the game in a page

`Doom.js` gives the page two functions, and nothing else:

* `embedDoom(config)` starts the game in an element of the page, a
  `<div>`. The game fills it (make it as large as you want the game).
* `requestEmulatorFullscreenDoom()` shows that element on the whole
  screen. Call it from a click or a key press: browsers refuse it
  otherwise, and then nothing happens. `Doom.htm` calls it on Ctrl+F
  (Cmd+F on a Mac), from its own `keydown` listener.

`Doom.htm` reads the chosen file with a `FileReader` and calls:

```
embedDoom({
    container: "game",          // the id of the element (required)
    gamefile: reader.result,    // the IWAD, an ArrayBuffer (required)
    soundVolume: 8,             // 0 to 15, as in the menu (default 8)
    musicVolume: 8,             // 0 to 15 (default 8)
    up: "ArrowUp",
    fire: "ControlLeft",
    open: "Space",
    // ... the other keys
});
```

Keys are named by their place on the keyboard, as `KeyboardEvent.code`
does: `"KeyW"`, `"Digit1"`, `"ArrowUp"`, `"ControlLeft"`, `"Space"`,
`"F1"`, `"Numpad8"`... Every key is optional; a key not given stays as in
the original. These are the keys, and what `Doom.htm` gives them:

| Option | Action | Doom.htm |
|---|---|---|
| `up`, `down`, `left`, `right` | move, turn | `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight` |
| `strafeleft`, `straferight` | strafe | `Comma`, `Period` |
| `fire` | fire | `ControlLeft` |
| `open` | use, open | `Space` |
| `strafe` | strafe with the turning keys | `AltLeft` |
| `run` | run | `ShiftLeft` |
| `weapon1` ... `weapon8` | weapons (8: the chainsaw) | `Digit1` ... `Digit8` |
| `map` | automap | `Tab` |
| `mapfollow`, `mapgrid`, `mapmark`, `mapclear`, `mapbig` | automap: follow, grid, mark, clear the marks, whole map | `KeyF`, `KeyG`, `KeyM`, `KeyC`, `Digit0` |
| `menu` | menu | `Escape` |
| `pause` | pause | `Pause` |
| `help`, `save`, `load`, `volume`, `detail` | help, save, load, sound volume, detail | `F1` ... `F5` |
| `quicksave`, `endgame`, `messages`, `quickload`, `quit`, `gamma` | quick save, end game, messages on/off, quick load, quit, gamma | `F6` ... `F11` |
| `smaller`, `larger` | screen size (zoom in the automap) | `Minus`, `Equal` |
| `spy` | in a demo, see through the eyes of another player | `F12` |

The first ten (`up` to `run`) work as `default.cfg` does in the original:
the setting takes the new key, so the old one no longer does it, and the
new key still types what it types (a letter is still a letter for the
cheats). The keypad, Home and other keys that the original could not read
there send the original key of the setting instead. The other keys are
fixed in the original: the new key does it, and the original key does it
too.

A wrong configuration (no element with that id, a file that is not an
`ArrayBuffer`, a volume of 16, an unknown key or option, the same key
given twice) stops `embedDoom` with an `Error` that says what is wrong,
and nothing starts. The game can be started once in a page.

## Layout

```
Doom.htm          the page (with its style): it reads the IWAD and calls embedDoom
Doom.js           all the code: one section for each C file of linuxdoom-1.10
PORTING.md        how each C construct was translated to JavaScript
AGENTS.md         notes for AI agents (and people) working on the project
LICENSE.TXT       GNU GPL v2 (the license of the original code)
tools/            test tools (not needed to play)
```

`Doom.js` only works when loaded by its own page: from the disk or from the
same web site. If a page of another site loads it, it stops with the error
"This port cannot be used from a different origin".

The only parts that are not a translation of the original are the platform
ones (the `i_*.js` sections of `Doom.js`): video with `<canvas>`, keyboard
and mouse from the browser, sound with Web Audio, and music with an
emulator of the OPL2 FM chip that uses the GENMIDI instruments of the IWAD
(the original Linux version had no music).

`PORTING.md` has the conventions of the translation and the list of
differences in behaviour from the original. `tools/README.md` explains how
the port is checked to behave like the original: the demos play tic by tic
the same as in linuxdoom-1.10 compiled from C.

## License

The original code is Copyright (C) 1993-1996 id Software, Inc., released
under the GNU General Public License version 2. This port is a derivative
work and is distributed under the same license (see `LICENSE.TXT`).
