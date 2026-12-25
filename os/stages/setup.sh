# Updraft Setup for Windows: one program with the ISO inside, for customers to download. Needs dotnet (SDK 8 or newer) and python3.
ISO=${OUT:-$WORK/updraft-$VERSION-amd64.iso}; EXE=$WORK/Updraft-Setup.exe; T=$WORK/setup; rm -rf "$T"; mkdir -p "$T"
cp "$HERE"/setup/*.cs "$HERE"/setup/*.csproj "$HERE"/setup/app.manifest "$T/"
DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1 dotnet build "$T/Setup.csproj" -c Release -o "$T/out" -p:UpdraftVersion="$VERSION" -p:Icon="$WORK/updraft.ico"
python3 - "$T/out/Updraft-Setup.exe" "$ISO" "$EXE" <<'EOF'
# Payload.cs describes the layout and reads it back.
import hashlib, os, shutil, struct, sys
program, iso, out = sys.argv[1:]
code = open(program, "rb").read(); size = os.path.getsize(iso); sha = hashlib.sha256()
with open(iso, "rb") as f:
    while b := f.read(1 << 22): sha.update(b)
with open(out, "wb") as w, open(iso, "rb") as f:
    w.write(code); w.write((b"UPDRAFT-ISO-1".ljust(16, b"\0") + struct.pack("<q", size) + sha.digest()).ljust(4096, b"\0"))
    shutil.copyfileobj(f, w, 1 << 22); w.write(b"\0" * (-w.tell() % 8))
EOF
(cd "$WORK" && sha256sum Updraft-Setup.exe > Updraft-Setup.exe.sha256); rm -rf "$T"; ls -lh "$EXE"
