#!/usr/bin/env node
// Static checker for the doomjs ES5 port.
//
// Usage: node tools/check.js [--file name.js ...] [--load] [--quiet] [--csrc DIR]
//
//  1. Reads the <script src> list from Doom.htm (today only Doom.js).
//     Doom.js keeps its code inside one function (see its top): the file
//     must be comments, "use strict", and that function called, nothing
//     else ("WRAPPER"). The checks below look at the code inside, as if
//     it was the whole script (see doomsource.js): its top level names are
//     the globals of the port.
//  2. Parses every script as ES5 (acorn, ecmaVersion 5), and the inline
//     scripts of Doom.htm too (with the checks of 7).
//  3. Reports top level names declared more than once.
//  4. Reports free identifiers that are not declared anywhere. With
//     --csrc DIR (the linuxdoom-1.10 sources), names that exist in the C
//     code are listed as "pending" (a module not ported yet) instead.
//  5. Reports code that runs while the file loads (outside of the function
//     declarations) and uses a global of a later section, or a variable
//     declared further down in its own section. Every section may only
//     use, at load time, what the sections before it define (functions of
//     its own section can be used before their declaration, as in a C file
//     with prototypes).
//  6. Reports any use of a browser storage API (localStorage,
//     sessionStorage, indexedDB, document.cookie, openDatabase): the port
//     must not remember anything between visits.
//  7. Reports the parts of the standard library that came after ES5
//     (Math.imul, Object.assign, [].fill, "".includes, a Promise's then,
//     regular expression flags other than g, i and m...). The syntax check
//     does not see them. The one exception is I_WhenDone (i_system.js),
//     the only place that answers the Promises of browser functions.
//     The methods that typed arrays only got in ES2015 (slice, fill,
//     indexOf...) can not be told from those of arrays by name:
//     tools/headless.js runs the game without them instead.
//  8. Code kept in strings for the browser to run as a script (a variable
//     whose name ends in _SOURCE; there is none today, the music worklet
//     had one) is parsed as ES5 and checked as in 7.
//  9. With --load: runs the scripts inside a vm context, to catch errors in
//     the code that runs at load time; then runs Doom.js as it is (with
//     its function), which must give the page the five functions of
//     i_main.js (EXPORTS: embedDoom, requestEmulatorFullscreenDoom,
//     downloadSavegameDoom, uploadSavegameDoom, toggleSoundDoom) and
//     nothing else ("LEAK").
//
// Doom.js is made of sections, one per file of the C source, each starting
// with a line "//### name.js ###...". Problems are reported with the
// section name and the line in Doom.js. --file name.js only reports the
// problems of that section.
"use strict"
var fs = require("fs")
var path = require("path")
var vm = require("vm")
var acorn = require("acorn")
var doomsource = require("./doomsource.js")

var args = process.argv.slice(2)
var project = path.resolve(__dirname, "..")
var onlyFiles = []
var doLoad = false
var quiet = false
var csrc = null
for (var i = 0; i < args.length; i++) {
  if (args[i] === "--project") {
    i = i + 1
    project = args[i]
  } else if (args[i] === "--csrc") {
    i = i + 1
    csrc = args[i]
  } else if (args[i] === "--file") {
    i = i + 1
    onlyFiles.push(args[i])
  } else if (args[i] === "--load") {
    doLoad = true
  } else if (args[i] === "--quiet") {
    quiet = true
  }
}

var html = fs.readFileSync(path.join(project, "Doom.htm"), "utf8")
var order = doomsource.scripts(project)
// what Doom.js gives to the page (i_main.js)
var EXPORTS = [
  "embedDoom",
  "requestEmulatorFullscreenDoom",
  "downloadSavegameDoom",
  "uploadSavegameDoom",
  "toggleSoundDoom",
]

var BUILTINS = (
  "undefined NaN Infinity Object Function Array String Number Boolean Math Date RegExp Error " +
  "TypeError RangeError ReferenceError SyntaxError EvalError URIError JSON parseInt parseFloat isNaN isFinite " +
  "encodeURIComponent decodeURIComponent encodeURI decodeURI escape unescape eval arguments " +
  "Int8Array Uint8Array Uint8ClampedArray Int16Array Uint16Array Int32Array Uint32Array Float32Array Float64Array " +
  "ArrayBuffer DataView window document navigator location console setTimeout clearTimeout setInterval " +
  "clearInterval requestAnimationFrame cancelAnimationFrame performance AudioContext " +
  "webkitAudioContext Image ImageData FileReader Blob URL alert confirm screen KeyboardEvent MouseEvent " +
  "atob btoa XMLHttpRequest HTMLCanvasElement Event " +
  // Node's, only read after a typeof check (the "globals" of Doom.js)
  "global process"
).split(/\s+/)
var builtinSet = Object.create(null)
BUILTINS.forEach(function (n) {
  builtinSet[n] = true
})

