// The Windows uninstaller: a small program of its own, so it works even if
// Pixpaw does not start any more. Built by build/uninstaller.js with the C#
// compiler that is part of every Windows (C# 5).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("Pixpaw Uninstaller")]
[assembly: AssemblyProduct("Pixpaw")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Program {
  static readonly string Roaming = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
  static readonly string Local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
  static readonly string Home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
  static readonly string Pictures = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyPictures), "Pixpaw");
  static readonly string Data = Path.Combine(Roaming, "Pixpaw");
  static readonly List<string> Left = new List<string>();
  static List<KeyValuePair<string, string>> info = new List<KeyValuePair<string, string>>();
  static bool german;

  static string Say(string de, string en) { return german ? de : en; }
  static IEnumerable<string> Get(string key) { return info.Where(p => p.Key == key).Select(p => p.Value); }

  [STAThread]
  static int Main(string[] args) {
    // The program lies in the folder it has to delete, so a copy does the work.
    string me = Assembly.GetExecutingAssembly().Location;
    if (me.StartsWith(Data, StringComparison.OrdinalIgnoreCase)) {
      string copy = Path.Combine(Path.GetTempPath(), "Pixpaw-Uninstall-" + Process.GetCurrentProcess().Id + ".exe");
      File.Copy(me, copy, true);
      Process.Start(new ProcessStartInfo(copy, string.Join(" ", args)) { UseShellExecute = false, WorkingDirectory = Path.GetTempPath() });
      return 0;
    }
    try {
      foreach (string line in File.ReadAllLines(Path.Combine(Data, "install.txt"), Encoding.UTF8)) {
        int i = line.IndexOf('='); if (i > 0) info.Add(new KeyValuePair<string, string>(line.Substring(0, i), line.Substring(i + 1)));
      }
    } catch (IOException) { } catch (UnauthorizedAccessException) { }
    german = Get("lang").FirstOrDefault() == "de" || (!Get("lang").Any() && System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "de");
    Application.EnableVisualStyles();

    bool yes = args.Contains("--yes"), quiet = args.Contains("--quiet");
    bool ollama = args.Contains("--ollama"), pictures = args.Contains("--pictures");
    if (!yes && !Ask(out ollama, out pictures)) return 1;
    int wait = Array.IndexOf(args, "--wait"); int pid;
    if (wait >= 0 && wait + 1 < args.Length && int.TryParse(args[wait + 1], out pid)) { try { Process.GetProcessById(pid).WaitForExit(20000); } catch (ArgumentException) { } }
    if (quiet) { Remove(ollama, pictures); } else ShowProgress(ollama, pictures, args.Contains("--auto"));
    // Delete this copy as soon as it has ended.
    if (Path.GetFileName(me).StartsWith("Pixpaw-Uninstall-") && me.StartsWith(Path.GetTempPath(), StringComparison.OrdinalIgnoreCase))
      Process.Start(new ProcessStartInfo("cmd.exe", "/d /c ping -n 3 127.0.0.1 >nul & del /q \"" + me + "\"") { CreateNoWindow = true, UseShellExecute = false });
    return Left.Count;
  }

  // A window with a bar instead of just a busy mouse pointer.
  static Form window; static ProgressBar bar; static Label step; static Button close; static bool finished;
  static int barFrom = 0, barTo = 0;
  static void ShowProgress(bool ollama, bool pictures, bool auto) {
    window = new Form { Text = Say("Pixpaw löschen", "Remove Pixpaw"), ClientSize = new Size(460, 168), FormBorderStyle = FormBorderStyle.FixedDialog, MaximizeBox = false, MinimizeBox = false, StartPosition = FormStartPosition.CenterScreen, Font = new Font("Segoe UI", 10), BackColor = Color.White, TopMost = true };
    var head = new Label { Text = Say("Pixpaw wird gelöscht …", "Removing Pixpaw …"), Font = new Font("Segoe UI", 14, FontStyle.Bold), Location = new Point(20, 16), Size = new Size(420, 30) };
    bar = new ProgressBar { Location = new Point(22, 58), Size = new Size(416, 22), Maximum = 1000, Style = ProgressBarStyle.Continuous };
    step = new Label { Location = new Point(20, 88), Size = new Size(420, 24), ForeColor = Color.DimGray, AutoEllipsis = true };
    close = new Button { Text = "OK", Location = new Point(338, 122), Size = new Size(100, 32), FlatStyle = FlatStyle.Flat, Visible = false };
    close.Click += delegate { window.Close(); };
    window.Controls.AddRange(new Control[] { head, bar, step, close });
    // Closing it half way would leave a mess behind.
    window.FormClosing += delegate(object o, FormClosingEventArgs e) { if (!finished) e.Cancel = true; };
    window.Shown += delegate {
      window.Activate(); window.TopMost = false;
      var work = new Thread(delegate() {
        Remove(ollama, pictures); if (auto) Thread.Sleep(1500);
        window.Invoke((MethodInvoker)delegate {
          finished = true; bar.Value = bar.Maximum;
          if (auto) { window.Close(); return; }
          head.Text = Left.Count == 0 ? Say("Pixpaw ist vollständig gelöscht.", "Pixpaw is completely removed.") : Say("Pixpaw ist gelöscht, bis auf:", "Pixpaw is removed, except for:");
          if (Left.Count == 0) step.Text = ""; else { int more = 22 * Left.Count; step.Height += more; step.AutoEllipsis = false; window.Height += more; close.Top += more; step.Text = string.Join("\n", Left) + "\n" + Say("Das kannst du selbst löschen.", "You can delete this yourself."); }
          close.Visible = true; close.Focus();
        });
      });
      work.IsBackground = true; work.Start();
    };
    Application.Run(window);
  }
  // The next part of the work: what it is, and how far the bar goes meanwhile.
  static void Step(string de, string en, int until) { barFrom = barTo; barTo = until; Report(0, Say(de, en)); }
  static void Report(double part, string text) {
    if (window == null || window.IsDisposed) return;
    window.BeginInvoke((MethodInvoker)delegate { int v = Math.Min(1000, (int)(10 * (barFrom + (barTo - barFrom) * part))); if (v > bar.Value) bar.Value = v; if (text != null) step.Text = text; });
  }

  static bool Ask(out bool ollama, out bool pictures) {
    var f = new Form { Text = Say("Pixpaw löschen", "Remove Pixpaw"), ClientSize = new Size(500, 296), FormBorderStyle = FormBorderStyle.FixedDialog, MaximizeBox = false, MinimizeBox = false, StartPosition = FormStartPosition.CenterScreen, Font = new Font("Segoe UI", 10), BackColor = Color.White };
    bool ours = Get("ollama").FirstOrDefault() == "ours";
    var head = new Label { Text = Say("Pixpaw vollständig löschen?", "Remove Pixpaw completely?"), Font = new Font("Segoe UI", 15, FontStyle.Bold), Location = new Point(22, 18), AutoSize = true };
    var text = new Label { Text = Say("Gelöscht werden die App, Stimmen, Spracherkennung, Einstellungen, Chats, Notizen, alles Gemerkte und die von Pixpaw geladenen KI-Modelle. Das lässt sich nicht rückgängig machen.", "This deletes the app, voices, speech recognition, settings, chats, notes, everything it remembers and the AI models Pixpaw downloaded. This cannot be undone."), Location = new Point(24, 58), Size = new Size(452, 66) };
    var a = new CheckBox { Text = Say("Auch Ollama selbst und alle seine Modelle löschen", "Also remove Ollama itself and all its models"), Checked = ours, Location = new Point(26, 132), Size = new Size(450, 24) };
    var hint = new Label { Text = ours ? Say("Ollama wurde von Pixpaw installiert.", "Ollama was installed by Pixpaw.") : Say("Nur ankreuzen, wenn du Ollama sonst nicht benutzt.", "Only tick this if you do not use Ollama for anything else."), ForeColor = Color.DimGray, Location = new Point(44, 156), Size = new Size(430, 22) };
    var b = new CheckBox { Text = Say("Auch alte Screenshots im Ordner „Bilder\\Pixpaw“ löschen", "Also delete old screenshots in Pictures\\Pixpaw"), Checked = true, Location = new Point(26, 186), Size = new Size(450, 24), Visible = Directory.Exists(Pictures) };
    var ok = new Button { Text = Say("Alles löschen", "Delete everything"), DialogResult = DialogResult.OK, Location = new Point(338, 240), Size = new Size(138, 36), BackColor = Color.FromArgb(199, 58, 79), ForeColor = Color.White, FlatStyle = FlatStyle.Flat };
    var no = new Button { Text = Say("Abbrechen", "Cancel"), DialogResult = DialogResult.Cancel, Location = new Point(214, 240), Size = new Size(116, 36), FlatStyle = FlatStyle.Flat };
    f.Controls.AddRange(new Control[] { head, text, a, hint, b, no, ok }); f.CancelButton = no; f.ActiveControl = no;
    bool go = f.ShowDialog() == DialogResult.OK; ollama = a.Checked; pictures = b.Checked; return go;
  }

  static void Remove(bool ollama, bool pictures) {
    Step("Pixpaw wird beendet", "Closing Pixpaw", 5);
    Kill("Pixpaw"); Kill("Pixpaw Hands");
    string dir = Path.Combine(Local, "Programs", "Ollama"); string exe = Path.Combine(dir, "ollama.exe");
    if (!ollama) { Step("KI-Modelle werden gelöscht", "Deleting the AI models", 35); foreach (string model in Get("model")) DeleteModel(exe, model); }
    KillIn(Data); // Piper and Whisper
    try { using (var run = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run", true)) { if (run != null) foreach (string name in run.GetValueNames()) if (Convert.ToString(run.GetValue(name)).IndexOf("Pixpaw", StringComparison.OrdinalIgnoreCase) >= 0) run.DeleteValue(name, false); } } catch (UnauthorizedAccessException) { }

    Step("Die App wird gelöscht", "Deleting the app", ollama ? 30 : 60);
    // The installed version has its own uninstaller, the portable one is a single file.
    string installed = Path.Combine(Local, "Programs", "pixpaw"); string un = Path.Combine(installed, "Uninstall Pixpaw.exe");
    if (File.Exists(un)) { Run(un, "/S _?=" + installed, 60000); DeleteDir(installed); }
    // Or in a folder the user has chosen. Only its own uninstaller works there, nothing else is touched.
    foreach (string p in Get("exe")) if (IsPixpawExe(p)) {
      string home = Path.GetDirectoryName(p); string own = Path.Combine(home, "Uninstall Pixpaw.exe");
      if (File.Exists(own) && File.Exists(Path.Combine(home, "resources", "app.asar"))) {
        Run(own, "/S _?=" + home, 60000); DeleteFile(own);
        try { if (!Directory.EnumerateFileSystemEntries(home).Any()) Directory.Delete(home); } catch (Exception) { }
      }
    }
    foreach (string p in Get("exe")) if (IsPixpawExe(p) && File.Exists(p)) DeleteFile(p);
    foreach (string d in Directory.GetDirectories(Local, "pixpaw*")) { string n = Path.GetFileName(d).ToLowerInvariant(); if (n == "pixpaw" || n == "pixpaw-updater") DeleteDir(d); }

    if (ollama) {
      Step("Ollama wird entfernt", "Removing Ollama", 60);
      Kill("ollama app"); Kill("ollama"); Kill("llama-server");
      string off = Path.Combine(dir, "unins000.exe");
      if (File.Exists(off)) Run(off, "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART", 180000);
      Kill("ollama app"); Kill("ollama");
      DeleteDir(dir); DeleteDir(Path.Combine(Local, "Ollama")); Step("KI-Modelle werden gelöscht", "Deleting the AI models", 78); DeleteDir(Path.Combine(Home, ".ollama"));
    }
    Step("Stimmen, Chats und Einstellungen werden gelöscht", "Deleting voices, chats and settings", 100);
    if (pictures) DeleteDir(Pictures);
    DeleteDir(Data);
  }

  // Only ever a file that is called like Pixpaw's own programs.
  static bool IsPixpawExe(string p) { string n = Path.GetFileName(p); return Path.IsPathRooted(p) && n.StartsWith("Pixpaw", StringComparison.OrdinalIgnoreCase) && n.EndsWith(".exe", StringComparison.OrdinalIgnoreCase); }

  static void DeleteModel(string exe, string model) {
    if (!File.Exists(exe) || model.Any(c => !(char.IsLetterOrDigit(c) || "._:/-".IndexOf(c) >= 0))) return;
    Process server = null;
    try { using (var w = new WebClient()) w.DownloadString("http://127.0.0.1:11434/api/version"); } catch (WebException) {
      server = Process.Start(new ProcessStartInfo(exe, "serve") { CreateNoWindow = true, UseShellExecute = false }); Thread.Sleep(5000);
    }
    Run(exe, "rm " + model, 60000);
    if (server != null) try { server.Kill(); } catch (InvalidOperationException) { }
  }
  static void Run(string exe, string args, int ms) { try { using (var p = Process.Start(new ProcessStartInfo(exe, args) { CreateNoWindow = true, UseShellExecute = false })) p.WaitForExit(ms); } catch (System.ComponentModel.Win32Exception) { } }
  static void Kill(string name) { foreach (var p in Process.GetProcessesByName(name)) try { p.Kill(); p.WaitForExit(5000); } catch (Exception) { } }
  static void KillIn(string dir) { foreach (string n in new[] { "piper", "whisper-server" }) foreach (var p in Process.GetProcessesByName(n)) try { if (p.MainModule.FileName.StartsWith(dir, StringComparison.OrdinalIgnoreCase)) { p.Kill(); p.WaitForExit(5000); } } catch (Exception) { } }
  static void DeleteFile(string f) { for (int i = 0; i < 20; i++) { try { File.SetAttributes(f, FileAttributes.Normal); File.Delete(f); return; } catch (Exception) { Thread.Sleep(500); } } if (File.Exists(f)) Left.Add(f); }
  static void DeleteDir(string d) {
    for (int i = 0; i < 20 && Directory.Exists(d); i++) {
      try {
        string[] files = Directory.GetFiles(d, "*", SearchOption.AllDirectories);
        for (int n = 0; n < files.Length; n++) { File.SetAttributes(files[n], FileAttributes.Normal); File.Delete(files[n]); if (n % 8 == 0) Report((double)n / files.Length, null); }
        Directory.Delete(d, true);
      } catch (Exception) { Thread.Sleep(500); }
    }
    if (Directory.Exists(d)) Left.Add(d);
  }
}
