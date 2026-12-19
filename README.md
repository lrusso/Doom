# Doom

A Doom port designed for running in pure JavaScript pre-ECMAScript 2015 (no WebAssembly). Simply open the link below, click the red icon, and select the `WAD` file that you want to play; it will be loaded automatically. The multiplayer mode is not available in this project.

## Links:

- [Doom](https://lrusso.github.io/Doom/Doom.htm)
- [Doom online demo](https://lrusso.github.io/Doom/Doom.htm?demo)

## How to use it:

Examples of loading local and online files can be found [here](https://github.com/lrusso/Doom/blob/main/Doom.htm#L260-L325) and [here](https://github.com/lrusso/Doom/blob/main/Doom.htm#L152-L223).

```js
embedDoom({
  container: "game",
  gameFile: wadFile,
  screenSize: 10,
  gammaLevel: 0,
  soundEnabled: true,
  soundVolume: 8,
  musicVolume: 8,
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
  strafeLeft: "KeyZ",
  strafeRight: "KeyC",
  fire: "KeyX",
  open: "Space",
  strafe: "AltLeft",
  run: "ShiftLeft",
  weapon1: "Digit1",
  weapon2: "Digit2",
  weapon3: "Digit3",
  weapon4: "Digit4",
  weapon5: "Digit5",
  weapon6: "Digit6",
  weapon7: "Digit7",
  weapon8: "Digit8",
  map: "Tab",
  mapFollow: "KeyF",
  mapGrid: "KeyG",
  mapMark: "KeyM",
  mapClear: "KeyL",
  mapBig: "Digit0",
  menu: "Escape",
  pause: "Pause",
  help: "F1",
  save: "F2",
  load: "F3",
  volume: "F4",
  detail: "F5",
  quickSave: "F6",
  endGame: "F7",
  messages: "F8",
  quickLoad: "F9",
  quit: "F10",
  gamma: "F11",
  smaller: "Minus",
  larger: "Equal",
  spy: "F12",
  cbStarted: function cbStarted() {
    console.log("Doom started.")
  },
})
```

| Parameter    |    Type     | Required | Default value | Description                                    |
| :----------- | :---------: | :------: | :-----------: | :--------------------------------------------- |
| container    |   string    |   yes    |       –       | Target element ID.                             |
| gameFile     | ArrayBuffer |   yes    |       –       | IWAD file (DOOM.WAD, DOOM2.WAD, Freedoom...).  |
| screenSize   |   number    |    no    |      10       | Screen size, from 3 to 11 (11: no status bar). |
| gammaLevel   |   number    |    no    |       0       | Gamma correction, from 0 (off) to 4.           |
| soundEnabled |   boolean   |    no    |     true      | Sound on at start (false starts muted).        |
| soundVolume  |   number    |    no    |       8       | Sound effects volume, from 0 to 15.            |
| musicVolume  |   number    |    no    |       8       | Music volume, from 0 to 15.                    |
| up           |   string    |    no    |   Up arrow    | Move forward.                                  |
| down         |   string    |    no    |  Down arrow   | Move backward.                                 |
| left         |   string    |    no    |  Left arrow   | Turn left.                                     |
| right        |   string    |    no    |  Right arrow  | Turn right.                                    |
| strafeLeft   |   string    |    no    |       ,       | Strafe left.                                   |
| strafeRight  |   string    |    no    |       .       | Strafe right.                                  |
| fire         |   string    |    no    |     Ctrl      | Fire.                                          |
| open         |   string    |    no    |     Space     | Open doors, press switches.                    |
| strafe       |   string    |    no    |      Alt      | Strafe while held (with the turn keys).        |
| run          |   string    |    no    |     Shift     | Run while held.                                |
| weapon1      |   string    |    no    |       1       | Fist (or chainsaw).                            |
| weapon2      |   string    |    no    |       2       | Pistol.                                        |
| weapon3      |   string    |    no    |       3       | Shotgun (or super shotgun).                    |
| weapon4      |   string    |    no    |       4       | Chaingun.                                      |
| weapon5      |   string    |    no    |       5       | Rocket launcher.                               |
| weapon6      |   string    |    no    |       6       | Plasma gun.                                    |
| weapon7      |   string    |    no    |       7       | BFG 9000.                                      |
| weapon8      |   string    |    no    |       8       | Chainsaw.                                      |
| map          |   string    |    no    |      Tab      | Automap.                                       |
| mapFollow    |   string    |    no    |       F       | Automap: follow mode.                          |
| mapGrid      |   string    |    no    |       G       | Automap: grid.                                 |
| mapMark      |   string    |    no    |       M       | Automap: add a mark.                           |
| mapClear     |   string    |    no    |       C       | Automap: clear the marks.                      |
| mapBig       |   string    |    no    |       0       | Automap: whole map.                            |
| menu         |   string    |    no    |      Esc      | Menu.                                          |
| pause        |   string    |    no    |     Pause     | Pause.                                         |
| help         |   string    |    no    |      F1       | Help.                                          |
| save         |   string    |    no    |      F2       | Save game.                                     |
| load         |   string    |    no    |      F3       | Load game.                                     |
| volume       |   string    |    no    |      F4       | Sound volume.                                  |
| detail       |   string    |    no    |      F5       | Detail level.                                  |
| quickSave    |   string    |    no    |      F6       | Quick save.                                    |
| endGame      |   string    |    no    |      F7       | End game.                                      |
| messages     |   string    |    no    |      F8       | Messages on and off.                           |
| quickLoad    |   string    |    no    |      F9       | Quick load.                                    |
| quit         |   string    |    no    |      F10      | Quit.                                          |
| gamma        |   string    |    no    |      F11      | Gamma correction.                              |
| smaller      |   string    |    no    |       -       | Smaller view (automap: zoom out).              |
| larger       |   string    |    no    |       =       | Larger view (automap: zoom in).                |
| spy          |   string    |    no    |      F12      | View of the other players (demos).             |
| cbStarted    |  function   |    no    |       –       | Called on game start.                          |

## Special keys:

| Action          | macOS Shortcut | Windows Shortcut | Safari Shortcut |
| :-------------- | :------------: | :--------------: | :-------------: |
| Save game       |  Command + 1   |     Ctrl + 1     |    Ctrl + 1     |
| Load game       |  Command + 2   |     Ctrl + 2     |    Ctrl + 2     |
| Toggle sound    |  Command + 3   |     Ctrl + 3     |    Ctrl + 3     |
| Fullscreen mode |  Command + F   |     Ctrl + F     |    Ctrl + F     |

## This is a modified version of Doom:

https://github.com/id-software/doom
