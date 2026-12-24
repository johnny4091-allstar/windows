# Debian packages only. Cached, because it is the slow part and rarely changes.
# KEYS must hold the current Debian keys. Ubuntu 24.04's copy is too old; see README.md.
KEYS=${KEYS:-/usr/share/keyrings/debian-archive-keyring.gpg}
rm -rf "$WORK/base.tar"
pk=$(grep -v '^#' "$HERE/packages.list" | tr -s ' \n' ',' | sed 's/,$//')
mmdebstrap --mode=root --variant=important --components="main contrib non-free-firmware" \
  --aptopt='APT::Install-Recommends "false"' --aptopt='Acquire::Languages "none"' \
  --dpkgopt='path-exclude=/usr/share/man/*' --dpkgopt='path-exclude=/usr/share/doc/*' --dpkgopt='path-include=/usr/share/doc/*/copyright' \
  --include="$pk" "$SUITE" "$WORK/base.tar" \
  "deb [signed-by=$KEYS] $MIRROR $SUITE main contrib non-free-firmware" \
  "deb [signed-by=$KEYS] $MIRROR $SUITE-updates main contrib non-free-firmware" \
  "deb [signed-by=$KEYS] http://security.debian.org/debian-security $SUITE-security main contrib non-free-firmware"
ls -lh "$WORK/base.tar"
