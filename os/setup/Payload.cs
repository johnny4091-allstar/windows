// Finds the Updraft ISO that travels inside this program, and reads files out of it.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;

namespace Updraft
{
    // Layout after the program itself: "UPDRAFT-ISO-1", 3 zero bytes, 8 bytes length, 32 bytes SHA-256, padding to 4096, then the ISO.
    // It sits right after the last program section, not at the end of the file, so a signature can still be added afterwards.
    public sealed class Payload : IDisposable
    {
        public const string Magic = "UPDRAFT-ISO-1";
        public const int Head = 4096;
        readonly FileStream file; readonly long start;
        public long Length { get; }
        public byte[] Hash { get; }

        Payload(FileStream f, long start, long length, byte[] hash) { file = f; this.start = start; Length = length; Hash = hash; }

        public static long EndOfProgram(Stream f)
        {
            var r = new BinaryReader(f);
            f.Position = 0x3c; long pe = r.ReadUInt32();
            f.Position = pe; if (r.ReadUInt32() != 0x4550) throw new InvalidDataException("This is not a Windows program.");
            f.Position = pe + 6; int sections = r.ReadUInt16();
            f.Position = pe + 20; int optional = r.ReadUInt16();
            long end = 0;
            for (int i = 0; i < sections; i++)
            {
                f.Position = pe + 24 + optional + i * 40 + 16;
                long size = r.ReadUInt32(), at = r.ReadUInt32();
                end = Math.Max(end, at + size);
            }
            return end;
        }

        public static Payload Open(string program)
        {
            var f = new FileStream(program, FileMode.Open, FileAccess.Read, FileShare.Read);
            try
            {
                long end = EndOfProgram(f); f.Position = end;
                var head = new byte[56];
                if (ReadFull(f, head, 0, 56) == 56 && Encoding.ASCII.GetString(head, 0, Magic.Length) == Magic)
                {
                    long length = BitConverter.ToInt64(head, 16);
                    if (length > 0 && f.Length >= end + Head + length) return new Payload(f, end + Head, length, head.Skip(24).Take(32).ToArray());
                    throw new InvalidDataException("The download is not complete. Please download Updraft Setup again.");
                }
            }
            catch { f.Dispose(); throw; }
            f.Dispose();
            throw new InvalidDataException("This copy of Updraft Setup does not contain Updraft. Please download it again.");
        }

        public static int ReadFull(Stream s, byte[] b, int at, int count)
        {
            int got = 0;
            while (got < count) { int n = s.Read(b, at + got, count - got); if (n == 0) break; got += n; }
            return got;
        }

        public int Read(long at, byte[] b, int count)
        {
            if (at >= Length) return 0;
            file.Position = start + at;
            return ReadFull(file, b, 0, (int)Math.Min(count, Length - at));
        }

        // Reads the whole ISO once and compares it with the fingerprint made when it was built.
        public void Check(Action<long> progress, Func<bool> stop)
        {
            using (var sha = SHA256.Create())
            {
                var b = new byte[4 << 20]; long at = 0; int n;
                while ((n = Read(at, b, b.Length)) > 0) { if (stop()) throw new OperationCanceledException(); sha.TransformBlock(b, 0, n, null, 0); at += n; progress(at); }
                sha.TransformFinalBlock(b, 0, 0);
                if (!sha.Hash.SequenceEqual(Hash)) throw new InvalidDataException("The download is damaged. Please download Updraft Setup again.");
            }
        }

        public sealed class Item { public string Path; public long At, Size; }

        // Lists the files, using the ISO's long-name (Joliet) table.
        public List<Item> Files()
        {
            var sector = new byte[2048]; long root = -1, size = 0;
            for (int i = 16; i < 64; i++)
            {
                Read(i * 2048L, sector, 2048);
                if (Encoding.ASCII.GetString(sector, 1, 5) != "CD001" || sector[0] == 255) break;
                if (sector[0] == 2 && sector[88] == 0x25 && sector[89] == 0x2f) { root = BitConverter.ToUInt32(sector, 156 + 2); size = BitConverter.ToUInt32(sector, 156 + 10); }
            }
            if (root < 0) throw new InvalidDataException("The Updraft files could not be read.");
            var all = new List<Item>(); Walk(root * 2048, size, "", all, 0); return all;
        }

