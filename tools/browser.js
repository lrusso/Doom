#!/usr/bin/env node
// Plays the page in a real browser: starts Chrome without a window (headless),
// opens Doom.htm from file://, chooses the IWAD in the file input (the page
// then calls embedDoom), then runs a list of steps (keys, waits,
// screenshots, JavaScript). At the end it prints the console output of the
// page and any error.
//
// Chrome is muted (--mute-audio): headless Chrome plays the sound through
// the speakers. The page still makes its sound and music (Web Audio runs,
// the music blocks are scheduled), so the tests see them; they are only
// not heard.
//
// Doom.js keeps its code inside one function, so a page only sees its
// five functions (embedDoom, requestEmulatorFullscreenDoom...). For the
// "eval" steps to reach the names of the game (gametic, players...), the
// page opened by default is a copy in the folder "page" of --out:
// Doom.htm, and Doom.js without that function (see doomsource.js). For
// that copy it also checks that no global name of the scripts clashes
// with a property of the browser's window object (like "name", "status",
// "top" or "open"): a name that a new, empty window has, or one the page
// could not set; nor with a name of the page's own script (its inline
// <script>).
//
// With --wrapped (or --url) the page is opened as it is: the steps can not
// see the names of the game, and it prints instead the names that Doom.js
// gives the page (embedDoom, requestEmulatorFullscreenDoom,
// downloadSavegameDoom, uploadSavegameDoom and toggleSoundDoom, and
// nothing else), apart from those of the page's own script.
//
// Usage: node tools/browser.js --wad FILE [options]
//   --steps FILE   JSON list of steps (default: title, menu, new game, walk, fire)
//   --args TEXT    options for the game, as on the command line of the C
//                  program: "-warp 1 3", "-playdemo demo1". The page gives
//                  the game none, so this only works with the copy: they
//                  are put in myargv at the end of its Doom.js.
//   --url URL      open this address instead of Doom.htm from file://
//                  (for example the page on a local web server), as it is
//   --wrapped      open Doom.htm of the project as it is, not the copy
//   --out DIR      folder for the screenshots (default tools/out/browser)
//   --chrome PATH  the Chrome or Chromium program (or set CHROME)
//   --autoplay     let the page play sound without a user gesture (by default
//                  Chrome keeps its normal rule, like for a user)
//   --es5          before the page loads, remove from it everything that
//                  came after ES5 (Promise, Math.imul, [].fill...; see
//                  es5only.js), to play it like a browser that only has
//                  ES5. Steps can not use Promises then.
//
// A step is an object with one or more of:
//   { "wait": ms }, { "shot": "name" }, { "press": "Enter" },
//   { "down": "ArrowUp" }, { "up": "ArrowUp" }, { "click": [x, y] },
//   { "clickOn": "CSS selector" }  a real mouse click on that element,
//   { "eval": "JavaScript run in the page, its value is printed" },
//   { "reload": true },
//   { "files": true }  choose the IWAD at this point (by default it is
//                      chosen before the first step; { "files": false }
//                      anywhere: it is never chosen)
//   { "downloaded": "Doom1.dsg" } wait (up to 5 s) for the page to download
//                      that file, and print its size. Downloads go to the
//                      folder "downloads" of --out, emptied at the start.
//   { "nextFile": "Doom1.dsg" }  the next file chooser the page opens gets
//                      this file (a name in the downloads folder, or a
//                      path). File choosers never show: one that opens
//                      without a nextFile is closed without a file. Each
//                      chooser that opens is printed.
// Key names are those of KeyboardEvent.key ("Escape", "Enter", "ArrowUp",
// "Control", " ", "F2", "y", "1"...). A "press" can hold modifiers:
// "Control+f", "Meta+1" (event.ctrlKey, event.metaKey); the modifier key
// itself is not pressed (use "down" and "up" for that). See tools/steps/
// for examples.
"use strict"
var fs = require("fs")
var path = require("path")
var os = require("os")
var cp = require("child_process")
var http = require("http")
var acorn = require("acorn")
var doomsource = require("./doomsource.js")