// identifiers present in the C source
var cNames = Object.create(null)
if (csrc) {
  fs.readdirSync(csrc).forEach(function (f) {
    if (!/\.[ch]$/.test(f)) {
      return
    }
    var t = fs.readFileSync(path.join(csrc, f), "latin1")
    t.replace(/[A-Za-z_][A-Za-z0-9_]*/g, function (w) {
      cNames[w] = true
    })
  })
}

// ---------------------------------------------------------------- parse
var files = []
var problems = 0
order.forEach(function (src) {
  var full = path.join(project, src)
  if (!fs.existsSync(full)) {
    // eslint-disable-next-line
    console.log("MISSING " + src + " (listed in Doom.htm)")
    problems = problems + 1
    return
  }
  var raw = fs.readFileSync(full, "utf8")
  var code = raw
  var f
  try {
    code = doomsource.unwrap(raw, src)
  } catch (e) {
    // eslint-disable-next-line
    console.log("WRAPPER " + src + ": " + e.message)
    problems = problems + 1
  }
  f = { src: src, raw: raw, code: code, ast: null, sections: [] }
  code.split("\n").forEach(function (line, k) {
    var m = /^\s*\/\/### (\S+\.js) #+$/.exec(line)
    if (m) {
      f.sections.push({ line: k + 1, name: m[1] })
    }
  })
  try {
    f.ast = acorn.parse(code, {
      ecmaVersion: 5,
      sourceType: "script",
      locations: true,
    })
  } catch (e) {
    // eslint-disable-next-line
    console.log(
      "SYNTAX (ES5) " + where(f, e.loc ? e.loc.line : 0) + ": " + e.message
    )
    problems = problems + 1
  }
  if (f.ast && code !== raw) {
    checkWrapper(f)
  }
  files.push(f)
})

// The file as it is: "use strict", then ";(function () { ... })()" and
// nothing else (comments may come anywhere). Without a semicolon of its
// own (Prettier with semi: false), "use strict" ends at the ";" that
// starts the line of the function; with one, that ";" is an empty
// statement.
function checkWrapper(f) {
  var ast = acorn.parse(f.raw, {
    ecmaVersion: 5,
    sourceType: "script",
    locations: true,
  })
  var b = ast.body
  if (b.length === 3 && b[1].type === "EmptyStatement") {
    b = [b[0], b[2]]
  }
  var call =
    b.length === 2 && b[1].type === "ExpressionStatement" ? b[1].expression : null
  if (
    !(
      b.length === 2 &&
      b[0].type === "ExpressionStatement" &&
      b[0].expression.type === "Literal" &&
      b[0].expression.value === "use strict" &&
      call &&
      call.type === "CallExpression" &&
      call.arguments.length === 0 &&
      call.callee.type === "FunctionExpression" &&
      call.callee.params.length === 0
    )
  ) {
    // eslint-disable-next-line
    console.log(
      "WRAPPER " +
        f.src +
        ': the file must be "use strict" and then ' +
        doomsource.OPEN +
        " ... " +
        doomsource.CLOSE +
        ", nothing else"
    )
    problems = problems + 1
  }
}

// The section of a line ("p_mobj.js"), or the script name if it has none.
function sectionOf(f, line) {
  var name = f.src
  for (var k = 0; k < f.sections.length && f.sections[k].line <= line; k++) {
    name = f.sections[k].name
  }
  return name
}
function where(f, line) {
  var s = sectionOf(f, line)
  return (s === f.src ? "" : s + ", ") + f.src + ":" + line
}
function selected(section) {
  return (
    onlyFiles.length === 0 ||
    onlyFiles.some(function (o) {
      return section.slice(-o.length) === o
    })
  )
}