        void Walk(long at, long size, string dir, List<Item> all, int depth)
        {
            if (depth > 12 || size > 1 << 24) throw new InvalidDataException("The Updraft files could not be read.");
            var b = new byte[size]; Read(at, b, b.Length);
            for (int p = 0; p < b.Length;)
            {
                int len = b[p];
                if (len == 0) { p = (p / 2048 + 1) * 2048; continue; }
                int nameLen = b[p + 32]; long from = BitConverter.ToUInt32(b, p + 2) * 2048L, bytes = BitConverter.ToUInt32(b, p + 10); bool folder = (b[p + 25] & 2) != 0;
                if (!(nameLen == 1 && b[p + 33] <= 1))
                {
                    string name = Encoding.BigEndianUnicode.GetString(b, p + 33, nameLen); int semi = name.LastIndexOf(';'); if (semi > 0) name = name.Substring(0, semi);
                    if (name.IndexOfAny(new[] { '/', '\\', ':' }) >= 0 || name == "..") throw new InvalidDataException("The Updraft files could not be read.");
                    if (folder) Walk(from, bytes, dir + name + "/", all, depth + 1); else all.Add(new Item { Path = dir + name, At = from, Size = bytes });
                }
                p += len;
            }
        }

        public string Text(Item i) { var b = new byte[i.Size]; Read(i.At, b, b.Length); return Encoding.UTF8.GetString(b); }

        // What a start from this computer's own disk needs. The files for older BIOS computers are left out.
        public List<Item> DiskFiles() => Files().Where(f => !f.Path.StartsWith("boot/grub/i386-pc/") && f.Path != "boot/grub/eltorito.img" && f.Path != "sha256sum.txt").ToList();

        // Copies those files to a folder, then reads each one back to be sure.
        public void CopyTo(string folder, Action<long, long> progress, Func<bool> stop)
        {
            var files = DiskFiles(); long total = files.Sum(f => f.Size) * 2, done = 0; var b = new byte[4 << 20];
            foreach (var f in files)
            {
                string to = Path.Combine(folder, f.Path.Replace('/', Path.DirectorySeparatorChar)); Directory.CreateDirectory(Path.GetDirectoryName(to));
                byte[] want;
                if (f.Path == "boot/grub/grub.cfg")
                {   // Started from this disk, Updraft first copies itself into memory, so the installer is free to use the whole disk.
                    var text = Encoding.UTF8.GetBytes(DiskMenu(Text(f))); File.WriteAllBytes(to, text); done += f.Size * 2;
                    if (!File.ReadAllBytes(to).SequenceEqual(text)) throw new IOException("A file did not copy correctly. Please try again.");
                    continue;
                }
                using (var sha = SHA256.Create())
                using (var w = new FileStream(to, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 20, FileOptions.WriteThrough))
                {
                    for (long at = 0; at < f.Size;)
                    {
                        if (stop()) throw new OperationCanceledException();
                        int n = Read(f.At + at, b, (int)Math.Min(b.Length, f.Size - at)); if (n == 0) throw new EndOfStreamException("The download is not complete. Please download Updraft Setup again.");
                        w.Write(b, 0, n); sha.TransformBlock(b, 0, n, null, 0); at += n; done += n; progress(done, total);
                    }
                    sha.TransformFinalBlock(b, 0, 0); want = sha.Hash;
                }
                using (var sha = SHA256.Create())
                using (var r = new FileStream(to, FileMode.Open, FileAccess.Read))
                {
                    int n; while ((n = r.Read(b, 0, b.Length)) > 0) { if (stop()) throw new OperationCanceledException(); sha.TransformBlock(b, 0, n, null, 0); done += n; progress(done, total); }
                    sha.TransformFinalBlock(b, 0, 0);
                    if (!sha.Hash.SequenceEqual(want)) throw new IOException("A file did not copy correctly. Please try again.");
                }
            }
        }

        public static string DiskMenu(string cfg) => cfg.Replace("set args=\"boot=live ", "set args=\"boot=live toram ").Replace("set timeout=8", "set timeout=3");

        // Writes the ISO to a whole drive, then reads it back. The start of the drive goes last, so Windows does not open a half-made stick.
        public void WriteTo(Stream drive, Action<long, long> progress, Func<bool> stop)
        {
            const int block = 4 << 20; var b = new byte[block]; long total = Length * 2, done = 0;
            void put(long at)
            {
                int n = Read(at, b, block); if (n == 0) return;
                int full = (n + 4095) / 4096 * 4096; Array.Clear(b, n, full - n);
                drive.Position = at; drive.Write(b, 0, full); done += n; progress(done, total);
            }
            for (long at = block; at < Length; at += block) { if (stop()) throw new OperationCanceledException(); put(at); }
            put(0); drive.Flush();
            using (var sha = SHA256.Create())
            {
                for (long at = 0; at < Length; at += block)
                {
                    if (stop()) throw new OperationCanceledException();
                    int n = (int)Math.Min(block, Length - at), full = (n + 4095) / 4096 * 4096; drive.Position = at;
                    if (ReadFull(drive, b, 0, full) < n) throw new IOException("The stick could not be read back. Try another one.");
                    sha.TransformBlock(b, 0, n, null, 0); done += n; progress(done, total);
                }
                sha.TransformFinalBlock(b, 0, 0);
                if (!sha.Hash.SequenceEqual(Hash)) throw new IOException("The stick did not store the files correctly. Try another one.");
            }
        }

        public void Dispose() => file.Dispose();
    }
}