var PROJECT = path.resolve(__dirname, "..")
var opts = {
  wads: [],
  out: path.join(__dirname, "out", "browser"),
  steps: null,
  args: null,
  port: 9334,
  chrome: process.env.CHROME || null,
  autoplay: false,
}
var argv = process.argv.slice(2)
for (var i = 0; i < argv.length; i++) {
  if (argv[i] === "--wad") {
    i = i + 1
    opts.wads.push(path.resolve(argv[i]))
  } else if (argv[i] === "--out") {
    i = i + 1
    opts.out = path.resolve(argv[i])
  } else if (argv[i] === "--steps") {
    i = i + 1
    opts.steps = path.resolve(argv[i])
  } else if (argv[i] === "--args") {
    i = i + 1
    opts.args = argv[i]
  } else if (argv[i] === "--url") {
    i = i + 1
    opts.url = argv[i]
  } else if (argv[i] === "--chrome") {
    i = i + 1
    opts.chrome = argv[i]
  } else if (argv[i] === "--autoplay") {
    opts.autoplay = true
  } else if (argv[i] === "--es5") {
    opts.es5 = true
  } else if (argv[i] === "--wrapped") {
    opts.wrapped = true
  }
}
if (opts.wads.length !== 1) {
  // eslint-disable-next-line
  console.log(
    "usage: node tools/browser.js --wad FILE [options] (see the top of this file)"
  )
  process.exit(2)
}
if (!opts.chrome) {
  opts.chrome =
    process.platform === "darwin"
      ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
      : process.platform === "win32"
        ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
        : "google-chrome"
}
fs.mkdirSync(opts.out, { recursive: true })
opts.wrapped = opts.wrapped || !!opts.url
if (opts.args !== null && opts.wrapped) {
  // eslint-disable-next-line
  console.log(
    "--args only works with the copy of the page, not with --wrapped or --url"
  )
  process.exit(2)
}

// The page: a copy with the names of Doom.js as globals, or the project.
var PAGE = opts.wrapped ? PROJECT : path.join(opts.out, "page")
if (!opts.wrapped) {
  fs.rmSync(PAGE, { recursive: true, force: true })
  fs.mkdirSync(PAGE, { recursive: true })
  fs.copyFileSync(path.join(PROJECT, "Doom.htm"), path.join(PAGE, "Doom.htm"))
  doomsource.scripts().forEach(function (src) {
    var code = doomsource.read(src)
    // --args: the command line of the game (myargv, m_argv.js), set
    // after the file has run and before the page calls embedDoom
    if (opts.args !== null && src === "Doom.js") {
      var args = ["doom"].concat(
        opts.args.split(/\s+/).filter(function (a) {
          return a.length
        })
      )
      code =
        code +
        ("\n// browser.js --args\nmyargv = " +
          JSON.stringify(args) +
          ";\nmyargc = myargv.length;\n")
    }
    fs.writeFileSync(path.join(PAGE, src), code)
  })
}

// The top level names (var and function) of some code.
function topNames(code) {
  var names = []
  acorn.parse(code, { ecmaVersion: 5 }).body.forEach(function (n) {
    if (n.type === "FunctionDeclaration") {
      names.push(n.id.name)
    }
    if (n.type === "VariableDeclaration") {
      n.declarations.forEach(function (d) {
        names.push(d.id.name)
      })
    }
  })
  return names
}

// The top level names of the scripts of Doom.htm with a src (of Doom.js:
// those inside its function).
function gameNames() {
  var names = []
  doomsource.scripts().forEach(function (src) {
    names = names.concat(topNames(doomsource.read(src)))
  })
  return names
}

// The top level names of the script of the page itself (the inline
// <script> of Doom.htm, which calls embedDoom). They are always globals.
function pageNames() {
  var names = []
  doomsource.inline().forEach(function (code) {
    names = names.concat(topNames(code))
  })
  return names
}

