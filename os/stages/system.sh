# Installs the desktop on top of the Debian base and packs the result. The base is mounted read-only and every
# change is made from inside it, so nothing here can follow one of its links out to this computer.
SYS="$WORK/sys"; DEB="$WORK/updraft-desktop_${VERSION}_all.deb"
. "$HERE/stages/mount.sh"
trap 'close_system' EXIT
close_system; rm -rf "$UP"; open_system
cp "$DEB" "$SYS/tmp/desktop.deb"; grep -v "^#" "$HERE/packages.list" | tr -s " \n" "  " > "$SYS/tmp/packages"
in_system bash -e <<'EOF'
cat > /etc/apt/sources.list.d/debian.sources <<'S'
Types: deb
URIs: http://deb.debian.org/debian
Suites: trixie trixie-updates
Components: main contrib non-free-firmware
Signed-By: /usr/share/keyrings/debian-archive-keyring.gpg

Types: deb
URIs: http://security.debian.org/debian-security
Suites: trixie-security
Components: main contrib non-free-firmware
Signed-By: /usr/share/keyrings/debian-archive-keyring.gpg
S
rm -f /etc/apt/sources.list /etc/apt/sources.list.d/0000*
printf '#!/bin/sh\nexit 101\n' > /usr/sbin/policy-rc.d; chmod +x /usr/sbin/policy-rc.d
apt-get update -q
# Anything added to packages.list since the base was made, and any security fixes since then.
apt-get install -y -q --no-install-recommends $(cat /tmp/packages)
apt-get dist-upgrade -y -q
# A newer kernel since the base was made: the disc has room for one only.
new=$(ls /boot/vmlinuz-* | sort -V | tail -1); for k in /boot/vmlinuz-*; do [ "$k" = "$new" ] || apt-get purge -y -q "linux-image-${k#/boot/vmlinuz-}"; done
apt-get install -y -q --no-install-recommends -o Dpkg::Options::=--force-confold /tmp/desktop.deb
echo 'en_US.UTF-8 UTF-8' > /etc/locale.gen; locale-gen; update-locale LANG=en_US.UTF-8
echo upario > /etc/hostname; printf '127.0.0.1\tlocalhost\n127.0.1.1\tupario\n' > /etc/hosts
echo RESUME=none > /etc/initramfs-tools/conf.d/resume
systemctl enable lightdm NetworkManager bluetooth power-profiles-daemon systemd-timesyncd
systemctl set-default graphical.target
passwd -l root
update-initramfs -u -k all
apt-get clean
rm -rf /tmp/* /var/lib/apt/lists/* /var/log/*.log /var/log/apt/* /var/cache/debconf/*-old /usr/sbin/policy-rc.d /etc/resolv.conf
truncate -s 0 /etc/machine-id; rm -f /var/lib/dbus/machine-id
rm -f /etc/ssh/ssh_host_* /var/lib/systemd/random-seed
EOF
mkdir -p "$WORK/iso/live"
cp "$(ls "$SYS"/boot/vmlinuz-* | sort -V | tail -1)" "$WORK/iso/live/vmlinuz"
cp "$(ls "$SYS"/boot/initrd.img-* | sort -V | tail -1)" "$WORK/iso/live/initrd.img"
chroot "$SYS" dpkg-query -W -f '${Package} ${Version}\n' > "$WORK/iso/live/filesystem.packages"
du -sx --block-size=1 "$SYS" | cut -f1 > "$WORK/iso/live/filesystem.size"
bare_system
rm -f "$WORK/iso/live/filesystem.squashfs"
mksquashfs "$SYS" "$WORK/iso/live/filesystem.squashfs" -comp ${COMP:-zstd -Xcompression-level 19} -b 1M -noappend -no-progress -quiet
ls -lh "$WORK/iso/live"
