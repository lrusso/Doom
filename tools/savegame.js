#!/usr/bin/env node
// Save game format test: checks that the save games of the port have the
// bytes linuxdoom writes on a 32-bit PC (see the top of p_saveg.js).
//
// It plays a demo in the port (ES5 library only, like headless.js), saves
// the game at some tics (G_DoSaveGame, the download is caught), and reads
// every field of the file at the offset the C struct has, comparing it with
// the game state: players, mobjs, every special thinker (a ceiling in
// stasis included), the padding, and 0 in the pointers. Then it loads the
// last save and saves again at once: the bytes must be the same, except
// floorz and ceilingz of some mobjs (recomputed on load, as in C).
//
// Usage: node tools/savegame.js --wad FILE [--demo demo1] [--tics 300,900]
//                                [--specials]
//   --demo      the demo to play (default demo1)
//   --tics      gametics at which to save (default 300,900,1800,3000)
//   --specials  before the first save, start a floor (with a texture
//               change), a ceiling put in stasis, a lowering ceiling and a
//               crushing floor on tagged sectors, so that every kind of
//               special is in the file
//
// The offsets below (LAYOUT) come from the C headers of linuxdoom-1.10,
// compiled for a 32-bit PC with clang, without linking:
//   clang -target i386-pc-linux-gnu -nostdinc -I stub -I .../linuxdoom-1.10 -S
// on a file that includes doomdef.h, d_player.h, p_mobj.h, r_defs.h and
// p_spec.h and defines "int off = __builtin_offsetof(mobj_t, x);" and
// "int size = sizeof(mobj_t);" for every field and struct ("stub" holds an
// empty math.h, string.h and stdio.h, and a values.h with MAXINT...).
//
// Examples:
//   node tools/savegame.js --wad doom1.wad --demo demo1 --specials
//   node tools/savegame.js --wad freedoom2.wad --demo demo4 --tics 300,1500
"use strict"
var fs = require("fs")
var path = require("path")
var vm = require("vm")

var L = {
  sizes: {
    player_t: 280,
    mobj_t: 156,
    ceiling_t: 48,
    vldoor_t: 40,
    floormove_t: 44,
    plat_t: 56,
    lightflash_t: 36,
    strobe_t: 36,
    glow_t: 28,
  },
  off: {
    mobj_t: {
      thinker: 0,
      x: 12,
      y: 16,
      z: 20,
      snext: 24,
      sprev: 28,
      angle: 32,
      sprite: 36,
      frame: 40,
      bnext: 44,
      bprev: 48,
      subsector: 52,
      floorz: 56,
      ceilingz: 60,
      radius: 64,
      height: 68,
      momx: 72,
      momy: 76,
      momz: 80,
      validcount: 84,
      type: 88,
      info: 92,
      tics: 96,
      state: 100,
      flags: 104,
      health: 108,
      movedir: 112,
      movecount: 116,
      target: 120,
      reactiontime: 124,
      threshold: 128,
      player: 132,
      lastlook: 136,
      spawnpoint: 140,
      tracer: 152,
    },
    player_t: {
      mo: 0,
      playerstate: 4,
      cmd: 8,
      viewz: 16,
      viewheight: 20,
      deltaviewheight: 24,
      bob: 28,
      health: 32,
      armorpoints: 36,
      armortype: 40,
      powers: 44,
      cards: 68,
      backpack: 92,
      frags: 96,
      readyweapon: 112,
      pendingweapon: 116,
      weaponowned: 120,
      ammo: 156,
      maxammo: 172,
      attackdown: 188,
      usedown: 192,
      cheats: 196,
      refire: 200,
      killcount: 204,
      itemcount: 208,
      secretcount: 212,
      message: 216,
      damagecount: 220,
      bonuscount: 224,
      attacker: 228,
      extralight: 232,
      fixedcolormap: 236,
      colormap: 240,
      psprites: 244,
      didsecret: 276,
    },
    ceiling_t: {
      thinker: 0,
      type: 12,
      sector: 16,
      bottomheight: 20,
      topheight: 24,
      speed: 28,
      crush: 32,
      direction: 36,
      tag: 40,
      olddirection: 44,
    },
    vldoor_t: {
      thinker: 0,
      type: 12,
      sector: 16,
      topheight: 20,
      speed: 24,
      direction: 28,
      topwait: 32,
      topcountdown: 36,
    },
    floormove_t: {
      thinker: 0,
      type: 12,
      crush: 16,
      sector: 20,
      direction: 24,
      newspecial: 28,
      texture: 32,
      floordestheight: 36,
      speed: 40,
    },
    plat_t: {
      thinker: 0,
      sector: 12,
      speed: 16,
      low: 20,
      high: 24,
      wait: 28,
      count: 32,
      status: 36,
      oldstatus: 40,
      crush: 44,
      tag: 48,
      type: 52,
    },
    lightflash_t: {
      thinker: 0,
      sector: 12,
      count: 16,
      maxlight: 20,
      minlight: 24,
      maxtime: 28,
      mintime: 32,
    },
    strobe_t: {
      thinker: 0,
      sector: 12,
      count: 16,
      minlight: 20,
      maxlight: 24,
      darktime: 28,
      brighttime: 32,
    },
    glow_t: { thinker: 0, sector: 12, minlight: 16, maxlight: 20, direction: 24 },
  },
}