// ---------------------------------------------------------------- top level declarations
var declared = Object.create(null) // name -> [{ f, line, section }]
files.forEach(function (f) {
  if (!f.ast) {
    return
  }
  f.ast.body.forEach(function (st) {
    var names = []
    var isFunction = st.type === "FunctionDeclaration"
    if (isFunction) {
      names.push(st.id.name)
    } else if (st.type === "VariableDeclaration") {
      st.declarations.forEach(function (d) {
        names.push(d.id.name)
      })
    }
    names.forEach(function (n) {
      var line = st.loc.start.line
      ;(declared[n] = declared[n] || []).push({
        f: f,
        line: line,
        section: sectionOf(f, line),
        isFunction: isFunction,
      })
    })
  })
})
Object.keys(declared).forEach(function (n) {
  var d = declared[n]
  if (
    d.length > 1 &&
    d.some(function (x) {
      return selected(x.section)
    })
  ) {
    // eslint-disable-next-line
    console.log(
      "DUPLICATE global '" +
        n +
        "' declared in: " +
        d
          .map(function (x) {
            return where(x.f, x.line)
          })
          .join("; ")
    )
    problems = problems + 1
  }
})

// ---------------------------------------------------------------- scopes
function collectFunctionScope(fnNode) {
  var names = Object.create(null)
  if (fnNode.params) {
    fnNode.params.forEach(function (p) {
      names[p.name] = true
    })
  }
  if (fnNode.type === "FunctionExpression" && fnNode.id) {
    names[fnNode.id.name] = true
  }
  names.arguments = true
  ;(function walk(node) {
    if (!node || typeof node.type !== "string") {
      return
    }
    if (node.type === "VariableDeclaration") {
      node.declarations.forEach(function (d) {
        names[d.id.name] = true
      })
    }
    if (node.type === "FunctionDeclaration") {
      names[node.id.name] = true
      return
    }
    if (node.type === "FunctionExpression") {
      return
    }
    for (var k in node) {
      if (k === "loc" || k === "start" || k === "end") {
        continue
      }
      var v = node[k]
      if (Array.isArray(v)) {
        v.forEach(function (c) {
          if (c && typeof c.type === "string") {
            walk(c)
          }
        })
      } else if (v && typeof v.type === "string") {
        walk(v)
      }
    }
  })(fnNode.body)
  return names
}

// Calls found(identifierNode, scopes, loadTime) for every identifier that is
// a variable reference. loadTime is true for code that runs while the
// script loads: outside of function declarations (function expressions at
// the top level are counted as load time code: they are mostly called
// right away, like the makeArray() callbacks).
function walkIdentifiers(ast, found) {
  function visit(node, scopes, parent, key, loadTime) {
    if (!node || typeof node.type !== "string") {
      return
    }
    switch (node.type) {
      case "FunctionDeclaration":
      case "FunctionExpression":
        // (a function given to a constructor is kept, not called:
        // the get and set functions of new default_t(...), m_misc.js)
        var sc = collectFunctionScope(node)
        visit(
          node.body,
          scopes.concat([sc]),
          node,
          "body",
          loadTime &&
            node.type === "FunctionExpression" &&
            !(parent && parent.type === "NewExpression" && key === "arguments")
        )
        return
      case "CatchClause":
        var cs = Object.create(null)
        cs[node.param.name] = true
        visit(node.body, scopes.concat([cs]), node, "body", loadTime)
        return
      case "Identifier":
        if (
          parent &&
          parent.type === "MemberExpression" &&
          key === "property" &&
          !parent.computed
        ) {
          return
        }
        if (parent && parent.type === "Property" && key === "key") {
          return
        }
        if (
          parent &&
          (parent.type === "LabeledStatement" ||
            parent.type === "BreakStatement" ||
            parent.type === "ContinueStatement")
        ) {
          return
        }
        found(node, scopes, loadTime)
        return
    }
    for (var k in node) {
      if (k === "loc" || k === "start" || k === "end") {
        continue
      }
      var v = node[k]
      if (Array.isArray(v)) {
        v.forEach(function (c) {
          if (c && typeof c.type === "string") {
            visit(c, scopes, node, k, loadTime)
          }
        })
      } else if (v && typeof v.type === "string") {
        visit(v, scopes, node, k, loadTime)
      }
    }
  }
  visit(ast, [Object.create(null)], null, null, true)
}

function isLocal(name, scopes) {
  for (var s = scopes.length - 1; s >= 1; s--) {
    if (scopes[s][name]) {
      return true
    }
  }
  return false
}

