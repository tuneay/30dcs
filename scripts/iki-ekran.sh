#!/bin/sh
# Komutu yan yana iki sanal 1920x1080 ekranda çalıştırır: scripts/iki-ekran.sh node test/board.cjs
N=${SCREEN_NO:-77}; Xvfb :$N -screen 0 3840x1080x24 >/dev/null 2>&1 & X=$!; export DISPLAY=:$N; sleep 1
xrandr --setmonitor sol 1920/500x1080/280+0+0 screen; xrandr --setmonitor sag 1920/500x1080/280+1920+0 none
openbox >/dev/null 2>&1 & O=$!; sleep .5; "$@"; R=$?; kill $O $X 2>/dev/null; exit $R
