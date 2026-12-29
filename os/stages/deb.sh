# The desktop as one Debian package. Updates to Upario ship as a newer copy of this file.
P="$WORK/pkg"; rm -rf "$P"; mkdir -p "$P/DEBIAN"
cp -r "$HERE/files/." "$P/"
node "$HERE/assets.mjs" "$P"
mkdir -p "$P/usr/share/updraft/shell" "$P/usr/share/fonts/truetype/updraft" "$P/usr/share/doc/updraft-desktop"
mv "$P/boot/grub-background.png" "$P/usr/share/updraft/grub.png"; rmdir "$P/boot"
install -m755 "$HERE/shell/updraft-shell" "$P/usr/bin/"
install -m755 "$HERE/shell/helper" "$HERE/shell/part" "$HERE/shell/password" "$HERE/shell/wine" "$HERE/shell/computer" "$HERE/shell/guard" "$HERE/shell/share" "$HERE/shell/send" "$HERE/shell/installer" "$HERE/shell/setup" "$HERE/shell/backdrop" "$HERE/shell/greeter" "$HERE/shell/signin" "$HERE/shell/pin" "$HERE/shell/windisk" "$HERE/shell/mover" "$P/usr/lib/updraft/"
install -m644 "$HERE/shell/backend.py" "$HERE/shell/hardware.py" "$HERE/shell/protect.py" "$HERE/shell/netfilter.py" "$HERE/shell/near.py" "$HERE/shell/quickshare.py" "$HERE/shell/sky.py" "$HERE/shell/moving.py" "$P/usr/lib/updraft/"
# App Depot: the page shows preview/programs.js, and the installer accepts only what that same list names.
node "$HERE/programs/allow.js" > "$P/usr/share/updraft/depot.json"
mkdir -p "$P/usr/share/updraft/menu"; install -m644 "$HERE"/programs/menu/*.desktop "$P/usr/share/updraft/menu/"
install -m644 "$HERE/programs/flathub.flatpakrepo" "$P/usr/share/updraft/"
mkdir "$P/usr/share/updraft/shell/logos"; convert "$ROOT/preview/programs.webp" -crop 96x96 +repage -quality 95 "$P/usr/share/updraft/shell/logos/%d.webp"
for f in art programs core cloud apps settings games extras arcade depot parts guard share move sign start; do install -m644 "$ROOT/preview/$f.js" "$P/usr/share/updraft/shell/"; done
install -m644 "$ROOT/preview/style.css" "$HERE"/shell/*.js "$HERE"/shell/*.css "$HERE"/shell/*.html "$P/usr/share/updraft/shell/"
rsvg-convert -w 192 -h 192 "$P/usr/share/icons/hicolor/scalable/apps/updraft.svg" -o "$P/usr/share/updraft/shell/phone.png"
# The page runs all its scripts together, so check them together: one name used twice would leave an empty desktop.
(cd "$P/usr/share/updraft/shell" && grep -o 'src="[a-z-]*\.js"' index.html | cut -d'"' -f2 | xargs cat > "$WORK/all.js") && node --check "$WORK/all.js"
install -m644 "$HERE/fonts/"*.ttf "$P/usr/share/fonts/truetype/updraft/"
ln -s "../../fonts/truetype/updraft/Outfit[wght].ttf" "$P/usr/share/updraft/shell/outfit.ttf"
{ printf 'Upario desktop: written for this project.\n\nOutfit font, and Upario Installer, which is the same font in the two fixed weights the installer can use:\n\n'; cat "$HERE/fonts/OFL.txt"; } > "$P/usr/share/doc/updraft-desktop/copyright"
sed -i "s/@VERSION@/$VERSION/g" "$P/etc/calamares/branding/updraft/branding.desc"
cat > "$P/usr/lib/os-release" <<EOF
PRETTY_NAME="Upario $VERSION"
NAME="Upario"
VERSION_ID="$VERSION"
VERSION="$VERSION"
VERSION_CODENAME=trixie
ID=updraft
ID_LIKE=debian
LOGO=updraft
EOF
cat > "$P/DEBIAN/control" <<EOF
Package: updraft-desktop
Version: $VERSION
Architecture: all
Maintainer: Upario <updraft@localhost>
Section: x11
Priority: optional
Depends: python3, python3-gi, python3-cryptography, python3-cairo, python3-gi-cairo, gir1.2-gtk-3.0, gir1.2-webkit2-4.1, gir1.2-wnck-3.0, xfwm4, xfce4-settings, xfconf, lightdm, lightdm-gtk-greeter, light-locker, lxpolkit, pkexec, network-manager, bluez, wireplumber, brightnessctl, power-profiles-daemon, redshift, x11-utils, x11-xserver-utils, libglib2.0-bin, plymouth, unattended-upgrades
Recommends: gir1.2-lightdm-1, xinput, libxss1, gir1.2-gudev-1.0, gir1.2-gstreamer-1.0, gstreamer1.0-plugins-good, pipewire-bin, pciutils, udisks2, fprintd, libpam-fprintd, iio-sensor-proxy, onboard, mokutil, at-spi2-core, gir1.2-atspi-2.0, cups, cups-client, cups-ipp-utils, cups-filters, ipp-usb, avahi-daemon, libnss-mdns, dnsmasq-base, nftables, network-manager-openvpn, network-manager-strongswan, libcharon-extra-plugins, libcharon-extauth-plugins, zbar-tools, ntfs-3g, cryptsetup-bin
Provides: notification-daemon
Conflicts: notification-daemon
Replaces: notification-daemon
Description: The Upario desktop, theme, installer settings and updater
EOF
(cd "$P" && find etc -type f | sed 's|^|/|') > "$P/DEBIAN/conffiles"
cat > "$P/DEBIAN/preinst" <<'EOF'
#!/bin/sh
set -e
[ "$1" = install ] || [ "$1" = upgrade ] || exit 0
dpkg-divert --package updraft-desktop --add --rename --divert /usr/lib/os-release.debian /usr/lib/os-release >/dev/null
EOF
cat > "$P/DEBIAN/postinst" <<'EOF'
#!/bin/sh
set -e
if [ "$1" = triggered ]; then /usr/lib/updraft/bootloader || echo "The start-up files were not refreshed." >&2; exit 0; fi
[ "$1" = configure ] || exit 0
[ -e /etc/default/grub ] || printf 'GRUB_DEFAULT=0\nGRUB_TIMEOUT=5\n' > /etc/default/grub
plymouth-set-default-theme updraft || true
fc-cache -f || true
gtk-update-icon-cache -q -f /usr/share/icons/Updraft || true
# Ways to sign in that came with this version, or changed with it. The password always stays one of them.
pam-auth-update --package || true
/usr/lib/updraft/pin people || true
rm -rf /var/lib/lightdm/upario-sign-in
gtk-update-icon-cache -q -f /usr/share/icons/hicolor || true
# The start-up screen is in the start-up file, so computers that have an older one get it made anew: 0.4.0 brought the name, 0.8.0 the sunrise.
if [ -n "$2" ] && dpkg --compare-versions "$2" lt 0.8.0; then update-initramfs -u || true; [ ! -e /boot/grub/grub.cfg ] || update-grub || true; fi
# An update cannot bring new programs along by itself, so they are fetched in the background right after it.
lack=no; for p in $(dpkg-query -W -f '${Recommends}' updraft-desktop | tr -d ,); do dpkg-query -W -f '${db:Status-Status}' "$p" 2>/dev/null | grep -qx installed || lack=yes; done
if [ $lack = yes ]; then systemctl daemon-reload || true; systemctl enable updraft-parts.timer || true; [ ! -d /run/systemd/system ] || systemctl start --no-block updraft-parts.timer || true; fi
EOF
printf 'interest-noawait %s\n' /usr/lib/shim /usr/lib/grub/x86_64-efi-signed > "$P/DEBIAN/triggers"
cat > "$P/DEBIAN/postrm" <<'EOF'
#!/bin/sh
set -e
[ "$1" = remove ] || exit 0
dpkg-divert --package updraft-desktop --remove --rename --divert /usr/lib/os-release.debian /usr/lib/os-release >/dev/null
EOF
chmod 755 "$P/DEBIAN/"p*; chmod -R u=rwX,go=rX "$P"
DEB="$WORK/updraft-desktop_${VERSION}_all.deb"
dpkg-deb --root-owner-group -Zxz -b "$P" "$DEB"
# The icon for Upario Setup on Windows.
rsvg-convert -w 256 -h 256 "$P/usr/share/icons/hicolor/scalable/apps/updraft.svg" | convert png:- -define icon:auto-resize=256,64,48,32,24,16 "$WORK/updraft.ico"
