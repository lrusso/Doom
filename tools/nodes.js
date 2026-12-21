#!/usr/bin/env node
// Node test: checks the nodes that the port builds for the renderer
// (P_BuildRenderNodes, p_setup.js) on every map of the WAD files, and shows
// the errors of the nodes of the WAD next to them.
//
// Each map is loaded (G_InitNew), and the nodes, subsectors and segs of the
// renderer (rendernodes, rendersubsectors, rendersegs) are checked:
//   side    every seg is in front of or behind the partition of each node
//           above it, on the side of its child, as R_PointOnSide reads the
//           partition (whole map units of dx and dy): no end of the seg is
//           more than 1/100 of a map unit across it
//   box     both ends of every seg are inside the box of each node above it
//   cover   the segs of each side of a linedef lie on the linedef and cover
//           it from end to end, without gaps or overlaps (1/100 of a unit)
//   tree    every node, subsector and seg is reached once from the root,
//           and every subsector has segs
//   fields  the sidedef and the sectors of each seg are those of the segs
//           of the WAD on the same side of the same linedef, its offset is
//           the distance from the start of that side, its angle the angle
//           of the side to 16 bits, and the sector of each subsector is that
//           of its first seg (P_GroupLines); the partitions are whole map
//           units
// The nodes of the WAD are only checked for "side", the error that the
// renderer shows, and printed: the WAD can not be changed. A seg of the WAD
// across a partition by less than a unit comes from vertexes rounded to
// whole map units; by more, the node builder did not split it, or rounded
// the partition (E1M1 and E1M6 of the shareware IWAD).
//
// It reads Doom.js itself (unwrapped, see doomsource.js), not the scripts
// of Doom.htm, which loads Doom.min.js. The game runs with the ES5 library
// only, as in headless.js. The exit code is 1 if the nodes of the port have
// an error on a map or a map could not be loaded, 2 for a wrong command
// line.
//
// Usage: node tools/nodes.js --wad FILE [--pwad FILE]... [--maps LIST]
//   --wad FILE   the IWAD
//   --pwad FILE  a file added like -file (repeatable)
//   --maps LIST  the maps to check, as E1M1,E1M6 or MAP01,MAP07 (default:
//                every map of the game that the files have)
//
// Examples:
//   node tools/nodes.js --wad DEMO.wad
//   node tools/nodes.js --wad freedoom2.wad --maps MAP12,MAP28
"use strict"
var fs = require("fs")
var path = require("path")
var vm = require("vm")

var FRACUNIT = 65536
var NF_SUBSECTOR = 0x8000
var BOXTOP = 0
var BOXBOTTOM = 1
var BOXLEFT = 2
var BOXRIGHT = 3
var TOLERANCE = 0.01 // map units
var KINDS = ["side", "box", "cover", "tree", "fields"]
var SHOWN = 3 // errors of each kind printed for a map

var opts = { wad: null, pwads: [], maps: null }
var argv = process.argv.slice(2)
for (var i = 0; i < argv.length; i++) {
  if (argv[i] === "--wad") {
    i = i + 1
    opts.wad = argv[i]
  } else if (argv[i] === "--pwad") {
    i = i + 1
    opts.pwads.push(argv[i])
  } else if (argv[i] === "--maps") {
    i = i + 1
    opts.maps = String(argv[i]).split(",")
  } else {
    opts.wad = null
    break
  }
}
if (!opts.wad) {
  // eslint-disable-next-line
  console.log(
    "usage: node tools/nodes.js --wad FILE [--pwad FILE]... [--maps E1M1,E1M6] (see the top of this file)"
  )
  process.exit(2)
}

function print(text) {
  process.stdout.write(text + "\n")
}

