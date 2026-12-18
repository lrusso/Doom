# Porting notes: linuxdoom-1.10 (C) to JavaScript (ES5)

This document explains how the C source of linuxdoom-1.10 was translated.
It is meant for anyone reading the JS code side by side with the C original.

## Goals

- Plain ES5 JavaScript. No build step, no modules, no libraries.
- Runs from `Doom.htm` opened straight from disk (`file://`), offline.
  The page starts it with `embedDoom` (see "Platform layer"). `Doom.js`
  gives the page five functions: `embedDoom`,
  `requestEmulatorFullscreenDoom`, `downloadSavegameDoom`,
  `uploadSavegameDoom` and `toggleSoundDoom`.
- All the code is in one file, `Doom.js`, with one section per C file,
  named after it (`p_mobj.js` is the section of p_mobj.c and p_mobj.h):
  same names, same functions, same variables, same order, original comments
  kept. Somebody who knows the C code should find everything in the same
  place. In the code comments and in this document, a name like
  `m_misc.js` means that section of `Doom.js`.
- The play simulation must behave exactly like the original, so that the
  demos stored in the IWAD play back in sync.

## Language rules (ES5 only)

- Use `var` and `function`. No `let`, `const`, arrow functions, classes,
  template strings, destructuring, default parameters, `for...of`,
  spread, `Map`/`Set`, `Object.assign`, `Array.prototype.fill`,
  `Math.imul`, `String.prototype.padStart`...
- The standard library is the one of ES5 too: no `Promise`, `Symbol`,
  `Reflect`, `Number.isInteger`, `Array.from`, `"".includes`, `[].find`...
- Typed arrays (`Uint8Array`, `Int16Array`, `Int32Array`, `Uint32Array`,
  `Float32Array`, `DataView`) are allowed: every browser that runs ES5
  code today has them. Only with what they had before ES2015: `set`,
  `subarray`, indexing and `length` (not `slice`, `fill`, `indexOf`...).
- Newer browsers answer `requestPointerLock` with a Promise. `I_WhenDone`
  (`i_system.js`) is the only place that touches one, and only if it is
  there (older browsers return nothing).
- The browser APIs are those an ES5 browser has too. Sound effects and
  music only use the first Web Audio (`AudioContext` or
  `webkitAudioContext`, AudioBuffer, AudioBufferSourceNode, GainNode): no
  AudioWorklet, no ScriptProcessorNode.
- `tools/check.js` checks the syntax and the library; `tools/headless.js`
  runs the game with only the ES5 library, which catches the typed array
  methods a name can't tell apart; `tools/browser.js --es5` plays the page
  in Chrome with only the ES5 library.
- `Doom.js` starts with `"use strict";`, which covers the whole file.
  Nothing may come before it, or the file would not be strict any more.
  Strict mode turns an assignment to an undeclared variable into an error,
  which catches porting mistakes.
- Indent with 4 spaces.

## Files and globals

- `Doom.htm` loads `Doom.js`. Its sections come in a fixed order (listed
  under CONTENTS at the top of the file), and each one starts with a line
  `//### name.js ####...` (79 characters wide).
- All the code is inside one function: after `"use strict";` comes the
  line `;(function () {`, and the file ends with the line `})();`. The
  `var` and `function` declarations at the top level of that function
  (called "top level" and "globals" in this document) are shared by all
  sections, like the C globals, but they are not globals of the page, so
  they can not clash with the properties of `window` (`name`, `status`,
  `open`...). The page only gets the five functions that `i_main.js`
  puts in `window` (`globals.window`, set at the top): `embedDoom`,
  `requestEmulatorFullscreenDoom`, `downloadSavegameDoom`,
  `uploadSavegameDoom` and `toggleSoundDoom`. The tools of `tools/` blank those two
  lines to reach the names inside (`tools/doomsource.js`): keep them as
  they are.
- A global is declared (`var x = ...;`) only in the section that matches
  the C file that _defines_ it (not the files that declare it `extern`).
- C `static` (file private) variables and functions are also top level
  declarations. When the same name is used by `static` items in two C files,
  the JS one gets a prefix with the module name, e.g. `static int
lastlevel` in two files: `wi_lastlevel`. Leave a comment
  `// was "static int lastlevel" in C`.
- C headers without a .c file (doomdef.h, d_player.h, r_defs.h...) have
  their own section. The contents of a header that has a .c file (for
  example `p_mobj.h`) go at the top of the matching section (`p_mobj.js`).
- Top level code (code that runs while the file loads) may only use things
  defined in the sections _before_ it; the functions of its own section
  may be used before their declaration. That is why `info.js` (which refers
  to the action functions `A_*`) comes after the `p_*.js` sections, and
  `d_items.js` after `info.js`. `tools/check.js` checks this rule.
- C enums and `#define` constants become globals with the same names:
  `var sk_baby = 0;`, `var KEY_ENTER = 13;`.
- Macros with arguments become functions.

## Numbers

JS numbers are doubles. The bitwise operators work on 32 bit integers.

