// Everything that changes the computer goes through here, using the disk tools that come with Windows.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Win32.SafeHandles;

namespace Updraft
{
    public sealed class Problem : Exception { public Problem(string text) : base(text) { } }

    public sealed class Stick
    {
        public int Number; public long Size; public string Id, Serial, Name, Letters;
        public override string ToString() => $"{Name.Trim()}, {Size / 1e9:0} GB{(Letters == "" ? "" : $"  ({Letters})")}";
    }

    public sealed class Computer { public bool Ready; public string Why = ""; public bool Encrypted, OnBattery; }

    public static class Win
    {
        static readonly string Sys = Environment.GetFolderPath(Environment.SpecialFolder.System);
        static readonly string StateFile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), "Updraft Setup", "state.txt");
        public const long Need = 1900L << 20;   // room for the installer files on this computer

        public static string Run(string program, string args, bool mustWork = true)
        {
            var p = Process.Start(new ProcessStartInfo(Path.Combine(Sys, program), args) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true, StandardOutputEncoding = Encoding.UTF8 });
            var err = p.StandardError.ReadToEndAsync(); string text = p.StandardOutput.ReadToEnd(); p.WaitForExit();
            Log($"{program} {(args.Length > 200 ? "(script)" : args)} -> {p.ExitCode}\n{text}{err.Result}");
            if (mustWork && p.ExitCode != 0) throw new Problem((err.Result + text).Trim());
            return text;
        }

        public static string Shell(string script)
        {
            string full = "$ErrorActionPreference='Stop';$ProgressPreference='SilentlyContinue';[Console]::OutputEncoding=[Text.Encoding]::UTF8;try{" + script + "}catch{[Console]::Error.WriteLine($_.Exception.Message);exit 1}";
            return Run(@"WindowsPowerShell\v1.0\powershell.exe", "-NoProfile -NonInteractive -ExecutionPolicy Bypass -EncodedCommand " + Convert.ToBase64String(Encoding.Unicode.GetBytes(full)));
        }

        static Dictionary<string, string> Pairs(string text) => text.Split('\n').Select(l => l.TrimEnd('\r').Split(new[] { '\t' }, 2)).Where(a => a.Length == 2).GroupBy(a => a[0]).ToDictionary(g => g.Key, g => g.Last()[1]);
        static string Quote(string s) => "'" + (s ?? "").Replace("'", "''") + "'";
        public static void Log(string s) { try { File.AppendAllText(Path.Combine(Path.GetTempPath(), "Updraft Setup.log"), $"{DateTime.Now:HH:mm:ss} {s.TrimEnd()}\n"); } catch { } }

        /* ---- this computer ---- */
        public const string CheckScript = @"
