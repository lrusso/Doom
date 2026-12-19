# AGENTS.md

Notes for AI agents (and people) working on this project. Read this file, then `PORTING.md`, before you change code. Last updated: 2026-12-18.

## What this is

A translation of id Software's linuxdoom-1.10 C source (GPL v2, repository `id-Software/DOOM`) to plain ES5 JavaScript.

- Playable in a browser. `Doom.htm` is opened straight from disk (`file://`): no server, no build step, no modules, no libraries, offline. The user picks the IWAD there, and the page starts the game with `embedDoom(config)`. `Doom.js` gives the page five functions: `embedDoom`, `requestEmulatorFullscreenDoom`, `downloadSavegameDoom`, `uploadSavegameDoom` and `toggleSoundDoom` (see "How the browser side works"). Served by a web server with `?demo` in its address (the user's web site), the page plays instead `DEMO.wad`, the shareware IWAD of the project.
- Single player only. Demos recorded with several players still play.
- Human readable. All the code is in one file, `Doom.js`, with one section per C file, named after it (`p_mobj.js` is the section of p_mobj.c and p_mobj.h), with the same functions, variables and order, and the original comments. A reader should find everything where it is in the C code. In comments and docs, a name like `m_misc.js` means that section.
- Faithful. The game logic is checked tic by tic against the original compiled in C (see "Testing"). Every intended difference has a `// JS:` comment and is listed in `PORTING.md` under "Changes in behaviour".
- No game data, but one file. The user picks an IWAD (DOOM, DOOM II, Freedoom...) in the page. The only exception is `DEMO.wad`, the shareware 1.9 IWAD (MD5 f0cefca49926d00903cf57551d901abe), which the user committed themselves (2026-12-18, "Upload demo file") for the play button of `Doom.htm?demo`. Keep it as it is (its name too: the page asks for `DEMO.wad`, and the web server may tell case apart). Never add other WAD files or id game data to the project.

Status: complete. Game, menus, saves, automap, intermission, finale, sound effects and OPL music all work. Tested in headless Chrome and Node.

## The user

- Writes in Spanish; answer in Spanish. Everything in the project is in English: code, comments, `PORTING.md`, this file, and both `README.md` and `tools/README.md` (the user insisted: "THE README.MD FILES HAVE TO BE IN ENGLISH"; they were in Spanish before). The quotes of the user in this file are translated from Spanish.
- Asked for: readable ES5, 100% frontend, local, offline, single player.
- Wants the game, music and sound effects included, to work in browsers that only have ES5. Asked for the music to be played with AudioBuffers scheduled one after the other, instead of an AudioWorklet.
- Is strict about ES5: anything from ES2015 or later worries them. When the port has to touch something newer (only the Promises some browser functions return, see rule 1), explain it plainly and show the checks that guard it.
- Has complained about console warnings and deprecated APIs. The console must stay clean in Chrome: no errors, no warnings, no deprecation notices.
- Tries bad input on purpose (a DOOM save game loaded in DOOM II) and expects a message and the game to go on, never an "Internal error". Called the crash a critical bug. Bad input the port can check before acting on it must be checked.
- The page is `Doom.htm` (renamed from `index.html` at the user's request). Keep that name. Its `<title>` is just `Doom`, also at the user's request.
- Wants the CSS inside `Doom.htm` (a `<style>` block), not in a separate file. The elements that `embedDoom` makes get their styles from the code, so that any page can hold the game.
- Wants the canvas to always fill the whole window (100% width and 100% height), even if that stretches the picture. Do not bring back the 4:3 box or black bars. The CSS of `Doom.htm` makes `#game` the whole window, and `embedDoom` stretches the canvas over its element.
- Does not want a crosshair mouse pointer on the canvas ("it's horrible"): the normal pointer is shown, and pointer lock hides it while playing.
- Wants all the code in one file, `Doom.js`, next to `Doom.htm`. The `src/` folder (one file per C file) was merged into it and removed at the user's request. Do not split it again.
- Asked for all of `Doom.js` inside one function, `;(function () { var globals = {...}; ... })();`, so that its names do not go to `window`, and for the page to start the game with `embedDoom(config)`: an element (`container`; `<div id="game">` in `Doom.htm`), the IWAD as an ArrayBuffer (`gamefile`, read with `FileReader.readAsArrayBuffer`), `soundVolume`, `musicVolume` and the keys. "add all the keys of the game!": every game key can be given (see "Keys given to `embedDoom`" under "Video"). `requestEmulatorFullscreenDoom()` shows that element on the whole screen; `Doom.htm` calls it on Ctrl+F (Cmd+F on a Mac), as the user asked. Later the user asked for `cbStarted` (History 34) and for `downloadSavegameDoom`, `uploadSavegameDoom` and `toggleSoundDoom` on Ctrl+1, Ctrl+2 and Ctrl+3 (History 35). These five are the only names given to the page, through `globals.window[...]` (see rule 8).
- Asked for an origin check at the start of `Doom.js` (see "How the browser side works"). Keep it inside the function of all the code, right after `var globals`.
- The port must remember nothing between visits. The user picks the IWAD file from the computer every time. Never use `localStorage`, `sessionStorage`, IndexedDB or cookies, not even for the config: it lives in memory while the page is open. `node tools/check.js` rejects these APIs ("STORAGE API").
- Wants the save games to be files of the computer, not slots (see "Save games"): SAVE GAME, with a game in progress, downloads a file called `Doom.dsg` at once; LOAD GAME creates a file input and clicks it from the code (after the Enter on LOAD GAME), and the user picks the `.dsg` to load. The original menus with six slots to pick where to save or what to load were removed at the user's request. Do not bring them back.
- Wants the speed not to depend on the monitor: 35 tics per second and at most 35 drawn frames per second at 60, 120, 144, 240 Hz... (see "Main loop" and "Testing").
- Wants the game paused while the window does not have the focus (`window` "blur") and resumed when it comes back ("focus").
- Wants `Doom.js` to do what the C code of `../DOOM/linuxdoom-1.10` does, with the fixes made in the port and the user's customizations taken as intended (no server, network or multiplayer). Asked four times for a full check against the C source, the last three with 5 agents in parallel. Such a check is read only: report the differences, ask, and change nothing until the user says so ("fix everything and correct the documentation").
- Where linuxdoom and DOS differ, the user chose DOS ("everything working as in DOS"): the sound effects keep their own pitch (linuxdoom's sound server varied it at random, DOS 1.666 and later do not), and `idclev` works in DOOM II (linuxdoom refused every map there). For a new case of this kind, ask.
- Accepted that keys follow the keyboard layout as under X (the key marked `-` is `-`), with what that brings (no `=` without Shift on Spanish layouts, keypad keys that are no game keys); see "Video". Since History 31 the keys given to `embedDoom` (every game key, in `Doom.htm`) go by their place on the keyboard instead, so this only holds for the other keys (cheats, `y`/`n`, letters in the menu). The user was told; it was not asked for.
- Wants the game to start with screen size 10 (`screenblocks`, the view as wide as the screen, with the status bar), not the original 9.
- Does not want the page to give the game options: the address used to be the command line (`Doom.htm?-warp 1 3 -skill 4`), and the user asked to remove that "from Doom.htm, Doom.js, the README and every place" (History 32). The page gives no options; the C option code stays, because the tools use it. Do not bring back a way for the page or the player to give options. `?demo` (History 33) is no such option: only the script of `Doom.htm` reads it, to show its play button; `Doom.js` reads no address.
- Asked for `Doom.htm` to have the same look and logic as a page of the user's for another emulator, adapted to `Doom.js` (History 33). That page is not part of this project: describe the idea, but do not name it or its file in the docs or the code (the user asked so for another of their files: "keep the concept but don't mention the file"). A copy of it lies in the project folder, not tracked by git: it is the user's; read it if needed, never change, delete or commit it. Keep the page as it is now (see "Startup"): black, one red round button in the middle, the contact link at the bottom right, the spinner, `?demo`. Its script keeps the style of that page (its names as globals of the page) and stays ES5.
  - The user then "normalized" the script (commit "Normalize code", History 34): most comments, the `file://` test of `?demo` and the fallbacks to the button after a failed read were removed, to make it like their other page. Keep it as they left it; do not add those back, and keep new code there in the same spirit (few comments).
  - Its keys follow that page: Ctrl (or Cmd) with F, 1, 2 and 3, each with `preventDefault` only. The user had `stopPropagation` removed ("take out the event.stopPropagation()", History 35): these keys also reach the game (Ctrl fires, 1, 2 and 3 choose weapons, F switches the follow mode of the automap). Do not add it back.
  - The call to `embedDoom` is written out twice, in the `load` of the `FileReader` and in the `readystatechange` of the `?demo` request (History 36): the user had the function `startDoom` removed and its code copied into both places ("even if it sounds odd", the reason to be explained later). Do not bring back a shared function; a change to the options (keys, volumes, `cbStarted`) goes to both copies.
- `README.md` is now the user's own short text for players (the red button, the web site and `?demo`, a link to id's repository); the user rewrote it after History 32, and the long version (controls, saved games) is gone. Change it only when the user asks.
  - At the user's request it also has a section "How to use it" (History 37), adapted from the README of their other emulator: links to the two places of `Doom.htm` that start the game, an example of `embedDoom` with all its options, and a table of them.
  - The links point to lines of `Doom.htm` on GitHub (`Doom.htm#L257-L319`, the `FileReader`, and `Doom.htm#L152-L220`, the `?demo` request). When `Doom.htm` changes, check that they still point to those places; when `embedDoom` changes, keep the example and the table in step.
- The original C source is the user's own clone, in `../DOOM/linuxdoom-1.10` (sibling folder of this project). Read it, never write to it, nor to anything else in `../DOOM`. Ask before changing the C reference build (`tools/refdoom/`): the user stopped such a change once.
- `~/Downloads/DEMO.WAD` (the shareware 1.9 IWAD, MD5 f0cefca49926d00903cf57551d901abe) is the user's own file, useful for tests. It was called `DOOM1.WAD` until the user renamed it (2026-12-18); never rename, move or change it. The port finds its mode from its levels (shareware). Freedoom (https://freedoom.github.io/, version 0.13.0 was used) is free and has its own demos.
- `~/Downloads/DOOM1.WAD` (the registered DOOM **1.1** IWAD, 3 episodes, 10,396,254 bytes, MD5 981b03e6d1dc033301aa3095acc437ce) and `~/Downloads/DOOM2.WAD` (DOOM II 1.9, MD5 25e1459ca71d321525f84628f45ca8cd) are the user's own files too, and so is `~/Downloads/DOOM.WAD` (The Ultimate DOOM, 12,408,292 bytes, MD5 c4fe9fd920207691a9f493668e0a2083): read them, never rename, move or change them. The user calls `DOOM1.WAD` "the full version of DOOM 1" and expects it to be played as such (see History 28).
- The folder is `DoomJS`, a git repository with the remote `github.com/lrusso/Doom` (it was `github.com/lrusso/DoomJS`); the user commits and pushes. Commit or push only when the user asks.
- Asks for the commit message of each change ("commit message?"). Answer with an English message in a code block, and a `git add` line that names the files (the user's untracked files must not go in). Keep it short and generic when asked so; no double quotes in it; never mention the Spanish language, nor the user's other pages.
- Formats every file with their own Prettier script (`node tools/prettier fix`, History 38). `tools/prettier.js` and `tools/eslint.js` are the user's (they lay in the project folder until the user moved them to `tools/`, History 43): read them if needed, never change or delete them. They are not tracked by git; name them in a `git add` line only if the user says so.
  - Its settings: 2 spaces, no semicolons, trailing commas only where ES5 allows them (`trailingComma: "es5"`: object and array literals), `printWidth` 85, `arrowParens` always, and Markdown with `proseWrap` preserve.
  - It formats every `.js`, `.htm` and `.md` file under the folder it runs in, not the folder of the script: run it from the project folder (from `tools/` it only sees the tools). Write new code and text already in its format, so that a run changes nothing.
  - Both scripts are ES modules in `.js` files. Since they are in `tools/`, whose `package.json` has no `"type"`, Node 22 prints a warning before running them (`MODULE_TYPELESS_PACKAGE_JSON`, "Reparsing as ES module"). `"type": "module"` there would end the warning but break the other tools, which use `require`.
- Checks every file with their own ESLint script too (`node tools/eslint`; eslint4b 6.7.2 inside `eslint.js`, its rules in `lintConfig` there), and wants it to find nothing (History 42).
  - It reads every `.js`, `.htm` and `.html` file under the folder it runs in (the scripts of a page too; run it from the project folder), `tools/node_modules` and `tools/out` included: its `lintConfig.ignorePatterns` could skip them, but the user has none.
  - Besides `no-undef`, `no-unused-vars`, `no-shadow` and `no-tabs`, it wants: no `++` or `--` (only alone in the update of a `for`), no `+=` (write `x = x + y`), braces on every `if`, `else`, `for` and `while`, one variable per `var`, double quotes, function declarations, no arrows or template strings, and no `console`.
  - A `console` line gets a bare `// eslint-disable-next-line` on the line before (the user's words). A C definition that is never used stays, with `// eslint-disable-next-line no-unused-vars` before it (asked, the user chose that over deleting them), and so does a C name that hides another one, with `no-shadow`. A catch parameter that is not used is called `err`, and an argument that is not used starts with `_`.
  - Write new code that it finds nothing in (see rule 1).
- Wants the Markdown files with one line per paragraph and per list item, never broken at 80 or 90 characters ("nobody asked you for it, take that out", History 41).
  - Never split a code span (text between backticks) across lines, nor start a line with something Markdown takes for a list item (`1.`, `32767)`): Prettier then writes the rest of the line at the left margin and moves the next nested list further on each run (History 39).

## Layout

```
Doom.htm          the page and its CSS (<style>): its button picks the IWAD (or plays DEMO.wad with ?demo), calls embedDoom; Ctrl+F, Ctrl+1/2/3
Doom.js           all the code, in one function: 72 sections, ~50,600 lines, one per C file / header
DEMO.wad          the shareware 1.9 IWAD, committed by the user for Doom.htm?demo
README.md         the user's short text for players: the red button, the web site, ?demo; how to use embedDoom
PORTING.md        how C was translated: rules, numbers, structs, thinkers...
AGENTS.md         this file
LICENSE.TXT       GPL v2
tools/            test tools (Node + Chrome), and the user's Prettier and ESLint scripts; not needed to play
```

Every section starts with a line `//### name.js ####...` (79 characters, indented by 2 spaces inside the function of all the code since History 38), and the groups with a `//####` box. The header of `Doom.js` lists them all under CONTENTS. A search for `### p_mobj.js` finds a section. The sections group by prefix, as in C:

- `d_*`, `doom*`: main loop, definitions.
- `g_game`: game flow, demos, saves.
- `p_*`: play simulation.
- `r_*`: renderer.
- `s_sound`, `sounds`: sound logic.
- `m_*`: menu, misc, fixed point, random.
- `hu_*`, `st_*`: HUD and status bar.
- `wi_stuff`: intermission.
- `f_*`: finale, wipe.
- `am_map`: automap.
- `w_wad`, `v_video`, `z_zone`, `info`, `tables`.
- `i_*`: platform layer. These are the only sections that touch browser APIs.

`info.js`, `tables.js`, `sounds.js`, `d_englsh.js` and `dstrings.js` were generated from the C files by a script (the C data tables, translated mechanically).

## Rules that must not be broken

1. **ES5 only in `Doom.js`.** `var`/`function`, no `let`/`const`/arrows/classes/template strings/`Map`/`Set`/`Math.imul`/`Array.fill`. Typed arrays are fine. Write it in the format of the user's Prettier (2 spaces, no semicolons, see "The user"); a trailing comma only in object and array literals, never in the arguments or parameters of a function (ES2017). `node tools/check.js` enforces ES5.
   - The user's ESLint must find nothing in `Doom.js` and the tools (see "The user", History 42): `x = x + 1` instead of `x++`, `x = x + y` instead of `x += y`, braces on every block, one variable per `var`. A C `while (count--)` is written `while (count) { count = count - 1 ...`, and `if (!--x)` with the decrement on the line before. Where something reads the counter after such a loop, keep the -1 that C leaves (`numspechit`, with a `// JS:` line).
   - The library too, not only the syntax: no `Promise`, `Reflect`, `Object.assign`, `"".includes`... Typed arrays only with `set`, `subarray`, indexing and `length` (their `slice`, `fill`, `indexOf` are ES2015).
   - Browser functions that return a Promise go through `I_WhenDone` (`i_system.js`), the only place with a `.then`. Always pass a failure callback, or a refusal shows in the console as an uncaught error.
     - The port never makes a Promise: no `new Promise`, no `Promise.*`, no `async`/`await`, not even the name. It only receives one from the browser.
     - Everything is checked before it is used. The caller first checks that the browser function exists (`if (i_canvas.requestPointerLock)`), and `I_WhenDone` only calls `.then` if the result has one (`result && typeof result.then === "function"`). An older browser returns nothing from `requestPointerLock`, so nothing happens.
     - Its users: the pointer lock, and AudioContext `resume` and `suspend` (gesture, and the pause on focus loss). Removing it would cost a console error each time the browser refuses one of them.
   - Browser APIs too: only those an ES5 browser has. No AudioWorklet, no ScriptProcessorNode (see "Music"). `check.js` reports `AudioWorkletNode` as undeclared.
   - `check.js` reports later library names ("NOT ES5"), also inside `*_SOURCE` strings (code kept in strings; there is none today). `headless.js` runs the game with the ES5 library only (everything later is deleted from its context, see `tools/es5only.js`), so a typed array `slice` fails there as in an ES5 engine. `browser.js --es5` does the same in Chrome, before `Doom.js` loads.
   - The file has one `"use strict"`, at the top, and it covers everything. Nothing but comments may come before it; otherwise it is no longer a directive and the whole file stops being strict. The function of all the code comes right after it (rule 8). Since History 38 it has no semicolon: the `;` that starts the line `;(function () {` ends it, and it is still the directive (also for the tools, which blank that line: automatic semicolon insertion ends it there).
   - The script inside `Doom.htm` is ES5 too: `check.js` parses it and checks its library like `Doom.js`. It reads `DEMO.wad` with `XMLHttpRequest`, not `fetch` (ES2015 era, and it returns a Promise). Its style is not that of `Doom.js` (see "The user").
2. **Load order.**
   - The `var`/`function` at the top level of the function of all the code (rule 8) are shared by every section, like the C globals. This file and PORTING.md still call them globals, but they are not properties of `window` (the tools make them globals, see rule 3).
   - Code that runs while the file loads may only use what the sections before it define; the functions of its own section can be used before their declaration.
   - `info.js` comes after the `p_*` sections because `states[]` references the `A_*` action functions.
   - Everything is one script now, so a mistake here gives `undefined` instead of an error. `node tools/check.js` checks the rule ("USED BEFORE ITS SECTION").
   - A new section needs its `//### name.js ###` line and an entry under CONTENTS at the top of `Doom.js`.
   - The tools read the script list from `Doom.htm` (today only `Doom.js`).
3. **Global names must not clash with `window`.** In the page they no longer do: the function of all the code keeps them. But the tools run `Doom.js` without that function (`tools/doomsource.js`), and in the copy of the page that `browser.js` opens every global is a property of `window` again. Names like `name`, `status`, `top`, `parent`, `self`, `length`, `location`, `closed`, `opener`, `origin`, `event` or `on*` break there, but not in Node. Keep the rule. Two C `static`s with the same name get a module prefix (`wi_`, `am_`, `hu_`, `menu_`...). Earlier renames include `bw_top`/`bw_middle`/`bw_bottom` (C `top`/`middle`/`bottom`), `wadfiledata` (w_wad), `s_channels` (s_sound), `g_SAVESTRINGSIZE`, `hu_BG`/`hu_FG`, `stlib_BG`/`stlib_FG`, `wi_FB`, `am_FB`, `am_plr`, `hu_plr`, `cht_firsttime`, `wi_anims`, `p_anims`, `vldoor_close`/`vldoor_open` (C `close`/`open`, which replaced `window.close` and `window.open` until 2026-12-18). `node tools/browser.js` checks for clashes in real Chrome (in its copy of the page): a global whose name a new, empty window already has, or one the page can not set, or a name that the script of `Doom.htm` (`container`, `getUrlParameter`...) also declares.
4. **C integer semantics.**
   - `|0` for int overflow; `>>> 0` for unsigned angles (`angle_t` in `[0, 0xffffffff]`).
   - `idiv`, `imul32`, `int8`/`int16`/`uint8`/`uint16`, `abs32` (`doomtype.js`).
   - `FixedMul`/`FixedDiv` (`m_fixed.js`).
   - **Fields that are `byte`/`short`/`char` in C must be truncated when written** if anything relies on it. Forgetting this froze the game after 512 tics (see "History").
5. **Keep the game logic identical.** Any change to `p_*`, `g_game`, `m_random`, `info`, `tables`, `d_net`, `d_main` or the ticcmd code must keep every demo in sync: run `tools/demotest.js` (see "Testing"). The `P_Random()` call order is sacred. C evaluates `P_Random() - P_Random()` left to right, and JS does too.
6. **Everything must work from `file://`.** Local files can't be loaded with `fetch`/XHR, and there are no ES modules. Workers and worklets can't load from a file or from a `blob:` URL (Chrome: "Not allowed to load local resource"). A `data:` URL works (the port uses neither now). Browser storage (`localStorage`, IndexedDB...) would work too, but the user forbids it (see "The user"). Downloads (`<a download>` with a `blob:` URL) and the file chooser do work from `file://`. The only thing that needs a web server is the play button of `?demo` (it reads `DEMO.wad` with XHR): from `file://` the browser refuses the request (a CORS error in the console) and the spinner stays. The page does not test for it any more (History 34, the user's choice).
7. **Mark deviations.** Put `// JS:` with the reason in the code. If the behaviour changes, add it to "Changes in behaviour" in `PORTING.md`. Keep the original comments.
8. **The function of all the code.** `Doom.js` is `"use strict"`, then the line `;(function () {`, then `var globals = {...}` (what the code runs in: `browser`, `node`, `process`, `window`, `document`), the origin check and the sections; its last line is `})()` (it was `})();` until History 38).
   - Keep those two lines exactly as they are: `tools/doomsource.js` blanks them (the line numbers stay), so that the tools see the names inside as globals. From History 38 to 42 it looked for `})();`, and the tools did not run (see "Testing").
   - Only five lines give the page something, all in `i_main.js`: `globals.window["embedDoom"]`, `["requestEmulatorFullscreenDoom"]`, `["downloadSavegameDoom"]`, `["uploadSavegameDoom"]` and `["toggleSoundDoom"]`. Add another only if the user asks for it, and then add it to `EXPORTS` in `tools/check.js`.
   - `check.js` reports anything else in the file ("WRAPPER") and, with `--load`, any other name that running the file gives the page ("LEAK").
   - Nothing may reach the globals through `this` or `window` (the old `GLOBAL = this` of `doomtype.js` is gone; see "HUD and status bar" and "Defaults" under "Interfaces").

## How the browser side works

- **Origin check.** Inside the function of all the code, right after `var globals`, `Doom.js` compares the origin of its own address (`document.currentScript.src`) with the page's.
  - If they differ (another web site loads the file), it throws "Error. This port cannot be used from a different origin." before the end of the function, so the page gets neither `embedDoom` nor `requestEmulatorFullscreenDoom` (its own call then fails with "embedDoom is not defined") and nothing starts.
  - A `file://` page is compared as `"file://"`, because Firefox gives it the origin `"null"` (Chrome says `"file://"`).
  - Outside a browser (`document` undefined, as in the Node tools) the check is skipped.
- **Startup.** The page reads the IWAD and calls `embedDoom` (`i_main.js`):
  - `Doom.htm` (History 33) is a black page with one red round button in the middle, the contact link at the bottom right (both in `#container`, hidden until the page has loaded) and a spinner (`.pleasewait`) under the button. `#game` fills the window. Its icon is a small red skull drawn for the project (a PNG in a `data:` URL), no art of the game.
    - Everything is set up in a `load` listener, and only when the page is not in a frame (`window.top === window.self`): in an `<iframe>` it shows nothing (another page holds the game with `embedDoom` itself).
    - Without `?demo`, the button is `#file-selector`: it clicks the hidden file input `#wadfile-input`. A file whose name does not end in `.wad` (any case) is ignored: the input is emptied (`value = null`) and the button stays. A `.wad` file is read into memory with `FileReader.readAsArrayBuffer` (nothing is stored), with the buttons hidden, so the spinner shows. A read error is not handled (History 34): the spinner stays. No drag and drop (removed at the user's request).
    - With `?demo` in the address (`getUrlParameter("demo")`, any value), the button is the play button `#demo-loader`: it hides the buttons and reads `DEMO.wad`, next to the page, with `XMLHttpRequest` (`responseType` `"arraybuffer"`). Status 200 starts the game; anything else leaves the spinner (a missing file also leaves the browser's own 404 line in the console). From `file://` the browser refuses that request (a CORS error in the console), and the spinner stays: `?demo` needs a web server.
    - Both start the game with the same call to `embedDoom`, written out in each place (History 36; `gamefile: filereader.result` or `gamefile: xhr.response`): `container: "game"`, volume 8, every key at its place in the original (US places), and `cbStarted`, which hides the spinner (History 34): when the first picture of the game is drawn, or when the game could not start and shows its error.
    - Its `keydown` listener on `document` (in the `load` listener): Ctrl+1 `downloadSavegameDoom()`, Ctrl+2 `uploadSavegameDoom()`, Ctrl+3 `toggleSoundDoom()`, Ctrl+F `requestEmulatorFullscreenDoom()` (Cmd instead of Ctrl too), each with `preventDefault`. The keys also reach the game (see "The user").
    - The game starts once per page: the buttons stay hidden after a file is given, and after an error the Restart button reloads the page (with its `?demo`, if it had one).
    - The names of the script (`container`, `demoLoader`, `fileSelector`, `wadFileInput`, `pleaseWait`, `decodeUrlParameter`, `getUrlParameter`) are globals of the page, as in the user's other page. `Doom.js` gives only its five functions.
  - `embedDoom(config)` first checks the whole configuration, and throws an `Error` ("Error. ...") without starting anything for: no object; a second call ("Doom is already running in this page."); a `container` that is not a string, or not the id of an element; a `gamefile` that is not an ArrayBuffer; a volume that is not a whole number from 0 to 15 (`I_IsVolume`); a key that is not a `KeyboardEvent.code` the port knows (`I_CodeToKey` gives 0); the same code given to two options; a `cbStarted` that is not a function; an unknown option.
  - `cbStarted` (optional, History 34) is called once, with no arguments, when the start is over: by `I_FinishUpdate` (`i_video.js`) after the first picture of the game is on the canvas, or by `I_ShowMessage` (`i_system.js`) when the game could not start and its error shows (otherwise the page's spinner would cover the message box). Both call `I_GameStarted` (`i_system.js`), which calls it with `setTimeout(..., 0)`: after `embedDoom` has returned and outside the game loop, so an error in the page's function shows in the console as the page's and does not stop the game (an exception inside the loop would end in `I_HandleException`, "Internal error").
  - After the checks it sets `i_embedded`, `i_container` and `i_startedcallback`, gives the volumes and the keys to the defaults table (see "Keys given to `embedDoom`" under "Video"), and makes inside the element a `<div>` (relative, 100% x 100%, black) with the canvas `i_canvas`, the start up log `i_logbox` (a `<pre>`; `I_Printf` writes to it, `I_InitGraphics` hides it) and the message box `i_messagebox` (hidden until `I_ShowMessage`), all with their styles set by the code. It calls `I_StartDoom([{ name: "gamefile.wad", data: config.gamefile }])`.
  - The game starts once per page (`i_embedded`); the Restart button of the message box reloads the page. (History 30 made the old page take its files once; `embedDoom` refuses a second call.)
  - `I_StartDoom(files)` then calls `D_DoomMain`.
  - **No command line options** (History 32): `myargv` stays `["doom"]` (`m_argv.js`), as when C runs without arguments, and nothing reads the address of the page (`I_ParseArgs` was removed). Every option this file names (`-warp`, `-record`, `-playdemo`, `-timedemo`, `-config`, `-devparm`...) only comes from the tools: `headless.js -- ARGS` sets `myargv`, and `browser.js --args "ARGS"` adds it at the end of the `Doom.js` of its copy of the page (not with `--wrapped` or `--url`).
  - Options are found as `strcasecmp` finds them (`M_CheckParm` compares with `strupr`). `-skill`, `-episode` and `-warp` read the first character of their argument as C does: a signed byte of its UTF-8 form (`M_ArgChar`, `m_argv.js`).
- **IWAD detection** (`IdentifyVersion`, `d_main.js`): the first file with an "IWAD" header. The mode comes from the file name, as in C, or else from its lumps (MAP01 means commercial, E4M1 retail, E2M1 registered). `embedDoom` names the IWAD `gamefile.wad` (`GAMEFILENAME`): in the page the mode always comes from the lumps, and the names below only matter for the tools, which give the real file names. So the French `doom2f.wad`, told by its name only, plays in the page as an English DOOM II. `doom.wad` with E4M1 is retail (C says registered). So `P_InitSwitchList` tests `registered || retail` (linuxdoom only tests registered, and in retail the switches of episodes 2 to 4 never flipped), and `G_DoLoadLevel` only gives the per-map sky to commercial (linuxdoom compares `gamemode` with `pack_plut`, equal to `retail`, so every retail level got SKY1); retail keeps the sky of its episode, set by `G_InitNew` (SKY4 for episode 4), as in DOS.
  - `doom1.wad` with E2M1 is registered, or retail with E4M1 (C says shareware, and only episode 1 could be played). The user's full DOOM IWAD is called `DOOM1.WAD`.
  - **IWADs of DOOM 1.1 and earlier** are played (linuxdoom stops with "W_GetNumForName: STBAR not found!"). Each lump they lack gets a replacement, only when the WAD lacks it, so 1.9 IWADs and Freedoom are not touched:
    - `STBAR`: `ST_JoinPatches(STMBARL, STMBARR)` (`st_stuff.js`); side by side the halves are the 1.9 `STBAR` pixel for pixel (checked).
    - `STTMINUS` (`STlib_init`) and `WIMINUS` (`WI_loadData`): `null`, and no minus sign is drawn (only negative frags have one).
    - `M_NMARE`: `M_Init` sets `NewDef.numitems = nightmare` (4 skills, as in 1.1, which had no nightmare); `-skill 5` (from the tools) still works.
    - `DSGETPOW`, `DSBDOPN`, `DSBDCLS`, `DSPDIEHI` (added in 1.2): `I_OldSfxName` (`i_sound.js`, table `i_oldsfx`) plays `itemup`, `doropn`, `dorcls`, `pldeth` instead of `dspistol`. Both `audio_getsfx` and `I_GetSfxLumpNum` use it.
    - Their demos have no version byte, so they are refused as in C ("Demo is from a different game version!", a `console.log` line) and the title loop shows its pages only. `-playdemo` and `-timedemo` of such a demo stop with that message (`I_Error`), as in Chocolate Doom; C crashes on the next tic, with no level loaded (see "Files" below).
    - The game logic stays that of 1.10.
  - `embedDoom` gives the game the IWAD alone: in the page no PWAD, `.lmp` or `.cfg` can be given. The tools can (`headless.js --pwad FILE`). Other files given are added like `-file` (`modifiedgame`, so the shareware IWAD refuses them, as in C), except `NAME.lmp` of `-playdemo NAME` / `-timedemo NAME`, which the `-playdemo` block adds as in C. `D_AddFile` adds a file named twice twice, as in C. A file the user did not choose is added without data (`{ name, data: null }`), and `W_AddFile` prints " couldn't open NAME" at its place in the list, as C does.
- **Main loop.**
  - `D_DoomLoop` calls `I_StartLoop(D_DoomLoopFrame)`, and requestAnimationFrame runs one iteration per frame.
  - `I_LoopFrame` (`i_system.js`) calls `I_RunFrame`, which runs the iteration (or waits, see `I_WaitVBL` below), and then `I_UpdateMusic`, which keeps the music scheduled (see "Music"). It runs on every frame, also during the wipe and when no tic was due. `tools/headless.js` calls `I_RunFrame` too.
  - **Pause when the window loses the focus.** `I_OnBlur` (`i_video.js`, `window` "blur") releases the keys and mouse buttons that were down (their release would be lost), then calls `I_PauseLoop` and `I_PauseAudio`. `I_OnFocus` ("focus") calls `I_ResumeLoop` and `I_ContinueAudio`.
    - While paused, `I_LoopFrame` keeps being called but runs nothing, in any game state (level, demo, menu, wipe, intermission...).
    - `I_ResumeLoop` moves `i_basetime` forward by the paused time, so `I_GetTime` goes on from where it was and the game does not run the missed tics (1 tic in the first two frames after the focus).
    - It is not the Pause key: the game logic and `paused` are not touched, demos stay in sync, and no "PAUSE" sign is shown.
    - `I_PauseAudio` suspends the AudioContext, and `I_ContinueAudio` resumes it, so the sound effects and the scheduled music go on from the same point. Until the resume is done, `audio_resuming` lets `audio_isrunning` start new sounds anyway. A browser without `suspend` only lets the sound run out.
  - `TryRunTics` doesn't block; it returns false when no tic is due, and then the frame ends without drawing.
  - So the speed does not depend on the refresh rate of the monitor: `I_GetTime` comes from `performance.now()`, `NetUpdate` makes 35 tics per second of real time, and the screen is drawn only after a tic ran (at most 35 frames per second). Never make anything advance per requestAnimationFrame call; make it advance by tics.
  - Exception: `-timedemo` (`singletics`) runs one tic per frame, so its result is limited by the refresh rate (C runs it as fast as it can).
  - The screen wipe is a per-frame state machine (`D_WipeStep`). It moves by elapsed tics, and does nothing in a frame where no tic passed.
  - `I_Error` throws a `DoomError` and shows its message in the message box (`I_ShowMessage`, `i_system.js`: `i_messagebox`, made by `embedDoom` in the element of the game, with a red border for errors; the tools have none) with a "Restart" button (`location.reload()`); other exceptions go to `I_HandleException`. An `I_Error` called during the shutdown of another one (the "Demo NAME.lmp recorded" of `G_CheckDemoStatus` while recording) shuts down and stops the game itself, and the first one does not go on, as in C (its `exit`). The box shows both messages (`i_errortext`).
  - `I_Quit` stops the loop, writes the config (to memory, see below), shows "Thanks for playing." in the message box and throws a `DoomQuit`: nothing runs after it, as after the C `exit(0)` (the end of `-playdemo` no longer runs one more tic). `I_LoopFrame` and `I_HandleException` take it silently.
  - **Quit sound.** The C `M_QuitResponse` plays the quit sound, sleeps 1.5 s (`I_WaitVBL(105)`) and exits. Here `I_WaitVBL(105, I_Quit)` sets `i_waitend`/`i_waitthen` and throws a `DoomWait`, so the rest of the frame does not run (otherwise `M_Responder` went on and its `sfx_swtchx`, with the same `NULL` origin, cut the quit sound). `I_RunFrame` catches it, runs nothing until the time is over (music and sound go on), then calls `I_Quit`. `I_ResumeLoop` also moves `i_waitend` by the paused time.
- **Files.** `M_WriteFile`/`M_ReadFile` keep a copy of each file in memory, in `m_files["$" + name]` (`m_misc.js`). This covers `default.cfg`, recorded `.lmp` demos, and the last save game chosen for loading (see "Save games"). They last while the page is open; a reload starts with nothing, so the config is always the default. Screenshots (F1 with `-devparm`) are downloaded as PCX through `I_DownloadFile`.
  - A demo recorded with `-record NAME` is also downloaded as `NAME.lmp` by `G_CheckDemoStatus` (when `q` ends it, the buffer is full, or an `I_Error` happens), right before the C `I_Error("Demo %s recorded")`. Like every option, `-record` only comes from the tools now (History 32); they can also play the demo back: `headless.js --pwad NAME.lmp -- -playdemo NAME`.
  - `-maxdemo` 0 or less stops with "G_RecordDemo: -maxdemo must be at least 1" (C writes the header past its buffer), and a size the browser can not allocate with "Z_Malloc: failed on allocation of N bytes".
  - `G_DoPlayDemo` refuses a demo of another version ("Demo is from a different game version!", as C) and one with a bad header: shorter than its 13 bytes, or whose console player is not in the game ("Demo has a bad header!", JS only; C reads past its arrays). In the title loop the message is printed and the next page is shown, as C does for the version; with `-playdemo` or `-timedemo` it stops with `I_Error`, as Chocolate Doom does (C loads no level and crashes on the next tic).
  - `-config FILE` (from the tools) only names a file in `m_files`: it can only find one written earlier in the same run (when quitting). The page can not give a `.cfg`.
  - The defaults table has every entry of the C build, `sndserver` and `mb_used` included (`SNDSERV` is defined in doomdef.h), although nothing uses those two.
- **Save games** are files of the user's computer, not slots. The C menus with six slots (`LoadDef`, `SaveDef`, `M_ReadSaveStrings`, the typing of a description, the quicksave slot) were removed. See the "LOAD GAME and SAVE GAME" comment in `m_menu.js`.
  - Save: SAVE GAME in the menu, F2 and F6 call `G_SaveGame(0, M_SaveDescription())`. The description is the level name ("E1M3", "MAP07"). `G_DoSaveGame` gives the bytes to `I_DownloadFile`, and the browser downloads `Doom.dsg` (`SAVEGAMEFILE`, `g_game.js`). The menu closes. Without a game in progress the menu shows the C message (`SAVEDEAD`), and F6 plays the "oof" sound, as in C. A save from F6 plays `sfx_swtchx`, the sound of the C quicksave confirmation.
  - Load: LOAD GAME in the menu and F3 call `I_ChooseFile(".dsg", M_LoadFile)` (`i_system.js`); F9 calls it with `M_QuickLoadFile`, which also plays `sfx_swtchx` after loading, the sound of the C quickload confirmation. It adds a hidden `<input type="file">` to the page and clicks it from the code. The chosen file is read with a `FileReader` (events, no Promise), and `I_FileChosen` passes the bytes on, sending any exception to `I_HandleException`. `M_LoadFile` checks it with `G_CheckSaveGame`, puts it in `m_files` as `Doom.dsg`, and `G_LoadGame` loads it as in C. Any other file shows `LOADBAD` ("that file is not a save game of this version of doom.") and the game goes on as it was. A chooser closed without a file does nothing: the menu stays open.
  - **The whole file is checked before loading**, because loading replaces the game in progress and can not be undone. C only checks the version text. A DOOM save game of E1M3 loaded in DOOM II passed the port's first check (MAP03 exists), and `P_UnArchiveSpecials` then stopped with "Internal error ... Cannot set properties of undefined (setting 'specialdata')": DOOM II loaded MAP03 and read into it the sectors, lines and things of E1M3. Now `G_CheckSaveGame` checks:
    - the size, the version text, the end marker 0x1d, the skill;
    - an episode and a map that `G_InitNew` keeps as they are, and that level in the WAD files (all its lumps up to the BLOCKMAP);
    - then `P_CheckSaveGame` (`p_saveg.js`) reads the rest as the `P_UnArchive*` functions do, without changing anything, with the numbers of sectors and lines of that level (from its SECTORS and LINEDEFS lumps, and which sides each line has). Every number that loading or playing uses to find something must be in range: weapons, `fixedcolormap` and psprite states of the players; flats of the sectors; textures of the sides; states, thing types, sprites and frames (things in sectors are drawn) and players of the things; sectors of the specials, the flat of the floors that change it, at most `MAXPLATS` plats. The console player and every player in the game need a thing, and the end marker must be where `G_DoLoadGame` looks for it.
    - it also refuses what no game saves and C can not play (crafted files): a weapon state in a thing or the state of a thing in a psprite (`weaponstate`, `S_LIGHTDONE` to `S_BFGFLASH2`; their actions get other arguments), `A_Lower` with `wp_nochange` pending for a player that is alive, negative health, a line saved as two sided that the LINEDEFS of the WAD have one sided (`P_LoadSegs` gave it no back sector).
    - a thing whose sprite the WAD does not have at all (`numframes` 0, a DOOM II item in a DOOM 1 level) is accepted: the level itself has it, and drawing it stops with "R_ProjectSprite: invalid sprite frame" in a new game too. The fourth review found such valid saves refused.
  - The `<a>` of the download and the `<input>` of the chooser are new each time and are removed after use: the `<a>` right after its click (its object URL is revoked 1 s later), the `<input>` when a file is chosen, or else at the next `I_ChooseFile` (`i_fileinput`), so there is never more than one. The browser gives no reliable event when the chooser is closed without a file. A reused input would not fire "change" if the same file were chosen again; a new one each time avoids that.
  - Browsers only open a file chooser right after a user gesture. The click on the input happens inside the game loop, when the menu handles the queued key event (a few ms after the key press). Chrome allows it (its user activation lasts about 5 s).
  - `savegameslot` still goes through the ticcmd (as slot 0), so the game logic is that of C.
  - **The file format is linuxdoom's on a 32-bit PC** (gcc, i386), field by field (fields that C never sets for some thinkers are 0 here, where linuxdoom writes leftover memory; a loaded boolean other than 0 or 1 is kept as a number, see `saveg_readBoolean`): `player_t` 280 bytes, `mobj_t` 156 (2 bytes of padding before `tracer`), `floormove_t` 44 (2 after `texture`), the other thinkers 48/40/56/36/36/28, each after a `PADSAVEP`. The offsets are at the top of `p_saveg.js`. Pointers that C does not use when loading are written as 0 (`saveg_writep`); the thinker function as 1, or 0 for a ceiling in stasis. The version text is "version 110", like linuxdoom, so DOS 1.9 files ("version 109") are refused, as linuxdoom does. `tools/savegame.js` checks every field against the offsets clang gives for the C headers on i386.
  - The buffer starts at `SAVEGAMESIZE` (0x2c000, as in C) and grows (`saveg_grow`): linuxdoom stops with "Savegame buffer overrun" above it, and some Freedoom levels need more (E3M9 of Freedoom 1: about 193,000 bytes).
  - On load, `tracer` is cleared (C keeps the dangling pointer of the file), as Chocolate Doom does: a revenant's homing missile flies straight after a load. An arch-vile attack that was going on does nothing: `target` is NULL after a load (in C too), so `A_VileAttack` returns first (linuxdoom crashes in `A_Fire`).
  - `target` is NULL after a load, in C too. Where C uses it without a check, `P_SubstNullMobj` (`p_mobj.js`, from Chocolate Doom) gives a dummy thing at (0,0,0) with no flags: `A_SpawnFly` (a flying cube of the boss shooter), `A_FatAttack1/2/3` (a mancubus attacking) and `P_AimLineAttack` (from `A_BFGSpray`, a flying BFG ball). linuxdoom crashes there; DOS reads address 0.
  - `P_UnArchiveThinkers` empties the boss shooter's targets (`numbraintargets`, `braintargeton`), which are not in the file. `A_BrainSpit` then finds them again with `P_FindBrainTargets` (the search of `A_BrainAwake`, made a function); with none on the map it stops with Chocolate Doom's "A_BrainSpit: numbraintargets was 0 (vanilla crashes here)", where C divides by zero.
  - Save files made by the port before this format (its first version, earlier on 2026-12-18) can not be loaded any more (the layout changed).
  - `-loadgame` is not supported: it only prints a message.
- **Video** (`i_video.js`).
  - The canvas `i_canvas` (made by `embedDoom`, no id), 320x200 palette indices converted through `i_palette` (Uint32 RGBA). `I_InitGraphics` only sets it up and adds the listeners when there is one (the tools run without).
  - `embedDoom` stretches the canvas over its element (`width: 100%; height: 100%`, `image-rendering: pixelated`), and the CSS of `Doom.htm` makes `#game` the whole window (`position: fixed`, its four sides at 0), on purpose (see "The user"). No JS depends on the displayed size: the mouse uses `movementX`/`movementY`.
  - The game starts with screen size 10 (`screenblocks`, in the defaults table of `m_misc.js`): a 320x168 view with the status bar below, no border. Linuxdoom's default is 9 (a 288x144 view with a border). Since nothing is stored, every visit starts at 10; `-` and `=` change it.
  - Keys are queued and posted in `I_StartTic`. `xlatekey` gives the game what X gives the C version: the keysym of the key in the user's layout without Shift (`-` is the key marked `-` on any layout).
    - A browser only gives the character typed with the modifiers (`KeyboardEvent.key`) and the place of the key (`code`), so `i_keychars` remembers what each key typed alone (no Shift, AltGr or Alt). A key not pressed alone yet, with a modifier, gives its letter in lower case, or else its character on a US keyboard (`I_USKeyChar`).
    - The keysyms C does not translate go to the game as they are, with X's numbers (`i_keysyms`, `i_keypadsyms`): Home, Caps Lock, the keypad keys (KP_Home, not KP_7, whatever Num Lock says)... They are no DOOM keys, but count as "any key" (they open the menu during the demos). The keypad `-` and `=` are `KEY_MINUS`/`KEY_EQUALS`, as in C.
    - The key up event sends what the key down sent (`i_codekeys`), even if Shift was released in between.
    - So on Spanish and Latin American layouts no key gives `=` (screen size up is only in the menu), as with linuxdoom under X, unless the key is given to `embedDoom` (as `Doom.htm` does, see below).
  - **Keys given to `embedDoom`** (`i_embedkeys`, `i_main.js`). Each option names a key by its place, a `KeyboardEvent.code`. `I_CodeToKey(code)` (`i_video.js`) gives the Doom key that place sends on a US keyboard, as `xlatekey` would. `I_OnKeyDown` sends `i_keybindings[e.code]` when the code is there, and else calls `xlatekey`; the key up sends what the key down sent (`i_codekeys`).
    - The 10 keys of `default.cfg` (`up`, `down`, `left`, `right`, `strafeleft`, `straferight`, `fire`, `open` = `key_use`, `strafe`, `run` = `key_speed`): the Doom key of the code becomes the default of the setting (`defaultvalue`, given to the game by `M_LoadDefaults`), so the old key no longer does it, as with a `default.cfg`, and a letter still types that letter (cheats). A key at 256 or above (keypad, Home...: past `gamekeydown[]`) keeps the C default of the setting, and the code sends that key.
    - The others are fixed in the C code: `weapon1` to `weapon8`, `map`, `mapfollow`, `mapgrid`, `mapmark`, `mapclear`, `mapbig`, `menu`, `pause`, `help`, `save`, `load`, `volume`, `detail`, `quicksave`, `endgame`, `messages`, `quickload`, `quit`, `gamma`, `smaller`, `larger`, `spy`. The code sends that fixed Doom key, and the original key still does it too.
    - `Doom.htm` gives every key at its US place, so the game keys work at those places on any layout (digits on AZERTY, `Minus` and `Equal` on Spanish keyboards). The other keys (cheats, `y`/`n`, letters in the menu, the keypad) still go through `xlatekey`.
  - A click on the canvas locks the mouse pointer. The canvas has no `cursor` style: the normal pointer shows until the lock.
  - The browser may refuse the lock (a click right after Esc released it, no focus; headless Chrome always refuses). `requestPointerLock()` goes through `I_WhenDone` with `I_PointerLockRefused`, so a refusal is not an uncaught error in the console; the next click tries again.
- **Full screen.** `requestEmulatorFullscreenDoom()` (`i_main.js`) asks the browser to show the element of `embedDoom` (`i_container`) on the whole screen.
  - It does nothing before `embedDoom`, without a user gesture (`navigator.userActivation.isActive` false: Chrome would warn in the console), or when an element is already on the whole screen (`document.fullscreenElement` and the prefixed names; the user's snippet read them from the element, where they never are).
  - It calls `requestFullscreen` or a prefixed one, through `I_WhenDone` with `I_FullscreenRefused`, so a refusal is silent; all of it is in a `try`.
  - `Doom.htm` calls it from a `keydown` listener of its own (on `document`, added in its `load` listener) on Ctrl+F or Cmd+F (`event.ctrlKey || event.metaKey`, `event.code === "KeyF"`), with `preventDefault`, so the browser's own Ctrl+F does not open. A key press counts as a gesture. Ctrl and F still go to the game too (fire; follow mode in the map).
- **Save, load and sound keys of the page** (History 35, `i_main.js`).
  - `downloadSavegameDoom()` and `uploadSavegameDoom()` do what the quicksave and quickload keys do: they run `M_QuickSave` (save, download `Doom.dsg`, sound `sfx_swtchx`; "oof" with no game; nothing outside a level) and `M_QuickLoad` (the file chooser; `QLOADNET` in a netgame).
  - They do not post the F6/F9 keys: `I_PageCall` queues the function (`I_QueuePageCall`, `i_video.js`) and `I_StartTic` runs the queue after posting the keys (`I_RunPageCalls`), in the game loop and its `try`. So they also work with the menu open (F6 and F9 do not): on the title screen the Ctrl of Ctrl+2 reaches the game first and opens the menu, as any key does during the demos, and a posted F9 then did nothing. Without the sound of the key itself (`sfx_swtchn`).
  - The file chooser opens a few ms after the key, like F3 and F9 (the user activation lasts about 5 s).
  - `toggleSoundDoom()` calls `I_ToggleSound` (`i_sound.js`): the sound effects and the music go through one GainNode, `audio_output` (made by `audio_create`, connected to the destination), whose gain is 0 (`audio_muted`) or 1. The menu volumes are not touched, the music goes on silent (it comes back at the place it has reached), and the state is kept if the AudioContext does not exist yet.
  - None of them does anything before `embedDoom`; the save and load ones also nothing before the graphics or once the loop has stopped (an error, or the end of the game).
- **Network.** Only the single-node path. Packets go to node 0 through the "rebound" packet of `d_net.js`. `netgame` is set by demos with a second player, as in C. `-net`, `-dup` and `-extratic` are ignored; `-port` only prints "using alternate port N", as C does without `-net`.
- **Sound effects** (`i_sound.js`). Each effect is an AudioBufferSourceNode with left and right gains (linuxdoom's stereo separation), merged and connected to `audio_output`, the GainNode that `toggleSoundDoom` turns off and on (the music goes there too).
  - The volumes given to `embedDoom` (`soundVolume`, `musicVolume`) are the defaults of `sfx_volume` and `music_volume`.
  - The AudioContext is created in `I_InitSound` only if `navigator.userActivation.hasBeenActive` (the user already clicked, for example on the file input).
  - Otherwise it is created by `I_ResumeAudio` on the first keydown, mousedown or touchend that is a real user gesture (`navigator.userActivation.isActive`). Esc or a lone modifier key does not count.
  - The listeners are added in `I_InitSound`, never at page load, and removed in `I_ShutdownSound`.
  - Each of those gestures also resumes the context if it is suspended (mobile background, or a pause whose resume the browser refused), through `I_WhenDone`.
  - Effects started before the context exists are dropped.
  - They behave like DOS, not like linuxdoom's sound server: the `snd_channels` (3) channels of `s_sound.js`, `I_StopSound` and `I_UpdateSoundParams` work, and the full volume of the menu (15) is the full output volume (the sound server got 0..15 where its mixer expected 0..127). The lumps are read like DMX (16 padding samples skipped at each end, very short sounds silent, the rate of the lump); a sound the WAD lacks plays `DSPISTOL`, except the four sounds of `I_OldSfxName` (see "IWAD detection"). See PORTING.md.
  - The pitch is ignored, as in DOS 1.666 and later (the user chose DOS). linuxdoom's sound server played most sounds up to about 19% faster or slower, at the random pitch of `S_StartSoundAtVolume`; that function still makes the `M_Random` calls of C.
  - While the window does not have the focus the context is suspended (`I_PauseAudio`) and then resumed (`I_ContinueAudio`); see "Main loop".
- **Music** (`i_music.js`, `i_opl.js`).
  - `i_opl.js` is a YM3812 (OPL2) emulator written for this project. The instruments come from GENMIDI.
  - MUS and standard MIDI lumps are both played (Freedoom's music is MIDI).
  - `I_RenderMusic` makes the samples on the main thread, and they are played like the sound effects, with the Web Audio every browser has had since 2011-2013:
    - `I_UpdateMusic` runs on every display frame (`I_LoopFrame` in `i_system.js` calls it, also during the wipe).
    - When less than 0.1 s (`MUSIC_LOWWATER`) is scheduled, it renders one block up to 0.25 s (`MUSIC_HIGHWATER`) into an AudioBuffer, and starts an AudioBufferSourceNode exactly where the previous block ends (`start(music_nexttime)`), through the music GainNode (`music_gainnode`, then `audio_output` of `i_sound.js`).
    - When nothing is left scheduled (at the start, or after the page was in the background, where the browser stops the frames and so the music and the game), it starts again `MUSIC_RESTART` (0.05 s) ahead.
    - It is time based: about 6 blocks per second at any refresh rate.
  - No AudioWorklet (it only exists since 2018-2021, needed a Promise and a code string) and no ScriptProcessorNode (deprecated, Chrome warns).
  - The tuning follows DMX: note 0 = 16.35 Hz (`MUSIC_NOTE0_FREQUENCY`), as Chocolate Doom does.
  - A MUS controller value above 127 is 127, as in Chocolate Doom's `mus2mid` (MUS values have 7 bits).

## Interfaces between modules that differ from C

These were agreed between the modules. Keep them consistent.

- **Thinkers:** objects with `prev`/`next`/`func`. Removed thinkers have `func = THINKER_REMOVED` (-1); `func = null` means stasis.
- **States:** `state.action` is a function, called as `action(mobj)` or `action(player, psp)`.
- **Pointer arithmetic:** a JS-only `index` field on sectors, lines, states, `S_sfx`, `mobjinfo`, etc.
- **Struct copy:** a `copyFrom(src)` method.
- **Patches:** `W_CacheLumpNum`/`Name` return Uint8Array views; never modify them. `W_CachePatchNum`/`Name` return a parsed `patch_t`.
  - `W_LumpLength`, `W_ReadLump` and `W_CacheLumpNum` stop with their C message for any number outside `[0, numlumps)`, a negative one or `NaN` included (printed with `%s`, since `%i` of `NaN` gives 0). A PWAD with its own `F_START`/`F_END` gives such a `NaN` through `flattranslation[]`.
  - Every loop that walks the posts of a column (`V_DrawPatch`, `V_DrawPatchFlipped`, `R_DrawColumnInCache`, `F_DrawPatchCol`) also stops at the end of the lump: past it the bytes are `undefined`, never 0xff, and a damaged patch hung the page.
- **Angles and sides:** `R_PointToAngle2` returns an unsigned angle. `R_PointOnSide` and `R_PointOnSegSide` return the numbers 0 and 1.
- **Renderer data:**
  - `colormaps` is the whole COLORMAP lump; `colormapviews[i]` holds 256-byte views.
  - `R_GetColumn` returns the array and leaves the offset in `getcolumnofs`. `dc_source` goes with `dc_sourceofs`.
  - `ds_p`, `vissprite_p`, `lastvisplane` and `lastopening` are indexes.
  - The renderer limits grow instead of overflowing.
- **Play code:**
  - The `p_local.h` constants are in `p_mobj.js`.
  - `spechit` and `intercepts` grow; `intercept_p` is an index; `blockmaplump` is a Uint16Array. `P_BlockLinesIterator` also ends a list at the end of the lump and skips a line number past `lines[]` (a damaged BLOCKMAP).
  - `sector.lines` is an array of its own per sector. The global `linebuffer` keeps all of them one after the other, as the C buffer does, and `sector.linesofs` is where the lines of a sector start. `P_SectorLine(sector, i)` (`p_spec.js`) reads `sector->lines[i]` as C does, also past the lines of the sector; `getSide`, `getSector`, `twoSided` and `EV_DoDonut` use it.
  - `twoSided` also gives 0 for a line marked two sided that has no second side (a broken map), so `getSide` and `getSector` never read `sides[-1]`. A manual door on a line without that side stops with Chocolate Doom's message ("EV_VerticalDoor: DR special type on one-sided linedef").
  - `getNextSector` gives `null` also for no line (`P_SectorLine` past the end of `linebuffer`). `EV_DoDonut` stops, with Chocolate Doom's warning, when the first line of the sector has no sector behind it (`s2` NULL; C reads address 0).
  - `P_SubstNullMobj(mobj)` (JS only, `p_mobj.js`, from Chocolate Doom) gives the mobj, or for `null` one dummy `mobj_t` (`p_dummymobj`) put back at (0,0,0) with no flags each time. Use it where C reads a `target` that a load leaves NULL without a check (see "Save games").
  - `P_FindBrainTargets()` (JS only, `p_enemy.js`) is the search that `A_BrainAwake` did; `A_BrainSpit` calls it when the list is empty.
- **Tables and names:**
  - `FineSine(i)` (JS only, `tables.js`) is `finesine[i]` as C reads it, also with a negative index (C then reads `finetangent[]`). Used by `G_CheckSpot` and `R_ScaleFromGlobalAngle`.
  - `FineTangent(i)` (JS only, `tables.js`) is `finetangent[i]` as C reads it, also past the end of the table (C then reads `finesine[]`). Used by `R_RenderSegLoop`.
  - `strupr(s)` (`w_wad.js`) returns `s` with only `a`..`z` in upper case, like `toupper` in the C locale. Lump and texture names use it, never `toUpperCase()`, and so does `M_CheckParm`.
  - `M_ArgChar(arg)` (JS only, `m_argv.js`) is `arg[0]` as C reads it: a signed char, the first byte of the UTF-8 form, 0 for an empty or missing argument.
- **Messages:** `I_Error`, `printf` and `sprintf` treat their first argument as the format, so a name (file, lump, texture) goes in as a `%s` argument, as in C, never joined into the format: a `%` in it would be read as a format. Pass the format and its arguments straight to `I_Error`, not `I_Error(sprintf(...))`, which formats twice. A message kept in a variable goes in as `I_Error("%s", msg)`. PORTING.md says the same (it used to say to build the message by joining strings).
- **HUD and status bar:**
  - HUD widgets get a function that gives their "on" flag, called as `on()` (`HU_Start` passes `function () { return message_on; }`, and the same for `chat_on` and `always_off`). Before History 31 they got the name of a global, read as `GLOBAL[name]`.
  - `st_lib` widgets get getter functions instead of pointers.
  - `cheatseq_t.p` is an index (-1 = NULL).
- **Defaults:** each entry of the `m_misc.js` defaults table is `new default_t(name, get, set, defaultvalue)`, with functions that read and write its variable (`chat_macros[N]` for the chat macros); `M_GetDefault(def)` and `M_SetDefault(def, value)` call them. `embedDoom` changes `defaultvalue` (found with `I_FindDefault(name)`). Before History 31 the table named globals, read and written through `GLOBAL` (`this`), which the function of all the code does not give.
- **Page:** `embedDoom(config)`, `requestEmulatorFullscreenDoom()`, `downloadSavegameDoom()`, `uploadSavegameDoom()` and `toggleSoundDoom()` (JS only, `i_main.js`) are the only names the page gets (rule 8).
  - `globals` (top of `Doom.js`): `browser` (a page or not), `node` (Node's `global`, or `{}` in a page), `process`, `window` (`window`, or `global` in Node), `document`.
  - `i_main.js`: `GAMEFILENAME` (`"gamefile.wad"`), `i_embedkeys` (option, then the name of a setting or a fixed Doom key), `i_embedded`, `i_container`, `I_FindDefault(name)`, `I_IsVolume(v)`, `I_FullscreenRefused`, `I_PageCall(func)`.
  - `i_video.js`: `I_CodeToKey(code)` (0 for a code the port does not know), `i_keybindings` (code to Doom key), `i_pagecalls`, `I_QueuePageCall(func)` and `I_RunPageCalls()` (called by `I_StartTic`).
  - `i_system.js`: `i_logbox` and `i_messagebox` (`null` in the tools: `I_Printf` then only writes to the console, and `I_ShowMessage` shows nothing); `i_startedcallback` and `I_GameStarted()` (`cbStarted`).
  - `i_sound.js`: `audio_output` and `audio_muted`, `I_GetAudioOutput()` (used by `music_startOutput`) and `I_ToggleSound()`.
- **Sound:**
  - `S_AdjustSoundParams` fills an object `{vol, sep, pitch}`.
  - Sound volumes reach `i_*` on the 0..15 scale of the menu.
- **Saves:** `p_saveg.js` writes and reads field by field the bytes that linuxdoom writes with `memcpy` on a 32-bit PC (see "Save games" above). The `saveg_write*` helpers grow `savebuffer` past `SAVEGAMESIZE`.
  - `G_DoSaveGame` downloads the save (`I_DownloadFile`) instead of writing a slot file. `G_LoadGame`/`G_DoLoadGame` read it from `m_files`, where `M_LoadFile` put the chosen file.
  - `G_CheckSaveGame(data)` (JS only, `g_game.js`) tells whether some bytes are a save game this game can load; it calls `P_CheckSaveGame(data, p, ingame, lumpnum)` (JS only, `p_saveg.js`) for the part after the header. A change to the save format must change `P_CheckSaveGame` too. `I_ChooseFile(extension, callback)` (JS only, `i_system.js`) gives the callback the bytes of the chosen file, or `null` if the browser could not read it.
  - `saveg_readBoolean` gives `false`/`true` for 0 and 1, and keeps any other value as a number (a linuxdoom file can hold one in `crush`, a field C never sets for stairs); `saveg_writeBoolean` writes such a number back as it is. `T_MovePlane` tests `crush === true`, as C tests `crush == true`; everywhere else such a number counts as true.

## Testing

The tools are in `tools/` (Node 18+, Chrome). `tools/README.md` describes them, and each script documents its options at the top. `tools/out/` gets the output. `node_modules/` (acorn), `out/` and `refdoom/build/` are in `tools/.gitignore`. The tools read `Doom.js` through `tools/doomsource.js`, which blanks the first and last line of the function of all the code: for them the names inside are globals, as before History 31. `doomsource.inline()` gives the code of the script of `Doom.htm`; `browser.js` uses it to tell the names of the page from those of the game.

From History 38 to 42 the tools did not run (the code formatted with the user's Prettier): `doomsource.js` looked for the last line `})();`, which is now `})()`, and `check.js` wanted the `;` of `"use strict";` (without it, the `;` that starts `;(function` ends the directive) and the section lines at the start of the line (they are indented by 2 spaces now). History 42 fixed the three. Most results below are from before History 38; "ESLint style" lists what was run again in 42.

After any change, run what applies:

```
node tools/prettier                         # the user's Prettier: every file in its format (node tools/prettier fix writes it)
node tools/eslint                           # the user's ESLint: nothing in Doom.js and tools/*.js (what it finds elsewhere: see History 42)
node tools/check.js --load                  # ES5 syntax and library (also the script of Doom.htm), duplicate/undeclared globals, load order, storage APIs (by section), the function of all the code and what it gives the page
sh tools/refdoom/build.sh ../DOOM/linuxdoom-1.10   # once: builds the C reference
node tools/demotest.js --wad ~/Downloads/DEMO.WAD  # C vs JS trace, every tic, every demo
node tools/demotest.js --wad freedoom1.wad
node tools/demotest.js --wad freedoom2.wad
node tools/headless.js --wad X.wad --every 350 -- -timedemo demo1   # PNG screenshots, look at them
node tools/browser.js --wad X.wad           # real Chrome from file:// (a copy of the page with the names as globals); console must be clean
node tools/browser.js --wrapped --wad X.wad # the page as it is: Doom.js gives only its five functions
node tools/browser.js --url "http://127.0.0.1:8001/Doom.htm?demo" --wad X.wad --steps tools/steps/demo-button.json   # the play button of ?demo (serve the project first, see "Origin check" below)
node tools/browser.js --wrapped --wad X.wad --steps tools/steps/fullscreen.json   # Ctrl+F / Cmd+F ask for full screen
node tools/browser.js --wad X.wad --steps tools/steps/page-keys.json   # Ctrl+1 save, Ctrl+2 load, Ctrl+3 sound off/on
node tools/browser.js --wad X.wad --steps tools/steps/save-load-quit.json   # save (download), load (file chooser), quit (with its sound)
node tools/savegame.js --wad X.wad --demo demo1 --specials   # save file = linuxdoom i386 layout, field by field
node tools/browser.js --es5 --wad X.wad --steps tools/steps/music.json   # music in Chrome with the ES5 library only
node tools/browser.js --wad X.wad --steps tools/steps/focus.json   # pause on blur, resume on focus
node tools/browser.js --wad X.wad --args "-playdemo demo1" --steps tools/steps/refresh-rate.json   # 120/144/240 Hz in Chrome
node tools/headless.js --wad X.wad --hz 240 --frames 4800 --quiet -- -playdemo demo1   # simulated 240 Hz monitor
```

Current results:

- Every demo matches the C build on every tic: DOOM 1.9 shareware demos 1–3 (10,996 tics), Freedoom 1 demos 1–4 (23,384), Freedoom 2 demos 1–4 (15,513). This holds with and without the renderer, and with only the ES5 library (`headless.js` always runs that way now).
- Music (`music.json`, in Chrome as is and with `--es5`): about 6 blocks per second, 0 restarts (never ran out), at least ~100 ms scheduled ahead, through the title screen and through a new game (wipe, level load, E1M1). The default steps and `save-load-quit.json` also pass with `--es5`, with a clean console.
- Focus (`focus.json`, Chrome as is and with `--es5`): after a "blur", 0 tics in 2 s, the player does not move, the audio is suspended and the scheduled music stays the same; after "focus", 1 tic in the first two frames, then 35 tics/s, audio running, the held arrow key released (the player only slides on its momentum). Clean console.
- ES5: `check.js` finds no later library use; the only `.then` calls are the two lines of `I_WhenDone`. A scripted game through menus, saves, intermission and finale, and the music (MUS and MIDI), run without error in the ES5-only engine, and the music samples are identical to those made with the full library.
- `-playdemo` (the normal loop) was checked with Freedoom 1 demo 2 and DOOM 1 demo 1, and matches too, with no extra tic at the end.
- In Chrome: 35 tics/s, no global clashes (in the copy of the page), clean console.
- Save games (`save-load-quit.json`, Chrome as is and with `--es5`, clean console):
  - SAVE GAME in the menu downloads `Doom.dsg` (25,718 bytes on E1M1) and closes the menu; `SaveDef` and `LoadDef` no longer exist.
  - After the player moves, LOAD GAME opens the file chooser; given `Doom.dsg`, the player is back at the exact saved position and angle, and the menu is closed. F3 does the same, and so does F9, with the sounds `swtchn` (the key) and `swtchx` (after loading), as in C.
  - A file that is not a save game (`Doom.htm`) shows the `LOADBAD` message. A chooser closed without a file leaves the menu open, with no message.
  - A save game of other WAD files (scratch steps): in a Freedoom 2 game on MAP03, F3 with a DEMO.WAD save game of E1M3 shows `LOADBAD`, the player stays where it was, and the game goes on (35 tics/s); clean console.
  - Quit: 0.5 s after the "y", the game is waiting (`i_waitthen`), the quit sound is playing (1 sound), no tic runs, and the message is not shown yet; after the 1.5 s, "Thanks for playing." and the loop stopped.
  - Reload: no `localStorage`, no IndexedDB, no cookies, and no save game left in memory.
  - `browser.js` keeps the downloads in `tools/out/downloads` (`downloaded` step) and answers the file chooser with the `nextFile` step (Chrome's `Page.setInterceptFileChooserDialog`).
  - In `headless.js` (ES5 library only), with `I_DownloadFile` replaced to catch the bytes and `M_LoadFile` called with them: same results (a valid `Doom.dsg` with the description "E1M1", the exact position back after loading, `LOADBAD` for bad bytes and for `null`).
- Save format (`savegame.js`): every field of every player, mobj and special thinker in the file is where linuxdoom on i386 has it, with 0 in the pointers and the padding: DOOM 1 demo 1 (E1M5, with `--specials`: 4 ceilings, one in stasis, 2 floors with a texture change), Freedoom 1 demos 1–4 (E1M6, E2M4, E3M9 with 3 players, E4M6), Freedoom 2 demos 1–4 (MAP03, MAP10, MAP22, MAP23 with 2 players, and MAP03 with `--specials`). Loading and saving again gives the same bytes but `floorz`/`ceilingz` of a few mobjs. E3M9 (193,814 bytes) and MAP23 (182,522) are above the 180,224 bytes of `SAVEGAMESIZE`.
- `-record` (a scratch script, not in `tools/`): recording with keys and `q` downloads `mydemo.lmp` (1,666 bytes, the same as the copy in memory); the shareware IWAD + `mydemo.lmp` with `-playdemo mydemo` (the page of that time took both files; since History 31 only the tools can give the `.lmp`) plays without the shareware error, and its 413 tics are the same as when recorded. The shareware IWAD + another `.lmp` still stops with "You cannot -file with the shareware version", as in C.
- Small fixes (scratch script): Freedoom 1 (retail) has 29 switches (episode 1 and 2 entries) and a switch of E2M1 flips; `idmus` + `1` + right arrow stops with "Bad music number -130", as in C; the respawn fog of `G_CheckSpot` gives the values of Chocolate Doom's table for the 8 angles.
- Fixes of the second review (scratch scripts, not in `tools/`):
  - `-skill 0` (and `-skill -`, `-skill 5`) starts on nightmare (fast monsters, respawn, 116 things on E1M1 of the shareware IWAD), and a recording made with it writes skill 4, as in C.
  - Skies: Freedoom 1 (retail) E1 SKY1, E2 SKY2, E3 SKY3, E4 SKY4, also on the next level; Freedoom 2 MAP01 and MAP11 SKY1, MAP12 to MAP20 SKY2, MAP21 and later SKY3, also on the next level.
  - The par time of MAP33 is 0 (MAP32: 1,050 tics). Its intermission then stopped with an internal error (`lnames[32]`); fixed in History 30.
  - `I_Error` while recording: the demo is downloaded, the overlay shows "boom 7" and "Demo rec.lmp recorded", graphics shut down, loop stopped.
  - A `lowerAndChange` floor whose loop goes past its sector's lines (a map built in Node) runs as in C, without an error; a donut on a sector without lines uses the first line of the next sector.
  - `strupr` changes only `a`..`z`; lump and texture names are found in either case; `FineSine(-1)` is `finetangent[4095]`.
  - Keys in Chrome (synthetic `KeyboardEvent`s with the `key` and `code` of other layouts, as is and with `--es5`): Spanish `-` key 0x2d, `'` key 0x27, `¡` key 0xa1, `ñ` 0xf1; Shift+1 never pressed alone 0x31; Spanish `+` with Shift 0x2b (learned); QWERTZ `z` 0x7a; Caps Lock W 0x77; AltGr+e 0x65; keypad 7 0xff95 (Num Lock on), keypad 4 0xff96 (off), keypad `-` 0x2d, `+` 0xffab, Enter 0xff8d, `=` 0x3d; Home 0xff50; Caps Lock 0xffe5; dead key 0xfe51; Delete 0x7f; Cyrillic 0x1000444; the key up gives the same code as the key down. Home opens the menu during the demos.
  - `browser.js` no longer finds global clashes, with the new check (it finds `open`, `close` and `name` in a test list).
- Fixes of the third review (scratch scripts, not in `tools/`; the game run in Node with the ES5 library only, functions called directly):
  - `idclev` typed into `ST_Responder`. Freedoom 2: `15`, `07`, `32` and `40` are accepted, `00` and `41` refused; MAP15, MAP07 and MAP32 load; MAP33 stops with "W_GetNumForName: map33 not found!" and MAP40 with "Bad music number 72", as in C. Shareware: `13` gives E1M3, `21` is refused. Freedoom 1 (retail): `42` gives E4M2, `51` is refused.
  - `-port 1234` prints "using alternate port 1234" (in Chrome too, with `--es5`). `-playdemo demo1` without the file prints " couldn't open demo1.lmp" and plays the lump. `-playdemo a%dz` stops with "W_GetNumForName: a%dz not found!".
  - `M_ArgChar`: `1` 49, `é` -61, `€` -30, U+1F600 -16, U+100000 -12, empty 0. With Freedoom 1, `-warp é 1`, `-warp 1 é` and `-episode é` start E1M1, and `-skill é` nightmare, as in C. `-s\u212aill` (a Kelvin sign) is not taken for `-skill`; `-WaRp` is `-warp`.
  - `saveg_readBoolean` of 0, 1 and 5 gives `false`, `true` and 5, and `saveg_writeBoolean` writes 0, 1 and 5. A blocked floor going up with `crush` 5 goes back, as in C; with `true` it keeps crushing.
  - `T_Glow` going down from -32764 gives 32764; `T_FireFlicker` with a `minlight` of 32783 gives -32753 (C shorts).
  - `FineTangent`: 4096 gives `finesine[0]`, 8191 gives `finesine[4095]`.
  - `twoSided` of a line marked two sided without a second side is 0; `EV_VerticalDoor` on such a line stops with "EV_VerticalDoor: DR special type on one-sided linedef".
  - MUS: controller values 200 and 100 give 127 and 100; an instrument of 200 gives 72 (7 bits). `render-music.js` D_E1M1 is unchanged (peak 0.724, RMS 0.1064); `music.json --es5`: 6.1 blocks/s, 0 restarts.
- Save games of other WAD files (scratch script, Node, ES5 library only): 195 save games made during the 11 demos, about every 250 tics (43 of DEMO.WAD, 92 of Freedoom 1, 60 of Freedoom 2, with 1 to 3 players), are all accepted by `G_CheckSaveGame` in the game that made them, and all refused in the other two (390 of 390). Also refused: a DEMO.WAD save of E1M5 with E1M3 written in its header, and one cut short. With `M_LoadFile` in a Freedoom 2 game, the DOOM 1 save of E1M5 shows `LOADBAD` and nothing changes (same map, same player position); a Freedoom 2 save of MAP10 loads.
- Refresh rate: `refresh-rate.json` in Chrome gives 35.0 drawn frames/s and 35.0 tics/s with the native 60 Hz and with a 120, 144 and 240 Hz clock (at "240 Hz" the timer reaches about 206 loop frames/s). In `headless.js` with `--hz` 30, 50, 60, 75, 120, 144, 165, 240 and 360, `-playdemo demo1` gives the same per-tic trace, 35 drawn frames/s (30 at 30 Hz) and exactly 35 tics/s once the opening wipe is over.
- DOOM 1.1 IWAD (the user's `DOOM1.WAD`):
  - `headless.js`: "DOOM Registered Startup"; all 27 levels load with `-warp`; the intermissions of the 3 episodes (with their animations) and the 3 finales (HELP2, VICTORY2, the bunny scroll and END0-6) run; the title loop refuses the 3 demos and goes on (1,200 frames); `-playdemo demo1` and `-timedemo demo1` stop with "Demo is from a different game version!" (before History 30, an internal error); the skill menu has 4 items and the cursor wraps; `I_OldSfxName("getpow")` gives `itemup` (with DEMO.WAD, `getpow`).
  - Chrome (as is and with `--es5`): registered, 3 episodes, 4 skills, E2M1 with the whole status bar (320x32), clean console. F3 with a DEMO.WAD save game of E1M5 (a level that 1.2 changed) shows `LOADBAD` and the game goes on; one of E1M3 (the same level in 1.1 and 1.9) loads.
- Fixes of the fourth review (scratch scripts, not in `tools/`; the game run in Node unless Chrome is named; the damaged WADs, demos and save files were made by the scripts):
  - Save games after a load: a MAP30 save loaded in a new session plays on (the cubes find their targets again); a flying cube, a BFG ball and a mancubus in the middle of its attack play on after a load (they stopped with an internal error).
  - Crafted save files refused: a psprite in `S_POSS_STND`, a monster in `S_PISTOL`, `A_Lower` with no pending weapon, health -1000, a one sided line saved as two sided, and three crash files of the reviewers. A DEMO.WAD file with a thing of sprite 14 (`BFGG`, which the shareware IWAD lacks) loads, then stops with "R_ProjectSprite: invalid sprite frame 14 : 0" when drawn (a message, as a new game with that thing gives).
  - All 195 save games of the 11 demos still load in their own game, and the other two games refuse them (152/152, 103/103, 135/135).
  - Demos: a demo shorter than its header, one whose console player is 5, and one whose console player is not in the game stop with "Demo has a bad header!" with `-playdemo`. `-maxdemo -5` and `0` stop with "-maxdemo must be at least 1", `99999999999` with the `Z_Malloc` message; `-maxdemo 1` records.
  - MAP33 (Freedoom 2 + a PWAD with a MAP33 made by the script): `-warp 33` and `idclev33` give the automap title ""; the intermission shows "Finished!" only (screenshot checked).
  - Damaged patches (a column past the lump, no 0xff end, a narrow PFUB1): `V_DrawPatch`, `V_DrawPatchFlipped`, `F_DrawPatchCol` and `R_DrawColumnInCache` return at once (they looped forever).
  - A PWAD with its own `F_START`/`F_END` on Freedoom 1 stops with "W_CacheLumpNum: NaN >= numlumps". A texture with a negative width stops with "R_InitTextures: bad size of texture AASTINKY", one with a patch number past PNAMES with "Missing patch in texture AASTINKY".
  - A donut whose first line is one sided prints the warning and returns 1. A sound lump at 1 Hz is silent; at 2,000 Hz it is resampled, at 11,025 Hz played as before.
  - " couldn't open NAME" is printed at the place of the file in the list, as in C.
  - Chrome: after an `I_Error` during the start, a new choice of files does nothing (before, the page started a second game); with `--es5` and DEMO.WAD the default steps, `save-load-quit.json`, `music.json` (6.2 blocks/s, 0 restarts) and `focus.json` pass, clean console, no global clashes.
- `embedDoom` and the function of all the code (History 31; Chrome with DEMO.WAD unless another WAD is named):
  - `check.js --load`: no problems; running `Doom.js` as it is gives the page only `embedDoom` and `requestEmulatorFullscreenDoom`. It reports a planted `let` or `[1].fill(0)` in the script of `Doom.htm`, code after the function ("WRAPPER" and "LEAK") and one more `globals.window[...]` ("LEAK").
  - `browser.js --wrapped` (as is and with `--es5`): those two names only, one canvas in `#game`, menu, walking and firing work (screenshots), clean console. The default steps on the copy: 70 tics in 2 s, audio running, no global clashes.
  - A page with other keys (scratch: `up` KeyW, `down` KeyS, `left` KeyA, `right` KeyD, `fire` Numpad0, `map` KeyJ, volumes 3 and 12): the log hidden; volumes 3 and 12; `key_up`, `key_down`, `key_left`, `key_right` 119, 115, 97, 100; `key_fire` stays 157 (Numpad0 is past 256); ArrowUp no longer moves and W does; Numpad0 fires (ammo 50 to 48); J opens the map; `iddqd` works.
  - 17 bad configurations each give their message and start nothing; a second call gives "already running"; `requestEmulatorFullscreenDoom` before the game does nothing.
  - A file that is not a WAD: the box shows "Wad file gamefile.wad doesn't have IWAD or PWAD id" over the log (screenshot).
  - `DOOM1.WAD` starts registered ("DOOM Registered Startup v1.10"), `DOOM2.WAD` commercial ("DOOM 2: Hell on Earth v1.10").
  - As before: `save-load-quit.json` (the quit box shows "DOOM", "Thanks for playing." and Restart), `focus.json`, `music.json` (6.2 and 6.1 blocks/s, 0 restarts), all with `--es5`; `refresh-rate.json` (35.0 drawn frames/s and 35.0 tics/s at 60, 120, 144 and 240 Hz); `headless.js --hz 240` (35.00 drawn frames/s); `savegame.js` DEMO.WAD demo1 `--specials` (round trip as before); `render-music.js` D_E1M1 (peak 0.724, RMS 0.1064).
  - `headless.js`: the message widget is on (`on()`), and the defaults are read and written through their functions (`key_up` 173; `chatmacro2`, "I'm OK.", set to "hi").
  - Every demo of the three IWADs still matches the C build with the renderer (10,996, 23,384 and 15,513 tics).
  - Full screen (`fullscreen.json`, `--wrapped`, as is and with `--es5`): Ctrl+F and Cmd+F in the game ask for `game` and are `defaultPrevented`; F alone, Ctrl+F before the game (also prevented) and a call 6 s after the last key ask for nothing (Chrome counts a key press as a gesture for about 5 s). Headless Chrome refuses; clean console.
- No options from the page (History 32): the page opened as it is (`--url`) with `?-warp%201%203%20-skill%204%20-nomonsters` in its address starts on the title screen ("startskill 2 ... startmap: 1 startepisode: 1"; screenshot), with the two functions only and a clean console. `browser.js --args "-warp 2"` with Freedoom 2 starts MAP02 (`doom2-automap.json`); `--args` with `--wrapped` is refused. `refresh-rate.json` with `--args "-playdemo demo1"`: 35.0 drawn frames/s and 35.0 tics/s at 60, 120, 144 and 240 Hz. `check.js --load` clean; the DEMO.WAD demos match the C build (10,996 tics).
- Origin check, tested in Chrome again after History 31: it works from `file://` (every `browser.js` run) and from the same origin over HTTP (the two functions, one canvas, the game plays). A page of another origin that loads `Doom.js` gets the error, and its own call fails with "embedDoom is not defined". Over HTTP the server's 404 for `favicon.ico` also showed in the console until History 33 (the page now has its icon in a `data:` URL). To test, serve the project with `python3 -m http.server 8001 --bind 127.0.0.1`, then run `node tools/browser.js --url http://127.0.0.1:8001/Doom.htm ...`. For the other origin, serve on another port a copy of `Doom.htm` whose script points to `:8001`.
- The page of History 33 (Chrome, DEMO.WAD; screenshots looked at; the failed reads and `?demo` from `file://` behave otherwise since the user's "Normalize code", see History 34):
  - `check.js --load`: no problems; `Doom.js` gave the page only its two functions of then. `browser.js --wrapped` prints them apart from the eight names of the script of the page.
  - Start (`file://`): the file button, the contact link, no play button, no canvas, the icon in the tab. Choosing the IWAD: one canvas in `#game`, buttons and spinner hidden, the input emptied; title, menu and a new game (E1M1) work; clean console. A file that is not `.wad` (`README.md`): nothing starts, the button stays, the input is emptied, nothing in the console. A `.wad` of random bytes: the box with "Wad file gamefile.wad doesn't have IWAD or PWAD id" and Restart (and that `I_Error` line in the console, as before).
  - `?demo` over HTTP (`demo-button.json`, as is and with `--es5`): the play button only; a click reads `DEMO.wad` (one request), starts the game and a new game; clean console. Without `DEMO.wad` on the server: the 404 line of the browser, the button back, no canvas. `?demo` from `file://`: the file button, the play button hidden, clean console.
  - The copy of the page, as is and with `--es5`: default steps (70 tics in 2 s, audio running, no global clashes, also with the names of the script of the page), `save-load-quit.json` (after the reload the file button shows again); `fullscreen.json --wrapped` as before. Clean console.
- `cbStarted` (History 34; Chrome, DEMO.WAD, scratch steps):
  - When `embedDoom` returns, the spinner still shows and the callback is pending; it is hidden at gametic 1, with the whole title screen drawn (64,000 lit pixels) and the start up log hidden.
  - `cbStarted` 5, `"x"` or `null`: "Error. 'cbStarted' must be a function.", nothing starts.
  - A callback that throws: the page's error in the console (as an uncaught exception), the game goes on at 35 tics/s.
  - A `.wad` of random bytes: the spinner hidden, the error box shown.
  - `?demo` over HTTP (`demo-button.json`), the default steps (as is and with `--es5`), `save-load-quit.json`: as before. The DEMO.WAD demos match the C build (10,996 tics).
  - `?demo` from `file://` with the page of History 34: the play button shows, a click gives the CORS error of Chrome ("... has been blocked by CORS policy ...", "net::ERR_FAILED"), no canvas, the spinner stays.
- Save, load and sound keys (History 35; `page-keys.json`, Chrome as is and with `--es5`, DEMO.WAD; clean console):
  - Title screen, Ctrl held then Ctrl+1: the Ctrl opens the menu (any key in the demos), then "oof", nothing downloaded.
  - In E1M1, Ctrl+1: `Doom.dsg` downloaded (25,718 bytes), `swtchx`. The `1` reaches the game: it chose the fist in one run; in another (with `--es5`) the 60 ms press of the test fell between two tics and the weapon stayed, and the Ctrl fired the pistol. (With the `stopPropagation` of a first version the weapon never changed; the user had it removed.)
  - Ctrl+2 with `Doom.dsg` given to the chooser: the player back at the saved position and angle, menu closed.
  - Ctrl+3: `audio_output` gain 0, menu volumes unchanged (sfx 8, music gain 0.533), music still scheduled; again: gain 1. An analyser on the output measured RMS 0.0229, then 0.0000 off, then 0.0083 on again (scratch).
  - Menu open, Ctrl+1: downloaded, `swtchx`, the menu stays open. After End Game (F7, y), Ctrl held then Ctrl+2 on the title screen: the save loads (E1M1, saved position), menu closed. (With F9 posted as a key, a first version, this did nothing: the Ctrl had opened the menu.)
  - `check.js --load`: `Doom.js` gives the page only its five functions; `browser.js --wrapped` prints the same five. `fullscreen.json` (listening before the page, as is and with `--es5`): Ctrl+F and Cmd+F ask for `game`, are prevented, and reach the game; F alone too. `save-load-quit.json`, `music.json --es5` (6.0 and 6.1 blocks/s, 0 restarts) and `focus.json --es5` as before (run before the save and load functions were moved from posting F6/F9 to `I_PageCall`, which does not touch the sound or the loop timing). The DEMO.WAD demos match the C build (10,996 tics).
- ESLint style (History 42; the old and the new code each in a scratch copy with the tools fixed, then the project itself):
  - Every demo of the user's IWADs matches the C build on every tic, with the renderer, with the old code and with the new: DEMO.WAD demos 1–3 (10,996 tics), `DOOM.WAD` (The Ultimate DOOM) demos 1–4 (8,738), `DOOM2.WAD` demos 1–3 (7,677). Freedoom was not at hand.
  - The old and the new code give the same 1,441 files, byte for byte: the traces of `demotest.js`, the `-playdemo` traces of `headless.js --dtrace` and 1,382 screenshots of `-timedemo` (every 20 frames) of the four IWADs (`DOOM1.WAD` 1.1 too, whose demos stop with their message), the music of `render-music.js` as WAV (D_E1M1 of DEMO.WAD, D_RUNNIN of `DOOM2.WAD`), and `savegame.js --specials` (demo 1 of DEMO.WAD and of `DOOM2.WAD`). Only the times of the logs differ.
  - Chrome, the new code, clean console: default steps (70 tics in 2 s, audio running, no global clashes), `--wrapped` (the five functions), `page-keys.json`, `save-load-quit.json` (also with `--es5`; `Doom.dsg` of 25,718 bytes, the saved position back), `focus.json`, `music.json --es5` (6.0 and 5.9 blocks/s, 0 restarts), `fullscreen.json --wrapped` (the same lines as the old code), `refresh-rate.json` with `-playdemo demo1` (35.0 drawn frames/s at 60, 120, 144 and 240 Hz), `demo-button.json` over HTTP (also with `--es5`).
  - `check.js --load`: no problems in 72 sections. The new `check.js` reports what the old one reports in planted files (a `let`, `.fill`, `localStorage`, code after the function, a name given to the page), takes `"use strict"` with and without its semicolon, and reports a file without it or with a statement before the function.
  - The user's ESLint and Prettier find nothing in `Doom.js` and the 10 tools. In the project: `check.js --load`, `demotest.js` with DEMO.WAD (10,996 tics) and `browser.js` (default steps) run.

What the tools do not cover:

- `-timedemo` uses `singletics`, so it does not go through `TryRunTics`, `NetUpdate` or the packet code. To test that path, use `headless.js --dtrace out.txt -- -playdemo demoN -nodraw`, then `cmptrace.js` against the reference trace (`demotest.js --keep DIR` writes it). Both traces have the same number of lines (`I_Quit` stops the tic, like `exit`).
- Save games: `savegame.js` checks the file against the offsets of the C structs (clang, i386), not against a save file made by a real 32-bit linuxdoom (none was at hand). Netgame respawns (`G_CheckSpot`) are not in any demo of the test set.
- `P_CheckSaveGame` refuses a file made for another level when its size does not fit the sectors and lines of the level, or a number is out of range. A file of other WAD files whose level has the same numbers of sectors, lines and sides, with every number in range, would still load, as in C: no crash, but the level would be wrong. The save tests used DEMO.WAD and Freedoom; the user's `DOOM1.WAD` (1.1) and `DOOM2.WAD` (1.9) were not in them (see History 28 for the 1.1 cases).
- A `-timedemo` run always ends with `I_Error: timed N gametics in M realtics`. That is normal.
- ES5 library: `headless.js` keeps `Date`, `RegExp` and properties with Symbol keys (the engine needs them), so a later method there is only found by `check.js`. The browser-only code (`i_video`, `i_sound`, the music output, `i_main`) never runs in `headless.js`; Chrome has the full library, so for that code only the static check of `check.js` counts.
- Refresh rate: `headless.js` advances its clock exactly one tic per loop frame unless `--hz` is given, so a normal run says nothing about other refresh rates. Headless Chrome always runs requestAnimationFrame at 60 Hz; `refresh-rate.json` imitates faster monitors with a timer, which Chrome does not run faster than about 200 times per second.
- `browser.js` uses Chrome's normal autoplay rule. Only `--autoplay` turns it off, and that hides audio warnings, so don't test audio with it. A `click()` called from page JavaScript is not a user gesture; use the `clickOn` step.
- Keys: only synthetic `KeyboardEvent`s in headless Chrome, with the `key` and `code` that the test chose for each layout. No real keyboard with another layout, and no Firefox or Safari, was tried.
- The `lowerAndChange` and donut cases of the shared line buffer were only tried on maps built in Node, not on a real WAD.
- The fixes of the third review were tried by calling the functions in Node: `idclev` through `ST_Responder`, not typed in Chrome; a two sided line without a second side made by changing a line in memory, not in a real WAD; `crush` 5 and the light levels set by hand. No MUS lump with a controller value above 127, and no save file of a real linuxdoom, was at hand.
- Save games: `browser.js` intercepts the file chooser, so the real dialog is never shown, and the download goes to a folder without asking. The keys are real key events, so the check that a user gesture opened the chooser does happen. To test the load in `headless.js`, call `M_LoadFile(bytes)` with the bytes yourself; `I_ChooseFile` does nothing without a `document`.
- The fixes of the fourth review were tried in Node with files made by scripts (damaged patches, BLOCKMAP, TEXTURE1/2, sound lumps, demos, save files, a PWAD with MAP33 for Freedoom 2), not with damaged files found in the wild. MAP33 was not tried with the user's `DOOM2.WAD` (it has no MAP33) nor with a BFG Edition `doom2.wad`. The dummy thing of `P_SubstNullMobj` copies Chocolate Doom; what DOS really reads at address 0 was not checked.
- A broken map can still stop with an internal error where C reads random memory and goes on; PORTING.md lists the cases the port handles.
- `browser.js` opens by default a copy of the page whose `Doom.js` has its names as globals. Only `--wrapped` and `--url` run `Doom.js` as the user gets it, and their steps can not read the game (the default steps then only count the canvases and look whether the buttons and the spinner are hidden).
- `?demo` was only tried on a local Python web server, not on the user's web site (GitHub Pages). The page asks for `DEMO.wad`, the name of the file in git; a server that tells case apart needs that exact name.
- Ctrl+1, Ctrl+2 and Ctrl+3 switch tabs in browsers. Headless Chrome has no tabs, so whether a real browser lets the page prevent that was not seen.
- `browser.js` gives Chrome a new profile each time, and Chrome then downloads one of its own components in the background, into the downloads folder of the run (`downloads.html.crdownload`, a CRX file, "Cr24"). It is not the game's; the `downloaded` step looks for its own name only.
- Full screen: headless Chrome always refuses it, so only the request is checked (asked for `#game`, silent refusal), never a page really on the whole screen. Not tried in a real window, nor in Firefox or Safari (the prefixed names).
- PWADs, `.lmp` and `.cfg` files can only reach the game through the tools (`headless.js --pwad`); the page gives the IWAD alone.
- The reference build is linuxdoom itself. It bounces charging lost souls off floors and ceilings in DOOM II too, which `doom2.exe` 1.9 does not. A DOOM II demo with lost souls may match refdoom but not DOS.
- `refdoom.patch` holds headless i_video/i_sound/i_net, the trace hook, demo version 109, 64-bit fixes, and two memory bugs found by AddressSanitizer. None of them change the game logic.

## History (what was done, 2026-12-18)

1. **Shared base, written first.** Types and helpers (`doomtype.js`), tables generated from C, structs (`r_defs`, `d_player`, `doomdata`...), WAD loading, video, wipe and the platform layer.
2. **Modules ported in parallel** by separate agents:
   - the play code in two halves (enemies, weapons, items and player; map objects, map utilities, collision, sight and level setup);
   - the specials and save games;
   - the game flow and misc;
   - the menu, HUD and finale;
   - the status bar, intermission, automap and cheats;
   - the renderer;
   - the sound with the OPL music;
   - a headless C reference build with a trace hook.
3. **Integration bugs found by the tests, all fixed:**
   - `d_net.js`: `starttic`, `numtics` and `retransmitfrom` of `doomdata_t` are `byte` in C. Stored untruncated, `ExpandTics` went wrong once `maketic` passed 512, and the game froze after about 15 s of play. Demos didn't catch it: `-timedemo` skips that code.
   - `w_wad.js` `ExtractFileBase`: C aborts on names longer than 8 characters (`freedoom1.wad`). It now cuts the name.
   - `wi_stuff.js`: linuxdoom tested the constant `commercial` (always true), so the DOOM 1 intermission animations were never drawn. Fixed to `gamemode === commercial`.
   - `r_draw.js`: the low-detail bugs of linuxdoom are fixed (as in Chocolate Doom).
   - `i_system.js` `I_Printf`: handles `\x08` (the `R_InitTextures` progress bar).
4. **The `tools/` folder** was made from the test scripts (paths relative to the project).
5. **Audio fixes after user feedback:**
   - The AudioContext was created or resumed by global listeners installed at page load: Chrome warned "The AudioContext was not allowed to start". The listeners now go in `I_InitSound` and only act on real gestures.
   - The ScriptProcessorNode (deprecated) was replaced by an AudioWorklet loaded from a `data:` URL. A `blob:` URL is refused on `file://`. (The worklet was removed later, see 17.)
6. **Page changes asked by the user:**
   - The CSS moved from `css/doom.css` into a `<style>` block in `Doom.htm`, and the `css/` folder was removed.
   - The canvas now fills the whole window (it was a 4:3 box, as large as the window allowed, with black bars).
   - `index.html` was renamed to `Doom.htm`. The tools, the docs and the comments were updated to match.
7. **`AGENTS.md`** (this file) was written, and kept up to date with the changes above.
8. **One file, asked by the user.** The 72 files of `src/` were merged into `Doom.js`:
   - Same order, one section per file, with a `//### name.js ###` line and group boxes taken from the old `<script>` comments of `Doom.htm`.
   - One `"use strict";` at the top, and a header with CONTENTS.
   - `src/` was removed. Every section was checked to be identical to its file (only the `"use strict";` line removed), and all demos still match the C build.
   - Tools changed to match:
     - `check.js` reports problems by section, and has a static load-order check (in one script, a later global is `undefined`, not an error).
     - `render-music.js` loads `Doom.js` and the game's own WAD code.
     - `browser.js` got `--url`.
9. **Origin check, asked by the user.** It was added at the start of `Doom.js`. The user's snippet compared `location.origin` directly; it was adapted so that `file://` pages work in Firefox too.
10. **Remember nothing, asked by the user.** The port used to keep the WAD files in IndexedDB (with "Play with ..." and "Forget these files" buttons) and the config, saves and demos in `localStorage`. Now:
    - The user picks the files every time; the IndexedDB code and the buttons were removed.
    - `M_WriteFile`/`M_ReadFile` keep the files in memory only.
    - The quit message no longer says the config was saved.
    - `check.js` rejects the storage APIs, and `headless.js` no longer provides a `localStorage` stub.
    - `tools/steps/save-reload-quit.json` was replaced by `save-load-quit.json`.
11. **Screen size 10 by default, asked by the user.** The default of `screenblocks` in `m_misc.js` went from 9 to 10, with a `// JS:` comment. It is listed in "Changes in behaviour" in `PORTING.md`, and `README.md` explains it to players. Checked: E1M1 starts with a 320x168 view and the status bar, and the DOOM 1 demos still match the C build with the renderer on (screen size does not touch the game logic).
12. **Refresh rate checked, asked by the user** (the game must not change speed on 120 Hz, 240 Hz... monitors). No code change was needed: time already came from `performance.now()` and a frame without a due tic draws nothing. Added `--hz N` to `headless.js` (simulated monitor) and `tools/steps/refresh-rate.json` (Chrome), and the explanation to `PORTING.md` ("Main loop") and `README.md`.
13. **Page title, asked by the user.** The `<title>` of `Doom.htm` went from "DOOM (linuxdoom-1.10 JavaScript port)" to "Doom". No tool or document depended on it.
14. **No crosshair pointer, asked by the user.** `cursor: crosshair` was removed from `#doomcanvas` in the CSS of `Doom.htm`.
15. **Pure ES5 checked, asked by the user.** The syntax was already ES5; the library was not checked. An audit found three things, all fixed:
    - The AudioWorklet code used `Reflect.construct` (ES2015). It now makes the processor with `new AudioWorkletProcessor()` and an own `process` property. Checked in Chrome: the worklet asks for samples as before (19 times in 3 s).
    - `addModule(...).then` was the only Promise use. It now goes through `I_WhenDone`, the one place allowed to call `.then`.
    - (The worklet, its `Reflect.construct` fix and the `addModule` call were all removed later, see 17.)
    - Found on the way: `requestPointerLock()` returns a Promise in Chrome, and a refusal was an uncaught error in the console. It now goes through `I_WhenDone` with `I_PointerLockRefused`.
    - `check.js` got the library check ("NOT ES5"), also for `*_SOURCE` strings, and `headless.js` runs with the ES5 library only. Both were shown to catch planted uses (`Math.imul`, `.fill`, `Object.assign`, `.includes`, `Number.isInteger`, `[].keys`, `Reflect` and `.find` in the worklet, a typed array `slice`, a `.then` outside `I_WhenDone`).
    - With the ES5 library only: every demo matches the C build with the renderer on; a scripted game (menus, automap, cheats, every weapon, view sizes, low detail, gamma, help, sound menu, save and load, quick save and quick load, intermission, secret exit, E1 finale, end game, quit) runs without an error; music renders sample for sample the same as with the full library (MUS and MIDI).
    - Not covered by these checks: `Date`, `RegExp` and properties with Symbol keys are left in the headless engine (the engine itself needs them). The browser-only code (`i_video`, `i_sound`, `i_music` output, `i_main`) only runs in Chrome, which has the full library; there it is covered by the static check only.
16. **Promises explained, asked by the user.** The user asked whether the Promise returned by `requestPointerLock` is ES6, and whether anything checks that it exists before it is used. No code changed. The answer (now in rule 1): yes, it is ES2015; the port never makes one, only receives it from the browser; the callers check that the browser function exists, and `I_WhenDone` checks for a `.then` before calling it; in an ES5-only browser the game runs without music.
17. **Music without AudioWorklet, asked by the user.** The user did not want the game silent in ES5 browsers, and asked for the music to be played with AudioBuffers scheduled one after the other.
    - The worklet (`MUSIC_WORKLET_SOURCE`, `music_connect`, `music_fill`, the `addModule` Promise) was removed. `I_UpdateMusic`, called by `I_LoopFrame` on every frame, schedules blocks of `I_RenderMusic` (see "Music"). `I_WhenDone` is now only used by the pointer lock.
    - `tools/es5only.js` (the ES5 strip, shared), `browser.js --es5`, and `tools/steps/music.json` were added. The default steps of `browser.js` no longer use a Promise.
    - Checked: the music results above; all DOOM 1 demos match; `render-music.js` gives the same levels as before (D_E1M1: peak 0.724, RMS 0.1064).
    - Not tested in a real old browser (only Chrome with the later library removed). Not heard by a human either.
18. **Pause on focus loss, asked by the user** ("blur" pauses the game, "focus" resumes it). `I_OnBlur` already released the held keys; it now also pauses the loop (`I_PauseLoop`, `i_system.js`) and suspends the sound (`I_PauseAudio`, `i_sound.js`). `I_OnFocus` was added. The gesture `resume()` of `I_ResumeAudio` also goes through `I_WhenDone` now. Added `tools/steps/focus.json`. The demos still match; the music, default and focus tests pass in Chrome, also with `--es5`. Only tested with synthetic "blur"/"focus" events, not by really switching windows.
19. **Save games as files, asked by the user.** SAVE GAME downloads `Doom.dsg`; LOAD GAME clicks a file input from the code and loads the chosen `.dsg`. The slot menus were removed. See "Save games".
    - `m_menu.js`: removed `LoadDef`/`SaveDef` and their items, `M_ReadSaveStrings`, `M_DrawLoad`, `M_DrawSave`, `M_DrawSaveLoadBorder`, `M_LoadSelect`, `M_SaveSelect`, `M_DoSave`, the description typing in `M_Responder`, `quickSaveSlot` and the quicksave/quickload confirmations. Added `LOADBAD`, `M_SaveDescription` and `M_LoadFile`. `M_SaveGame`, `M_LoadGame`, `M_QuickSave` and `M_QuickLoad` were rewritten.
    - `g_game.js`: `SAVEGAMEFILE` and `G_CheckSaveGame`; `G_DoSaveGame` downloads instead of writing a slot file.
    - `i_system.js`: `I_ChooseFile`, `I_FileChosen` and `i_fileinput`.
    - `d_main.js`: `-loadgame` only prints that it is not supported.
    - `browser.js`: downloads to `tools/out/downloads`, the `downloaded` and `nextFile` steps. `save-load-quit.json` was rewritten.
    - Checked: the save results above, all DOOM 1 demos match, the default and focus tests pass, `check.js` is clean.
    - The user then asked (a question only, no change wanted) whether the `<a>` of the download and the file `<input>` are reused or made and removed each time. Answer: made and removed each time, see "Save games".
20. **READMEs in English, asked by the user.** `README.md` and `tools/README.md` were translated from Spanish to English, with the same sections and content. Keep every project file in English; only the answers to the user are in Spanish. `README.md` now also explains the save games (download `Doom.dsg`, load it with the file chooser, F2/F3/F6/F9), and `tools/README.md` the `save-load-quit.json` test.
21. **Port checked against the C source, asked by the user** ("does Doom.js do the same as the DOOM repository?", taking the fixes and the user's customizations as intended). Read only; nothing changed.
    - Do not touch the C reference or `../DOOM` while checking: the user stopped an attempt to change `tools/refdoom` ("NOOOO!"), and wants the `../DOOM` repository untouched. Ask before changing anything.
    - Tables: `info`, `tables`, `sounds` and `d_englsh` were compared value by value with a dump compiled from the C files (outside the project): identical, except `endmsg` (see PORTING.md).
    - All 709 C functions are in `Doom.js`, in the same order, except the expected ones (network, platform, zone, `#if 0` code, unused helpers, the removed save/load slot menus).
    - Eight reviewers compared every section line by line with its C file. No difference in the game logic; the findings are fixed in 22.
22. **Differences found in 21 fixed, asked by the user** ("fix everything and correct the documentation").
    - Switches of episodes 2–4 in retail (`P_InitSwitchList`).
    - `-record`: the demo is downloaded (`G_CheckDemoStatus`).
    - The `.lmp` of `-playdemo`/`-timedemo` is not a `-file` (`D_DoomMain`); `D_AddFile` no longer skips duplicates.
    - Quit sound: `I_WaitVBL(count, then)`, `DoomWait`, `I_RunFrame`; `I_Quit` throws `DoomQuit` (nothing runs after it). `tools/headless.js` calls `I_RunFrame` and stops on `DoomQuit`.
    - Save format: the bytes of linuxdoom on i386 (`p_saveg.js`), the buffer grows, `tools/savegame.js` added.
    - Faithful again: `idmus` reads its keys as signed `char`; the respawn fog of `G_CheckSpot` reads what C reads before `finesine[]` (`G_FineSine`); lump names are kept as in the WAD (not upper case); `W_ReadLump`/`W_CacheLumpNum` stop on a short lump as in C; the defaults table has `sndserver` and `mb_used`.
    - F6 plays `sfx_swtchx` after saving, like the C quicksave.
    - `// JS:` comments added for `linespeciallist` and `braintargets`, which grow.
    - PORTING.md "Changes in behaviour" now lists every deviation, including those that only had a `// JS:` comment (sound channels, `endmsg`, button sound origin, bad data read from random memory, tracer cleared on load, lump names up to the first NUL; that last entry was wrong and was removed in 24).
    - Kept on purpose and documented: the sound effects behave like DOS (linuxdoom's sound server never stopped or moved a sound), the network options are ignored, bad data that C reads from random memory gets fixed values.
    - Checked: `check.js`; every demo of the three IWADs matches with the renderer; `-playdemo` with `cmptrace.js`; `savegame.js` on 9 demos; the browser tests (default, `save-load-quit.json` also with `--es5`, `focus.json`, `music.json --es5`, `refresh-rate.json`), clean console.
23. **Second check against the C source with 5 agents, asked by the user** ("launch 5 agents"; no server, network or multiplayer, and the fixes and the user's customizations taken as intended). Read only; nothing changed. Each agent compared a group of sections line by line: things and players; map and specials; game flow and core; renderer, video and automap; menus, HUD, intermission, finale and sound.
    - No difference in the logic that the demos use.
    - Found: `-skill 0` (nightmare in C, no things in the port), the sky of retail, the keys (physical US places instead of the layout), `lowerAndChange` reading past its sector's lines (an error in the port), F9 without its sound, an `I_Error` while recording, the par time of MAP33, and the globals `open`/`close` replacing `window.open`/`window.close`.
    - Documentation: the "lump names up to the first NUL" entry of 22 was wrong (`strncpy` fills with zeros, so C finds those lumps too); linuxdoom's sound server did cut sounds (8 voices; chainsaw, pistol and moving floors); several `// JS:` cases were not in PORTING.md, and several C reads of uninitialized memory had no `// JS:` comment.
24. **Differences found in 23 fixed, asked by the user** ("fix everything and correct the documentation").
    - `G_InitNew`: the skill test is unsigned, as in C.
    - `G_DoLoadLevel`: only commercial gets the per-map sky; retail keeps the sky of its episode, as in DOS.
    - `xlatekey` (`i_video.js`) rewritten to give what X gives (see "Video"); `I_OnKeyUp` sends what the key down sent.
    - `linebuffer`, `sector.linesofs` and `P_SectorLine`: the shared C line buffer, for `getSide`, `getSector`, `twoSided` and `EV_DoDonut`.
    - `M_QuickLoadFile`: F9 plays `sfx_swtchx` after loading.
    - `I_Error`: a nested one shuts down and stops, as in C.
    - MAP33 and above: par time 0 (C reads past `cpars[]`).
    - `vldoor_close`/`vldoor_open` instead of `close`/`open`; the clash check of `browser.js` now also finds names that every window has.
    - `FineSine` (`tables.js`, was `G_FineSine` in `g_game.js`), now also used by `R_ScaleFromGlobalAngle`, whose angles are signed in C.
    - `strupr` (`w_wad.js`): names in upper case only for `a`..`z`, as C.
    - `// JS:` comments added: fields that C never sets (doors, plats, stairs, `lowerAndChange`), texture parts without a patch, reads past the end of a column, the BLOCKMAP read unsigned, the MAP33 intermission, the tracer and the arch-vile fire.
    - PORTING.md "Changes in behaviour" rewritten: options that only print, BLOCKMAP, retail sky, keys, the sound server as it really was, the DMX sound reading, `DSPISTOL` for a missing sound, every random memory case in a list, and those reproduced (`FineSine`, episode 4 par times). The NUL entry was removed. `README.md` explains the keyboard layouts; `tools/README.md` the new checks.
    - `save-load-quit.json` also loads with F9 and checks its sounds.
    - Checked: `check.js`; every demo of the three IWADs matches with the renderer (10,996, 23,384 and 15,513 tics); `savegame.js`; the fixes with scratch scripts (see "Current results"); the browser tests (default, `save-load-quit.json` also with `--es5`, `focus.json`, `music.json --es5`, `refresh-rate.json`, and the keys as is and with `--es5`), clean console, no global clashes.
25. **Third check against the C source with 5 agents, asked by the user** ("launch 5 agents to check again against the DOOM repository"). Read only; nothing changed. Same five groups as in 23.
    - No difference in the game logic of valid maps, and the fixes of 24 were found right.
    - Found:
      - the sound pitch: linuxdoom's sound server plays it, the port ignored it, and its comment said linuxdoom did too;
      - pointers to removed mobjs: the garbage collector keeps the object as it was, C gives its memory to a new object;
      - `finetangent[]` read past its end in `R_RenderSegLoop`;
      - a line marked two sided without a second side (`getSide`, `getSector`, `EV_VerticalDoor`): an internal error in the port;
      - `crush == true` with a value of a linuxdoom file;
      - `lightlevel` not truncated to a short;
      - `-port` not printing its message; no " couldn't open NAME.lmp" line for a `-playdemo` file not chosen;
      - a `%` in a name breaking `I_Error` messages built by joining strings (and `I_Error(sprintf(...))` formatting twice);
      - characters outside ASCII in `-skill`, `-episode` and `-warp`;
      - MUS controller values above 127.
    - Documentation: the texture columns that no patch covers (PORTING said color 0, which was not exact), the door `direction` read through another thinker, the save bytes of fields C never sets ("byte for byte" was too strong), very short sounds (48 samples or less, not 49), `A_BrainSpit`.
    - The user also asked why `idclev15` did nothing in DOOM II (a question only): linuxdoom sets the episode to 0 there and then refuses `epsd < 1`, so no `idclev` worked in DOOM II; the port did the same. `-warp 15` works.
26. **Differences found in 25 fixed, asked by the user** ("fix everything and correct the documentation"; for the pitch and `idclev`, "everything working as in DOS").
    - Pitch: still ignored, as in DOS. The comment of `I_StartSound` and PORTING.md now say what linuxdoom does.
    - `idclev` in DOOM II works as in DOS, with the checks Chocolate Doom has (maps 1 to 40, no episode check). Its characters are signed (`int8`), as in `idmus`.
    - `FineTangent` (`tables.js`), used by `R_RenderSegLoop`.
    - `twoSided` gives 0 for a line without a second side; `EV_VerticalDoor` stops with Chocolate Doom's message.
    - `saveg_readBoolean`/`saveg_writeBoolean` keep values other than 0 and 1; `T_MovePlane` tests `crush === true`.
    - `int16` for `lightlevel` in `T_FireFlicker` and `T_Glow`.
    - `-port` prints its message (`I_InitNetwork`). The `-playdemo` file always goes to `D_AddFile`, which prints " couldn't open NAME.lmp" when the user did not choose it.
    - Names go to `I_Error` as `%s` arguments (`W_AddFile`, `W_GetNumForName`, `R_FlatNumForName`, `R_TextureNumForName`...), and the 24 `I_Error(sprintf(...))` calls became `I_Error(...)`.
    - `M_ArgChar` (`m_argv.js`) for `-skill`, `-episode` and `-warp`; `M_CheckParm` compares with `strupr`.
    - MUS controller values above 127 are 127 (`music_readMus`).
    - Comments: `P_RunThinkers` (pointers to removed mobjs), `R_GenerateLookup`, `A_BrainSpit`, very short sounds.
    - PORTING.md: `-port`, the pitch, MUS values, the save bytes, the pointers to removed things, `idclev`, lines without a second side, the texture columns, and the reproduced reads as a list (with `FineTangent` and `EV_DoorDirectionField`). `README.md`: `-warp` with DOOM II. `tools/README.md`: the save bytes. This file: the save format, and the items above.
    - Checked: `check.js`; every demo of the three IWADs matches with the renderer (10,996, 23,384 and 15,513 tics); `savegame.js` (DEMO.WAD demo1 and Freedoom 2 demo1 with `--specials`, Freedoom 1 demo3: OK, the round trip as before); the scratch results (see "Current results"); Chrome: default, `save-load-quit.json --es5`, `music.json --es5`, clean console, no global clashes.
27. **Save games of other WAD files refused, reported by the user.** The user loaded a DOOM 1 save game in DOOM II on purpose, and the game stopped with "Internal error ... Cannot set properties of undefined (setting 'specialdata') at P_UnArchiveSpecials". The user had been told that a bad file shows a message, and called it a critical bug.

    - Cause: `G_CheckSaveGame` only checked the header and that the level exists. A DOOM save of E1M3 names map 3, so DOOM II loaded MAP03 and read into it the data of E1M3, until a sector number of E1M3 was past the sectors of MAP03. C does the same, without a check (it writes outside its arrays).
    - Fix: `P_CheckSaveGame` (`p_saveg.js`), called by `G_CheckSaveGame`, which also checks that `G_InitNew` keeps the episode and map (see "Save games"). Nothing else changed: a file that passes loads as before, through `G_DoLoadGame`.
    - PORTING.md ("Save games are files") and `README.md` ("Saved games") say that save games of other WAD files are refused.
    - Checked: `check.js`; the results in "Current results" (195 save games of the 11 demos accepted by their game, 390 of 390 refused by the other two, the user's case in Chrome); `save-load-quit.json --es5` in Chrome as before, clean console.

28. **DOOM 1.1 IWAD, reported by the user** ("I want to load the full version of doom1 (doom1.wad) and ... it throws ... W_GetNumForName: STBAR not found!").

    - Cause: the user's `DOOM1.WAD` is the registered DOOM 1.1 IWAD. Version 1.1 has no `STBAR` (its status bar is `STMBARL` + `STMBARR`), nor `STTMINUS`, `WIMINUS`, `M_NMARE` and four sounds that 1.2 added. linuxdoom stops the same way. Also, the name `doom1.wad` made it shareware (as in C), so only episode 1 could have been played.
    - Fix (see "IWAD detection"): `IdentifyVersion` (`doom1.wad` with E2M1 or E4M1), `ST_JoinPatches`, `STlib_init`/`STlib_drawNum`, `WI_loadData`/`WI_drawNum`, `M_Init`, `I_OldSfxName`. The replacements act only when the WAD lacks the lump.
    - PORTING.md: the IWAD entry and a new "IWADs of DOOM 1.1 and earlier" entry, and the `DSPISTOL` sentence. `README.md`: "Game data".
    - Checked: `check.js`; the 1.1 results in "Current results"; every demo of the three IWADs still matches the C build with the renderer (10,996, 23,384 and 15,513 tics); Chrome default steps with DEMO.WAD and `--es5`, clean console.
    - A gap, found in 29: `-playdemo` and `-timedemo` of a 1.1 demo stopped with an internal error. Fixed in 30.
    - The user then asked why `DOOM1.WAD` did not load, and whether everything worked now (questions only). Answer: the reasons above; and not everything, the findings of 29 were still open.

29. **Fourth check against the C source with 5 agents, asked by the user** ("launch 5 agents to check again against the DOOM repository"). Read only; nothing changed. Same five groups as in 23.

    - No difference in the game logic that the demos use. One reviewer compared the frames drawn during the demos (about 58,000) with those of the C code, pixel by pixel: only documented differences, and two that were not documented (see the PORTING.md items below).
    - Found:
      - targets after a load: `target` is NULL after a load (in C too), and `A_SpawnFly`, `A_FatAttack1/2/3` and `P_AimLineAttack` (from `A_BFGSpray`) use it without a check: an internal error (linuxdoom crashes). The boss shooter's target list was not emptied on load, and in a new page `A_BrainSpit` divided by zero in C;
      - `P_CheckSaveGame` accepted crafted files that then stopped with an internal error (a weapon state in a thing and the other way round, `A_Lower` with no weapon to bring up, negative health, a line made two sided), and refused valid save games with a thing whose sprite the WAD lacks (a DOOM II item in a DOOM 1 level);
      - demos: `-playdemo`/`-timedemo` of a demo of another version (those of the user's 1.1 `DOOM1.WAD`) or with a bad header, an internal error; `-maxdemo` 0 or less, or too large;
      - the file input started a second game after an `I_Error` during the start;
      - damaged data: patch loops that never end (the page hangs; a narrow PFUB in the finale too); a PWAD with `F_START`/`F_END` (a `NaN` lump number, printed as "0 >= numlumps"); a damaged BLOCKMAP; TEXTURE1/2 with a negative size or a patch number past PNAMES; a sound lump with a very low rate; `EV_DoDonut` with `s2` NULL; `getNextSector` past the line buffer;
      - MAP33 to MAP35: the automap title read past `mapnames2[]`, the intermission past `lnames[]`;
      - `T_LightFlash` and `T_StrobeFlash` did not truncate `lightlevel` to a short;
      - `D_WadHasLump` used `toUpperCase`; " couldn't open NAME" was printed before the other files, not at its place as in C.
    - Documentation: PORTING.md still said to build `I_Error` messages by joining strings; `-config`; the reads past the end of sprite lumps (1 to 7 pixels in a few frames of the demos) and the masked column that C starts 3 bytes early; the `M_Random` side effect of the button sound; the arch-vile fire after a load; the comment on `momy` in `A_BrainSpit` (it is never 0).

30. **Differences found in 29 fixed, asked by the user** ("yes, fix everything and correct the documentation").

    - Save games: `P_SubstNullMobj` (`p_mobj.js`) in `A_SpawnFly`, `A_FatAttack1/2/3` and `P_AimLineAttack`; `P_FindBrainTargets` (`p_enemy.js`), called by `A_BrainAwake` and by `A_BrainSpit` when the list is empty (Chocolate Doom's message if the map has none); `P_UnArchiveThinkers` empties the list. `P_CheckSaveGame`: the new checks (`weaponstate`, `A_Lower`, health, two sided lines) and things whose sprite has 0 frames accepted. See "Save games".
    - Demos: `G_DoPlayDemo` refuses a bad header ("Demo has a bad header!") and stops with `I_Error` for `-playdemo`/`-timedemo`; `G_RecordDemo` checks `-maxdemo`.
    - `I_Main`: the chosen files are taken once per page.
    - Damaged data: the patch loops stop at the end of the lump; `W_LumpLength`, `W_ReadLump` and `W_CacheLumpNum` refuse any number outside the lumps (`%s`, so `NaN` shows); `P_BlockLinesIterator`; `R_InitTextures` (negative size, patch past PNAMES); `audio_getbuffer` (a sound longer than a minute stays silent); `EV_DoDonut` (Chocolate Doom's warning); `getNextSector`.
    - MAP33 to MAP35: `HU_TITLE2` gives ""; `WI_drawLF` and `WI_drawEL` draw the name only when `lnames[]` has it ("Finished!" and "Entering" are always drawn), as Chocolate Doom.
    - `int16` for `lightlevel` in `T_LightFlash` and `T_StrobeFlash`.
    - `D_WadHasLump`: `strupr`, and the directory ends at the end of the file. `D_AddFile` adds a file the user did not choose without data, so `W_AddFile` prints " couldn't open NAME" in C order.
    - Comments: `A_BrainSpit` (`momy`), `P_UnArchiveThinkers` (tracer and arch-vile), the header of `P_CheckSaveGame`.
    - PORTING.md: the `I_Error` rule (format and arguments); files taken once per page; `-config`; demo versions and bad headers (also for the 1.1 demos); the save-game check; the tracer and arch-vile entry; new entries for the targets after a load and the boss shooter's targets; MAP33 to MAP35 (with the par time); in the list of bad data: the donut warning, reads past the end of lumps (sprites, the masked column 3 bytes early), damaged patches, BLOCKMAP, TEXTURE1/2, `NaN` lump numbers, low sound rates, `-maxdemo` (the wrong `A_BrainSpit` bullet and the MAP33 par bullet removed); the `M_Random` side effect of the button sound. `README.md` and `tools/README.md` did not change.
    - Checked: `check.js`; every demo of the three IWADs matches the C build with the renderer (10,996, 23,384 and 15,513 tics); `savegame.js` (DEMO.WAD demo1 and Freedoom 2 demo1 with `--specials`, the round trip as before); the results in "Current results"; Chrome with `--es5` and DEMO.WAD: default steps, `save-load-quit.json`, `music.json`, `focus.json`, clean console, no global clashes. `../DOOM` untouched and the user's WAD files unchanged (MD5).

31. **The code in one function, and `embedDoom`, asked by the user** ("update doom.js and implement this": a snippet with `;(function () { var globals = {...} ... })()`, `embedDoom` and `requestEmulatorFullscreenDoom` put in `globals.window`, and `Doom.htm` calling `embedDoom` with `container: "game"`, `soundVolume: 5`, `musicVolume: 5`, `gamefile: filereader.result`, `up: "ArrowUp"`...; "add all the keys of the game!").

    - `Doom.js`: the function and `globals`, with the origin check inside. `GLOBAL` (`this`) removed: HUD widgets get `on()` functions, and `default_t` gets `get`/`set` functions (41 entries). `check.js` takes function expressions given to `new` as not run at load time.
    - `i_main.js` rewritten: `embedDoom`, `i_embedkeys`, `I_FindDefault`, `I_IsVolume`, `requestEmulatorFullscreenDoom`, `I_FullscreenRefused`; `I_ReadFiles`, `I_Main` and the load listener removed. The snippet's placeholders: `IS_DOOM_RUNING` became "return if `!i_embedded`" (nothing before `embedDoom`), `DOOM_CONTAINER` the `container` given (`i_container`). Its full screen test read `fullscreenElement` from the element; it is read from `document`. The gesture check and `I_WhenDone` keep the console clean.
    - `i_video.js`: `I_CodeToKey`, `i_keybindings`, used by `I_OnKeyDown`; `I_InitGraphics` uses the canvas of `embedDoom`. `i_system.js`: `i_logbox` and `i_messagebox` instead of the elements of the old page. `d_main.js`: comments only.
    - `Doom.htm` rewritten: `#game`, `#loader` with `#wadfile`, the `FileReader`, and `embedDoom` with every key at its original place and volume 8 (the DOOM default; the user's example had 5).
    - Then the user asked for Ctrl+F in `Doom.htm` ("add something like this to Doom.htm", a `keydown` listener for Ctrl or Cmd + `KeyF` inside a `load` listener). It went into the script of the page, which runs after `Doom.js`, so no `load` listener is needed.
    - Then the user asked to remove the drag and drop of `Doom.htm` ("take out this drag and drop"): the IWAD is only chosen with the file input, and the page no longer says "or drop it on the page". A file dropped on the page is now opened by the browser, as on any page.
    - Tools: `doomsource.js` (new); `headless.js`, `savegame.js`, `render-stress.js` and `render-music.js` load `Doom.js` through it. `check.js` checks the function ("WRAPPER"), what it gives the page ("LEAK") and the script of `Doom.htm`. `browser.js` opens a copy with the names as globals by default and the page as it is with `--wrapped`, chooses `#wadfile`, prints the names given to the page, and its `press` step takes modifiers (`"Control+f"`). The step files use `#game canvas` and `i_messagebox`; `steps/fullscreen.json` added.
    - Lost in the page (told to the user, who may want an optional `files` option for them): PWADs, playing back a demo recorded with `-record`, a `.cfg`, and the French `doom2f.wad` (told by its name only). Changed: the game keys go by place, no longer by layout.
    - Docs: `README.md` ("Putting the game in a page", the key table, Ctrl+F, keys by place, one file only), `PORTING.md` (the function, pointers to variables as functions, `embedDoom`, the full screen, the IWAD name, what the page can not give, keys by place), `tools/README.md` (`doomsource.js`, `check.js`, `browser.js`, `fullscreen.json`).
    - Checked: see "Current results" (`embedDoom`, full screen, origin check). `../DOOM` untouched and the user's WAD files unchanged (MD5).
    - The project moved to the folder `DoomJS` (a git repository, with the remote `github.com/lrusso/DoomJS`), and the user changed the title and the first lines of `README.md` (the web site `lrusso.github.io/Doom/Doom.htm`). Keep them.

32. **No options from the page, asked by the user** ("the game seems to do things if you pass it parameters [`Doom.htm?-warp 1 3 -skill 4`, `-nomonsters -fast`, `-playdemo demo2`, `-timedemo demo1`, `-record mydemo -warp 1 1`] take that out of Doom.htm, of Doom.js, of the README and of every place where it is").

    - `Doom.js`: `I_ParseArgs` (it read `location.search`) and its call in `embedDoom` removed; comments of `m_argv.js` and `i_main.js`. `myargv` keeps its initial `["doom"]`. The C option code (`M_CheckParm` and the options of `D_DoomMain`, `G_*`...) stays: it is what C does without options, and the tools need it to play the demos as they are compared with C (`-timedemo`, `-playdemo`).
    - `Doom.htm` had nothing about options; it did not change.
    - `README.md`: the section "Command line parameters" removed (its paragraph on the 35 tics per second moved to the controls), and the mentions of `-skill 5`, `-record` and `-devparm`.
    - `PORTING.md`: a first entry in "Changes in behaviour" (no options from the page; the option entries only happen in the tools), and `-skill 5` "only from the tools".
    - Tools: `browser.js --query` (it added `?...` to the address) became `--args`, which writes `myargv` at the end of the `Doom.js` of the copy; `tools/README.md` and this file updated.
    - Checked: see "Current results" (no options from the page).
    - Then the user rewrote `README.md` as a short text for players, and committed `DEMO.wad` (the shareware IWAD) to the repository.

33. **The page made like another page of the user's, asked by the user** ("make Doom.htm have the same logic and UI as [a page of theirs for another emulator] (but adapted to Doom.js, obviously)").

    - `Doom.htm` rewritten after that page (see "Startup"): its CSS, the contact link, the round buttons (the same play and upload drawings, white and red), the spinner, `#container`, the frame check, the `load` listener, `getUrlParameter`, `?demo` and the check of the file extension. The previous version is in git (before this entry).
    - Adapted: the IWAD goes to `embedDoom` (`startDoom`, removed in 36, with every key and volume 8, as before), not to that page's emulator; `?demo` reads `DEMO.wad`, and only when the page is not `file://` (there the XHR fails with a console error); the accepted extension is `.wad`; the icon is a red skull drawn for the project, with `type="image/png"` (that page says `rom/png`); Ctrl+F is kept.
    - Left out: that page's Ctrl+1/2/3/R keys (`Doom.js` has nothing to save or load a state, to turn the sound off or to reset; Ctrl+R reloads the page anyway) and its test for mobile devices (the game has no touch controls).
    - Tools: `browser.js` chooses `#wadfile-input`; `{"files": false}` is a step that keeps it from choosing the IWAD; `--wrapped` prints the names of `Doom.js` apart from those of the script of the page, and the copy also checks that the script of the page declares no name of the game (`doomsource.inline()`); the default wrapped steps look at the buttons and the spinner. `steps/demo-button.json` added; `save-load-quit.json` looks at the file button after the reload.
    - Docs: `PORTING.md` ("Platform layer": the page and `?demo`; the first entry of "Changes in behaviour": `?demo` is no game option), `tools/README.md` (`browser.js`, `doomsource.js`, "The play button of the demo"). `README.md` (the user's) did not change: it already speaks of the red button and `?demo`.
    - Checked: see "Current results" (the page of History 33). The user's WAD files unchanged (MD5), and the user's copy of the other page untouched.

34. **The page normalized by the user, and `cbStarted`.**

    - The user committed "Normalize code" (`Doom.htm` only), to make the script like their other page: most comments removed; `?demo` no longer tests for `file://` (from disk the play button shows, and its request fails with a CORS error, the spinner staying); a read that fails (XHR status other than 200, `FileReader` error) no longer brings the button back; a file that is not `.wad` empties the input with `value = null`. Keep it so (see "The user").
    - Then the user asked: "embedDoom must have a callback at the end (as in [their other page]) when the game is loaded, and only there, in that callback, you hide the pleasewait". `embedDoom` got the option `cbStarted`, the name that page uses (see "Startup"): `i_startedcallback` and `I_GameStarted` (`i_system.js`), called by `I_FinishUpdate` and `I_ShowMessage`. Calling it also when the game could not start was a choice of this port (the spinner would cover the error), told to the user. `Doom.htm` hides `.pleasewait` there, no longer right after `embedDoom`.
    - Docs: `PORTING.md` (`cbStarted`; the page as normalized), `tools/README.md` (the demo button test), the header of `i_main.js`.
    - Checked: see "Current results" (`cbStarted`).

35. **Save, load and sound keys of the page, asked by the user** ("add to Doom.htm (in the keydown part) the 3 events of downloadSavegameDoom, uploadSavegameDoom, and ToogleSoundDoom. Look at how it was done in [their other page]. You have to create and export those 3 functions in Doom.js").

    - The sound function is `toggleSoundDoom`, like the others and like that page's `toggleSound...`, not `ToogleSoundDoom` as typed; the user was told and did not object.
    - `Doom.js`: the three functions in `i_main.js` (exported, see rule 8), `I_PageCall`, the page calls of `i_video.js`, `audio_output` and `I_ToggleSound` in `i_sound.js` (the music connects to it too). See "Save, load and sound keys of the page".
    - A first version posted the F6/F9 keys; on the title screen the Ctrl of Ctrl+2 opened the menu first and the F9 then did nothing, so they call `M_QuickSave`/`M_QuickLoad` in the loop instead.
    - `Doom.htm`: Ctrl+1/2/3 in its `keydown` listener, as that page does. A first version also called `stopPropagation` there (and for Ctrl+F), so that the digits would not choose weapons. The user asked "is the stoppropagation necessary?"; shown that without it Ctrl+3 chose the shotgun and Ctrl+1 the fist, the user had it removed anyway ("take out the event.stopPropagation()").
    - Tools: `check.js` (`EXPORTS`: the five names), `browser.js` (digits send `Digit1`..., not `Key1`; F7 in its key table; the five names in its comments), `doomsource.js` (comment), `steps/page-keys.json` (new), `steps/fullscreen.json` (listens in the capture phase and reads the event after it, so it sees what the page did and whether the key reached the game).
    - Docs: `PORTING.md` (the five functions, the keys of the page), `tools/README.md` ("The keys of the page", full screen), the header of `Doom.js` and of `i_main.js`.
    - Checked: see "Current results" (save, load and sound keys).

36. **`startDoom` removed from the page, asked by the user** ("take out the function startDoom, and (even if it sounds odd) copy and paste the code of the function instead of using startDoom (I'll explain the reason later)").

    - `Doom.htm`: the call to `embedDoom` that `startDoom` made is now written out in the `load` listener of the `FileReader` and in the `readystatechange` listener of the `?demo` request, the same but for `gamefile`. Nothing else changed. The reason was not given yet.
    - Docs: only this file named `startDoom`.
    - Checked: `check.js --load` clean; `browser.js --wrapped` (the file chooser: one canvas in `#game`, buttons and spinner hidden; the names of the page's script without `startDoom`); `demo-button.json` over HTTP (`DEMO.wad` read, the game starts); `page-keys.json` on the copy (Ctrl+1 saves, Ctrl+2 loads, also from the title screen). Clean console.

37. **"How to use it" in the README, asked by the user** ("add this "How to use it" [from the README of their other emulator] to the README of doom, but adapted to what doom asks for").

    - Before, the user asked whether 8 and 8 are the default volumes of `Doom.js` (a question only): yes. `sfx_volume` and `music_volume` default to 8 in the defaults table of `m_misc.js`, as in C `m_misc.c`; the 15 of `s_sound.c` is replaced by `M_LoadDefaults`.
    - `README.md`: the sentence "Examples of loading local and online files can be found here and here", linked to `Doom.htm#L257-L319` (the `FileReader`) and `Doom.htm#L152-L220` (the `?demo` request) on `github.com/lrusso/Doom`; an example of `embedDoom` with its 45 options, in the order `embedDoom` knows them; a table with the type, whether it is required, the default value (the original key for the keys) and what each option does; a line on keys named by their place (`KeyboardEvent.code`), and the original key kept when one is not given.
    - Checked with a script: the example and the table have exactly the options of `embedDoom`, in its order; the linked lines are those (also after the formatting of 38, which only added trailing commas to `Doom.htm`).

38. **Everything formatted by the user with Prettier** (commits "Format the code and the docs with Prettier" and "Format the docs with Prettier"; see "The user" for the script and its settings).

    - `Doom.js`, the script of `Doom.htm` and the tools: 2 spaces, no semicolons, trailing commas where ES5 allows them (in `Doom.htm`, after the `cbStarted` of both calls), everything inside the function of all the code indented by 2 spaces. Markdown: lists with `-`, emphasis with `_`, tables aligned, the `js` code block of `PORTING.md` without semicolons.
    - The game does the same, but the tools broke (see "Testing"): `doomsource.js` (`CLOSE` is still `})();`) and `check.js` (the "WRAPPER" check and the section regex). Told to the user with the fix before the commit; no answer yet, nothing changed.
    - Checked in a scratch copy with those three changes: `check.js --load` clean in 72 sections (the page gets only the five functions); the DEMO.WAD demos match the C build (10,996 tics); `browser.js` default and `--wrapped`, and `page-keys.json`, as before; clean console. In the project as it is, `browser.js --wrapped` still works.
    - Found in `PORTING.md`: Prettier took the `|` inside code of the table of C to JS as columns, so GitHub no longer showed it as a table (fixed in 39).

39. **The docs made stable under Prettier, asked by the user** ("fix this, it's endless, every time I run node prettier fix, this moves, what's going on?", about the list of History 31).

    - Cause: code spans split across two lines. Prettier writes their second line at the left margin, and the next run reads the nested list after it as indented further, so each run moved the list of History 31 further (4, 8, then 16 spaces). Earlier runs had already joined the seven bullets under "Startup" into one paragraph and broken a list of History 27. In `PORTING.md` spaces were lost next to a lone backtick ("`M_DrawText`is").
    - Fix: `AGENTS.md` and `PORTING.md` taken from before the formatting (the same content), with every code span on one line (12 places in `AGENTS.md`, 4 in `PORTING.md`), no line starting like a list item (`1.`, `32767)`), the lone backtick written as a code span of two backticks, `\|` in the table, and a blank line before a paragraph of `PORTING.md` that fell into the bullet before it. Then formatted with the user's Prettier.
    - Checked: on a copy of the whole project, a second and a third run of the user's Prettier change nothing ("All matched files use Prettier code style!"); the same words as before the formatting, but those changes; the indentation of every line as before.

40. **The quotes of the user translated, asked by the user** ("translate those quotes into English"). Before, the user asked which texts in Spanish the repository had: only the quotes of the user in this file (none in the code, the other docs or the commit messages). The 26 quotes are now in English (see the first item of "The user"); `ToogleSoundDoom` keeps its typo (History 35 is about that name), and "NOOOO!" did not change. The user's Prettier changes nothing.

41. **Markdown without line breaks inside paragraphs, asked by the user** ("look at all the markdown, you wrote them with a line break every 80 or 90 characters, nobody asked you for it, take that out").

    - Every paragraph and list item of `AGENTS.md`, `PORTING.md` and `tools/README.md` is on one line (about 490, 120 and 21 were joined); `README.md` had none. Made with Prettier's `proseWrap: "never"` (in a scratch copy of the user's script), then the user's own settings, which keep the tables aligned.
    - Checked: every new line is old lines joined with a space, with code blocks, tables and blank lines unchanged; a second run of the user's Prettier changes nothing.
    - Then, while writing 37 to 41: two joins at a line break after a `/` fixed in rule 1 and rule 3 ("arrows/classes", "`middle`/`bottom`").
    - `PORTING.md` (its rules: `"use strict";`, 4 spaces, `})();`, section lines of 79 characters) and `tools/README.md` (`check.js`: `"use strict";`) still describe the format before 38.

42. **The code made clean for the user's ESLint, and the tools fixed, asked by the user** ("fix all these eslint errors (for the console ones, add "// eslint-disable-next-line" to the line before and that's it)", followed by the 6,148 errors of the user's `node eslint`; then "yes, include the fix of the tools too").

    - Asked what to do with the C definitions that are never used (a third of the errors of `Doom.js`), the user chose a disable comment on each over deleting them.
    - `Doom.js` (2,760 errors):
      - Braces on every `if`, `else`, `for` and `while`, and one variable per `var`, made by ESLint's own fix (an AST comparison found the same program).
      - Every `++`, `--` and `+=` written as an assignment (`x = x + 1`, `x = x + (y)`, Prettier then drops the parentheses that are not needed). A script did the statements and the plain cases where the value is used (`v = data[p++]` became `v = data[p]` and then `p = p + 1`); about 50 in conditions and loops were done by hand. `while (count--)` became `while (count) { count = count - 1 ...` where the counter is not read after the loop; the six `do { } while (count--)` of the column and span drawers end with `count = count - 1 } while (count >= 0)` (their count is never negative); `if (!--x)` has the decrement on the line before. The two `while (numspechit--)` loops leave `numspechit` at -1 after them, as in C (a `// JS:` line).
      - Kept, with a disable comment: the C definitions that are never used (332 `no-unused-vars` comments), and seven C names that hide another one (`linedef`, `opentop`, `openbottom`, `ok`; `no-shadow`). The three `console` lines got the bare comment.
      - Renamed, in code that only JS has: the arguments of `drawable` and `weaponstate` in `P_CheckSaveGame` (`spritenum`, `statenum`), `count` in `D_WadHasLump`, `usable` in `I_StartDoom`. Unused catch parameters are `err`.
      - Tabs (in comments copied from C) became spaces, with tab stops of 8 from the `//`.
      - ~46,800 lines became ~50,600.
    - Tools (370 errors in the 10 tracked scripts): the same changes, and the unused variables removed (`PROJECT` of `render-music.js` and `savegame.js`, `lastFrame` of `headless.js`, the counters `n` of `check.js` and `blocks`, `silentblocks` of `render-music.js`); unused callback arguments start with `_`.
    - The tools run again: `doomsource.js` looks for the last line `})()`; `check.js` finds the section lines with their indentation, and takes `"use strict"` with or without its semicolon (the `;` is then an empty statement before the function, or the end of the directive).
    - Not changed, so the user's `node eslint` still reports 262 errors:
      - `Doom.htm`, 6: `no-undef` for `embedDoom` and the four other functions, which `Doom.js` gives the page. The list the user gave does not have them (6,142 errors; its total, 6,148, counts them), so they were left for the user to decide; the page is the user's.
      - `tools/node_modules/acorn`, 250: a library of others.
      - `tools/out/browser/page/Doom.htm`, 6: the copy of the page that `browser.js` makes, with the same 6. The copy of `Doom.js` next to it had 2,756 errors (made from the old code); made again by `browser.js`, it has none.
    - Checked: see "Current results" (ESLint style).
    - `AGENTS.md` updated; `PORTING.md` and `tools/README.md` were not asked for.

43. **`prettier.js` and `eslint.js` moved to `tools/` by the user**, who asked to update the docs ("I moved prettier and eslint to tools, update the docs"). The scripts did not change.

    - Docs: this file (the user's scripts, the layout, the commands of "Testing") and `tools/README.md` (two rows of its table and two lines of "Quick use") run them as `node tools/prettier` and `node tools/eslint`, from the project folder: they work on the folder they are run from, not on their own.
    - Found: Node now prints `MODULE_TYPELESS_PACKAGE_JSON` before running them (see "The user"); in the project folder there was no `package.json`, so no warning. Told to the user; nothing changed.
    - Checked from the project folder: `node tools/prettier` reports only the copy of `Doom.js` that `browser.js` makes in `tools/out` (its code stays indented without the function around it); `node tools/eslint` finds the same 262 errors as in 42, none in the two scripts themselves.

## Open items / not verified

- **ESLint:** the user's `node tools/eslint` still finds the 6 `no-undef` errors of `Doom.htm`, and reads `tools/node_modules` and `tools/out` (History 42). Both scripts of the user print a warning of Node since they are in `tools/` (History 43). `PORTING.md` and `tools/README.md` still describe the format before History 38 (`"use strict";`, 4 spaces, `})();`) and say nothing of the ESLint style of 42.

- **DOOM 1.1 IWAD:** only the user's registered 1.1 IWAD was tried (not 1.0, 1.2 or a shareware 1.1). Its levels are played with the game logic of 1.10, and its own demos are not played (older format; `-playdemo` stops with a message). Not played through by a human; the checks are in "Current results".
- **Targets after a load:** a flying cube, a mancubus attacking or a flying BFG ball use a dummy thing at (0,0,0) after a load, as in Chocolate Doom; DOS reads address 0 and may do something else. Not compared with DOS.

- **Music not heard by a human.** The numbers are right (levels, no clipping, real-time rate). If it sounds an octave off, change `MUSIC_NOTE0_FREQUENCY`. The OPL rhythm mode is not emulated, and the output is mono (pan is ignored).
- **Only Chrome tested** (headless). Firefox and Safari are untested.
- **The page of History 33** was only tried in headless Chrome, from `file://` and from a local web server; not on the user's web site, not on a phone (the buttons are 20% of the width of the window), not in a frame (it shows nothing there, on purpose).
- **The keys of the page reach the game too** (Ctrl fires, the digits of Ctrl+1/2/3 choose weapons, the F of Ctrl+F switches the follow mode of the automap): the user's choice (History 35). Whether a real browser lets the page keep Ctrl+1/2/3 from switching tabs was not seen.
- **Full screen** (`requestEmulatorFullscreenDoom`, Ctrl+F in `Doom.htm`) was never really shown: headless Chrome refuses it. Only the request and the silent refusal were checked.
- **Files the page can not give:** PWADs, recorded demos (`.lmp`) and a `.cfg` (`embedDoom` takes the IWAD alone), and the French `doom2f.wad` plays as English. An optional `files` option of `embedDoom` was offered to the user; not asked for yet.
- **No real ES5-only browser tested.** It was imitated: Chrome with the later library removed (`browser.js --es5`). Besides Web Audio, the game uses other browser APIs that very old browsers may lack (`KeyboardEvent.key`/`code`, pointer lock, `movementX`, the `download` attribute of `<a>`, which Safari only has since 10.1); not checked.
- **Pause on focus loss** was only tested with synthetic "blur" and "focus" events in headless Chrome, not by really switching windows or tabs, and not in Firefox or Safari.
- **No real high refresh monitor tested.** 120/144/240 Hz were only imitated (a timer in Chrome, a simulated clock in `headless.js`).
- **Mouse pointer lock** and touch are untested. There are no on-screen touch controls.
- **Save files:** the format was checked against the offsets of the C structs, not with a save file of a real 32-bit linuxdoom (none was at hand). DOS 1.9 files are refused by their version text ("version 109"), as linuxdoom refuses them.
- **Quit sound:** the 1.5 s wait was only tested in headless Chrome.
- **File chooser and download** only tested in headless Chrome, with the chooser intercepted (see "Testing"). Firefox and Safari may be stricter about opening a file chooser from the game loop instead of from the key event itself; not checked. A browser may ask where to save the download, or rename it (`Doom (1).dsg`) if the file already exists; any name works for loading.
- **Low detail:** the fuzz and translated columns are drawn at half the x position, as in C.
- **Pointers to removed things** (the target of a monster, the attacker of a player) see the removed object as it was, where C sees whatever new object got its memory. Not emulated: it would need the zone memory of C. A demo that reaches such a case could go out of sync; none of the tested demos does.
- **Keyboard layouts:** only tested with synthetic key events in headless Chrome. The keys `Doom.htm` gives to `embedDoom` go by place, so the digits choose weapons on AZERTY and `Minus`/`Equal` change the screen size on Spanish keyboards. The other keys follow the layout as with linuxdoom under X: before a key has been pressed alone, the port guesses what it types (see PORTING.md). A page that gives `embedDoom` no keys gets the old behaviour (no `=` without Shift on Spanish layouts; AZERTY digits type `&`, `é`... and do not choose weapons).
