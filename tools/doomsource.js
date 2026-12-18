// Reads the scripts of Doom.htm for the other tools.
//
// Doom.js keeps all its code inside one function (see the top of the
// file), so that a page only gets its five functions from it (embedDoom,
// requestEmulatorFullscreenDoom...). The tools need the names inside
// (D_DoomMain, gametic, players...): unwrap() blanks the two lines of that
// function, ";(function () {" near the top and the last "})();". Run as a
// script, the code then declares its names as globals of the context, as
// it did before it had the wrapper. Every other line stays where it is, so
// the line numbers of errors are those of Doom.js.
//
//   var doomsource = require("./doomsource.js");
//   doomsource.scripts()          the <script src> list of Doom.htm
//   doomsource.inline()           the code of its inline <script>s
//   doomsource.read(src)          a script of Doom.htm, unwrapped
//   doomsource.unwrap(code, name) the same for code already read
"use strict";
var fs = require("fs");
var path = require("path");

var PROJECT = path.resolve(__dirname, "..");
var OPEN = ";(function () {";
var CLOSE = "})();";

// The src of the <script> elements of Doom.htm, in order (today only
// Doom.js; the inline script of the page is not run by the tools).
function scripts(project) {
    var html = fs.readFileSync(path.join(project || PROJECT, "Doom.htm"), "utf8");
    var order = [];
    html.replace(/<script[^>]*\bsrc="([^"]+)"[^>]*>/g, function (m, src) { order.push(src); });
    return order;
}

// The code of the <script> elements of Doom.htm without src (the script
// of the page itself, which calls embedDoom), in order.
function inline(project) {
    var html = fs.readFileSync(path.join(project || PROJECT, "Doom.htm"), "utf8");
    var order = [];
    html.replace(/<script>([\s\S]*?)<\/script>/g, function (m, code) { order.push(code); });
    return order;
}

// The line numbers (from 0) of the two lines of the wrapper, or null.
function wrapperLines(code) {
    var lines = code.split("\n");
    var open = lines.indexOf(OPEN);
    var close = lines.lastIndexOf(CLOSE);
    if (open < 0 || close <= open)
        return null;
    return { open: open, close: close };
}

function unwrap(code, name) {
    var w = wrapperLines(code);
    var lines;
    if (!w)
        throw new Error((name || "Doom.js") + ": the lines \"" + OPEN + "\" and \"" + CLOSE +
            "\" of the function that holds the code were not found");
    lines = code.split("\n");
    lines[w.open] = "";
    lines[w.close] = "";
    return lines.join("\n");
}

function read(src, project) {
    return unwrap(fs.readFileSync(path.join(project || PROJECT, src), "utf8"), src);
}

exports.PROJECT = PROJECT;
exports.OPEN = OPEN;
exports.CLOSE = CLOSE;
exports.scripts = scripts;
exports.inline = inline;
exports.wrapperLines = wrapperLines;
exports.unwrap = unwrap;
exports.read = read;
