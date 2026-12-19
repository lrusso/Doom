#!/usr/bin/env node
// Compares two per-tic trace files (from refdoom with DOOMTRACE=1, or from
// headless.js --dtrace) and prints the first tic where they differ.
// Usage: node tools/cmptrace.js reference.txt js.txt
// Also used as a module by demotest.js.
"use strict"
var fs = require("fs")

var NAMES = [
  "T",
  "tic",
  "x",
  "y",
  "z",
  "angle",
  "momx",
  "momy",
  "health",
  "prnd",
  "mobjsum",
]

// Returns { ok, text }.
function compareTraces(refText, jsText) {
  var a = refText.trim().split("\n")
  var b = jsText.trim().split("\n")
  var n = Math.min(a.length, b.length)
  for (var i = 0; i < n; i++) {
    if (a[i] !== b[i]) {
      var fa = a[i].split(" ")
      var fb = b[i].split(" ")
      var diff = []
      for (var k = 0; k < NAMES.length; k++) {
        if (fa[k] !== fb[k]) {
          diff.push(NAMES[k] + " ref=" + fa[k] + " js=" + fb[k])
        }
      }
      var text = "DESYNC at line " + (i + 1) + ": " + diff.join(", ")
      for (var j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 1); j++) {
        text = text + ("\n  ref " + a[j] + "\n  js  " + b[j])
      }
      return { ok: false, text: text }
    }
  }
  if (a.length !== b.length) {
    return {
      ok: false,
      text:
        "LENGTH differs: ref " +
        a.length +
        " js " +
        b.length +
        " (the first " +
        n +
        " match)",
    }
  }
  return { ok: true, text: "MATCH " + n + " tics" }
}

module.exports = { compareTraces: compareTraces }

if (require.main === module) {
  if (process.argv.length < 4) {
    // eslint-disable-next-line
    console.log("usage: node tools/cmptrace.js reference.txt js.txt")
    process.exit(2)
  }
  var r = compareTraces(
    fs.readFileSync(process.argv[2], "utf8"),
    fs.readFileSync(process.argv[3], "utf8")
  )
  // eslint-disable-next-line
  console.log(r.text)
  process.exit(r.ok ? 0 : 1)
}
