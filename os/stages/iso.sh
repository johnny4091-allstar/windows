# One file that starts from a USB drive or DVD, on UEFI (Secure Boot included) and older BIOS computers.
SYS="$WORK/sys"; I="$WORK/iso"; OUT=${OUT:-$WORK/upario-$VERSION-amd64.iso}
. "$HERE/stages/mount.sh"; trap 'close_system' EXIT; open_system
rm -rf "$I/boot" "$I/EFI" "$I/.disk"; mkdir -p "$I/boot/grub/i386-pc" "$I/boot/grub/fonts" "$I/EFI/boot" "$I/.disk"
echo "Upario $VERSION amd64" > "$I/.disk/info"
in_system grub-mkimage -O i386-pc-eltorito -p /boot/grub -o /tmp/eltorito.img biosdisk iso9660 part_gpt part_msdos normal configfile search search_fs_file
cp "$SYS/tmp/eltorito.img" "$I/boot/grub/"; cp "$SYS/usr/lib/grub/i386-pc/boot_hybrid.img" "$WORK/"
cp "$SYS"/usr/lib/grub/i386-pc/*.{mod,lst} "$I/boot/grub/i386-pc/"
cp "$SYS/usr/share/grub/unicode.pf2" "$I/boot/grub/fonts/"; cp "$SYS/usr/share/updraft/grub.png" "$I/boot/grub/"
# Debian's signed starter files, unchanged: that is what lets Secure Boot stay on.
cp "$SYS/usr/lib/shim/shimx64.efi.signed" "$I/EFI/boot/bootx64.efi"
cp "$SYS/usr/lib/shim/mmx64.efi.signed" "$I/EFI/boot/mmx64.efi"
cp "$SYS/usr/lib/grub/x86_64-efi-signed/gcdx64.efi.signed" "$I/EFI/boot/grubx64.efi"
cat > "$I/boot/grub/grub.cfg" <<'EOF'
set default=0
set timeout=8
if loadfont /boot/grub/fonts/unicode.pf2; then
  set gfxmode=auto
  insmod all_video
  insmod gfxterm
  insmod png
  terminal_output gfxterm
  background_image /boot/grub/grub.png
fi
set menu_color_normal=light-gray/black
set menu_color_highlight=white/blue
set args="boot=live components username=upario hostname=upario user-fullname=Upario locales=en_US.UTF-8"
menuentry "Install Upario" {
  linux /live/vmlinuz $args updraft.install quiet splash
  initrd /live/initrd.img
}
menuentry "Try Upario without installing" {
  linux /live/vmlinuz $args quiet splash
  initrd /live/initrd.img
}
menuentry "Safe graphics (if the screen stays black)" {
  linux /live/vmlinuz $args nomodeset
  initrd /live/initrd.img
}
menuentry "Check this drive for errors" {
  linux /live/vmlinuz $args verify-checksums
  initrd /live/initrd.img
}
if [ "$grub_platform" = efi ]; then
  menuentry "Computer's start-up settings" { fwsetup }
fi
menuentry "Start from the computer's own disk" { exit }
EOF
close_system; trap - EXIT
(cd "$I" && find live boot EFI .disk -type f ! -name eltorito.img -print0 | sort -z | xargs -0 -P4 -n8 sha256sum > sha256sum.txt)
rm -f "$WORK/efi.img"; mkfs.vfat -C -n UPARIO-EFI "$WORK/efi.img" 8192 >/dev/null
mmd -i "$WORK/efi.img" ::/EFI ::/EFI/boot; mcopy -i "$WORK/efi.img" "$I"/EFI/boot/*.efi ::/EFI/boot/
rm -f "$OUT"
xorriso -as mkisofs -quiet -iso-level 3 -r -J -joliet-long -volid "UPARIO" -o "$OUT" \
  -b boot/grub/eltorito.img -no-emul-boot -boot-load-size 4 -boot-info-table --grub2-boot-info \
  --grub2-mbr "$WORK/boot_hybrid.img" -partition_offset 16 --mbr-force-bootable \
  -append_partition 2 0xef "$WORK/efi.img" -appended_part_as_gpt \
  -eltorito-alt-boot -e --interval:appended_partition_2:all:: -no-emul-boot "$I"
(cd "$(dirname "$OUT")" && sha256sum "$(basename "$OUT")" > "$(basename "$OUT").sha256")
ls -lh "$OUT"
# Upario Setup for Windows sets aside this much room for it (Need in setup/Windows.cs). A larger one would only fail on the customer's computer.
[ "$(stat -c %s "$OUT")" -lt $((1900 << 20)) ] || { echo 'The ISO is larger than the 1900 MB that os/setup/Windows.cs sets aside. Raise Need and the size of the stick there.' >&2; exit 1; }