// ---------------------------------------------------------------- undeclared names, load order
var pendingTotal = Object.create(null)
files.forEach(function (f) {
  if (!f.ast) {
    return
  }
  var undeclared = Object.create(null) // section -> name -> [lines]
  var early = []

  walkIdentifiers(f.ast, function (node, scopes, loadTime) {
    var name = node.name
    var line = node.loc.start.line
    var section = sectionOf(f, line)
    if (isLocal(name, scopes) || builtinSet[name]) {
      return
    }
    if (!declared[name]) {
      var u = (undeclared[section] = undeclared[section] || Object.create(null))
      ;(u[name] = u[name] || []).push(line)
      return
    }
    if (loadTime && selected(section)) {
      var d = declared[name][0]
      if (d.f === f && d.line > line && (d.section !== section || !d.isFunction)) {
        early.push(
          name +
            " used at " +
            where(f, line) +
            ", declared later at " +
            where(d.f, d.line)
        )
      }
    }
  })

  Object.keys(undeclared).forEach(function (section) {
    if (!selected(section)) {
      return
    }
    var suspicious = []
    var pending = []
    Object.keys(undeclared[section]).forEach(function (n) {
      var lines = undeclared[section][n]
      var entry =
        n +
        " (" +
        f.src +
        " line " +
        lines.slice(0, 3).join(",") +
        (lines.length > 3 ? ",..." : "") +
        ")"
      if (cNames[n]) {
        pending.push(entry)
        pendingTotal[n] = true
      } else {
        suspicious.push(entry)
      }
    })
    if (suspicious.length) {
      // eslint-disable-next-line
      console.log(
        "UNDECLARED in " +
          section +
          " (typo or missing helper?):\n    " +
          suspicious.join("\n    ")
      )
      problems = problems + suspicious.length
    }
    if (pending.length && !quiet) {
      // eslint-disable-next-line
      console.log(
        "pending in " +
          section +
          " (defined in C, not yet in the JS):\n    " +
          pending.join(", ")
      )
    }
  })

  if (early.length) {
    // eslint-disable-next-line
    console.log(
      "USED BEFORE ITS SECTION (load time code):\n    " + early.join("\n    ")
    )
    problems = problems + early.length
  }
})

// ---------------------------------------------------------------- storage
// The port keeps nothing between visits: no browser storage at all.
var STORAGE = {
  localStorage: true,
  sessionStorage: true,
  indexedDB: true,
  cookie: true,
  openDatabase: true,
}
files.forEach(function (f) {
  if (!f.ast) {
    return
  }
  var tokens = acorn.tokenizer(f.code, { ecmaVersion: 5, locations: true })
  for (
    var tok = tokens.getToken();
    tok.type !== acorn.tokTypes.eof;
    tok = tokens.getToken()
  ) {
    if (
      tok.type === acorn.tokTypes.name &&
      STORAGE[tok.value] === true &&
      selected(sectionOf(f, tok.loc.start.line))
    ) {
      // eslint-disable-next-line
      console.log(
        "STORAGE API '" +
          tok.value +
          "' at " +
          where(f, tok.loc.start.line) +
          " (the port must not remember anything)"
      )
      problems = problems + 1
    }
  }
})

// ---------------------------------------------------------------- ES5 library
// What ES5.1 has: the static members of its built-in objects. Anything
// else on these objects came later.
var ES5_STATICS = {
  Object:
    "prototype create defineProperty defineProperties getPrototypeOf getOwnPropertyDescriptor " +
    "getOwnPropertyNames keys freeze isFrozen seal isSealed preventExtensions isExtensible",
  Array: "prototype isArray",
  String: "prototype fromCharCode",
  Number: "prototype MAX_VALUE MIN_VALUE NaN NEGATIVE_INFINITY POSITIVE_INFINITY",
  Math:
    "E LN10 LN2 LOG2E LOG10E PI SQRT1_2 SQRT2 abs acos asin atan atan2 ceil cos exp floor log max min " +
    "pow random round sin sqrt tan",
  Date: "prototype now parse UTC",
  JSON: "parse stringify",
  Function: "prototype",
  RegExp: "prototype",
}
// Globals that came after ES5 (in Doom.js the UNDECLARED check finds them
// too, but not in code kept in strings).
var NEW_GLOBALS = {}
;(
  "Map Set WeakMap WeakSet Promise Symbol Reflect Proxy globalThis BigInt BigInt64Array BigUint64Array " +
  "Atomics SharedArrayBuffer WeakRef FinalizationRegistry AggregateError Iterator queueMicrotask structuredClone"
)
  .split(" ")
  .forEach(function (n) {
    NEW_GLOBALS[n] = true
  })
