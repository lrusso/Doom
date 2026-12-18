# Doom

A Doom port designed for running in pure JavaScript pre-ECMAScript 2015 (no WebAssembly). Simply open the link below, click the red icon, and select the `WAD` file that you want to play; it will be loaded automatically. The multiplayer mode is not available in this project.

## Website:

- [Doom](https://lrusso.github.io/Doom/Doom.htm)
- [Doom online demo](https://lrusso.github.io/Doom/Doom.htm?demo)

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
