// The window. Two choices, then one button.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace Updraft
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new Setup());
        }
    }

    public sealed class Setup : Form
    {
        static readonly Color Teal = Color.FromArgb(11, 107, 104), Deep = Color.FromArgb(7, 56, 60), Ink = Color.FromArgb(20, 40, 43), Soft = Color.FromArgb(77, 98, 100), Paper = Color.FromArgb(255, 253, 249), Sunk = Color.FromArgb(238, 243, 239), Line = Color.FromArgb(211, 222, 218);
        readonly Panel side = new Buffered(), page = new Buffered();
        readonly float k; bool working, cancel; Computer computer; Payload payload;

        sealed class Buffered : Panel { public Buffered() { DoubleBuffered = true; ResizeRedraw = true; } }

        public Setup()
        {
            using (var g = CreateGraphics()) k = Math.Max(1, g.DpiX / 96f);
            Text = "Updraft Setup"; ClientSize = new Size(P(760), P(500)); FormBorderStyle = FormBorderStyle.FixedSingle; MaximizeBox = false; StartPosition = FormStartPosition.CenterScreen;
            BackColor = Paper; ForeColor = Ink; Font = F(10.5f); AutoScaleMode = AutoScaleMode.None;
            try { Icon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location); } catch { }
            side.SetBounds(0, 0, P(230), P(500)); side.Paint += PaintSide; page.SetBounds(P(230), 0, P(530), P(500)); page.BackColor = Paper; Controls.Add(side); Controls.Add(page);
            FormClosing += (s, e) => { if (working) { e.Cancel = true; if (!cancel && Yes("Stop now?", "Stop")) cancel = true; } };
            Choose();
        }

        int P(float v) => (int)Math.Round(v * k);
        Font F(float size, bool bold = false) => new Font("Segoe UI", size, bold ? FontStyle.Bold : FontStyle.Regular);
        bool Yes(string text, string title) => MessageBox.Show(this, text, title, MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) == DialogResult.Yes;

        void PaintSide(object s, PaintEventArgs e)
        {
            var g = e.Graphics; g.SmoothingMode = SmoothingMode.AntiAlias; float w = side.Width, h = side.Height;
            using (var b = new LinearGradientBrush(new RectangleF(0, 0, w, h), Color.FromArgb(10, 74, 77), Color.FromArgb(6, 47, 52), 60)) g.FillRectangle(b, 0, 0, w, h);
            for (int i = 0; i < 5; i++)   // folds of cloth, as on the Updraft desktop
            {
                float y = h * (.46f + i * .13f);
                using (var p = new GraphicsPath())
                {
                    p.AddBezier(-10, y + h * .10f, w * .4f, y + h * .12f, w * .7f, y, w + 10, y - h * .20f); p.AddLine(w + 10, h + 10, -10, h + 10); p.CloseFigure();
                    using (var b = new LinearGradientBrush(new RectangleF(-10, y - h * .25f, w + 20, h), Color.FromArgb(120 - i * 12, 95, 184, 173), Color.FromArgb(90, 7, 56, 60), 75)) g.FillPath(b, p);
                }
                using (var pen = new Pen(Color.FromArgb(70, 217, 242, 234), k)) g.DrawBezier(pen, -10, y + h * .10f, w * .4f, y + h * .12f, w * .7f, y, w + 10, y - h * .20f);
            }
            g.TranslateTransform(P(28), P(34)); g.ScaleTransform(k * 1.05f, k * 1.05f);
            using (var p = new GraphicsPath())
            {
                p.AddLine(7, 13, 17, 13); p.AddLine(17, 13, 17, 26.5f); p.AddArc(17, 19.5f, 14, 14, 180, -180); p.AddLine(31, 26.5f, 31, 14); p.AddLine(31, 14, 41, 4); p.AddLine(41, 4, 41, 26.5f); p.AddArc(7, 9.5f, 34, 34, 0, 180); p.CloseFigure();
                g.FillPath(Brushes.White, p);
            }
            g.ResetTransform(); g.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;
            using (var f = F(21, true)) g.DrawString("Updraft", f, Brushes.White, P(27), P(88));
        }

        /* ---- building blocks ---- */
        void Clear() { foreach (Control c in new List<Control>(Array.ConvertAll(ToArray(page.Controls), x => x))) { page.Controls.Remove(c); c.Dispose(); } }
        static Control[] ToArray(Control.ControlCollection c) { var a = new Control[c.Count]; c.CopyTo(a, 0); return a; }
        Label Say(string text, int y, int height, float size = 10.5f, bool bold = false, Color? colour = null)
        { var l = new Label { Text = text, Font = F(size, bold), ForeColor = colour ?? Ink, UseMnemonic = false }; l.SetBounds(P(34), P(y), P(462), P(height)); page.Controls.Add(l); return l; }
        Button Push(string text, int x, int y, int w, bool main, Action run)
        {
            var b = new Button { Text = text, FlatStyle = FlatStyle.Flat, BackColor = main ? Teal : Sunk, ForeColor = main ? Color.White : Ink, Font = F(10.5f, true), Cursor = Cursors.Hand, UseMnemonic = false };
            b.FlatAppearance.BorderSize = 0; b.SetBounds(P(x), P(y), P(w), P(42)); b.Click += (s, e) => run(); b.EnabledChanged += (s, e) => { if (main) b.BackColor = b.Enabled ? Teal : Color.FromArgb(185, 207, 203); }; page.Controls.Add(b); return b;
        }
        Button Card(string title, string text, int y, Action run)
        {
            var b = new Button { FlatStyle = FlatStyle.Flat, BackColor = Sunk, Cursor = Cursors.Hand, AccessibleName = title, AccessibleDescription = text, Tag = text }; b.FlatAppearance.BorderColor = Line; b.FlatAppearance.MouseOverBackColor = Color.FromArgb(224, 234, 229);
            b.SetBounds(P(34), P(y), P(462), P(112)); b.Click += (s, e) => run();
            b.Paint += (s, e) =>
            {
                using (var f = F(13, true)) TextRenderer.DrawText(e.Graphics, title, f, new Rectangle(P(20), P(16), P(420), P(28)), b.Enabled ? Ink : Soft, TextFormatFlags.Left | TextFormatFlags.NoPrefix);
                using (var f = F(10)) TextRenderer.DrawText(e.Graphics, (string)b.Tag, f, new Rectangle(P(20), P(46), P(422), P(60)), Soft, TextFormatFlags.Left | TextFormatFlags.WordBreak | TextFormatFlags.NoPrefix);
            };
            page.Controls.Add(b); return b;
        }

        /* ---- pages ---- */
        async void Choose()
        {
            Clear(); Say("Put Updraft on a computer", 30, 40, 18, true);
            var here = Card("Install on this computer", "Checking this computer…", 92, Here); here.Enabled = false;
            Card("Make a USB stick", "For another computer, or a new one with nothing on it yet. You need a stick of 2 GB or more. Everything on the stick is erased.", 218, Usb);
            Say("Nothing changes until you press a button on the next page.", 346, 24, 9.5f, false, Soft);
            if (Win.Prepared) Push("Remove the installer from this computer", 34, 430, 330, false, async () => { await Work("Removing the installer", (say, stop) => { Win.Undo(); }, () => Done("Removed", "The space is back with Windows, and this computer starts as before.", null)); });
            if (computer == null) computer = await Task.Run(() => Win.Check());
            if (here.IsDisposed) return;
            here.Tag = computer.Ready ? "No USB stick needed. This computer restarts into the Updraft installer, which asks before it erases anything." : computer.Why; here.Enabled = computer.Ready; here.Invalidate();
        }

        void Here()
        {
            Clear(); Say("Install on this computer", 30, 40, 18, true);
            Say("1.  Updraft Setup copies the installer to free space on this disk. Windows and your files stay as they are.", 84, 46);
            Say("2.  The computer restarts into the Updraft installer.", 134, 28);
            Say("3.  There you choose: replace Windows, or keep it and put Updraft beside it. Replacing Windows deletes everything on this disk, for good.", 166, 66);
            string note = (computer.Encrypted ? "This disk is encrypted with BitLocker. Have your recovery key at hand before you go on. " : "") + (computer.OnBattery ? "Plug in the charger first." : ""); Say(note, 236, 46, 10, true, Color.FromArgb(150, 61, 32));
            var ok = new CheckBox { Text = "I have copied everything I want to keep to another drive or online", Font = F(10.5f), Cursor = Cursors.Hand }; ok.SetBounds(P(36), P(290), P(462), P(30)); page.Controls.Add(ok);
            var go = Push("Install Updraft", 34, 340, 200, true, InstallHere); go.Enabled = false; ok.CheckedChanged += (s, e) => go.Enabled = ok.Checked;
            Push("Back", 246, 340, 100, false, Choose);
        }

        async void InstallHere() => await Work("Getting this computer ready", (say, stop) =>
        {
            say("Checking the download", 0); payload = payload ?? Payload.Open(Application.ExecutablePath); payload.Check(at => say(null, at * 25.0 / payload.Length), stop);
            say("Making room", 26); string root = Win.MakeRoom();
            try { say("Copying Updraft", 30); payload.CopyTo(root, (d, t) => say(null, 30 + d * 66.0 / t), stop); say("Finishing", 97); Win.StartOnce(root); }
            catch { say("Putting things back", 98); try { Win.Undo(); } catch (Exception e) { Win.Log(e.ToString()); } throw; }
        }, () => Done("Ready to install", "Save and close anything you have open. When the computer restarts, the Updraft installer opens by itself.\n\nIf Windows opens again instead, start Updraft Setup and make a USB stick.", () => { try { Win.Restart(); } catch (Exception e) { MessageBox.Show(this, e.Message, Text); } }));

        async void Usb()
        {
            Clear(); Say("Make a USB stick", 30, 40, 18, true); Say("Plug in a USB stick of 2 GB or more, then choose it here.", 84, 28);
            var list = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Font = F(11) }; list.SetBounds(P(36), P(122), P(350), P(34)); page.Controls.Add(list);
            var none = Say("", 164, 60, 10, false, Soft);
            var make = Push("Make the stick", 34, 340, 200, true, () => { if (list.SelectedItem is Stick s && Yes($"Everything on this stick will be deleted:\n\n{s}\n\nGo on?", "Erase the stick")) MakeStick(s); }); make.Enabled = false;
            Push("Back", 246, 340, 100, false, Choose);
            async Task fill()
            {
                make.Enabled = false; none.Text = "Looking for sticks…"; List<Stick> all; try { all = await Task.Run(() => Win.Sticks()); } catch (Exception e) { Win.Log(e.ToString()); all = new List<Stick>(); }
                if (list.IsDisposed) return; list.Items.Clear(); foreach (var s in all) list.Items.Add(s);
                if (all.Count > 0) list.SelectedIndex = 0; make.Enabled = all.Count > 0;
                none.Text = all.Count > 0 ? "Everything on the stick is erased. This computer's own disk is never listed." : "No USB stick found. Plug one in and press Look again. Drives larger than 256 GB are left out on purpose.";
            }
            Push("Look again", 396, 118, 100, false, async () => await fill());
            await fill();
        }

        async void MakeStick(Stick s) => await Work("Making the USB stick", (say, stop) =>
        {
            say("Checking the download", 0); payload = payload ?? Payload.Open(Application.ExecutablePath); payload.Check(at => say(null, at * 10.0 / payload.Length), stop);
            say("Copying to the stick, then checking it", 11); using (var d = Win.OpenStick(s)) payload.WriteTo(d, (a, t) => say(null, 11 + a * 88.0 / t), stop);
            Win.DoneWith(s);
        }, () => Done("The stick is ready", "If Windows offers to format it, choose Cancel.\n\n1.  Plug it into the computer that should get Updraft.\n2.  Switch that computer on and keep tapping F12. On some computers it is F9, F10, F11 or Esc.\n3.  Choose the USB stick. The installer opens by itself.", null));

        async Task Work(string title, Action<Action<string, double>, Func<bool>> job, Action after)
        {
            Clear(); Say(title, 30, 40, 18, true); var what = Say("", 96, 28); var bar = new ProgressBar { Maximum = 1000 }; bar.SetBounds(P(36), P(132), P(458), P(14)); page.Controls.Add(bar);
            Say("Leave this window open and keep the computer switched on.", 160, 28, 10, false, Soft); var no = Push("Stop", 34, 340, 100, false, () => { cancel = true; });
            working = true; cancel = false; Win.StayAwake(true); int shown = -1; Exception bad = null;
            void say(string t, double percent) { int v = Math.Max(0, Math.Min(1000, (int)(percent * 10))); if (t == null && v == shown) return; shown = v; BeginInvoke((Action)(() => { if (bar.IsDisposed) return; if (t != null) what.Text = t; bar.Value = v; })); }
            try { await Task.Run(() => job(say, () => cancel)); } catch (Exception e) { bad = e; Win.Log(e.ToString()); }
            working = false; Win.StayAwake(false);
            if (bad == null) after(); else if (bad is OperationCanceledException) Choose(); else Failed(bad.Message);
        }

        void Done(string title, string text, Action restart)
        {
            Clear(); Say(title, 30, 40, 18, true); Say(text, 88, 230);
            if (restart != null) { Push("Restart now", 34, 340, 180, true, restart); Push("Later", 226, 340, 100, false, Close); } else Push("Close", 34, 340, 140, true, Close);
        }
        void Failed(string text) { Clear(); Say("That did not work", 30, 40, 18, true); Say(text, 88, 180); Say("Nothing on this computer was erased.", 280, 28, 10, false, Soft); Push("Start again", 34, 340, 160, true, Choose); Push("Close", 206, 340, 100, false, Close); }
    }
}