// ---------------------------------------------------------------- the game
var ctx = {
  console: { log: function () {}, warn: function () {}, error: function () {} },
  performance: {
    now: function () {
      return 0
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
vm.runInContext(require("./doomsource.js").read("Doom.js"), ctx, {
  filename: "Doom.js",
})

function run(code) {
  return vm.runInContext(code, ctx)
}

function readFile(file) {
  var d = fs.readFileSync(file)
  return {
    name: path.basename(file),
    data: d.buffer.slice(d.byteOffset, d.byteOffset + d.length),
  }
}

ctx.__files = [readFile(opts.wad)].concat(opts.pwads.map(readFile))
run('i_userfiles = __files; myargv = ["doom"]; myargc = 1;')
try {
  run("D_DoomMain()")
} catch (e) {
  print("D_DoomMain stopped: " + (e && e.message ? e.message : e))
  process.exit(1)
}

var commercial = run("gamemode === commercial")

function mapName(episode, map) {
  if (commercial) {
    return "MAP" + (map < 10 ? "0" : "") + map
  }
  return "E" + episode + "M" + map
}

function hasMap(episode, map) {
  return run('W_CheckNumForName("' + mapName(episode, map) + '")') >= 0
}

var maps = []
var ei
var mi
if (opts.maps) {
  opts.maps.forEach(function (name) {
    var em = /^E([1-9])M([1-9])$/i.exec(name)
    var mp = /^MAP([0-9][0-9])$/i.exec(name)
    if (em && !commercial) {
      maps.push([Number(em[1]), Number(em[2])])
    } else if (mp && commercial) {
      maps.push([1, Number(mp[1])])
    } else {
      print("not a map of this game: " + name)
      process.exit(2)
    }
  })
} else if (commercial) {
  for (mi = 1; mi <= 32; mi++) {
    if (hasMap(1, mi)) {
      maps.push([1, mi])
    }
  }
} else {
  for (ei = 1; ei <= 4; ei++) {
    for (mi = 1; mi <= 9; mi++) {
      if (hasMap(ei, mi)) {
        maps.push([ei, mi])
      }
    }
  }
}

// ---------------------------------------------------------------- checks
function newReport() {
  var report = { counts: {}, shown: {}, wrongsegs: 0, farsegs: 0, worst: null }
  KINDS.forEach(function (kind) {
    report.counts[kind] = 0
    report.shown[kind] = []
  })
  return report
}

function fail(report, kind, text) {
  report.counts[kind] = report.counts[kind] + 1
  if (report.shown[kind].length < SHOWN) {
    report.shown[kind].push(text)
  }
}

function length(dx, dy) {
  return Math.sqrt(dx * dx + dy * dy)
}

// The distance of a vertex from the partition of a node, in map units:
// above 0 in front of it (child 0), below 0 behind it (child 1).
function partitionDistance(node, v) {
  var dx = node.dx >> 16
  var dy = node.dy >> 16
  var len = length(dx, dy)
  if (!len) {
    return 0
  }
  return (dy * (v.x - node.x) - dx * (v.y - node.y)) / FRACUNIT / len
}

// 0 if the seg goes the way of its linedef, 1 if the other way.
function segSide(seg) {
  var l = seg.linedef
  var dot =
    (seg.v2.x - seg.v1.x) * (l.v2.x - l.v1.x) +
    (seg.v2.y - seg.v1.y) * (l.v2.y - l.v1.y)
  return dot > 0 ? 0 : 1
}

function segName(set, n) {
  return "seg " + n + " of linedef " + set.segs[n].linedef.index
}

// side, box and tree: walks the nodes from the root as R_RenderBSPNode
// does, keeping the nodes above.
function checkTree(set, report) {
  var nodeSeen = new Uint8Array(set.numnodes)
  var subSeen = new Uint8Array(set.numsubsectors)
  var segSeen = new Uint8Array(set.numsegs)
  var above = []
  var n

  function checkSeg(k) {
    var seg = set.segs[k]
    var worst = 0
    var a
    var c
    var node
    var bb
    var d
    var err

    if (segSeen[k]) {
      fail(report, "tree", segName(set, k) + " is in two subsectors")
    }
    segSeen[k] = 1
    for (a = 0; a < above.length; a++) {
      node = set.nodes[above[a].node]
      c = above[a].child
      bb = node.bbox[c]
      ;[seg.v1, seg.v2].forEach(function (v) {
        d = partitionDistance(node, v)
        err = c === 0 ? -d : d
        if (err > worst) {
          worst = err
          if (!report.worst || err > report.worst.err) {
            report.worst = {
              err: err,
              text: "node " + above[a].node + ", " + segName(set, k),
            }
          }
        }
        if (
          v.x < bb[BOXLEFT] ||
          v.x > bb[BOXRIGHT] ||
          v.y < bb[BOXBOTTOM] ||
          v.y > bb[BOXTOP]
        ) {
          fail(
            report,
            "box",
            segName(set, k) + " is out of the box of node " + above[a].node
          )
        }
      })
    }
    if (worst > TOLERANCE) {
      report.wrongsegs = report.wrongsegs + 1
      fail(
        report,
        "side",
        segName(set, k) + " is " + worst.toFixed(2) + " units across a partition"
      )
    }
    if (worst > 1) {
      report.farsegs = report.farsegs + 1
    }
  }

  function visit(num) {
    var s
    var ss
    var node

    if (num === -1 || num & NF_SUBSECTOR) {
      s = num === -1 ? 0 : num & ~NF_SUBSECTOR
      ss = set.subsectors[s]
      if (s >= set.numsubsectors || !ss) {
        fail(report, "tree", "subsector " + s + " does not exist")
        return
      }
      if (subSeen[s]) {
        fail(report, "tree", "subsector " + s + " is reached twice")
        return
      }
      subSeen[s] = 1
      if (ss.numlines < 1) {
        fail(report, "tree", "subsector " + s + " has no seg")
        return
      }
      for (var k = ss.firstline; k < ss.firstline + ss.numlines; k++) {
        if (k >= set.numsegs) {
          fail(report, "tree", "subsector " + s + " has a seg past the end")
          return
        }
        checkSeg(k)
      }
      if (ss.sector !== set.segs[ss.firstline].sidedef.sector) {
        fail(
          report,
          "fields",
          "subsector " + s + " is not in the sector of its first seg"
        )
      }
      return
    }
    node = set.nodes[num]
    if (num >= set.numnodes || !node) {
      fail(report, "tree", "node " + num + " does not exist")
      return
    }
    if (nodeSeen[num]) {
      fail(report, "tree", "node " + num + " is reached twice")
      return
    }
    nodeSeen[num] = 1
    if (node.dx % FRACUNIT || node.dy % FRACUNIT || (!node.dx && !node.dy)) {
      fail(
        report,
        "fields",
        "the partition of node " + num + " is not in whole map units"
      )
    }
    for (var c = 0; c < 2; c++) {
      above.push({ node: num, child: c })
      visit(node.children[c])
      above.pop()
    }
  }

  visit(set.numnodes - 1)
  for (n = 0; n < set.numnodes; n++) {
    if (!nodeSeen[n]) {
      fail(report, "tree", "node " + n + " is not reached")
    }
  }
  for (n = 0; n < set.numsubsectors; n++) {
    if (!subSeen[n]) {
      fail(report, "tree", "subsector " + n + " is not reached")
    }
  }
  for (n = 0; n < set.numsegs; n++) {
    if (!segSeen[n]) {
      fail(report, "tree", segName(set, n) + " is in no subsector")
    }
  }
}

// cover and fields: the segs of each side of each linedef.
function checkSegs(set, wad, report) {
  var lines = run("lines")
  var sides = run("sides")
  var numlines = run("numlines")
  var bySide = {}
  var wadSeg = {}
  var k
  var n

  for (k = 0; k < wad.numsegs; k++) {
    n = wad.segs[k].linedef.index * 2 + segSide(wad.segs[k])
    if (!wadSeg[n]) {
      wadSeg[n] = wad.segs[k]
    }
  }

  for (k = 0; k < set.numsegs; k++) {
    var seg = set.segs[k]
    var l = seg.linedef
    var side = segSide(seg)
    var lx = (l.v2.x - l.v1.x) / FRACUNIT
    var ly = (l.v2.y - l.v1.y) / FRACUNIT
    var len = length(lx, ly)
    var start = side ? l.v2 : l.v1
    var w = wadSeg[l.index * 2 + side]
    var along = []
    var exact
    var diff

    if (!len || l.sidenum[side] === -1) {
      fail(report, "cover", segName(set, k) + " is on a side without a sidedef")
      continue
    }
    ;[seg.v1, seg.v2].forEach(function (v) {
      var x = (v.x - l.v1.x) / FRACUNIT
      var y = (v.y - l.v1.y) / FRACUNIT
      if (Math.abs(ly * x - lx * y) / len > TOLERANCE) {
        fail(report, "cover", segName(set, k) + " is off its linedef")
      }
      along.push((x * lx + y * ly) / len)
    })
    n = l.index * 2 + side
    if (!bySide[n]) {
      bySide[n] = []
    }
    bySide[n].push([Math.min(along[0], along[1]), Math.max(along[0], along[1]), k])

    if (seg.sidedef !== sides[l.sidenum[side]]) {
      fail(report, "fields", segName(set, k) + " has another sidedef")
    }
    if (
      w &&
      (seg.frontsector !== w.frontsector || seg.backsector !== w.backsector)
    ) {
      fail(report, "fields", segName(set, k) + " has other sectors than the WAD")
    }
    if (
      Math.abs(
        seg.offset / FRACUNIT -
          length((seg.v1.x - start.x) / FRACUNIT, (seg.v1.y - start.y) / FRACUNIT)
      ) > TOLERANCE
    ) {
      fail(report, "fields", segName(set, k) + " has a wrong offset")
    }
    exact = (Math.atan2(side ? -ly : ly, side ? -lx : lx) * 2147483648) / Math.PI
    diff = (seg.angle >>> 0) - (exact < 0 ? exact + 4294967296 : exact)
    if (diff > 2147483648) {
      diff = diff - 4294967296
    } else if (diff < -2147483648) {
      diff = diff + 4294967296
    }
    if (Math.abs(diff) > 65536) {
      fail(report, "fields", segName(set, k) + " has a wrong angle")
    }
  }

  for (n = 0; n < numlines; n++) {
    var ld = lines[n]
    var full = length((ld.v2.x - ld.v1.x) / FRACUNIT, (ld.v2.y - ld.v1.y) / FRACUNIT)
    for (var sd = 0; sd < 2; sd++) {
      var parts = bySide[n * 2 + sd]
      var pos = 0
      if (!full || ld.sidenum[sd] === -1) {
        continue
      }
      if (!parts) {
        fail(report, "cover", "side " + sd + " of linedef " + n + " has no seg")
        continue
      }
      parts.sort(function (p, q) {
        return p[0] - q[0]
      })
      for (var j = 0; j < parts.length; j++) {
        if (Math.abs(parts[j][0] - pos) > TOLERANCE) {
          fail(
            report,
            "cover",
            "side " + sd + " of linedef " + n + " has a gap or an overlap"
          )
        }
        pos = parts[j][1]
      }
      if (Math.abs(pos - full) > TOLERANCE) {
        fail(
          report,
          "cover",
          "side " + sd + " of linedef " + n + " is not covered to its end"
        )
      }
    }
  }
}

// ---------------------------------------------------------------- run
var bad = []
maps.forEach(function (em) {
  var name = mapName(em[0], em[1])
  var t0
  var ms
  var wad
  var port
  var wadReport = newReport()
  var portReport = newReport()
  var errors = 0
  var text

  try {
    run("G_InitNew(sk_medium, " + em[0] + ", " + em[1] + ")")
    t0 = Date.now()
    run("P_BuildRenderNodes()")
    ms = Date.now() - t0
  } catch (err) {
    print(
      name + ": could not be loaded: " + (err && err.message ? err.message : err)
    )
    bad.push(name)
    return
  }
  if (run("gameepisode") !== em[0] || run("gamemap") !== em[1]) {
    print(name + ": not a map of this game")
    bad.push(name)
    return
  }
  wad = {
    nodes: run("nodes"),
    numnodes: run("numnodes"),
    subsectors: run("subsectors"),
    numsubsectors: run("numsubsectors"),
    segs: run("segs"),
    numsegs: run("numsegs"),
  }
  port = {
    nodes: run("rendernodes"),
    numnodes: run("numrendernodes"),
    subsectors: run("rendersubsectors"),
    numsubsectors: run("numrendersubsectors"),
    segs: run("rendersegs"),
    numsegs: run("rendersegs.length"),
  }

  print(name + ": " + run("numlines") + " linedefs")
  checkTree(wad, wadReport)
  text = "  WAD:  " + wad.numsegs + " segs, " + wad.numsubsectors + " subsectors; "
  if (wadReport.wrongsegs) {
    text =
      text +
      wadReport.wrongsegs +
      " segs across a partition, " +
      wadReport.farsegs +
      " by more than a unit (the worst " +
      wadReport.worst.err.toFixed(2) +
      " units: " +
      wadReport.worst.text +
      ")"
  } else {
    text = text + "no seg across a partition"
  }
  print(text)

  if (port.segs === wad.segs) {
    print("  port: the nodes of the WAD (more than 32768 subsectors, or no seg)")
    return
  }
  checkTree(port, portReport)
  checkSegs(port, wad, portReport)
  text =
    "  port: " +
    port.numsegs +
    " segs, " +
    port.numsubsectors +
    " subsectors, built in " +
    ms +
    " ms; "
  KINDS.forEach(function (kind) {
    errors = errors + portReport.counts[kind]
  })
  if (!errors) {
    print(text + "ok")
    return
  }
  print(
    text +
      "ERRORS: " +
      KINDS.map(function (kind) {
        return kind + " " + portReport.counts[kind]
      }).join(", ")
  )
  KINDS.forEach(function (kind) {
    portReport.shown[kind].forEach(function (line) {
      print("    " + kind + ": " + line)
    })
  })
  bad.push(name)
})

if (bad.length) {
  print(maps.length + " maps; errors on " + bad.length + ": " + bad.join(", "))
  process.exit(1)
}
print(maps.length + " maps; the nodes of the port are right on all of them")