| C                                 | JS                                                                      |
| --------------------------------- | ----------------------------------------------------------------------- | --- |
| `int` that may overflow           | `(expr)                                                                 | 0`  |
| `a / b` (ints)                    | `idiv(a, b)` or `(a / b)                                                | 0`  |
| `a * b` (ints, may overflow 2^53) | `imul32(a, b)`                                                          |
| `(short)x`, `(signed char)x`      | `int16(x)`, `int8(x)`                                                   |
| `(byte)x`, `(unsigned short)x`    | `uint8(x)` or `x & 0xff`, `uint16(x)`                                   |
| `abs(x)` on an int                | `abs32(x)` (keeps `abs(MININT)`)                                        |
| `x >> n` on `int`                 | `x >> n`                                                                |
| `x >> n` on `unsigned`            | `x >>> n`                                                               |
| `fixed_t`                         | int32, always use `FixedMul` / `FixedDiv`                               |
| `angle_t` (unsigned)              | number in `[0, 0xffffffff]`; normalize with `>>> 0` after `+`, `-`, `*` |
| `(int)angle`                      | `angle                                                                  | 0`  |
| `angle >> ANGLETOFINESHIFT`       | `angle >>> ANGLETOFINESHIFT`                                            |
| `boolean`                         | `true` / `false`                                                        |

Be careful with:

- Comparisons of unsigned values: an angle must be normalized (`>>> 0`)
  before comparing it with `ANG180` etc.
- Struct fields that are `short`, `char` or `byte` in C. If the original
  relies on the truncation (ticcmd_t fields, for instance), truncate when
  writing the field.
- Integer division and `%` with negative numbers: `%` behaves like C99
  (sign of the dividend) in JS too.

## Structs and pointers

- A struct is a constructor function with the C type name, which sets all
  the fields in C order (numbers to 0, pointers to `null`, arrays filled):
  `function mobj_t() { this.x = 0; ... }`. Keep the original field comments.
- `Z_Malloc(sizeof(foo_t), ...)` is `new foo_t()`. `Z_Free` is dropped
  (garbage collector). `PU_*` tags are still passed to `W_CacheLumpName`
  and friends, and ignored.
- Struct assignment / `memcpy` of a struct: a `copyFrom(src)` method on the
  prototype (see `ticcmd_t`, `mapthing_t`).
- A pointer to a struct is an object reference; `NULL` is `null`.
- Pointer arithmetic to get an array index (`sec - sectors`,
  `line - lines`, `state - states`, `sfx - S_sfx`) uses the JS-only field
  `index` present on those objects.
- A pointer into the middle of a numeric array becomes an `(array, offset)`
  pair, or a `subarray()` view outside hot loops.
- A function pointer is a function reference.
- A pointer to a variable (`&message_on`, the `location` of a setting)
  becomes functions, since JS can not take the address of a variable: the
  HUD widgets get a function that gives the value (`on()`, `hu_lib.js`),
  and each setting of the defaults table a `get` and a `set` function
  (`m_misc.js`).
- Output parameters (`int *x`) become return values, or the result is left
  in a global/object. Say so in a comment.
- Strings (`char*`) are JS strings. C `char` arrays used as text buffers
  (save game descriptions, chat lines) are JS strings with the same
  maximum length enforced explicitly.

## Thinkers

In C each thinker struct (`mobj_t`, `ceiling_t`, `vldoor_t`...) starts with
an embedded `thinker_t`. In JS each thinker object has the fields `prev`,
`next` and `func` itself:

```js
// C:  ceiling->thinker.function.acp1 = (actionf_p1) T_MoveCeiling;
//     P_AddThinker (&ceiling->thinker);
ceiling.func = T_MoveCeiling
P_AddThinker(ceiling)
```

`P_RemoveThinker` sets `func = THINKER_REMOVED` (the C code uses `-1`).
A thinker in stasis has `func = null`. Type checks compare functions:
`if (th.func === P_MobjThinker)`.

## States and action functions

`states[i]` is a `state_t` with `action` = function or `null`. Thing actions
are called `st.action(mobj)`, weapon sprite actions `st.action(player, psp)`.
`mobjinfo[i]` is a plain object with the C field names.

## WAD data

- `W_CacheLumpNum(lump, tag)` / `W_CacheLumpName(name, tag)` return a
  `Uint8Array` view of the lump (do not modify it).
- `W_CachePatchNum(lump, tag)` / `W_CachePatchName(name, tag)` return a
  parsed `patch_t` (see `r_defs.js`): `width`, `height`, `leftoffset`,
  `topoffset`, `columnofs` (Int32Array) and `data` (the lump bytes).
  Column posts are read from `patch.data` starting at `patch.columnofs[x]`.
- Other lump structures are read with `readShort`, `readUShort`,
  `readLong`, `readString` (`m_swap.js`) and the offsets documented in
  `doomdata.js`.

## Video

`screens[0..4]` are `Uint8Array(SCREENWIDTH * SCREENHEIGHT)` of palette
indices (`v_video.js`). Only `i_video.js` touches the canvas.

## Platform layer

Only the `i_*.js` sections use browser APIs (DOM, canvas, Web Audio, the
file chooser). The game code only calls the `I_*` functions, like the C
code does.

`Doom.js` begins (right inside its function) with a check of the page
that loads it: if the address of the script and the page have different
origins, it throws "This port cannot be used from a different origin" and
nothing runs (the page does not even get `embedDoom`). A page opened from
disk counts as the origin `file://` (Firefox says "null" for it).