// Methods that no built-in object has in ES5.
var NEW_METHODS = {}
;(
  "fill find findIndex findLast findLastIndex copyWithin includes entries values flat flatMap at " +
  "startsWith endsWith repeat padStart padEnd codePointAt normalize trimStart trimEnd trimLeft trimRight " +
  "matchAll replaceAll then catch finally toSorted toReversed toSpliced with"
)
  .split(" ")
  .forEach(function (n) {
    NEW_METHODS[n] = true
  })
var PROMISE_PLACE = "I_WhenDone"

// Walks a tree and calls report(line, text) for each later library use.
function checkLibrary(ast, code, report) {
  function visit(node, parent, fname) {
    var k
    var v
    var j
    var prop
    var obj
    if (!node || typeof node.type !== "string") {
      return
    }
    if (node.type === "FunctionDeclaration") {
      fname = node.id.name
    }
    if (
      node.type === "Identifier" &&
      NEW_GLOBALS[node.name] === true &&
      !(
        parent &&
        parent.type === "MemberExpression" &&
        parent.property === node &&
        !parent.computed
      ) &&
      !(parent && parent.type === "Property" && parent.key === node)
    ) {
      report(node.loc.start.line, node.name + " (after ES5)")
    }
    if (node.type === "MemberExpression" && !node.computed) {
      prop = node.property.name
      obj = node.object
      if (
        obj.type === "Identifier" &&
        ES5_STATICS[obj.name] !== undefined &&
        (" " + ES5_STATICS[obj.name] + " ").indexOf(" " + prop + " ") < 0
      ) {
        report(node.loc.start.line, obj.name + "." + prop + " (after ES5)")
      } else if (
        (NEW_METHODS[prop] === true ||
          (prop === "keys" &&
            !(obj.type === "Identifier" && obj.name === "Object"))) &&
        !(prop === "then" && fname === PROMISE_PLACE)
      ) {
        report(
          node.loc.start.line,
          "." +
            prop +
            " on " +
            code.slice(obj.start, obj.end).split("\n")[0] +
            (prop === "then"
              ? " (Promises only in " + PROMISE_PLACE + ")"
              : " (after ES5)")
        )
      }
    }
    if (node.type === "Literal" && node.regex && /[^gim]/.test(node.regex.flags)) {
      report(
        node.loc.start.line,
        "regular expression flag after ES5: /" +
          node.regex.pattern +
          "/" +
          node.regex.flags
      )
    }
    for (k in node) {
      if (k === "loc") {
        continue
      }
      v = node[k]
      if (Array.isArray(v)) {
        for (j = 0; j < v.length; j++) {
          visit(v[j], node, fname)
        }
      } else if (v && typeof v.type === "string") {
        visit(v, node, fname)
      }
    }
  }
  visit(ast, null, null)
}

// The text of a string built from literals, names (kept as the name) and
// [...].join(...), without running anything.
function staticString(node) {
  if (node.type === "Literal") {
    return String(node.value)
  }
  if (node.type === "Identifier") {
    return node.name
  }
  if (node.type === "BinaryExpression" && node.operator === "+") {
    return staticString(node.left) + staticString(node.right)
  }
  if (
    node.type === "CallExpression" &&
    node.callee.type === "MemberExpression" &&
    node.callee.property.name === "join" &&
    node.callee.object.type === "ArrayExpression"
  ) {
    return node.callee.object.elements
      .map(staticString)
      .join(node.arguments.length ? staticString(node.arguments[0]) : ",")
  }
  throw new Error("can not read it without running it (" + node.type + ")")
}

files.forEach(function (f) {
  if (!f.ast) {
    return
  }
  checkLibrary(f.ast, f.code, function (line, text) {
    if (!selected(sectionOf(f, line))) {
      return
    }
    // eslint-disable-next-line
    console.log("NOT ES5 at " + where(f, line) + ": " + text)
    problems = problems + 1
  })
  // code kept in strings
  f.ast.body.forEach(function (st) {
    if (st.type !== "VariableDeclaration") {
      return
    }
    st.declarations.forEach(function (d) {
      var line = d.loc.start.line
      var text
      var ast
      if (!/_SOURCE$/.test(d.id.name) || !d.init || !selected(sectionOf(f, line))) {
        return
      }
      try {
        text = staticString(d.init)
        ast = acorn.parse(text, {
          ecmaVersion: 5,
          sourceType: "script",
          locations: true,
        })
      } catch (e) {
        // eslint-disable-next-line
        console.log(
          "NOT ES5 in " + d.id.name + " (" + where(f, line) + "): " + e.message
        )
        problems = problems + 1
        return
      }
      checkLibrary(ast, text, function (l, msg) {
        // eslint-disable-next-line
        console.log(
          "NOT ES5 in " +
            d.id.name +
            ", its line " +
            l +
            " (" +
            where(f, line) +
            "): " +
            msg
        )
        problems = problems + 1
      })
    })
  })
})