// A new, empty browser profile, removed at the end.
var profile = fs.mkdtempSync(path.join(os.tmpdir(), "doomjs-chrome-"))
var chromeArgs = [
  "--headless=new",
  "--remote-debugging-port=" + opts.port,
  "--user-data-dir=" + profile,
  "--no-first-run",
  "--no-default-browser-check",
  "--mute-audio",
  "--window-size=1100,800",
]
if (opts.autoplay) {
  chromeArgs.push("--autoplay-policy=no-user-gesture-required")
}
var chrome = cp.spawn(opts.chrome, chromeArgs.concat(["about:blank"]), {
  stdio: "ignore",
})
chrome.on("error", function (e) {
  // eslint-disable-next-line
  console.log(
    "could not start Chrome (" +
      opts.chrome +
      "): " +
      e.message +
      ". Use --chrome PATH."
  )
  process.exit(1)
})
function finish(code) {
  chrome.kill()
  setTimeout(function () {
    fs.rmSync(profile, { recursive: true, force: true })
    process.exit(code)
  }, 500)
}

function sleep(ms) {
  return new Promise(function (r) {
    setTimeout(r, ms)
  })
}
function getJSON(url) {
  return new Promise(function (res, rej) {
    http
      .get(url, function (r) {
        var b = ""
        r.on("data", function (d) {
          b = b + d
        })
        r.on("end", function () {
          try {
            res(JSON.parse(b))
          } catch (e) {
            rej(e)
          }
        })
      })
      .on("error", rej)
  })
}
var ws
var nextId = 1
var pending = {}
var listeners = []
function send(method, params) {
  return new Promise(function (res, rej) {
    var id = nextId
    nextId = nextId + 1
    pending[id] = { res: res, rej: rej, method: method }
    ws.send(JSON.stringify({ id: id, method: method, params: params || {} }))
  })
}
function evaluate(expr) {
  return send("Runtime.evaluate", {
    expression: expr,
    returnByValue: true,
    awaitPromise: true,
  }).then(function (r) {
    if (r.exceptionDetails) {
      return (
        "EXCEPTION: " +
        ((r.exceptionDetails.exception &&
          r.exceptionDetails.exception.description) ||
          r.exceptionDetails.text)
      )
    }
    return r.result.value
  })
}
var log = []
var downloads = path.join(opts.out, "downloads")
var nextFile = null
function fileChooserOpened(params) {
  if (!nextFile) {
    // eslint-disable-next-line
    console.log("file chooser opened: closed without a file")
    return
  }
  var file = nextFile
  nextFile = null
  send("DOM.setFileInputFiles", {
    files: [file],
    backendNodeId: params.backendNodeId,
  }).then(
    function () {
      // eslint-disable-next-line
      console.log("file chooser opened: gave it " + path.basename(file))
    },
    function (e) {
      // eslint-disable-next-line
      console.log(
        "file chooser opened: could not give it " + file + " (" + e.message + ")"
      )
    }
  )
}
async function waitDownload(name) {
  var file = path.join(downloads, name)
  for (var t = 0; t < 50; t++) {
    if (fs.existsSync(file)) {
      // eslint-disable-next-line
      console.log("downloaded " + name + ": " + fs.statSync(file).size + " bytes")
      return
    }
    await sleep(100)
  }
  // eslint-disable-next-line
  console.log(
    "NOT downloaded: " +
      name +
      " (downloads: " +
      JSON.stringify(fs.readdirSync(downloads)) +
      ")"
  )
}
function shot(name) {
  return send("Page.captureScreenshot", { format: "png" }).then(function (r) {
    var f = path.join(opts.out, name + ".png")
    fs.writeFileSync(f, Buffer.from(r.data, "base64"))
    // eslint-disable-next-line
    console.log("screenshot " + f)
  })
}
var KEYS = {
  Escape: { code: "Escape", vk: 27 },
  Enter: { code: "Enter", vk: 13 },
  ArrowUp: { code: "ArrowUp", vk: 38 },
  ArrowDown: { code: "ArrowDown", vk: 40 },
  ArrowLeft: { code: "ArrowLeft", vk: 37 },
  ArrowRight: { code: "ArrowRight", vk: 39 },
  Control: { code: "ControlLeft", vk: 17 },
  Shift: { code: "ShiftLeft", vk: 16 },
  Tab: { code: "Tab", vk: 9 },
  " ": { code: "Space", vk: 32 },
  F2: { code: "F2", vk: 113 },
  F3: { code: "F3", vk: 114 },
  F7: { code: "F7", vk: 118 },
  F9: { code: "F9", vk: 120 },
  F10: { code: "F10", vk: 121 },
  y: { code: "KeyY", vk: 89 },
}
// "Control+f", "Meta+f", "Shift+Alt+x"...: the key with those modifiers
// held (event.ctrlKey, metaKey... are true). The bits are Chrome's.
var MODIFIERS = { Alt: 1, Control: 2, Meta: 4, Shift: 8 }
function key(k, type) {
  var mods = 0
  var m
  while ((m = /^(Alt|Control|Meta|Shift)\+(.+)$/.exec(k))) {
    mods |= MODIFIERS[m[1]]
    k = m[2]
  }
  var d = KEYS[k] || {
    code: (/^[0-9]$/.test(k) ? "Digit" : "Key") + k.toUpperCase(),
    vk: k.toUpperCase().charCodeAt(0),
  }
  var p = {
    type: type,
    key: k,
    code: d.code,
    windowsVirtualKeyCode: d.vk,
    nativeVirtualKeyCode: d.vk,
    modifiers: mods,
  }
  if (
    type === "keyDown" &&
    k.length === 1 &&
    !(mods & (MODIFIERS.Control | MODIFIERS.Meta))
  ) {
    p.text = k
  }
  return send("Input.dispatchKeyEvent", p)
}

