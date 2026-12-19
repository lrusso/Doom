#!/usr/bin/env node
// Demo sync test: plays every demo of an IWAD (DEMO1, DEMO2...) with the
// reference engine (linuxdoom-1.10 in C, see refdoom/) and with this port,
// both writing a trace of every tic, and compares the traces. They must be
// the same on every tic.
//
// Build the reference engine first (once):
//   sh tools/refdoom/build.sh /path/to/DOOM/linuxdoom-1.10
//
// Usage: node tools/demotest.js --wad FILE [--demos demo1,demo2] [--render] [--keep DIR]
//   --demos   only these demos (default: every DEMOn lump of the IWAD)
//   --render  also run the renderer of the port (slower, the result must not change)
//   --keep    write the traces to DIR instead of a temporary folder
"use strict"
var fs = require("fs")
var path = require("path")
var os = require("os")
var cp = require("child_process")
var compareTraces = require("./cmptrace.js").compareTraces

var REFDOOM = path.join(__dirname, "refdoom", "build", "refdoom")
var opts = { wad: null, demos: null, render: false, keep: null }
var argv = process.argv.slice(2)
for (var i = 0; i < argv.length; i++) {
  if (argv[i] === "--wad") {
    i = i + 1
    opts.wad = path.resolve(argv[i])
  } else if (argv[i] === "--demos") {
    i = i + 1
    opts.demos = argv[i].split(",")
  } else if (argv[i] === "--render") {
    opts.render = true
  } else if (argv[i] === "--keep") {
    i = i + 1
    opts.keep = path.resolve(argv[i])
  }
}
if (!opts.wad) {
  // eslint-disable-next-line
  console.log(
    "usage: node tools/demotest.js --wad FILE [--demos demo1,demo2] [--render] [--keep DIR]"
  )
  process.exit(2)
}
if (!fs.existsSync(REFDOOM)) {
  // eslint-disable-next-line
  console.log(
    "The reference engine is not built. Run:\n  sh tools/refdoom/build.sh /path/to/DOOM/linuxdoom-1.10"
  )
  process.exit(2)
}

// Lump names of the WAD.
var wad = fs.readFileSync(opts.wad)
var numlumps = wad.readInt32LE(4)
var dirofs = wad.readInt32LE(8)
var lumps = {}
for (i = 0; i < numlumps; i++) {
  lumps[
    wad
      .toString("latin1", dirofs + i * 16 + 8, dirofs + i * 16 + 16)
      .replace(/\0.*$/, "")
      .toUpperCase()
  ] = true
}

// linuxdoom finds the IWAD by its file name. Give it the name of the same
// game mode that the port picks (see IdentifyVersion in d_main.js).
var cname = lumps.MAP01
  ? "doom2.wad"
  : lumps.E4M1
    ? "doomu.wad"
    : lumps.E2M1
      ? "doom.wad"
      : "doom1.wad"

var demos =
  opts.demos ||
  ["demo1", "demo2", "demo3", "demo4"].filter(function (d) {
    return lumps[d.toUpperCase()]
  })
var work = fs.mkdtempSync(path.join(os.tmpdir(), "doomjs-demotest-"))
var outdir = opts.keep || work
fs.mkdirSync(outdir, { recursive: true })
fs.symlinkSync(opts.wad, path.join(work, cname))

// eslint-disable-next-line
console.log(
  path.basename(opts.wad) + " (as " + cname + " for linuxdoom): " + demos.join(", ")
)
var failed = 0
var tics = 0
demos.forEach(function (demo) {
  var base = path.join(
    outdir,
    path.basename(opts.wad).replace(/\.wad$/i, "") + "_" + demo
  )

  // C: the trace goes to stdout ("T ..." lines). The run ends with
  // "Error: timed N gametics" and exit code 255, which is normal.
  // The work folder is the current folder and HOME, so that no stray
  // demoN.lmp or .doomrc is used.
  var c = cp.spawnSync(REFDOOM, ["-timedemo", demo, "-nodraw"], {
    cwd: work,
    maxBuffer: 256 * 1024 * 1024,
    env: Object.assign({}, process.env, {
      HOME: work,
      DOOMWADDIR: work,
      DOOMTRACE: "1",
    }),
  })
  var ctrace =
    String(c.stdout)
      .split("\n")
      .filter(function (l) {
        return l.indexOf("T ") === 0
      })
      .join("\n") + "\n"
  fs.writeFileSync(base + ".ref.txt", ctrace)

  // JavaScript
  var args = [
    path.join(__dirname, "headless.js"),
    "--quiet",
    "--wad",
    opts.wad,
    "--frames",
    "1000000",
    "--dtrace",
    base + ".js.txt",
    "--",
    "-timedemo",
    demo,
  ]
  if (!opts.render) {
    args.push("-nodraw")
  }
  var j = cp.spawnSync(process.execPath, args, { maxBuffer: 256 * 1024 * 1024 })
  if (!fs.existsSync(base + ".js.txt")) {
    // eslint-disable-next-line
    console.log(
      "  " +
        demo +
        ": the port did not write a trace\n" +
        String(j.stdout).split("\n").slice(-10).join("\n")
    )
    failed = failed + 1
    return
  }

  var r = compareTraces(ctrace, fs.readFileSync(base + ".js.txt", "utf8"))
  // eslint-disable-next-line
  console.log("  " + demo + ": " + r.text)
  if (r.ok) {
    tics = tics + (ctrace.split("\n").length - 1)
  } else {
    failed = failed + 1
  }
})

// the work folder only holds the link to the IWAD (and the traces without --keep)
fs.rmSync(work, { recursive: true, force: true })
// eslint-disable-next-line
console.log(
  failed ? failed + " demo(s) out of sync" : "all demos in sync (" + tics + " tics)"
)
process.exit(failed ? 1 : 0)