var opts = {
  wad: null,
  demo: "demo1",
  tics: [300, 900, 1800, 3000],
  specials: false,
}
var argv = process.argv.slice(2)
for (var i = 0; i < argv.length; i++) {
  if (argv[i] === "--wad") {
    i = i + 1
    opts.wad = argv[i]
  } else if (argv[i] === "--demo") {
    i = i + 1
    opts.demo = argv[i]
  } else if (argv[i] === "--tics") {
    i = i + 1
    opts.tics = argv[i].split(",").map(Number)
  } else if (argv[i] === "--specials") {
    opts.specials = true
  }
}
if (!opts.wad) {
  // eslint-disable-next-line
  console.log(
    "usage: node tools/savegame.js --wad FILE [--demo demo1] [--tics 300,900] [--specials]"
  )
  process.exit(2)
}
var wadPath = opts.wad
var demo = opts.demo
var saveTics = opts.tics.slice()
var fakeNow = 0
var ctx = {
  console: {
    log: function () {},
    warn: function () {
      // eslint-disable-next-line
      console.log("[warn]", [].join.call(arguments, " "))
    },
    error: function () {
      // eslint-disable-next-line
      console.log("[error]", [].join.call(arguments, " "))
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
// Doom.js as globals (see doomsource.js)
var doomsource = require("./doomsource.js")
doomsource.scripts().forEach(function (src) {
  vm.runInContext(doomsource.read(src), ctx, { filename: src })
})
function run(code) {
  return vm.runInContext(code, ctx)
}
function G(name) {
  return vm.runInContext(name, ctx)
}

var d = fs.readFileSync(wadPath)
ctx.__files = [
  {
    name: path.basename(wadPath),
    data: d.buffer.slice(d.byteOffset, d.byteOffset + d.length),
  },
]
ctx.__args = ["doom", "-playdemo", demo]
run("i_userfiles = __files; myargv = __args; myargc = myargv.length;")
run(
  "I_DownloadFile = function (name, bytes) { __dl = { name: name, bytes: new Uint8Array(bytes) }; };"
)
run("D_DoomMain()")

var errors = 0
function bad(msg) {
  errors = errors + 1
  if (errors < 40) {
    // eslint-disable-next-line
    console.log("  MISMATCH " + msg)
  }
}

function i32(b, o) {
  return b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)
}
function i16(b, o) {
  var v = b[o] | (b[o + 1] << 8)
  return v >= 0x8000 ? v - 0x10000 : v
}
function eq(what, got, want) {
  if (got !== want) {
    bad(what + ": file " + got + ", game " + want)
  }
}

function checkSave(bytes) {
  var counts = {
    mobj: 0,
    ceiling: 0,
    door: 0,
    floor: 0,
    plat: 0,
    flash: 0,
    strobe: 0,
    glow: 0,
  }
  var p = 24 + 16
  eq(
    "version",
    String.fromCharCode.apply(null, bytes.subarray(24, 35)),
    "version 110"
  )
  eq("skill", bytes[p], G("gameskill"))
  eq("episode", bytes[p + 1], G("gameepisode"))
  eq("map", bytes[p + 2], G("gamemap"))
  p = p + (3 + 4 + 3)
  var O
  var b = bytes
  // players
  for (var pi = 0; pi < 4; pi++) {
    if (!G("playeringame[" + pi + "]")) {
      continue
    }
    p = p + ((4 - (p & 3)) & 3)
    O = L.off.player_t
    ctx.__pl = G("players[" + pi + "]")
    var pl = ctx.__pl
    eq("player.mo", i32(b, p + O.mo), 0)
    eq("playerstate", i32(b, p + O.playerstate), pl.playerstate)
    eq("cmd.forwardmove", (b[p + O.cmd] << 24) >> 24, pl.cmd.forwardmove)
    eq("cmd.sidemove", (b[p + O.cmd + 1] << 24) >> 24, pl.cmd.sidemove)
    eq("cmd.angleturn", i16(b, p + O.cmd + 2), pl.cmd.angleturn)
    eq("cmd.buttons", b[p + O.cmd + 7], pl.cmd.buttons)
    ;[
      "viewz",
      "viewheight",
      "deltaviewheight",
      "bob",
      "health",
      "armorpoints",
      "armortype",
      "readyweapon",
      "pendingweapon",
      "cheats",
      "refire",
      "killcount",
      "itemcount",
      "secretcount",
      "damagecount",
      "bonuscount",
      "extralight",
      "fixedcolormap",
      "colormap",
    ].forEach(function (f) {
      eq("player." + f, i32(b, p + O[f]), pl[f])
    })
    ;["backpack", "attackdown", "usedown", "didsecret"].forEach(function (f) {
      eq("player." + f, i32(b, p + O[f]), pl[f] ? 1 : 0)
    })
    var k
    for (k = 0; k < 6; k++) {
      eq("powers" + k, i32(b, p + O.powers + 4 * k), pl.powers[k])
    }
    for (k = 0; k < 6; k++) {
      eq("cards" + k, i32(b, p + O.cards + 4 * k), pl.cards[k] ? 1 : 0)
    }
    for (k = 0; k < 4; k++) {
      eq("frags" + k, i32(b, p + O.frags + 4 * k), pl.frags[k])
    }
    for (k = 0; k < 9; k++) {
      eq(
        "weaponowned" + k,
        i32(b, p + O.weaponowned + 4 * k),
        pl.weaponowned[k] ? 1 : 0
      )
    }
    for (k = 0; k < 4; k++) {
      eq("ammo" + k, i32(b, p + O.ammo + 4 * k), pl.ammo[k])
    }
    for (k = 0; k < 4; k++) {
      eq("maxammo" + k, i32(b, p + O.maxammo + 4 * k), pl.maxammo[k])
    }
    eq("message", i32(b, p + O.message), 0)
    eq("attacker", i32(b, p + O.attacker), 0)
    for (k = 0; k < 2; k++) {
      var ps = pl.psprites[k]
      var q = p + O.psprites + 16 * k
      eq("psp.state", i32(b, q), ps.state ? ps.state.index : 0)
      eq("psp.tics", i32(b, q + 4), ps.tics)
      eq("psp.sx", i32(b, q + 8), ps.sx)
      eq("psp.sy", i32(b, q + 12), ps.sy)
    }
    p = p + L.sizes.player_t
  }
  // world
  var numsectors = G("numsectors")
  var numlines = G("numlines")
  var sectors = G("sectors")
  var lines = G("lines")
  var sides = G("sides")
  for (var s = 0; s < numsectors; s++) {
    var sec = sectors[s]
    eq("sector.floor", i16(b, p), sec.floorheight >> 16)
    eq("sector.light", i16(b, p + 8), sec.lightlevel)
    p = p + 14
  }
  for (var li = 0; li < numlines; li++) {
    var ln = lines[li]
    eq("line.special", i16(b, p + 2), ln.special)
    p = p + 6
    for (var j = 0; j < 2; j++) {
      if (ln.sidenum[j] !== -1) {
        eq("side.toptexture", i16(b, p + 4), sides[ln.sidenum[j]].toptexture)
        p = p + 10
      }
    }
  }
  // thinkers
  var cap = G("thinkercap")
  var Mobj = G("P_MobjThinker")
  var th = cap.next
  function nextMobj() {
    while (th !== cap && th.func !== Mobj) {
      th = th.next
    }
    var r = th
    th = th.next
    return r
  }
  for (;;) {
    var tc = b[p]
    p = p + 1
    if (tc === 0) {
      break
    }
    if (tc !== 1) {
      bad("thinker class " + tc)
      return
    }
    p = p + ((4 - (p & 3)) & 3)
    O = L.off.mobj_t
    var mo = nextMobj()
    if (mo === cap) {
      bad("more mobjs in the file than in the game")
      return
    }
    counts.mobj = counts.mobj + 1
    eq("mobj.prev", i32(b, p), 0)
    eq("mobj.next", i32(b, p + 4), 0)
    eq("mobj.function", i32(b, p + 8), 1)
    ;[
      "x",
      "y",
      "z",
      "sprite",
      "frame",
      "floorz",
      "ceilingz",
      "radius",
      "height",
      "momx",
      "momy",
      "momz",
      "validcount",
      "type",
      "tics",
      "flags",
      "health",
      "movedir",
      "movecount",
      "reactiontime",
      "threshold",
      "lastlook",
    ].forEach(function (f) {
      eq("mobj." + f, i32(b, p + O[f]), mo[f])
    })
    eq("mobj.angle", i32(b, p + O.angle) >>> 0, mo.angle >>> 0)
    eq("mobj.state", i32(b, p + O.state), mo.state.index)
    eq(
      "mobj.player",
      i32(b, p + O.player),
      mo.player ? G("players").indexOf(mo.player) + 1 : 0
    )
    ;[
      "snext",
      "sprev",
      "bnext",
      "bprev",
      "subsector",
      "info",
      "target",
      "tracer",
    ].forEach(function (f) {
      eq("mobj." + f, i32(b, p + O[f]), 0)
    })
    ;["x", "y", "angle", "type", "options"].forEach(function (f, n) {
      eq("spawnpoint." + f, i16(b, p + O.spawnpoint + 2 * n), mo.spawnpoint[f])
    })
    eq("mobj pad", b[p + 150] | b[p + 151], 0)
    p = p + L.sizes.mobj_t
  }
  if (nextMobj() !== cap) {
    bad("fewer mobjs in the file than in the game")
  }
  // specials
  var NAMES = ["ceiling", "door", "floor", "plat", "flash", "strobe", "glow"]
  var STRUCT = [
    "ceiling_t",
    "vldoor_t",
    "floormove_t",
    "plat_t",
    "lightflash_t",
    "strobe_t",
    "glow_t",
  ]
  var FUNCS = [
    "T_MoveCeiling",
    "T_VerticalDoor",
    "T_MoveFloor",
    "T_PlatRaise",
    "T_LightFlash",
    "T_StrobeFlash",
    "T_Glow",
  ].map(G)
  var FIELDS = {
    ceiling_t: [
      "type",
      "bottomheight",
      "topheight",
      "speed",
      "direction",
      "tag",
      "olddirection",
    ],
    vldoor_t: ["type", "topheight", "speed", "direction", "topwait", "topcountdown"],
    floormove_t: ["type", "direction", "newspecial", "floordestheight", "speed"],
    plat_t: [
      "speed",
      "low",
      "high",
      "wait",
      "count",
      "status",
      "oldstatus",
      "tag",
      "type",
    ],
    lightflash_t: ["count", "maxlight", "minlight", "maxtime", "mintime"],
    strobe_t: ["count", "minlight", "maxlight", "darktime", "brighttime"],
    glow_t: ["minlight", "maxlight", "direction"],
  }
  var activeceilings = G("activeceilings")
  th = cap.next
  function nextSpecial() {
    while (th !== cap) {
      var t = th
      th = th.next
      if (t.func === null) {
        if (activeceilings.indexOf(t) >= 0) {
          return t
        }
        continue
      }
      if (FUNCS.indexOf(t.func) >= 0) {
        return t
      }
    }
    return cap
  }
  for (;;) {
    var tcs = b[p]
    p = p + 1
    if (tcs === 7) {
      break
    }
    if (tcs > 6) {
      bad("special class " + tcs)
      return
    }
    p = p + ((4 - (p & 3)) & 3)
    var st = STRUCT[tcs]
    O = L.off[st]
    var sp = nextSpecial()
    if (sp === cap) {
      bad("more specials in the file")
      return
    }
    counts[NAMES[tcs]] = counts[NAMES[tcs]] + 1
    if (sp.func !== null && sp.func !== FUNCS[tcs]) {
      bad("special order: file " + NAMES[tcs])
    }
    eq(st + ".prev", i32(b, p), 0)
    eq(st + ".next", i32(b, p + 4), 0)
    eq(st + ".function", i32(b, p + 8), sp.func === null ? 0 : 1)
    eq(st + ".sector", i32(b, p + O.sector), sp.sector.index)
    FIELDS[st].forEach(function (f) {
      eq(st + "." + f, i32(b, p + O[f]), sp[f])
    })
    if (O.crush !== undefined) {
      eq(st + ".crush", i32(b, p + O.crush), sp.crush ? 1 : 0)
    }
    if (st === "floormove_t") {
      eq("floor.texture", i16(b, p + O.texture), sp.texture)
      eq("floor pad", b[p + 34] | b[p + 35], 0)
    }
    p = p + L.sizes[st]
  }
  if (nextSpecial() !== cap) {
    bad("fewer specials in the file")
  }
  eq("end marker", b[p], 0x1d)
  eq("length", bytes.length, p + 1)
  return counts
}

var saved = null
for (var frame = 0; frame < 20000; frame++) {
  fakeNow = fakeNow + 1000 / 35
  try {
    run("I_RunFrame()")
  } catch (e) {
    if (e && e.name === "DoomQuit") {
      break
    } // the demo ended
    throw e
  }
  var tic = G("gametic")
  if (saveTics.indexOf(tic) >= 0 && G("gamestate") === 0) {
    saveTics.splice(saveTics.indexOf(tic), 1)
    if (opts.specials && !ctx.__made) {
      ctx.__made = true
      // eslint-disable-next-line
      console.log(
        "  made: " +
          run(
            [
              "(function () { var tags = {}, made = [], i, ln, kinds = 0;",
              "  for (i = 0; i < numlines && kinds < 4; i++) { ln = lines[i]; if (!ln.tag || tags[ln.tag]) continue; tags[ln.tag] = true;",
              "    if (kinds === 0 && EV_DoFloor(ln, lowerAndChange)) { made.push('floor lowerAndChange tag ' + ln.tag); kinds++; }",
              "    else if (kinds === 1 && EV_DoCeiling(ln, crushAndRaise)) { EV_CeilingCrushStop(ln); made.push('ceiling in stasis tag ' + ln.tag); kinds++; }",
              "    else if (kinds === 2 && EV_DoCeiling(ln, lowerToFloor)) { made.push('ceiling lowerToFloor tag ' + ln.tag); kinds++; }",
              "    else if (kinds === 3 && EV_DoFloor(ln, raiseFloorCrush)) { made.push('floor raiseFloorCrush tag ' + ln.tag); kinds++; } }",
              "  return made.join(', '); })()",
            ].join("\n")
          )
      )
    }
    run(
      "__dl = null; savedescription = 'TEST'; G_DoSaveGame(); gameaction = ga_nothing;"
    )
    var bytes = ctx.__dl.bytes
    var counts = checkSave(bytes)
    // eslint-disable-next-line
    console.log(
      "tic " +
        tic +
        " (" +
        [0, 1, 2, 3].filter(function (pn) {
          return G("playeringame[" + pn + "]")
        }).length +
        " players, E" +
        G("gameepisode") +
        "M" +
        G("gamemap") +
        "): " +
        bytes.length +
        " bytes, " +
        JSON.stringify(counts)
    )
    saved = bytes
    if (!saveTics.length) {
      break
    }
  }
  if (!G("i_looprunning")) {
    break
  }
}

if (saved === null) {
  // eslint-disable-next-line
  console.log("no save made: the demo ended or was not on a level at those tics")
  process.exit(1)
}

// round trip: load the last save, save again at once
run("demoplayback = false; singledemo = false;")
ctx.__bytes = saved
run(
  "M_WriteFile(SAVEGAMEFILE, __bytes, __bytes.length); savename = SAVEGAMEFILE; G_DoLoadGame();"
)
run("__dl = null; savedescription = 'TEST'; G_DoSaveGame();")
var again = ctx.__dl.bytes
var O = L.off.mobj_t
var diffs = {}
if (again.length !== saved.length) {
  bad("round trip length " + again.length + " vs " + saved.length)
} else {
  // find the mobj records to name the differing fields
  var names = {}
  Object.keys(O).forEach(function (f) {
    names[O[f]] = f
  })
  for (var i = 0; i < saved.length; i++) {
    if (saved[i] !== again[i]) {
      diffs[i] = true
    }
  }
  var n = Object.keys(diffs).length
  // eslint-disable-next-line
  console.log("round trip: " + n + " bytes differ")
  checkSave(again) // the loaded game must be what the file says
  // after a load, every byte must be the same except floorz/ceilingz
  var p = 50
  for (var pi = 0; pi < 4; pi++) {
    if (G("playeringame[" + pi + "]")) {
      p = p + ((4 - (p & 3)) & 3)
      p = p + 280
    }
  }
  p = p + G("numsectors") * 14
  for (var li = 0; li < G("numlines"); li++) {
    p = p + 6
    var ln = G("lines")[li]
    if (ln.sidenum[0] !== -1) {
      p = p + 10
    }
    if (ln.sidenum[1] !== -1) {
      p = p + 10
    }
  }
  var fieldDiffs = {}
  for (;;) {
    var marker = saved[p]
    p = p + 1
    if (marker !== 1) {
      break
    }
    p = p + ((4 - (p & 3)) & 3)
    for (var k = 0; k < 156; k = k + 1) {
      if (diffs[p + k]) {
        var off = k - (k & 3)
        if (k >= 140 && k < 150) {
          off = 140 + ((k - 140) & ~1)
        }
        var nm = names[off] || "+" + off
        fieldDiffs[nm] = (fieldDiffs[nm] || 0) + 1
        delete diffs[p + k]
      }
    }
    p = p + 156
  }
  // eslint-disable-next-line
  console.log("  mobj bytes that differ, by field: " + JSON.stringify(fieldDiffs))
  var rest = Object.keys(diffs).length
  // eslint-disable-next-line
  console.log("  other bytes that differ: " + rest)
  Object.keys(fieldDiffs).forEach(function (f) {
    if (f !== "floorz" && f !== "ceilingz") {
      bad("round trip changed mobj." + f)
    }
  })
  if (rest) {
    bad("round trip changed " + rest + " other bytes")
  }
}
// eslint-disable-next-line
console.log(
  errors
    ? "FAILED: " + errors + " mismatches"
    : "OK: every field where linuxdoom (i386) has it"
)
process.exit(errors ? 1 : 0)