;(async function main() {
  var targets = null
  for (var t = 0; t < 50; t++) {
    try {
      targets = await getJSON("http://127.0.0.1:" + opts.port + "/json/list")
      break
    } catch (err) {
      await sleep(200)
    }
  }
  if (!targets) {
    throw new Error("Chrome did not answer on port " + opts.port)
  }
  var page = targets.filter(function (x) {
    return x.type === "page"
  })[0]
  ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise(function (r) {
    ws.onopen = r
  })
  ws.onmessage = function (m) {
    var msg = JSON.parse(m.data)
    if (msg.id && pending[msg.id]) {
      var p = pending[msg.id]
      delete pending[msg.id]
      if (msg.error) {
        p.rej(new Error(p.method + ": " + msg.error.message))
      } else {
        p.res(msg.result)
      }
    } else if (msg.method) {
      if (msg.method === "Runtime.consoleAPICalled") {
        var text = msg.params.args
          .map(function (a) {
            return a.value !== undefined ? a.value : a.description
          })
          .join(" ")
        log.push("[console." + msg.params.type + "] " + text)
      } else if (msg.method === "Runtime.exceptionThrown") {
        var ed = msg.params.exceptionDetails
        log.push(
          "[EXCEPTION] " +
            ((ed.exception && ed.exception.description) || ed.text) +
            " @" +
            ed.url +
            ":" +
            ed.lineNumber
        )
      } else if (msg.method === "Page.fileChooserOpened") {
        fileChooserOpened(msg.params)
      } else if (msg.method === "Log.entryAdded") {
        log.push(
          "[log." +
            msg.params.entry.level +
            "] " +
            msg.params.entry.text +
            " " +
            (msg.params.entry.url || "")
        )
      }
      listeners.forEach(function (l) {
        l(msg)
      })
    }
  }
  await send("Runtime.enable")
  await send("Log.enable")
  await send("Page.enable")
  await send("DOM.enable")
  if (opts.es5) {
    await send("Page.addScriptToEvaluateOnNewDocument", {
      source: require("./es5only.js").source,
    })
  }
  // downloads go to a folder of their own; file choosers are answered by
  // the "nextFile" steps instead of showing
  fs.rmSync(downloads, { recursive: true, force: true })
  fs.mkdirSync(downloads, { recursive: true })
  await send("Browser.setDownloadBehavior", {
    behavior: "allow",
    downloadPath: downloads,
  }).catch(function () {
    return send("Page.setDownloadBehavior", {
      behavior: "allow",
      downloadPath: downloads,
    })
  })
  await send("Page.setInterceptFileChooserDialog", { enabled: true })
  var loaded = new Promise(function (r) {
    listeners.push(function (m) {
      if (m.method === "Page.loadEventFired") {
        r()
      }
    })
  })
  await send("Page.navigate", { url: opts.url || "file://" + PAGE + "/Doom.htm" })
  await loaded
  // eslint-disable-next-line
  console.log(
    "page loaded" +
      (opts.wrapped
        ? " (as it is)"
        : " (copy with the names of the game, " + PAGE + ")")
  )

  if (!opts.wrapped) {
    // globals that clash with window properties
    var game = gameNames()
    var own = pageNames()
    var names = JSON.stringify(game.concat(own))
    // (a name that a new, empty window already has is a clash even if the
    // page could change it, like "open": the game replaced window.open)
    var clash = await evaluate(
      "(function(names){var out=[];var f=document.createElement('iframe');document.body.appendChild(f);" +
        "var w=f.contentWindow;names.forEach(function(n){if(n in w){out.push(n+': a property of every window');return;}" +
        "var d=Object.getOwnPropertyDescriptor(window,n);" +
        "if(!d){out.push(n+': MISSING');return;} if(d.get||d.set) out.push(n+': accessor'); else if(!d.writable) out.push(n+': read-only');});" +
        "document.body.removeChild(f);return out;})(" +
        names +
        ")"
    )
    // and a name of the page's own script that the game has too (in
    // this copy the page would replace it)
    own.forEach(function (n) {
      if (game.indexOf(n) >= 0) {
        clash.push(n + ": a name of the game and of the page's own script")
      }
    })
    // eslint-disable-next-line
    console.log("global clashes: " + JSON.stringify(clash))
  } else {
    // what the scripts gave to the window: a property that a new, empty
    // window does not have (but "0", the iframe made here)
    var added = await evaluate(
      "(function(){var f=document.createElement('iframe');document.body.appendChild(f);" +
        "var w=f.contentWindow;var out=Object.getOwnPropertyNames(window).filter(function(n){return !(n in w)&&!/^[0-9]+$/.test(n);});" +
        "document.body.removeChild(f);return out;})()"
    )
    // the names of the page's own script are not Doom.js's
    var pageOwn = pageNames()
    // eslint-disable-next-line
    console.log(
      "globals given to the page by Doom.js: " +
        JSON.stringify(
          added.filter(function (n) {
            return pageOwn.indexOf(n) < 0
          })
        ) +
        " (and the page's own script: " +
        JSON.stringify(
          added.filter(function (n) {
            return pageOwn.indexOf(n) >= 0
          })
        ) +
        ")"
    )
  }

  async function chooseFiles() {
    var doc = await send("DOM.getDocument", {})
    var q = await send("DOM.querySelector", {
      nodeId: doc.root.nodeId,
      selector: "#wadfile-input",
    })
    await send("DOM.setFileInputFiles", { nodeId: q.nodeId, files: opts.wads })
    // eslint-disable-next-line
    console.log("file set")
  }

  var steps = opts.steps
    ? JSON.parse(fs.readFileSync(opts.steps, "utf8"))
    : opts.wrapped
      ? [
          // the names of the game can not be seen here
          { wait: 4000 },
          { shot: "01-title" },
          {
            eval: "document.querySelectorAll('#game canvas').length + ' canvas in #game, buttons ' + (document.getElementById('container').style.display === 'none' ? 'hidden' : 'shown') + ', spinner ' + (document.querySelector('.pleasewait').style.display === 'none' ? 'hidden' : 'shown')",
          },
          { press: "Escape" },
          { wait: 500 },
          { shot: "02-menu" },
          { press: "Enter" },
          { wait: 300 },
          { press: "Enter" },
          { wait: 300 },
          { press: "Enter" },
          { wait: 1500 },
          { shot: "03-game" },
          { down: "ArrowUp" },
          { wait: 1000 },
          { up: "ArrowUp" },
          { press: "Control" },
          { wait: 500 },
          { shot: "04-moved" },
        ]
      : [
          { wait: 4000 },
          { shot: "01-title" },
          { eval: "gametic + ' ' + gamestate + ' ' + gamemode" },
          { press: "Escape" },
          { wait: 500 },
          { shot: "02-menu" },
          { press: "Enter" },
          { wait: 300 },
          { press: "Enter" },
          { wait: 300 },
          { press: "Enter" },
          { wait: 1500 },
          { shot: "03-game" },
          { down: "ArrowUp" },
          { wait: 1000 },
          { up: "ArrowUp" },
          { press: "Control" },
          { wait: 500 },
          { shot: "04-moved" },
          { eval: "window.__tic0 = gametic; 'counting tics'" },
          { wait: 2000 },
          {
            eval: "'tics in 2s: '+(gametic-__tic0)+' audio '+(typeof I_GetAudioContext==='function' && I_GetAudioContext() ? I_GetAudioContext().state : 'none')",
          },
        ]
  if (
    !steps.some(function (st) {
      return "files" in st
    })
  ) {
    await chooseFiles()
  }
  for (var s = 0; s < steps.length; s++) {
    var st = steps[s]
    if (st.files) {
      await chooseFiles()
    }
    if (st.nextFile) {
      nextFile = path.isAbsolute(st.nextFile)
        ? st.nextFile
        : fs.existsSync(path.join(downloads, st.nextFile))
          ? path.join(downloads, st.nextFile)
          : path.resolve(st.nextFile)
    }
    if (st.downloaded) {
      await waitDownload(st.downloaded)
    }
    if (st.wait) {
      await sleep(st.wait)
    }
    if (st.shot) {
      await shot(st.shot)
    }
    if (st.press) {
      await key(st.press, "keyDown")
      await sleep(60)
      await key(st.press, "keyUp")
    }
    if (st.down) {
      await key(st.down, "keyDown")
    }
    if (st.up) {
      await key(st.up, "keyUp")
    }
    if (st.clickOn) {
      var d = await send("DOM.getDocument", {})
      var el = await send("DOM.querySelector", {
        nodeId: d.root.nodeId,
        selector: st.clickOn,
      })
      if (!el.nodeId) {
        throw new Error("clickOn: nothing matches " + st.clickOn)
      }
      var quad = (await send("DOM.getBoxModel", { nodeId: el.nodeId })).model.content
      st.click = [(quad[0] + quad[4]) / 2, (quad[1] + quad[5]) / 2]
    }
    if (st.click) {
      await send("Input.dispatchMouseEvent", {
        type: "mousePressed",
        x: st.click[0],
        y: st.click[1],
        button: "left",
        clickCount: 1,
      }).then(function () {
        return send("Input.dispatchMouseEvent", {
          type: "mouseReleased",
          x: st.click[0],
          y: st.click[1],
          button: "left",
          clickCount: 1,
        })
      })
    }
    if (st.eval) {
      // eslint-disable-next-line
      console.log("eval: " + JSON.stringify(await evaluate(st.eval)))
    }
    if (st.reload) {
      var l2 = new Promise(function (r) {
        listeners.push(function (m) {
          if (m.method === "Page.loadEventFired") {
            r()
          }
        })
      })
      await send("Page.reload", {})
      await l2
      // eslint-disable-next-line
      console.log("reloaded")
    }
  }
  // eslint-disable-next-line
  console.log("---- console (" + log.length + " entries) ----")
  log.forEach(function (l) {
    // eslint-disable-next-line
    console.log(l)
  })
  ws.close()
  finish(0)
})().catch(function (e) {
  // eslint-disable-next-line
  console.log("driver error: " + e.stack)
  log.forEach(function (l) {
    // eslint-disable-next-line
    console.log(l)
  })
  finish(1)
})
