# Helpers: the base image with a writable layer over it.
SYS=${SYS:-$WORK/sys} UP=${UP:-$WORK/up} OVL=${OVL:-$WORK/ovl}
[ -e "$WORK/base.sqfs" ] || mksquashfs - "$WORK/base.sqfs" -tar -root-mode 755 -comp zstd -Xcompression-level 6 -noappend -quiet -no-progress < "$WORK/base.tar"
open_system() {
  close_system   # left over from a build that was interrupted
  mkdir -p "$WORK/base" "$UP" "$OVL" "$SYS"
  mountpoint -q "$WORK/base" || mount -o loop,ro "$WORK/base.sqfs" "$WORK/base"
  mount -t overlay overlay -o "lowerdir=$WORK/base,upperdir=$UP,workdir=$OVL" "$SYS"
  mount -t proc proc "$SYS/proc"; mount -t sysfs -o ro sys "$SYS/sys"; mount -t tmpfs tmpfs "$SYS/run"; mount -t tmpfs tmpfs "$SYS/tmp"
  mount -t tmpfs -o mode=755 dev "$SYS/dev"; mkdir "$SYS/dev/pts" "$SYS/dev/shm"
  for d in null zero random urandom full tty; do : > "$SYS/dev/$d"; mount --bind "/dev/$d" "$SYS/dev/$d"; done
  mount -t devpts -o newinstance,ptmxmode=0666 devpts "$SYS/dev/pts"; ln -s pts/ptmx "$SYS/dev/ptmx"; ln -s /proc/self/fd "$SYS/dev/fd"
}
in_system() { env -i PATH=/usr/sbin:/usr/bin:/sbin:/bin HOME=/root LANG=C.UTF-8 DEBIAN_FRONTEND=noninteractive ${http_proxy:+http_proxy=$http_proxy} ${https_proxy:+https_proxy=$https_proxy} chroot "$SYS" "$@"; }
bare_system() { local m; for m in $(awk -v s="$SYS/" 'index($2,s)==1{print $2}' /proc/mounts | sort -r); do umount "$m"; done; }
close_system() {
  while grep -qF " $SYS " /proc/mounts; do bare_system; umount "$SYS" || return 1; done
  # The base may still be in use by another system folder, which is fine.
  if mountpoint -q "$WORK/base"; then umount "$WORK/base" 2>/dev/null || true; fi
}