- `embedDoom(config)` (`i_main.js`) starts the game. `config.container`
  is the id of an element of the page, `config.gamefile` the IWAD as an
  `ArrayBuffer`; `soundVolume` and `musicVolume` (0 to 15), the keys and
  `cbStarted` are optional. `cbStarted` is a function that is called once
  when the start is over: when the first picture of the game is on the
  canvas (`I_FinishUpdate`), or when the game could not start and shows
  its error (`I_ShowMessage`), so that the page can take away what it
  shows while the game loads. It is called with `setTimeout` (after
  `embedDoom` has returned, apart from the game loop), so an error in it is
  the page's and does not stop the game (`I_GameStarted`, `i_system.js`).
  It checks everything first and throws an `Error` that says
  what is wrong, so that nothing starts on bad input; it can be called
  once. Then it puts in the element a `<div>` with
  the canvas (stretched to the whole element), the start up log (a
  `<pre>`, shown until the graphics start) and the box of `I_ShowMessage`,
  with their styles, so that it works in any page. The volumes and the
  keys of `default.cfg` become the defaults of their settings (the
  defaults table of `m_misc.js`), as a `default.cfg` would give them.
- `requestEmulatorFullscreenDoom()` asks the browser to show the element
  of `embedDoom` on the whole screen. Its Promise goes through
  `I_WhenDone`, so a refusal is not an error in the console, and without a
  user gesture it is not asked at all (Chrome would write a warning).
  `Doom.htm` calls it on Ctrl+F (Cmd+F on a Mac), from a `keydown`
  listener of its own: the game does not know that key.
- `downloadSavegameDoom()` and `uploadSavegameDoom()` do for the page
  what the quicksave and quickload keys do (F6 and F9: `M_QuickSave` and
  `M_QuickLoad`): the first saves the game and the browser downloads it
  (`Doom.dsg`), with the sound of the quicksave, or plays "oof" with no
  game to save; the second opens the file chooser to load one. They run
  in the game loop, at its next tic (`I_PageCall`, `I_RunPageCalls` in
  `I_StartTic`), and, unlike the keys, also with the menu open: on the
  title screen the Ctrl of Ctrl+2 opens the menu first, as any key does
  during the demos. Like the keys, the chooser only opens right after a
  gesture of the user. `toggleSoundDoom()` turns all the sound off and back on: the
  sound effects and the music go through one GainNode (`audio_output`,
  `I_ToggleSound` in `i_sound.js`), whose gain is 0 or 1. The volumes of
  the menu do not change, and the music goes on silent, so it comes back
  at the place it has reached.
- `Doom.htm` calls them on Ctrl+1, Ctrl+2 and Ctrl+3 (Cmd on a Mac). Like
  Ctrl+F, these keys also reach the game, which has its own listener: the
  Ctrl key fires, 1, 2 and 3 choose weapons, and F switches the follow
  mode of the automap.
- `Doom.htm` only gets the IWAD and starts the game. Its button opens the
  file chooser; a chosen file whose name does not end in `.wad` is
  ignored, and a `.wad` file is read into memory (`FileReader`) and given
  to `embedDoom`, with volume 8 and every key at its place in the
  original. A spinner shows from then on, until `embedDoom` calls its
  `cbStarted`. With `?demo` in its address (`Doom.htm?demo`), the button
  plays instead `DEMO.wad`, the shareware IWAD next to the page, read with
  `XMLHttpRequest` (`fetch` is not ES5). That needs a web server: browsers
  refuse the request to a page opened from disk (`file://`), with an error
  in the console, and the spinner stays. `?demo` only chooses the button:
  the game gets no options (see "Changes in behaviour"). Inside a frame
  (`<iframe>`) the page shows nothing; another page can hold the game with
  `embedDoom` itself.

- `I_Error(format, ...)` shows the message and throws. Like `printf`, it
  takes a format and its arguments (the `sprintf` of doomtype.js): a name
  (file, lump, texture) goes in as a `%s` argument, never joined into the
  format, where a `%` in it would be read as a format, and
  `I_Error(sprintf(...))` would format twice. An `I_Error` called
  while another one shuts down (the "Demo NAME.lmp recorded" of
  `G_CheckDemoStatus` when a recording is going on) shuts down and stops
  the game itself, and the first one does not go on, as in C, where the
  second one ends with `exit`. The page shows both messages.
- `I_Quit()` does not return either: in C it ends with `exit(0)`, so
  nothing runs after it. It stops the main loop, shows "Thanks for
  playing." and throws a `DoomQuit`, which `I_LoopFrame` catches (like the
  `DoomError` of `I_Error`).
- `I_WaitVBL(count, then)`: the C version sleeps count/70 s. A page can not
  sleep (the browser, and the sound with it, would stop too). So `then` is
  the code that came after the call in C, which never returns there:
  `M_QuitResponse` passes `I_Quit`. `I_WaitVBL` throws a `DoomWait`, so that
  nothing else runs now, as in C; the main loop runs nothing for count/70 s
  (the quit sound plays meanwhile), and then calls `then` (`I_RunFrame`).
- `printf(fmt, ...)` and `sprintf(fmt, ...)` exist (`doomtype.js`);
  `sprintf` returns the string.
