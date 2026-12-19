#!/usr/bin/env node
// Renderer stress test: renders every 7th subsector of each map, looking in
// 8 directions, in high and low detail, with and without the invisibility
// and light amplification effects. It reports errors and the most visplanes,
// drawsegs, vissprites and openings used (the vanilla limits are 128, 256,
// 128 and 20480).
//
// Usage: node tools/render-stress.js FILE.wad [gamemode] [maps]
//   gamemode: shareware (default), registered, retail or commercial
//   maps:     JSON list of [episode, map], default [[1,1]]
// Examples:
//   node tools/render-stress.js doom1.wad shareware "[[1,1],[1,2],[1,3]]"
//   node tools/render-stress.js freedoom2.wad commercial "[[1,1],[1,2]]"
// (with commercial, the episode is 1 and the second number is the map)
"use strict"
var fs = require("fs")
var vm = require("vm")
var path = require("path")
var proj = path.resolve(__dirname, "..")
if (!process.argv[2]) {
  // eslint-disable-next-line
  console.log(
    "usage: node tools/render-stress.js FILE.wad [gamemode] [maps] (see the top of this file)"
  )
  process.exit(2)
}
var doomsource = require("./doomsource.js") // Doom.js with its names as globals
var order = doomsource.scripts()
var ctx = {
  console: { log: function () {}, warn: function () {}, error: function () {} },
  performance: { now: Date.now },
}
ctx.window = ctx
vm.createContext(ctx)
order.forEach(function (s) {
  if (fs.existsSync(path.join(proj, s))) {
    vm.runInContext(doomsource.read(s), ctx, { filename: s })
  }
})
ctx.wadbytes = new Uint8Array(fs.readFileSync(process.argv[2]))
function run(code) {
  return vm.runInContext(code, ctx)
}
run(
  "function I_RegisterSong(){return 0;} function I_PlaySong(){} function I_StopSong(){} function I_UnRegisterSong(){} function I_PauseSong(){} function I_ResumeSong(){} function I_SetMusicVolume(){} function I_InitMusic(){} function I_ShutdownMusic(){}"
)
var mode = process.argv[3] || "shareware"
run(
  'W_InitMultipleFiles([{ name: "X.WAD", data: wadbytes }]); gamemode = ' +
    mode +
    "; V_Init(); screenblocks = 11; detailLevel = 0; R_Init(); P_Init(); HU_Init(); ST_Init(); D_CheckNetGame(); playeringame[0] = true; consoleplayer = displayplayer = 0;"
)
var maps = JSON.parse(process.argv[4] || "[[1,1]]")
var frames = 0
var t0 = Date.now()
var errors = 0
var maxvp = 0
var maxds = 0
var maxvs = 0
var maxop = 0
maps.forEach(function (em) {
  try {
    run(
      "G_InitNew(sk_hard, " +
        em[0] +
        ", " +
        em[1] +
        "); gamestate = GS_LEVEL; for (var k = 0; k < 3; k++) P_Ticker();"
    )
  } catch (e) {
    // eslint-disable-next-line
    console.log("map", em, "setup error", e.message)
    return
  }
  var n = run("numsubsectors")
  for (var detail = 0; detail < 2; detail++) {
    run(
      "R_SetViewSize(" +
        (detail ? 9 : 11) +
        ", " +
        detail +
        "); R_ExecuteSetViewSize();"
    )
    for (var i = 0; i < n; i = i + 7) {
      try {
        run(
          "(function(){ var ss = subsectors[" +
            i +
            "]; var sx=0, sy=0; for (var j=0;j<ss.numlines;j++){ sx+=segs[ss.firstline+j].v1.x/ss.numlines; sy+=segs[ss.firstline+j].v1.y/ss.numlines; } var mo=players[0].mo; P_UnsetThingPosition(mo); mo.x=sx|0; mo.y=sy|0; P_SetThingPosition(mo); mo.z=mo.floorz=mo.subsector.sector.floorheight; mo.ceilingz=mo.subsector.sector.ceilingheight; players[0].viewz = mo.z + 41*FRACUNIT; if (players[0].viewz > mo.ceilingz - 4*FRACUNIT) players[0].viewz = mo.ceilingz - 4*FRACUNIT; players[0].powers[pw_invisibility] = " +
            (i % 3 === 0 ? 1000 : 0) +
            "; players[0].fixedcolormap = " +
            (i % 5 === 0 ? 1 : 0) +
            "; })()"
        )
        for (var a = 0; a < 8; a++) {
          run(
            "players[0].mo.angle = " +
              (a * 0x20000000 + i * 12345) +
              " >>> 0; R_RenderPlayerView(players[0]);"
          )
          var st = run("[lastvisplane, ds_p, vissprite_p, lastopening]")
          maxvp = Math.max(maxvp, st[0])
          maxds = Math.max(maxds, st[1])
          maxvs = Math.max(maxvs, st[2])
          maxop = Math.max(maxop, st[3])
          frames = frames + 1
        }
      } catch (e) {
        errors = errors + 1
        if (errors < 10) {
          // eslint-disable-next-line
          console.log(
            "map",
            em,
            "ss",
            i,
            "detail",
            detail,
            e.stack.split("\n").slice(0, 4).join(" | ")
          )
        }
      }
    }
  }
})
// eslint-disable-next-line
console.log(
  "frames",
  frames,
  "errors",
  errors,
  "ms/frame",
  ((Date.now() - t0) / frames).toFixed(2),
  "max visplanes/drawsegs/vissprites/openings",
  maxvp,
  maxds,
  maxvs,
  maxop
)
