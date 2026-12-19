#!/usr/bin/env node
// Renders a song of a WAD to a WAV file with the OPL2 emulator (section
// i_opl.js of Doom.js) and the music player (section i_music.js), without a
// browser. It also prints the
// level of the sound (peak, RMS, clipped samples) to check the mix.
//
// Usage: node tools/render-music.js FILE.wad [LUMPNAME] [seconds] [out.wav]
//   default: D_E1M1, 20 seconds, out.wav
// Example:
//   node tools/render-music.js doom2.wad D_RUNNIN 30 runnin.wav
"use strict"
var fs = require("fs")
var vm = require("vm")
var path = require("path")

var wadfile = process.argv[2]
if (!wadfile) {
  // eslint-disable-next-line
  console.log(
    "usage: node tools/render-music.js FILE.wad [LUMPNAME] [seconds] [out.wav]"
  )
  process.exit(2)
}
var lumpname = process.argv[3] || "D_E1M1"
var seconds = parseFloat(process.argv[4] || "20")
var outfile = process.argv[5] || "out.wav"
var RATE = 44100
var i

// --- the game code. Doom.js runs in the main context (the globals of a vm
// context are much slower than those of a browser), without the function
// that holds its code, so that its names are globals (see doomsource.js).
// Outside of a browser nothing starts by itself.
vm.runInThisContext(require("./doomsource.js").read("Doom.js"), {
  filename: "Doom.js",
})
var ctx = global
ctx.I_Printf = function (s) {
  process.stdout.write(s)
}
vm.runInContext = function (code) {
  return vm.runInThisContext(code)
}

// --- the WAD, read by the game's own w_wad.js code
var wad = fs.readFileSync(wadfile)
ctx.W_InitMultipleFiles([
  {
    name: path.basename(wadfile),
    data: new Uint8Array(wad.buffer, wad.byteOffset, wad.length),
  },
])

vm.runInContext("music_createSynth(" + RATE + "); I_InitMusic();", ctx)
var lump = ctx.W_CheckNumForName(lumpname)
if (lump < 0) {
  throw new Error("no lump " + lumpname)
}
var data = ctx.W_CacheLumpNum(lump)
ctx.songdata = data
var handle = vm.runInContext("I_RegisterSong(songdata)", ctx)
var song = vm.runInContext("music_songs[" + handle + "]", ctx)
// eslint-disable-next-line
console.log(
  "format",
  String.fromCharCode(data[0], data[1], data[2]),
  "events",
  song.count,
  "length",
  song.length.toFixed(2) + " s"
)
vm.runInContext("I_PlaySong(" + handle + ", true)", ctx)

// --- render
var total = Math.floor(seconds * RATE)
var out = new Float32Array(total)
var block = 4096
var t0 = Date.now()
for (var pos = 0; pos < total; pos = pos + block) {
  ctx.I_RenderMusic(out, pos, Math.min(block, total - pos))
}
var ms = Date.now() - t0

// --- stats
var nan = 0
var clipped = 0
var peak = 0
var sum2 = 0
for (i = 0; i < total; i++) {
  var s = out[i]
  if (s !== s) {
    nan = nan + 1
    continue
  }
  if (Math.abs(s) >= 0.999) {
    clipped = clipped + 1
  }
  if (Math.abs(s) > peak) {
    peak = Math.abs(s)
  }
  sum2 = sum2 + s * s
}
var rms = Math.sqrt(sum2 / total)
// RMS per second, to see that the music keeps going
var perSecond = []
for (var sec = 0; sec + 1 <= seconds; sec++) {
  var a = 0
  for (i = sec * RATE; i < (sec + 1) * RATE; i++) {
    a = a + out[i] * out[i]
  }
  perSecond.push(Math.sqrt(a / RATE).toFixed(3))
}
// eslint-disable-next-line
console.log(
  "rendered",
  seconds,
  "s in",
  ms,
  "ms (" + ((seconds * 1000) / ms).toFixed(1) + "x realtime)"
)
// eslint-disable-next-line
console.log(
  "NaN:",
  nan,
  "clipped:",
  clipped,
  "peak:",
  peak.toFixed(3),
  "RMS:",
  rms.toFixed(4),
  "(" + ((20 * Math.log(rms)) / Math.LN10).toFixed(1) + " dBFS)"
)
// eslint-disable-next-line
console.log("RMS per second:", perSecond.join(" "))

// --- write a 16 bit mono WAV
var wav = Buffer.alloc(44 + total * 2)
wav.write("RIFF", 0)
wav.writeUInt32LE(36 + total * 2, 4)
wav.write("WAVE", 8)
wav.write("fmt ", 12)
wav.writeUInt32LE(16, 16)
wav.writeUInt16LE(1, 20)
wav.writeUInt16LE(1, 22)
wav.writeUInt32LE(RATE, 24)
wav.writeUInt32LE(RATE * 2, 28)
wav.writeUInt16LE(2, 32)
wav.writeUInt16LE(16, 34)
wav.write("data", 36)
wav.writeUInt32LE(total * 2, 40)
for (i = 0; i < total; i++) {
  wav.writeInt16LE(
    Math.max(-32768, Math.min(32767, Math.round(out[i] * 32767))),
    44 + i * 2
  )
}
fs.writeFileSync(outfile, wav)
// eslint-disable-next-line
console.log("wrote", outfile)