- Files (config, recorded demos): `M_WriteFile(name, bytes)` and
  `M_ReadFile(name)` in `m_misc.js` keep them in memory (`m_files`) while
  the page is open. The port must not remember anything between visits:
  no localStorage, sessionStorage, IndexedDB or cookies (`tools/check.js`
  rejects them). The page reads the IWAD every time (from the file
  chooser, or `DEMO.wad` with `?demo`) and gives it to `embedDoom`, which
  can start the game once in a page: after an error, the Restart button
  reloads the page.
  A demo recorded with `-record NAME` is also downloaded as `NAME.lmp` when
  the recording ends (`G_CheckDemoStatus`), since the page has to be
  reloaded after the "Demo NAME.lmp recorded" message.
- Save games are files of the user's computer. `I_DownloadFile(name,
bytes)` (`i_system.js`) makes the browser download some bytes as a file
  (a temporary `<a download>` clicked from the code). `I_ChooseFile(
extension, callback)` adds a hidden `<input type="file">`, clicks it from
  the code, and gives the callback the bytes of the chosen file. Browsers
  only open the chooser right after a key press or click of the user, so
  it is only called while the menu handles a key. A save game is laid out
  as linuxdoom writes it on a 32-bit PC (see the top of `p_saveg.js`).
- Keys: X gives the C `xlatekey` the keysym of the key in the user's
  layout, without Shift: what the key types alone. A browser gives the
  character typed with the modifiers held (`KeyboardEvent.key`) and the
  place of the key (`KeyboardEvent.code`), so `xlatekey` (`i_video.js`)
  remembers what each key typed alone and uses that. The keysyms that C
  does not translate (Home, Caps Lock, the keypad keys...) reach the game
  with X's numbers, as in C: they are no DOOM keys, but count as "any
  key". See "Changes in behaviour" for what can not be exact. The keys
  given to `embedDoom` are named by their place (`KeyboardEvent.code`):
  such a key sends the Doom key it has on a US keyboard (`I_CodeToKey`),
  or the key it was given for, whatever the layout (`i_keybindings`,
  `I_OnKeyDown`).
- Sound: browsers only allow it after a user gesture. The AudioContext is
  created when the game starts if the user already clicked on the page, or
  else on the first key press, click or touch that the browser counts as a
  gesture (`I_ResumeAudio` in `i_sound.js`). Sound effects before that are
  not played.
- Music: `I_RenderMusic` (`i_music.js`) makes the samples on the main
  thread, and they are played like the sound effects: `I_UpdateMusic`,
  called on every display frame, keeps 0.1 to 0.25 s of music scheduled
  ahead, in AudioBuffers that each start exactly where the previous one
  ends (`AudioBufferSourceNode.start(when)`). This works in every browser
  with Web Audio, ES5 ones included. When the page is in the background
  the browser stops the frames, so the music stops too (the game is
  stopped as well), and it starts again where it was.

## Main loop

A browser page can not run an endless loop. `D_DoomLoop` sets up the
game and then `requestAnimationFrame` calls one iteration of the original
loop body per frame. Anything that waited in a loop in C (the screen wipe,
`TryRunTics`) has been turned into a step that runs once per frame.

The speed of the game does not depend on the refresh rate of the monitor
(60, 120, 144, 240 Hz...). Time comes from `performance.now()` (`I_GetTime`),
`NetUpdate` makes 35 tics per second of real time, and a frame in which no
tic is due returns at once without drawing. So the game runs at 35 tics per
second and draws at most 35 frames per second, as in C. The screen wipe
also moves by elapsed tics, not by frames. The only exception is
`-timedemo` (`singletics`): it runs one tic per frame, as fast as it can,
so in a browser its result is limited by the refresh rate.

## Changes in behaviour

The port keeps the original behaviour, with these exceptions (each one is
also marked with a `// JS:` comment in the code):

- The page gives the game no command line options: `myargv` (`m_argv.js`)
  only holds the name of the program, as when the C program is run
  without arguments, and `Doom.js` does not read the address of the page
  (the page itself only looks for `?demo`, which chooses its button, see
  "Platform layer"). The code of
  the options is still there, as in C: the tools of `tools/` give options
  (`headless.js -- -timedemo demo1`, `browser.js --args "-warp 2"`) to
  play the demos as they are compared with the C code. What this list
  says about options only happens there.
- No networking, single machine only (demos with several players still
  play). The network options (`-net`, `-dup`, `-extratic`) are ignored;
  `-port` only prints "using alternate port", as C does without `-net`.
  Some other options only print a message, because a page has nothing for
  them: `-debugfile`, `-wart` and `-shdev`/`-regdev`/`-comdev` (they need
  id's development files), response files (`@file`), and `-cdrom` (in C it
  also moves the config and the save games to `c:\doomdata`).
  `-statcopy` (the address of an external statistics driver) does
  nothing, and `-loadgame` is not supported (see the save games below).
  `-config FILE` only names the configuration file in memory: nothing is
  kept between visits, so it can only find a file that the game wrote
  (when quitting) earlier in the same page.
- Fixed size arrays of C that a level can overflow grow instead of
  dropping walls and sprites or corrupting memory: the limits of the
  renderer (visplanes, drawsegs, vissprites, solidsegs, openings), the
  special lines crossed in one move (`spechit`), the intercepts, the
  scrolling walls (`linespeciallist`, 64 in C) and the boss targets
  (`braintargets`, 32 in C). The save game buffer grows too: linuxdoom
  stops with "Savegame buffer overrun" when a save game is larger than
  `SAVEGAMESIZE` (180,224 bytes), and some levels need more (E3M9 of
  Freedoom 1 and MAP23 of Freedoom 2, for example).
