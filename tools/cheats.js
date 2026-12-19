#!/usr/bin/env node
// Cheat test: checks that no key given to embedDoom keeps a cheat from
// working.
//
// It starts a game (-warp 1 1: E1M1, or MAP01 in DOOM II) in the port (ES5
// library only, like headless.js), and types every cheat through the event
// queue of the game, as a player does (D_PostEvent and D_ProcessEvents, a
// key press and then its release), with other keys given to the options of
// embedDoom (i_embedkeys, set as embedDoom sets them):
//   - the keys of C (no option given);
//   - each of the 40 options on each letter and digit, one at a time;
//   - --random configurations, which give letters and digits to many
//     options at once (each key to one option only, as embedDoom asks).
// The cheat of the automap (iddt) is typed after the key of the automap
// opened it; the others with the automap closed, and again with it open.
// A cheat works when its cht_CheckCheat returns 1: the C code then does
// what the cheat does. The key also does what it does (the menu opens...).
// The one failure allowed: the quit key typed before the y of idmypos. The
// y answers its question, and the game quits (I_WaitVBL), as asked.
//
// No tic runs while a cheat is typed (its keys are handled as in one tic),
// so that idclev does not change the level. After each cheat, the menu,
// the automap, the pause, the spy mode and the cheats are put back.
//
// Usage: node tools/cheats.js --wad FILE [--random N] [--seed N]
//   --random  number of random configurations (default 300)
//   --seed    seed of the random configurations (default 1)
// It prints the options and keys that break a cheat, and exits with 1 if
// one does.
//
// Example:
//   node tools/cheats.js --wad doom1.wad
"use strict"
var fs = require("fs")
var path = require("path")
var vm = require("vm")

var opts = { wad: null, random: 300, seed: 1 }
var argv = process.argv.slice(2)
for (var ai = 0; ai < argv.length; ai++) {
  if (argv[ai] === "--wad") {
    ai = ai + 1
    opts.wad = argv[ai]
  } else if (argv[ai] === "--random") {
    ai = ai + 1
    opts.random = parseInt(argv[ai], 10)
  } else if (argv[ai] === "--seed") {
    ai = ai + 1
    opts.seed = parseInt(argv[ai], 10)
  }
}

function say(text) {
  // eslint-disable-next-line
  console.log(text)
}

if (!opts.wad) {
  say("usage: node tools/cheats.js --wad FILE [--random N] [--seed N]")
  process.exit(2)
}

var fakeNow = 0
var ctx = {
  console: {
    log: function () {},
    warn: function () {
      say("[warn] " + [].join.call(arguments, " "))
    },
    error: function () {
      say("[error] " + [].join.call(arguments, " "))
    },
  },
  performance: {
    now: function () {
      return fakeNow
    },
  },
  setTimeout: function () {
    return 0
  },
  clearTimeout: function () {},
  setInterval: function () {
    return 0
  },
  clearInterval: function () {},
  requestAnimationFrame: function () {
    return 0
  },
}
ctx.window = ctx
vm.createContext(ctx)
vm.runInContext(require("./es5only.js").source, ctx)
// the scripts of the page, in the order of Doom.htm, with the names of
// Doom.js as globals (see doomsource.js): ctx.NAME is the global NAME
var doomsource = require("./doomsource.js")
doomsource.scripts().forEach(function (src) {
  vm.runInContext(doomsource.read(src), ctx, { filename: src })
})

// start a game, and wait for its level
var wad = fs.readFileSync(opts.wad)
ctx.i_userfiles = [
  {
    name: path.basename(opts.wad),
    data: wad.buffer.slice(wad.byteOffset, wad.byteOffset + wad.length),
  },
]
ctx.myargv = ["doom", "-warp", "1", "1"]
ctx.myargc = ctx.myargv.length
ctx.D_DoomMain()
for (var frame = 0; frame < 350 && ctx.gametic < 35; frame++) {
  fakeNow = fakeNow + 1000 / 35
  ctx.I_RunFrame()
}
if (ctx.gamestate !== ctx.GS_LEVEL || !ctx.usergame) {
  say("the game did not start a level")
  process.exit(2)
}

