#!/bin/bash
# Headless GNOME Shell e2e check for moji, run on the Ubuntu test laptop (LPX1) over SSH.
# Never run it in the user's real session: it starts its own gnome-shell and D-Bus.
# usage: run.sh on|off [langs]   (extension zip already unpacked in /tmp/moji-test/ext; langs e.g. es)
T=/tmp/moji-test
rm -rf $T/env/data/gnome-shell $T/env/config
mkdir -p $T/env/{run,config,data,cache,home}; chmod 700 $T/env/run
mkdir -p $T/env/data/gnome-shell/extensions
cp -r $T/ext $T/env/data/gnome-shell/extensions/moji@devidence.dev
exec env -i PATH=/usr/bin:/bin HOME=$T/env/home XDG_RUNTIME_DIR=$T/env/run XDG_CONFIG_HOME=$T/env/config \
  XDG_DATA_HOME=$T/env/data XDG_CACHE_HOME=$T/env/cache XDG_DATA_DIRS=/usr/share:/usr/local/share GSETTINGS_BACKEND=keyfile GSETTINGS_SCHEMA_DIR=$T/env/data/gnome-shell/extensions/moji@devidence.dev/schemas \
  dbus-run-session -- python3 -I $T/driver.py "$1" "${2:-}"