- The BLOCKMAP is read as unsigned numbers. A blockmap within the limits
  of C reads the same; in a bigger one (offsets or line numbers above 32767) C reads outside the lump and the line array, and here it works.
- Two low detail bugs of linuxdoom are fixed (`R_DrawColumnLow` changed the
  global `dc_x`, `R_DrawSpanLow` drew spans twice too long), as Chocolate
  Doom does. `R_DrawMaskedColumn` also stops at the end of the column data.
- The intermission animations of DOOM 1 are drawn: linuxdoom tests the
  constant `commercial` instead of `gamemode == commercial`, so it never drew
  them.
- The switches of episodes 2 to 4 change their texture and click in The
  Ultimate DOOM (retail): linuxdoom only tests `registered` in
  `P_InitSwitchList`, so in retail it only knows the switches of episode 1.
  The DOS version and Chocolate Doom test both.
- The sky of The Ultimate DOOM (retail) is the one of its episode (SKY1 to
  SKY4, set by `G_InitNew`), as in DOS. `G_DoLoadLevel` in linuxdoom
  compares `gamemode` with the mission `pack_plut`, which has the same
  number as `retail`, so in retail every level got SKY1, the sky of the
  first DOOM II maps. Now only DOOM II (commercial) gets its sky there.
- Demos recorded with version 1.9 (byte 109) are accepted too: their game
  logic is the same as 1.10. A demo of another version, or one shorter
  than its header or whose console player is not in the game ("Demo has a
  bad header!"), is skipped in the demo loop of the title screen, as C
  skips one of another version. With `-playdemo` or `-timedemo` it stops
  with the message, as in Chocolate Doom: there no level is loaded, and C
  crashes on the next tic (and reads the bad header past its arrays).
- The page gives the IWAD alone, without its name: `embedDoom` calls it
  `gamefile.wad`, so the game mode comes from its levels (MAP01 is DOOM II,
  E4M1 The Ultimate DOOM, E2M1 the registered DOOM, shareware if it has
  none of them). A French DOOM II (`doom2f.wad`, C sets the language by
  that name) is not told apart. The tools can give files with their names:
  then the IWAD is the first file whose header says "IWAD", and the game
  mode comes from its name, as in C, or, for other names, from its levels.
  A `doom.wad` with E4M1 is
  The Ultimate DOOM (C calls it registered, and its fourth episode can not
  be played). A `doom1.wad` with E2M1 is not the shareware IWAD but a full
  one (some people name the registered IWAD so): it is registered, or The
  Ultimate DOOM if it has E4M1. C calls it shareware, and only its first
  episode can be played.
- The IWADs of DOOM 1.1 and earlier can be played. linuxdoom stops with
  "W_GetNumForName: STBAR not found!" before the title screen, because
  these IWADs lack some lumps that later versions added.
  The port puts in their place what the old IWAD has:
  - No `STBAR`: the status bar is made of its two halves, `STMBARL` and
    `STMBARR`, which side by side are the `STBAR` of 1.9 pixel for pixel
    (`ST_JoinPatches`).
  - No `STTMINUS` or `WIMINUS`: no minus sign is drawn before a negative
    number (only frags can be negative).
  - No `M_NMARE` (nightmare came with 1.2): the skill menu has four items,
    as in 1.1. `-skill 5` (only from the tools) still starts a game on
    nightmare.
  - No `DSGETPOW`, `DSBDOPN`, `DSBDCLS` or `DSPDIEHI` (sounds that 1.2
    added for things that had a sound before): the power-ups play
    `DSITEMUP`, the fast doors `DSDOROPN` and `DSDORCLS`, and the gory
    player death `DSPLDETH` (`I_OldSfxName`), instead of `DSPISTOL`.
  - Their demos have no version byte (the first byte is the skill), so, as
    in C, they are refused with "Demo is from a different game version!",
    and the title screen goes on with the next page instead. With
    `-playdemo` or `-timedemo` the game stops with that message (see the
    demo versions above).
    The game logic is still that of 1.10. Checked with the registered DOOM
    1.1 IWAD: all 27 levels load, the intermissions of the three episodes and
    the three finales run.
- PWADs and demo files can not be given: the page gives the IWAD alone.
  `-file NAME`, and `-playdemo NAME` of a demo that is not a lump of the
  IWAD, print " couldn't open NAME", as C does for a missing file. When
  the tools give more files, every other file is added as if it was given
  with `-file` (so, as in C, the shareware IWAD stops with "You cannot
  -file with the shareware version"), except `NAME.lmp` of `-playdemo
NAME` or `-timedemo NAME`, which is added the way C adds it, without
  counting as `-file`. The "modified" banner is printed without "press
  enter to continue": C waits for Enter there, a page can not.
- File names longer than eight characters are cut, instead of stopping with
  "Filename base of ... >8 chars".
- `-playdemo NAME` also finds a demo recorded with `-record NAME` while the
  page is open (kept in memory by `M_WriteFile`), when no lump has that
  name. In practice the page is reloaded after a recording, so such a demo
  can not be played back in the page.
- The keys are given by the page (`embedDoom`), by their place on the
  keyboard (`KeyboardEvent.code`): `Doom.htm` gives all the game keys,
  with the places they have on a US keyboard. So the game keys work at
  those places with any layout (the digits choose weapons on a French
  keyboard, the key right of `0` makes the screen smaller on a Spanish
  one), where under X they are what the key types. The ten keys of
  `default.cfg` (`up` to `run`) become the settings, as in that file: the
  key keeps sending what it types (a letter is still a letter for the
  cheats); a key above the 256 that `gamekeydown[]` holds (the keypad,
  Home...) sends the original key of the setting instead. The other keys
  are fixed in the C code (weapons, automap, menu, function keys, screen
  size): the key given sends the key the C code reads, and the original
  key still does it too. The keys that the page does not give (letters,
  `y` and `n`, Enter...) follow the layout, as under X.
- Keys (see "Platform layer"): the browser does not say what a key types
  without Shift, so until a key has been pressed alone, the port takes it,
  when Shift, AltGr or Alt is held, as its letter in lower case, or else as
  what it types on a US keyboard. A dead key gets the keysym of
  `dead_acute` whatever it is (the browser does not say which one), a
  character above 255 gets X's Unicode keysym (0x1000000 + its code), and
  keys the port does not know (media keys...) are not sent. The Windows
  key counts as Alt, like the Mac Command key (both are "Meta" for a
  browser; X calls the Windows key Super, which is no DOOM key).
- No sound server: sound effects use Web Audio, music is played by an
  emulated OPL2 FM chip with the GENMIDI instruments of the IWAD. Music lumps
  in MIDI format (like the ones of Freedoom) are played too, not only MUS.
  A MUS controller value above 127 is taken as 127, as Chocolate Doom
  does (MUS values have 7 bits).
  The sound effects behave like in DOS: a new sound can stop an older one
  (one of the same thing, or one of lower priority when the `snd_channels`
  channels, 3, are busy), the volume and stereo position follow the player,
  and the full volume of the menu (15) is the full volume of the output.
  linuxdoom's sound server ignored `I_StopSound` and `I_UpdateSoundParams`:
  its sounds did not move, and it only cut one when its 8 voices were busy
  (the oldest one) or when the same chainsaw, pistol or moving floor sound
  started again. It also got the volume on the 0..15 scale of the menu
  where its mixer expected 0..127, so its sound effects were much quieter.
  As in DOS 1.666 and later, a sound always plays at its own pitch:
  linuxdoom's sound server uses the random pitch that `S_StartSoundAtVolume`
  picks (the same `M_Random` calls are made here), so there most sounds
  play up to about 19% faster or slower.
  The sound lumps are read like the DMX library does (as Chocolate Doom):
  the 16 padding samples at each end are skipped, very short sounds are not
  played, and the sample rate of the lump is used. A sound that the WAD
  does not have plays `DSPISTOL` (as linuxdoom does when it loads the
  sounds), where C stops with "W_GetNumForName: ... not found!" the first
  time it is played; four sounds that the IWADs of DOOM 1.1 and earlier
  lack play an older sound of the same use instead (see the DOOM 1.1
  entry above).
- The game starts with screen size 10 (the view as wide as the screen,
  with the status bar) instead of 9 (a smaller view with a border). It can
  still be changed in the menu or with `-` and `=`.
- The game pauses while the window does not have the focus (another
  window or tab is in front), with its sound, and goes on from the same
  point when it comes back. It is not the pause of the Pause key: the game
  logic is not touched, and no "PAUSE" sign is shown.
- Nothing is kept between visits. The config (`default.cfg`) only lives in
  memory while the page is open, so menu settings are lost when it is
  closed or reloaded. A demo recorded with `-record NAME` is downloaded as
  `NAME.lmp` when the recording ends; the page can not play it back (it
  gives the IWAD alone).
- Save games are files, not slots. SAVE GAME (and F2, and the quicksave
  key F6) saves at once and the browser downloads the file `Doom.dsg`.
  LOAD GAME (and F3, and the quickload key F9) opens the browser's file
  chooser, and the chosen file is loaded. The menus with six slots, the
  typing of a description and the quicksave slot are gone. The
  description written in the file is the level name ("E1M3", "MAP07"). A
  file that is not a save game of this version shows "that file is not a
  save game of this version of doom." instead of loading, and the game
  goes on as it was. So does a save game made with other WAD files: a
  DOOM save game in DOOM II, for example, names E1M3, and DOOM II would
  load MAP03 and read into it the sectors, lines and things of E1M3. C
  only checks the version text, and then writes outside its arrays (here
  the game stopped with an internal error). The port reads the whole file
  first (`G_CheckSaveGame`, `P_CheckSaveGame`), with the numbers of
  sectors and lines of the level it names, and checks the numbers that
  loading or playing uses to find something (flats, textures, states,
  thing types, sprites and their frames, weapons, colormaps, players,
  sectors). It also refuses what no game saves and C can not play: a
  weapon state in a thing or the state of a thing in a weapon (their
  actions get other arguments), a weapon going down with no weapon to
  bring up, a player with negative health, a line marked two sided that
  the level has one sided. A thing whose sprite the WAD does not have at
  all is accepted (a DOOM II item in a DOOM 1 level): the level itself has
  it, and drawing it stops with "R_ProjectSprite: invalid sprite frame" in
  a new game too. A file made for another level with the same numbers of
  sectors, lines and sides, and nothing out of range, still loads, as in
  C. F6 and F9 play
  the sound of the C quicksave and quickload confirmations. `-loadgame` is
  not supported. The file is laid out as linuxdoom writes it on a 32-bit
  PC ("version 110"), so its save files load here and the other way round.
  The only bytes that can differ are those of fields that C never sets for
  some kinds of thinkers (the `topheight` of a ceiling that only goes down,
  the `count` of a plat...): linuxdoom writes whatever was in that memory,
  the port writes 0. When such a field of a linuxdoom file holds a value
  other than 0 or 1 where C expects a boolean (`crush`), the port keeps it,
  and it counts as it does in C (true, but not equal to `true`). Like
  linuxdoom, the port refuses DOS DOOM 1.9 save files ("version 109").
- After a save game is loaded, the homing missiles of revenants that were
  flying go straight: the C code keeps the `tracer` pointer of the file,
  an address in the memory of the game that saved it, which then points
  to anything. It is cleared, as Chocolate Doom does. An arch-vile attack
  that was going on does nothing: the target of the arch-vile is NULL
  after a load (in C too), so `A_VileAttack` returns before it looks at
  the fire, and the fire, without its `tracer`, stays where it is. In
  linuxdoom that fire calls `P_CheckSight` with the NULL target and the
  old `tracer`, and crashes.
- The targets of the things are not in a save game either: they are NULL
  after a load, in C too. A few actions use the target without checking
  it: a cube of the boss shooter that was flying (`A_SpawnFly`), a
  mancubus in the middle of its attack (`A_FatAttack1/2/3`) and a BFG ball
  that was flying (`A_BFGSpray`, through `P_AimLineAttack`). linuxdoom
  crashes there, and DOS reads the memory at address 0 and goes on. As in
  Chocolate Doom (`P_SubstNullMobj`), they get a thing at (0,0,0) instead:
  the cube makes its monster there, the mancubus fires towards that point,
  and the spray of the BFG ball is aimed from it.
- The targets of the boss shooter of MAP30, which `A_BrainAwake` finds,
  are not in a save game either. After a load in a new page the list is
  empty, and C divides by zero in `A_BrainSpit`; after a load in the same
  page it holds things that are gone. The port empties it when a game is
  loaded, and `A_BrainSpit` finds the targets of the level again, as
  `A_BrainAwake` does (`P_FindBrainTargets`). On a map that has none
  (`MT_BOSSTARGET`), it stops with the message of Chocolate Doom,
  "A_BrainSpit: numbraintargets was 0 (vanilla crashes here)", where C
  divides by zero.
- A pointer to a thing that was removed from the level (the target of a
  monster, the attacker of a dead player, the sound target of a sector)
  still sees the removed thing as it was. In C the memory of that thing is
  freed (`Z_Free` in `P_RunThinkers`) and `Z_Malloc` later gives it to a
  new object (a puff, blood, a missile...), which the old pointer then sees
  instead: a flying monster whose target was removed rises or sinks to the
  height of that new object, for example. Doing the same would need the
  zone memory of C. It is rare, and none of the tested demos reaches it.
- The cheat `idclev` works in DOOM II, as in DOS. In linuxdoom the episode
  is 0 in DOOM II, and the check `epsd < 1` refuses every map. As in the
  DOS version (Chocolate Doom has its checks), maps 1 to 40 are accepted.
  A map that the WAD does not have (MAP33 to MAP40 in DOOM II) stops the
  game when it is loaded, as in C: "W_GetNumForName: map33 not found!", or
  "Bad music number" from MAP36 on, which has no music.
- MAP33, MAP34 and MAP35 of DOOM II, when the WAD has them (a PWAD, or the
  `doom2.wad` of the BFG Edition), can be played. C reads their names
  past the end of `mapnames2[]` (the level name of the automap) and of
  `lnames[]` (the intermission); here they have no name, as in DOS (see
  Chocolate Doom): the intermission shows only "Finished!" and
  "Entering". Their par time is 0 (C reads past `cpars[]`).
- The quit messages: two commas are missing in the C list (`endmsg`), so C
  shows two pairs of messages glued into one, and can show the internal
  message "THIS IS NO MESSAGE!". Here they are separate entries, as
  intended, so the message picked at a given moment can differ from C.
- Bad data that C reads from random memory gets a fixed value or is
  skipped (each case has a `// JS:` comment):
  - a short REJECT lump reads 0 past its end;
  - things of type 0 or less are skipped (C writes outside
    `playerstarts[]`);
  - `EV_DoDonut` next to a one sided line uses the values of Chocolate
    Doom's emulation;
  - `EV_DoDonut` on a sector whose first line is one sided (no sector
    next to it) prints Chocolate Doom's warning ("EV_DoDonut: linedef had
    no second sidedef!...") and stops, where C reads the memory at address
    0;
  - a demo without its end marker stops at the end of the lump;
  - the column and span drawers clip what is outside the view, where C
    (with `RANGECHECK`) stops with `I_Error`;
  - a seg of a two sided line that has no second side gets no back sector:
    the game may then stop with an internal error where C goes on with
    garbage;
  - such a line (marked two sided, without a second side) counts as one
    sided for the floors that look at both sides of the lines of their
    sector (`raiseToTexture`, `lowerAndChange`), where C reads the memory
    before `sides[]`; a manual door on a line without a second side stops
    with "EV_VerticalDoor: DR special type on one-sided linedef", as in
    Chocolate Doom;
  - where C reads past the lines of a sector (`lowerAndChange` floors,
    `EV_DoDonut` with a sector that has no lines), the port reads the
    lines of the next sectors, as C does from its shared line buffer; past
    the end of that buffer a line counts as one sided (a donut there finds
    no sector next to it, see above);
  - fields that C never sets keep what was in the memory `Z_Malloc` gave
    (it is not cleared); here they are 0 or false: `topheight` and
    `topwait` of the door that closes after 30 seconds, `low` of the plats
    that raise and change their floor, `type` and `crush` of the stairs,
    `newspecial` of a `lowerAndChange` floor with no neighbour at its
    height;
  - the parts of a column with several patches that no patch covers are
    drawn with color 0, and so is what is read past the end of a lump (C
    draws whatever memory is there): a wall taller than its texture, and,
    more often, the first pixel of a post of a sprite or masked texture
    whose texture row starts just above it (`(frac>>16)&127` reads row 127
    of the post). In the demos of the test set that changes 1 to 7 pixels
    in a few frames;
  - the first column with several patches of a masked mid texture: C
    starts it 3 bytes before the block of the texture (`R_GetColumn` - 3
    in `R_RenderMaskedSegRange`), and the port draws nothing there;
  - a column of a wall texture that no patch covers is drawn from the start
    of the texture's composite block: a copy of its first column with
    several patches, or color 0 if no such column comes before it (C draws
    from the lump and offset that its memory held). As in C, the columns
    after it that have several patches show only the last one;
  - the character "`" in the finale texts and in `M_DrawText`is drawn as
a space (C reads past the end of`hu_font[]`);
  - when the splat of a finished level does not fit on the intermission
    map, `WI_drawOnLnode` prints "Could not place patch" (C tries the
    memory after `splat` as a second patch);
  - a chat key above 127 is kept as it is (C reads past the end of
    `shiftxform[]`; netgames only);
  - a damaged patch (a column that starts past the end of its lump, or a
    column without its 0xff end; a `PFUB1` or `PFUB2` narrower than the
    screen in the finale) is drawn up to the end of its lump, where C reads
    the memory after it (garbage, or a crash): without that, the drawing
    loops of `V_DrawPatch`, `V_DrawPatchFlipped`, `R_DrawColumnInCache`
    and `F_DrawPatchCol` would never end and the page would hang;
  - in a damaged BLOCKMAP, a list ends at the end of the lump, and a line
    number past the lines of the level is skipped;
  - a texture of TEXTURE1/2 with a patch number that PNAMES does not have
    stops with "R_InitTextures: Missing patch in texture", and one with a
    negative size with "R_InitTextures: bad size of texture" (C reads past
    `patchlookup[]`, or gives the size to `Z_Malloc`);
  - a lump number that is not one (a PWAD with its own `F_START` and
    `F_END` gives flat numbers past `flattranslation[]`) stops with
    "W_CacheLumpNum: NaN >= numlumps", where C reads a garbage number and
    stops there too;
  - a sound lump with a very low sample rate, which would last more than a
    minute at the rate of the browser, stays silent;
  - `-maxdemo` 0 or less stops with "G_RecordDemo: -maxdemo must be at
    least 1" (C writes the demo header past its buffer), and a size too
    large for the browser with the message of `Z_Malloc`.
- The click of a button that goes back up comes from the sector in front of
  its line. C passes the address of the field that holds that sound origin
  instead of the origin, so the sound is positioned from unrelated memory.
  So the click can be heard here where C finds it too far (or the other
  way round), and `S_StartSoundAtVolume` makes its `M_Random` call for the
  pitch only for a sound that is heard: from then on the glance of the
  face in the status bar and the melt of the screen wipe can differ from
  linuxdoom. `M_Random` is not the random of the game logic, so demos
  stay in sync.

Some cases of memory that C reads outside its arrays or structs are
reproduced instead, because the values there are known:

- the par time of episode 4: C reads `cpars[]`, which follows `pars[]`;
- `finesine[]` with a negative index: C reads `finetangent[]`, which comes
  before it (`FineSine` in `tables.js`, used by the respawn fog of
  `G_CheckSpot` and by `R_ScaleFromGlobalAngle`);
- `finetangent[]` past its end: C reads `finesine[]`, which comes after it
  (`FineTangent` in `tables.js`, used by `R_RenderSegLoop` for a column
  that looks along a wall);
- a door opened by hand in a sector that a plat, a floor or a ceiling is
  moving: C takes that thinker for a door, and reads and changes its field
  at the place of `direction` (`wait`, `speed` or `newspecial`; see
  `EV_DoorDirectionField` in `p_doors.js`).

None of these changes the game logic of the tested demos, which stay in
sync. Only the pointers to removed things (above) could make a demo that
reaches such a case go out of sync.

## Testing

The game logic was checked against linuxdoom-1.10 itself: a C build with a
per-tic trace (position, angle, momentum and health of the player, the random
number index, and a checksum of every mobj) and the same trace in the
JavaScript port. The demos of Freedoom 1 and 2 (8 demos, 38,897 tics) and of
the DOOM 1.9 shareware IWAD (3 demos, 10,996 tics) give the same trace on
every tic, with and without the renderer. `tools/README.md` explains how to
build the reference engine and run the comparison (`tools/demotest.js`).