// the cheats, as they are typed, and their sequence (cheatseq_t)
var CHEATS = [
  ["iddqd", ctx.cheat_god],
  ["idkfa", ctx.cheat_ammo],
  ["idfa", ctx.cheat_ammonokey],
  ["idspispopd", ctx.cheat_noclip],
  ["idclip", ctx.cheat_commercial_noclip],
  ["idbeholdv", ctx.cheat_powerup[0]],
  ["idbeholds", ctx.cheat_powerup[1]],
  ["idbeholdi", ctx.cheat_powerup[2]],
  ["idbeholdr", ctx.cheat_powerup[3]],
  ["idbeholda", ctx.cheat_powerup[4]],
  ["idbeholdl", ctx.cheat_powerup[5]],
  ["idbehold", ctx.cheat_powerup[6]],
  ["idchoppers", ctx.cheat_choppers],
  ["idclev12", ctx.cheat_clev],
  ["idmus12", ctx.cheat_mus],
  ["idmypos", ctx.cheat_mypos],
  ["iddt", ctx.cheat_amap],
]
var SEQUENCES = CHEATS.map(function (c) {
  return c[1]
})
// the bytes of each sequence (idclev and idmus write their digits there)
var SAVED = SEQUENCES.map(function (seq) {
  return Array.prototype.slice.call(seq.sequence)
})
var CHARS = "abcdefghijklmnopqrstuvwxyz0123456789"
var OPTIONS = Array.prototype.slice.call(ctx.i_embedkeys)

// the cheats that cht_CheckCheat completes
var completed = []
var checkCheat = ctx.cht_CheckCheat
ctx.cht_CheckCheat = function (cht, key) {
  var rc = checkCheat(cht, key)
  if (rc) {
    completed.push(cht)
  }
  return rc
}

// gives an option of embedDoom a key, as embedDoom does
function giveKey(option, key) {
  if (typeof option[1] === "string") {
    ctx.M_SetDefault(ctx.I_FindDefault(option[1]), key) // a key of default.cfg
  } else {
    ctx.I_SetGameKey(option[0], key) // a key that C reads as a constant
  }
}

// the key of C of an option
function keyOfC(option) {
  if (typeof option[1] === "string") {
    return ctx.I_FindDefault(option[1]).defaultvalue
  }
  return option[1]
}

function giveKeysOfC() {
  OPTIONS.forEach(function (option) {
    giveKey(option, keyOfC(option))
  })
}

function restartCheats() {
  SEQUENCES.forEach(function (seq, n) {
    seq.sequence.set(SAVED[n])
    seq.p = -1
  })
}

function putBack() {
  var i
  ctx.eventtail = ctx.eventhead
  ctx.i_waitthen = null
  restartCheats() // before AM_Stop, which gives the status bar an event
  if (ctx.automapactive) {
    ctx.AM_Stop()
  }
  ctx.viewactive = true
  if (ctx.menuactive) {
    ctx.M_ClearMenus()
  }
  ctx.messageToPrint = 0
  ctx.sendpause = false
  ctx.sendsave = false
  ctx.paused = false
  ctx.gameaction = ctx.ga_nothing
  ctx.advancedemo = false
  ctx.displayplayer = ctx.consoleplayer
  for (i = 0; i < ctx.NUMKEYS; i++) {
    ctx.gamekeydown[i] = false
  }
  restartCheats()
}

function press(key) {
  ctx.D_PostEvent({ type: ctx.ev_keydown, data1: key, data2: 0, data3: 0 })
  ctx.D_ProcessEvents()
  ctx.D_PostEvent({ type: ctx.ev_keyup, data1: key, data2: 0, data3: 0 })
  ctx.D_ProcessEvents()
}