$c=Get-Partition -DriveLetter $env:SystemDrive[0]; $d=$c|Get-Disk; $s=$c|Get-PartitionSupportedSize
$e=0; try{ if((Get-BitLockerVolume -MountPoint $env:SystemDrive).ProtectionStatus -eq 'On'){$e=1} }catch{}
""style`t$($d.PartitionStyle)""; ""size`t$($d.Size)""; ""room`t$($c.Size-$s.SizeMin)""; ""encrypted`t$e""";

        public static Computer Check()
        {
            var c = new Computer();
            try
            {
                if (!Environment.Is64BitOperatingSystem || Environment.GetEnvironmentVariable("PROCESSOR_ARCHITECTURE") != "AMD64") { c.Why = "Updraft needs a 64-bit Intel or AMD computer."; return c; }
                if (Environment.OSVersion.Version.Major < 10) { c.Why = "This needs Windows 10 or 11. Make a USB stick instead."; return c; }
                var m = new MemoryStatus { Length = 64 }; GlobalMemoryStatusEx(ref m);
                if (m.TotalPhys < 3500L << 20) { c.Why = "This way needs 4 GB of memory. Make a USB stick instead."; return c; }
                if (!GetFirmwareType(out uint kind) || kind != 2) { c.Why = "This computer starts the older way (BIOS). Make a USB stick instead."; return c; }
                var r = Pairs(Shell(CheckScript));
                c.Encrypted = r["encrypted"] == "1";
                c.OnBattery = System.Windows.Forms.SystemInformation.PowerStatus.PowerLineStatus == System.Windows.Forms.PowerLineStatus.Offline;
                if (r["style"] != "GPT") c.Why = "This computer's disk is set up the older way. Make a USB stick instead.";
                else if (long.Parse(r["size"]) < 16e9) c.Why = "This computer's disk is too small. Updraft needs 16 GB.";
                else if (long.Parse(r["room"]) < Need + (500L << 20)) c.Why = "Windows needs about 3 GB of free space on this disk first. Empty the Recycle Bin or delete large files, or make a USB stick instead.";
                else c.Ready = true;
            }
            catch (Exception e) { Log(e.ToString()); c.Why = "This computer could not be checked. Make a USB stick instead."; }
            return c;
        }

        // Makes a small partition out of free space. Windows and the files on it stay as they are. If anything fails, the space goes back.
        public static string RoomScript(long need) => @"
$need=[uint64]" + need + @"; $l=$env:SystemDrive[0]
$c=Get-Partition -DriveLetter $l; $s=$c|Get-PartitionSupportedSize; $old=$c.Size
if($old-$need -lt $s.SizeMin){throw 'NOROOM'}
$c|Resize-Partition -Size ($old-$need); $p=$null
try{
 $p=New-Partition -DiskNumber $c.DiskNumber -Size ($need-4MB) -GptType '{ebd0a0a2-b9e5-4433-87c0-68b6b72699c7}'
 $null=Format-Volume -Partition $p -FileSystem FAT32 -NewFileSystemLabel UPDRAFT -Confirm:$false
 $p|Add-PartitionAccessPath -AssignDriveLetter
 $q=Get-Partition -DiskNumber $p.DiskNumber -PartitionNumber $p.PartitionNumber
 if(""$($q.DriveLetter)"" -notmatch '^[A-Z]$'){throw 'No drive letter was free.'}
 ""letter`t$($q.DriveLetter)""; ""partition`t$($q.Guid)""; ""old`t$old""
}catch{ $m=$_.Exception.Message
 if($p){$p|Remove-Partition -Confirm:$false -ErrorAction SilentlyContinue}
 Get-Partition -DriveLetter $l|Resize-Partition -Size $old -ErrorAction SilentlyContinue; throw $m }";

        public static string MakeRoom()
        {
            if (File.Exists(StateFile)) Undo();
            Dictionary<string, string> r;
            try { r = Pairs(Shell(RoomScript(Need))); }
            catch (Problem e) { throw new Problem(e.Message.Contains("NOROOM") ? "Windows could not free enough space on this disk. Make a USB stick instead." : "Windows could not make room for the installer: " + e.Message); }
            Directory.CreateDirectory(Path.GetDirectoryName(StateFile));
            File.WriteAllText(StateFile, $"partition\t{r["partition"]}\nold\t{r["old"]}\n");
            return r["letter"] + @":\";
        }

        // Starts the installer the next time this computer starts, once only. After that it starts as before.
        public static void StartOnce(string root)
        {
            string made = Run("bcdedit.exe", "/copy {bootmgr} /d \"Updraft Setup\"");
            var id = Regex.Match(made, @"\{[0-9a-fA-F-]{36}\}"); if (!id.Success) throw new Problem("Windows could not add the start-up entry.");
            File.AppendAllText(StateFile, $"entry\t{id.Value}\n");
            Run("bcdedit.exe", $"/set {id.Value} device partition={root.Substring(0, 2)}");
            Run("bcdedit.exe", $"/set {id.Value} path \\EFI\\boot\\bootx64.efi");
            foreach (var x in new[] { "default", "resumeobject", "displayorder", "toolsdisplayorder", "timeout", "inherit", "locale" }) Run("bcdedit.exe", $"/deletevalue {id.Value} {x}", false);
            Run("bcdedit.exe", $"/set {{fwbootmgr}} displayorder {id.Value} /addlast");
            Run("bcdedit.exe", $"/set {{fwbootmgr}} bootsequence {id.Value}");
        }

        public static bool Prepared => File.Exists(StateFile);

        public static string UndoScript(string partition, string old) => @"
$l=$env:SystemDrive[0]; $c=Get-Partition -DriveLetter $l
$p=Get-Partition -DiskNumber $c.DiskNumber|?{$_.Guid -eq " + Quote(partition) + @" -and $_.PartitionNumber -ne $c.PartitionNumber}
if($p){$p|Remove-Partition -Confirm:$false}
$m=($c|Get-PartitionSupportedSize).SizeMax; $t=[Math]::Min([uint64]$m,[uint64]" + old + @")
if($t -gt $c.Size){$c|Resize-Partition -Size $t}";

        public static void Undo()
        {
            var s = Pairs(File.ReadAllText(StateFile));
            if (s.TryGetValue("entry", out var entry) && Regex.IsMatch(entry, @"^\{[0-9a-fA-F-]{36}\}$")) Run("bcdedit.exe", $"/delete {entry}", false);
            if (s.TryGetValue("partition", out var part) && Regex.IsMatch(part, @"^\{[0-9a-fA-F-]{36}\}$")) Shell(UndoScript(part, long.Parse(s["old"]).ToString()));
            File.Delete(StateFile);
        }

        public static void Restart() => Run("shutdown.exe", "/r /t 0");

        /* ---- USB sticks ---- */
        // Only USB sticks and memory cards up to 256 GB, never a disk that Windows runs from.
        public const string SticksScript = @"
Get-Disk|?{($_.BusType -eq 'USB' -or $_.BusType -eq 'SD') -and -not $_.IsBoot -and -not $_.IsSystem -and $_.Size -ge 1900MB -and $_.Size -le 257GB}|%{
 $l=@(Get-Partition -DiskNumber $_.Number -ErrorAction SilentlyContinue|Get-Volume -ErrorAction SilentlyContinue|?{$_.DriveLetter}|%{""$($_.DriveLetter): $($_.FileSystemLabel)"".Trim()}) -join ', '
 ""$($_.Number)`t$($_.Size)`t$($_.UniqueId)`t$($_.SerialNumber)`t$($_.FriendlyName)`t$l"" }";

        public static List<Stick> Sticks() => Shell(SticksScript).Split('\n').Select(l => l.TrimEnd('\r').Split('\t')).Where(a => a.Length == 6)
            .Select(a => new Stick { Number = int.Parse(a[0]), Size = long.Parse(a[1]), Id = a[2], Serial = a[3], Name = a[4], Letters = a[5] }).ToList();

        // Checks again that this is the stick the person chose, in case it was swapped, and then clears it.
        public static string ClearScript(Stick s) => @"
$d=Get-Disk -Number " + s.Number + @"
if($d.UniqueId -ne " + Quote(s.Id) + " -or \"$($d.SerialNumber)\" -ne " + Quote(s.Serial) + " -or $d.Size -ne " + s.Size + @" -or ($d.BusType -ne 'USB' -and $d.BusType -ne 'SD') -or $d.IsBoot -or $d.IsSystem){throw 'CHANGED'}
if($d.IsOffline){$d|Set-Disk -IsOffline $false}
if($d.IsReadOnly){$d|Set-Disk -IsReadOnly $false}
if($d.PartitionStyle -ne 'RAW'){$d|Clear-Disk -RemoveData -RemoveOEM -Confirm:$false}";

        public static FileStream OpenStick(Stick s)
        {
            try { Shell(ClearScript(s)); }
            catch (Problem e) { throw new Problem(e.Message.Contains("CHANGED") ? "The stick was changed or unplugged. Choose it again." : "Windows could not clear the stick: " + e.Message); }
            var h = CreateFile(@"\\.\PhysicalDrive" + s.Number, 0xC0000000, 3, IntPtr.Zero, 3, 0x80000000, IntPtr.Zero);
            if (h.IsInvalid) throw new Problem("Windows would not open the stick. Close any window that shows it, then try again.");
            return new FileStream(h, FileAccess.ReadWrite, 4096, false);
        }

        public static void DoneWith(Stick s) { try { Shell("Update-Disk -Number " + s.Number); } catch { } }

        public static void StayAwake(bool on) { try { SetThreadExecutionState(on ? 0x80000001 : 0x80000000); } catch { } }

        [StructLayout(LayoutKind.Sequential)] struct MemoryStatus { public uint Length, Load; public long TotalPhys, AvailPhys, TotalPage, AvailPage, TotalVirtual, AvailVirtual, AvailExtended; }
        [DllImport("kernel32.dll")] static extern bool GlobalMemoryStatusEx(ref MemoryStatus m);
        [DllImport("kernel32.dll")] static extern bool GetFirmwareType(out uint kind);
        [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint flags);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern SafeFileHandle CreateFile(string name, uint access, uint share, IntPtr security, uint how, uint flags, IntPtr template);
    }
}
