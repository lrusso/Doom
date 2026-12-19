#!/usr/bin/env node
// Runs the game in node, without a browser, to test it.
//
// Usage: node tools/headless.js --wad FILE [options] [-- doom args...]
//   --wad FILE        IWAD to load (required)
//   --pwad FILE       extra file, like -file (repeatable)
//   --frames N        number of loop frames to run (default 2000)
//   --shots a,b,c     gametics at which to save PNG screenshots
//   --every N         save a screenshot every N gametics
//   --out DIR         folder for the screenshots (default tools/out/shots)
//   --keys "frame:key:down|up,..."  key events. key is up, down, left, right,
//                     enter, esc, ctrl, shift, alt, space, tab, f2, f3, y, n,
//                     a KEY_ name of doomdef.js, or a key code
//   --eval "frame:code"             run JavaScript in the game before that frame
//                                   and print the result (repeatable)
//   --dtrace FILE     write a per-tic trace, in the format of refdoom/trace.c
//   --dframes a-b     print the loop state on frames a to b
//   --trace           print the player position every 35 tics
//   --quiet           do not echo the printf output of the game
//   --hz N            simulate a monitor of N Hz: each loop frame (one
//                     requestAnimationFrame) moves the clock 1000/N ms.
//                     The default is 35: exactly one tic per loop frame.
//                     --frames, --keys and --eval still count loop frames.
// The clock is simulated, not real, so every run is the same.
//
// The game runs with the ES5 standard library only: what came after ES5.1
// (Map, Promise, Math.imul, Array.prototype.fill, the methods of typed
// arrays other than set and subarray...) is removed from its context
// first, so that a use of it fails here as it would in an ES5 engine.
// The run ends after --frames frames, or when the game stops (I_Error, I_Quit,
// the end of -timedemo).
//
// Examples:
//   node tools/headless.js --wad doom1.wad --every 350 -- -timedemo demo1
//   node tools/headless.js --wad doom1.wad --eval "100:G_ExitLevel()" --shots 300 -- -warp 1 1
"use strict"
var fs = require("fs")
var path = require("path")
var vm = require("vm")
var zlib = require("zlib")

var PROJECT = path.resolve(__dirname, "..")

var opts = {
  wad: null,
  pwads: [],
  frames: 2000,
  hz: 35,
  shots: [],
  every: 0,
  out: path.join(__dirname, "out", "shots"),
  keys: [],
  trace: false,
  quiet: false,
  args: [],
}
var argv = process.argv.slice(2)
for (var i = 0; i < argv.length; i++) {
  var a = argv[i]
  if (a === "--") {
    opts.args = argv.slice(i + 1)
    break
  } else if (a === "--wad") {
    i = i + 1
    opts.wad = argv[i]
  } else if (a === "--pwad") {
    i = i + 1
    opts.pwads.push(argv[i])
  } else if (a === "--frames") {
    i = i + 1
    opts.frames = parseInt(argv[i], 10)
  } else if (a === "--shots") {
    i = i + 1
    opts.shots = argv[i].split(",").map(Number)
  } else if (a === "--every") {
    i = i + 1
    opts.every = parseInt(argv[i], 10)
  } else if (a === "--out") {
    i = i + 1
    opts.out = argv[i]
  } else if (a === "--keys") {
    i = i + 1
    opts.keys = argv[i].split(",")
  } else if (a === "--trace") {
    opts.trace = true
  } else if (a === "--quiet") {
    opts.quiet = true
  } else if (a === "--hz") {
    i = i + 1
    opts.hz = Number(argv[i])
  } else if (a === "--dtrace") {
    i = i + 1
    opts.dtrace = argv[i]
  } else if (a === "--dframes") {
    i = i + 1
    opts.dframes = argv[i].split("-").map(Number)
  } else if (a === "--eval") {
    i = i + 1
    opts.evals = opts.evals || []
    opts.evals.push(argv[i])
  }
}
if (!opts.wad) {
  // eslint-disable-next-line
  console.log(
    "usage: node tools/headless.js --wad FILE [options] [-- doom args...] (see the top of this file)"
  )
  process.exit(2)
}
if (!fs.existsSync(opts.out)) {
  fs.mkdirSync(opts.out, { recursive: true })
}