// ---------------------------------------------------------------- the page
// The inline scripts of Doom.htm (the one that calls embedDoom) must be
// ES5 too.
;(function () {
  var re = /<script>([\s\S]*?)<\/script>/g
  var m
  var ast
  var text
  var line0
  while ((m = re.exec(html)) !== null) {
    text = m[1]
    line0 = html.slice(0, m.index).split("\n").length - 1
    try {
      ast = acorn.parse(text, {
        ecmaVersion: 5,
        sourceType: "script",
        locations: true,
      })
    } catch (e) {
      // eslint-disable-next-line
      console.log(
        "SYNTAX (ES5) Doom.htm:" +
          (line0 + (e.loc ? e.loc.line : 0)) +
          ": " +
          e.message
      )
      problems = problems + 1
      continue
    }
    checkLibrary(ast, text, function (line, msg) {
      // eslint-disable-next-line
      console.log("NOT ES5 at Doom.htm:" + (line0 + line) + ": " + msg)
      problems = problems + 1
    })
  }
})()

// ---------------------------------------------------------------- run
if (doLoad) {
  var logs = []
  var ctx = {
    console: {
      log: function () {
        logs.push([].join.call(arguments, " "))
      },
      warn: function () {},
      error: function () {},
    },
    window: null,
    performance: {
      now: function () {
        return Date.now()
      },
    },
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
  }
  ctx.window = ctx
  vm.createContext(ctx)
  var loadOk = true
  files.forEach(function (f) {
    if (!loadOk) {
      return
    }
    try {
      vm.runInContext(f.code, ctx, { filename: f.src })
    } catch (e) {
      var stack = e && e.stack ? String(e.stack) : String(e)
      var m = new RegExp(f.src.replace(/\./g, "\\.") + ":(\\d+)").exec(stack)
      // eslint-disable-next-line
      console.log(
        "LOAD ERROR" +
          (m ? " in " + where(f, Number(m[1])) : "") +
          ": " +
          stack.split("\n").slice(0, 3).join(" | ")
      )
      problems = problems + 1
      loadOk = false
    }
  })
  if (loadOk) {
    // eslint-disable-next-line
    console.log(
      "load: " +
        files
          .map(function (f) {
            return f.src
          })
          .join(", ") +
        " ran its load time code without errors"
    )
  }

  // As the page runs it: with its function, only EXPORTS reach the page.
  files.forEach(function (f) {
    if (f.raw === f.code) {
      return
    }
    var wctx = {
      console: ctx.console,
      performance: ctx.performance,
      setTimeout: setTimeout,
      clearTimeout: clearTimeout,
    }
    wctx.window = wctx
    vm.createContext(wctx)
    var before = Object.getOwnPropertyNames(wctx)
    try {
      vm.runInContext(f.raw, wctx, { filename: f.src })
    } catch (e) {
      // eslint-disable-next-line
      console.log(
        "LOAD ERROR in " +
          f.src +
          " as it is: " +
          String((e && e.stack) || e).split("\n")[0]
      )
      problems = problems + 1
      return
    }
    var added = Object.getOwnPropertyNames(wctx).filter(function (n) {
      return before.indexOf(n) < 0
    })
    var leak = added.filter(function (n) {
      return EXPORTS.indexOf(n) < 0
    })
    var missing = EXPORTS.filter(function (n) {
      return typeof wctx[n] !== "function"
    })
    if (leak.length || missing.length) {
      // eslint-disable-next-line
      console.log(
        "LEAK " +
          f.src +
          ": gives the page " +
          JSON.stringify(added) +
          " (it must give only " +
          EXPORTS.join(", ") +
          ")"
      )
      problems = problems + 1
    } else {
      // eslint-disable-next-line
      console.log(
        "load: " + f.src + " as it is gives the page only " + added.join(", ")
      )
    }
  })
}

var nsections = files.reduce(function (t, f) {
  return t + Math.max(1, f.sections.length)
}, 0)
// eslint-disable-next-line
console.log(
  (problems ? problems + " problem(s)" : "no problems") +
    " in " +
    nsections +
    " sections" +
    (Object.keys(pendingTotal).length
      ? ", " + Object.keys(pendingTotal).length + " names still pending"
      : "")
)
process.exit(problems ? 1 : 0)
