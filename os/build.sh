#!/bin/bash
# Builds the Updraft ISO. Run as root on Debian or Ubuntu:  sudo os/build.sh [stage...]
# Stages: base (download Debian packages), deb (package the desktop), system (put them together), iso
# Only when named: setup (Updraft Setup for Windows, with the ISO inside; needs the .NET SDK and python3, not root)
# Needs: mmdebstrap debian-archive-keyring xorriso squashfs-tools mtools dosfstools librsvg2-bin imagemagick grub-common dpkg-dev nodejs
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(dirname "$HERE")
WORK=${WORK:-/var/tmp/updraft-build}; MIRROR=${MIRROR:-http://deb.debian.org/debian}; SUITE=trixie
VERSION=$(cat "$HERE/VERSION"); mkdir -p "$WORK"
stages=("$@"); [ $# -gt 0 ] || stages=(base deb system iso)
for s in "${stages[@]}"; do echo "== $s"; . "$HERE/stages/$s.sh"; done