// ---------------------------------------------------------------- context
var fakeNow = 0
var ctx = {
  console: {
    log: function () {
      if (!opts.quiet) {
        process.stdout.write([].join.call(arguments, " ") + "\n")
      }
    },
    warn: function () {
      process.stdout.write("[warn] " + [].join.call(arguments, " ") + "\n")
    },
    error: function () {
      process.stdout.write(
        "[error] " +
          [].map
            .call(arguments, function (x) {
              return x && x.stack ? x.stack : String(x)
            })
            .join(" ") +
          "\n"
      )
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
  atob: function (s) {
    return Buffer.from(s, "base64").toString("binary")
  },
  btoa: function (s) {
    return Buffer.from(s, "binary").toString("base64")
  },
}
ctx.window = ctx
vm.createContext(ctx)

// ---------------------------------------------------------------- ES5 only
// Before Doom.js, remove from the context what came after ES5.1 (see
// es5only.js).
vm.runInContext(require("./es5only.js").source, ctx)

// The scripts of Doom.htm, without the function that holds the code of
// Doom.js, so that its names are globals here (see doomsource.js).
var doomsource = require("./doomsource.js")
doomsource.scripts().forEach(function (src) {
  var file = path.join(PROJECT, src)
  if (!fs.existsSync(file)) {
    // eslint-disable-next-line
    console.log("MISSING " + src)
    process.exit(2)
  }
  vm.runInContext(doomsource.read(src), ctx, { filename: src })
})

function G(name) {
  return vm.runInContext(name, ctx)
}
function run(code) {
  return vm.runInContext(code, ctx)
}

// ---------------------------------------------------------------- PNG
function crc32(buf) {
  var c
  var crc = 0xffffffff
  for (var n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff
    for (var k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    crc = (crc >>> 8) ^ c
  }
  return (crc ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  var len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  var td = Buffer.concat([Buffer.from(type), data])
  var crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function savePNG(file, w, h, rgba) {
  var raw = Buffer.alloc((w * 3 + 1) * h)
  for (var y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0
    for (var x = 0; x < w; x++) {
      var p = rgba[y * w + x]
      var o = y * (w * 3 + 1) + 1 + x * 3
      raw[o] = p & 0xff
      raw[o + 1] = (p >>> 8) & 0xff
      raw[o + 2] = (p >>> 16) & 0xff
    }
  }
  var ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  fs.writeFileSync(
    file,
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk("IHDR", ihdr),
      chunk("IDAT", zlib.deflateSync(raw)),
      chunk("IEND", Buffer.alloc(0)),
    ])
  )
}
function screenshot(name) {
  var scr = G("screens[0]")
  var pal = G("i_palette")
  var out = new Uint32Array(320 * 200)
  for (var j = 0; j < 320 * 200; j++) {
    out[j] = pal[scr[j]]
  }
  var file = path.join(opts.out, name + ".png")
  savePNG(file, 320, 200, out)
  return file
}

// ---------------------------------------------------------------- platform overrides
ctx.__finishCount = 0
run(
  "var __origFinish = I_FinishUpdate; I_FinishUpdate = function () { __origFinish(); __finishCount++; };"
)
run("I_GetTimeMS = function () { return performance.now(); };")

// Per-tic trace in the same format as the C reference (refdoom/trace.c).
if (opts.dtrace) {
  ctx.__tlines = []
  run(
    [
      "var __origTicker = G_Ticker;",
      "G_Ticker = function () {",
      "    __origTicker();",
      "    var p = players[consoleplayer], mo = p.mo;",
      "    if (!mo || gamestate !== GS_LEVEL) {",
      "        __tlines.push('T ' + gametic + ' 0 0 0 0 0 0 0 ' + prndindex + ' 0'); return;",
      "    }",
      "    var sum = 0;",
      "    for (var th = thinkercap.next; th !== thinkercap; th = th.next) {",
      "        if (th.func === P_MobjThinker) {",
      "            var v = (th.x ^ th.y ^ th.z ^ th.health ^ th.type ^ th.state.index) >>> 0;",
      "            sum = (sum * 31 + v) >>> 0;",
      "        }",
      "    }",
      "    __tlines.push('T ' + gametic + ' ' + mo.x + ' ' + mo.y + ' ' + mo.z + ' ' + (mo.angle >>> 0) + ' ' +",
      "        mo.momx + ' ' + mo.momy + ' ' + mo.health + ' ' + prndindex + ' ' + sum);",
      "};",
    ].join("\n")
  )
}

var wadData = fs.readFileSync(opts.wad)
var files = [
  {
    name: path.basename(opts.wad),
    data: wadData.buffer.slice(
      wadData.byteOffset,
      wadData.byteOffset + wadData.length
    ),
  },
]
opts.pwads.forEach(function (p) {
  var d = fs.readFileSync(p)
  files.push({
    name: path.basename(p),
    data: d.buffer.slice(d.byteOffset, d.byteOffset + d.length),
  })
})
ctx.__files = files
ctx.__args = ["doom"].concat(opts.args)
run("i_userfiles = __files; myargv = __args; myargc = myargv.length;")

var KEYNAMES = {
  up: "KEY_UPARROW",
  down: "KEY_DOWNARROW",
  left: "KEY_LEFTARROW",
  right: "KEY_RIGHTARROW",
  enter: "KEY_ENTER",
  esc: "KEY_ESCAPE",
  ctrl: "KEY_RCTRL",
  shift: "KEY_RSHIFT",
  alt: "KEY_RALT",
  space: "32",
  tab: "KEY_TAB",
  f2: "KEY_F2",
  f3: "KEY_F3",
  y: "121",
  n: "110",
}
var keyEvents = opts.keys.map(function (s) {
  var p = s.split(":")
  var k = KEYNAMES[p[1]] || p[1]
  return {
    tic: parseInt(p[0], 10),
    key: isNaN(Number(k)) ? G(k) : Number(k),
    down: p[2] !== "up",
  }
})

// ---------------------------------------------------------------- run
var t0 = Date.now()
var result = "ok"
try {
  run("D_DoomMain()")
} catch (e) {
  // eslint-disable-next-line
  console.log("D_DoomMain threw: " + (e && e.stack ? e.stack : e))
  process.exit(1)
}
if (!G("i_loopfunction")) {
  // eslint-disable-next-line
  console.log("loop was not started")
  process.exit(1)
}
// One frame of the loop, as the page runs it (I_LoopFrame): the loop body,
// or nothing while I_WaitVBL waits (the quit sound), then I_Quit.
var loopFn = G("I_RunFrame")

var shotSet = {}
opts.shots.forEach(function (t) {
  shotSet[t] = true
})
var lastShotTic = -1
var frame
for (frame = 0; frame < opts.frames; frame++) {
  fakeNow = fakeNow + 1000 / opts.hz
  var tic = G("gametic")
  keyEvents.forEach(function (k) {
    if (k.tic === frame) {
      ctx.__k = k
      run("I_QueueEvent(__k.down ? ev_keydown : ev_keyup, __k.key, 0, 0)")
    }
  })
  ;(opts.evals || []).forEach(function (ev) {
    var c = ev.indexOf(":")
    if (parseInt(ev.substring(0, c), 10) === frame) {
      try {
        // eslint-disable-next-line
        console.log("eval@" + frame + ": " + run(ev.substring(c + 1)))
      } catch (e) {
        // eslint-disable-next-line
        console.log("eval@" + frame + " threw: " + e)
      }
    }
  })
  try {
    loopFn()
  } catch (e) {
    var msg = e && e.message ? e.message : String(e)
    if (e && e.name === "DoomQuit") {
      // eslint-disable-next-line
      console.log("loop stopped at frame " + frame + " (I_Quit)")
      break
    } else if (e && e.name === "DoomError") {
      // eslint-disable-next-line
      console.log(
        "I_Error at frame " + frame + " gametic " + G("gametic") + ": " + msg
      )
      result = "I_Error: " + msg
    } else {
      // eslint-disable-next-line
      console.log(
        "EXCEPTION at frame " +
          frame +
          " gametic " +
          G("gametic") +
          ": " +
          (e && e.stack ? e.stack : e)
      )
      result = "exception"
    }
    break
  }
  if (opts.dframes && frame >= opts.dframes[0] && frame <= opts.dframes[1]) {
    // eslint-disable-next-line
    console.log(
      run(
        "'frame " +
          frame +
          " now ' + I_GetTime() + ' gametic ' + gametic + ' maketic ' + maketic + ' state ' + gamestate + ' wipe ' + d_wipeinprogress + ' demo ' + demoplayback + ' page ' + pagetic + ' gametime ' + gametime"
      )
    )
  }
  if (!G("i_looprunning")) {
    // eslint-disable-next-line
    console.log("loop stopped at frame " + frame)
    break
  }
  tic = G("gametic")
  if (
    tic !== lastShotTic &&
    (shotSet[tic] || (opts.every && tic % opts.every === 0))
  ) {
    screenshot("tic" + ("00000" + tic).slice(-5))
    lastShotTic = tic
  }
  if (opts.trace && tic % 35 === 0 && tic !== ctx.__lastTrace) {
    ctx.__lastTrace = tic
    // eslint-disable-next-line
    console.log(
      run(
        "(function(){var p=players[consoleplayer];var m=p.mo;return 'tic '+gametic+' state '+gamestate+' demo '+demoplayback+(m?(' x '+(m.x>>16)+' y '+(m.y>>16)+' z '+(m.z>>16)+' ang '+((m.angle>>>0)/4294967296*360).toFixed(1)+' hp '+m.health):'')+' kills '+p.killcount;})()"
      )
    )
  }
}
screenshot("final")
if (opts.dtrace) {
  fs.writeFileSync(opts.dtrace, ctx.__tlines.join("\n") + "\n")
}
// eslint-disable-next-line
console.log(
  "done: " +
    result +
    ", frames " +
    frame +
    ", gametic " +
    G("gametic") +
    ", rendered " +
    ctx.__finishCount +
    " frames, " +
    ((Date.now() - t0) / 1000).toFixed(1) +
    "s"
)
if (opts.hz !== 35) {
  // eslint-disable-next-line
  console.log(
    "at " +
      opts.hz +
      " Hz: " +
      (fakeNow / 1000).toFixed(2) +
      " s of game time, " +
      ((G("gametic") * 1000) / fakeNow).toFixed(2) +
      " tics/s, " +
      ((ctx.__finishCount * 1000) / fakeNow).toFixed(2) +
      " drawn frames/s"
  )
}