// types a cheat; gives "ok", "quit" (allowed) or what went wrong
function typeCheat(cheat, automap) {
  var word = cheat[0]
  var quit = String.fromCharCode(ctx.key_quit)
  var result = "ok"
  var i
  putBack()
  completed = []
  try {
    if (automap) {
      press(ctx.AM_STARTKEY)
      if (!ctx.automapactive) {
        result = "the automap did not open"
      }
    }
    for (i = 0; i < word.length && result === "ok"; i++) {
      press(word.charCodeAt(i))
    }
    if (result === "ok" && completed.indexOf(cheat[1]) < 0) {
      result = "not done"
    }
  } catch (e) {
    if (!e || e.name !== "DoomWait" || ctx.i_waitthen !== ctx.I_Quit) {
      result = "error: " + (e && e.message)
    } else if (
      word.indexOf(quit) >= 0 &&
      word.indexOf(quit) < word.lastIndexOf("y")
    ) {
      result = "quit"
    } else {
      result = "quit, and no y of the cheat answered"
    }
  }
  putBack()
  return result
}

var typed = 0
var quits = 0
var failures = []

// types every cheat with the keys given now; "keys" names them
function typeAll(keys) {
  CHEATS.forEach(function (cheat) {
    var places = cheat[0] === "iddt" ? [true] : [false, true]
    places.forEach(function (automap) {
      var result = typeCheat(cheat, automap)
      typed = typed + 1
      if (result === "quit") {
        quits = quits + 1
      } else if (result !== "ok") {
        failures.push(
          keys + ": " + cheat[0] + (automap ? " (automap open)" : "") + ": " + result
        )
      }
    })
  })
}

function report(title, from) {
  var lines = failures.slice(from)
  say(title + ": " + (lines.length ? lines.length + " failed" : "ok"))
  lines.slice(0, 40).forEach(function (line) {
    say("  " + line)
  })
  if (lines.length > 40) {
    say("  ...")
  }
}

var start = Date.now()
var before

// the keys of C
before = failures.length
giveKeysOfC()
typeAll("the keys of C")
report("the keys of C", before)

// each option on each letter and digit
before = failures.length
OPTIONS.forEach(function (option) {
  var n
  for (n = 0; n < CHARS.length; n++) {
    giveKey(option, CHARS.charCodeAt(n))
    typeAll(option[0] + " on " + CHARS.charAt(n))
  }
  giveKey(option, keyOfC(option))
})
report(
  OPTIONS.length + " options on " + CHARS.length + " keys, one at a time",
  before
)

// random configurations (the "minimal standard" generator of Park and
// Miller, so that every run with the same seed is the same)
var seed = (Math.abs(opts.seed) % 2147483646) + 1
function random(n) {
  seed = (seed * 16807) % 2147483647
  return seed % n
}
function shuffled(list) {
  var copy = list.slice()
  var i
  var j
  var t
  for (i = copy.length - 1; i > 0; i--) {
    j = random(i + 1)
    t = copy[i]
    copy[i] = copy[j]
    copy[j] = t
  }
  return copy
}
before = failures.length
for (var r = 0; r < opts.random; r++) {
  var options = shuffled(OPTIONS).slice(0, 1 + random(CHARS.length))
  var chars = shuffled(CHARS.split(""))
  var names = options.map(function (option, n) {
    giveKey(option, chars[n].charCodeAt(0))
    return option[0] + " " + chars[n]
  })
  typeAll("configuration " + (r + 1) + " (" + names.join(", ") + ")")
  giveKeysOfC()
}
report(opts.random + " random configurations (seed " + opts.seed + ")", before)

say(
  "typed " +
    typed +
    " cheats in " +
    Math.round((Date.now() - start) / 1000) +
    " s; " +
    quits +
    " times the quit key before the y of idmypos quit the game, as asked"
)
process.exit(failures.length ? 1 : 0)
