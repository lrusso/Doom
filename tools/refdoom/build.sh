#!/bin/sh
# Builds the reference engine: linuxdoom-1.10 without video, sound or
# network, with a per-tic trace (trace.c), in tools/refdoom/build/.
#
# usage: sh tools/refdoom/build.sh /path/to/DOOM/linuxdoom-1.10
#
# The sources are copied, never changed in place. refdoom.patch holds the
# changes (headless i_video.c, i_sound.c and i_net.c, the trace calls, and
# fixes needed to run the 32 bit code on a 64 bit machine).
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
SRC=${1:?"usage: sh tools/refdoom/build.sh /path/to/DOOM/linuxdoom-1.10"}
if [ ! -f "$SRC/d_main.c" ]; then
    echo "$SRC does not look like the linuxdoom-1.10 folder (no d_main.c)" >&2
    exit 1
fi
B=$HERE/build
rm -rf "$B"
mkdir -p "$B"
cp "$SRC"/*.c "$SRC"/*.h "$B"/
patch -s -p1 -d "$B" < "$HERE/refdoom.patch"
cp "$HERE/trace.c" "$HERE/Makefile" "$B"/
make -s -C "$B"
echo "built $B/refdoom"
