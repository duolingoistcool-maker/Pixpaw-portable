// The hands and eyes of Pixpaw on Windows: a small program without a window.
// It is only started for a task that the user has allowed. It reads the names
// and places of buttons and texts in the window in front (the interface that
// screen readers use), and it presses them. It takes no pictures.
// One request per line on stdin, one answer per line on stdout, both JSON.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Automation;

[assembly: AssemblyTitle("Pixpaw Hands")]
[assembly: AssemblyProduct("Pixpaw")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Hands {
  [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] struct MOUSE { public int dx, dy; public uint data, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct KEYB { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct UNION { [FieldOffset(0)] public MOUSE m; [FieldOffset(0)] public KEYB k; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public UNION u; }
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int n);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);
  [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] i, int size);

  static uint owner; // the process id of Pixpaw, whose own windows are left out
  static List<AutomationElement> seen = new List<AutomationElement>();
  static IntPtr target = IntPtr.Zero;

  static string Title(IntPtr h) { var s = new StringBuilder(300); GetWindowText(h, s, 300); return s.ToString(); }
  static string Class(IntPtr h) { var s = new StringBuilder(200); GetClassName(h, s, 200); return s.ToString(); }
  static uint Pid(IntPtr h) { uint p; GetWindowThreadProcessId(h, out p); return p; }
  static string ProcessName(uint pid) { try { return Process.GetProcessById((int)pid).ProcessName; } catch (Exception) { return ""; } }
  static bool Real(IntPtr h) {
    if (!IsWindowVisible(h) || Pid(h) == owner || Title(h).Length == 0) return false;
    string c = Class(h); if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd") return false;
    int cloaked; if (DwmGetWindowAttribute(h, 14, out cloaked, 4) == 0 && cloaked != 0) return false;
    return true;
  }
  static List<IntPtr> Windows() { var l = new List<IntPtr>(); EnumWindows(delegate(IntPtr h, IntPtr x) { if (Real(h)) l.Add(h); return true; }, IntPtr.Zero); return l; }
  // The window in front that does not belong to Pixpaw.
  static IntPtr Front() { IntPtr f = GetForegroundWindow(); if (f != IntPtr.Zero && Real(f)) return f; return Windows().FirstOrDefault(h => !IsIconic(h)); }

  static readonly Dictionary<int, string> Roles = new Dictionary<int, string> {
    { ControlType.Button.Id, "button" }, { ControlType.SplitButton.Id, "button" }, { ControlType.Hyperlink.Id, "link" }, { ControlType.Edit.Id, "field" }, { ControlType.ComboBox.Id, "list" }, { ControlType.CheckBox.Id, "checkbox" },
    { ControlType.RadioButton.Id, "option" }, { ControlType.MenuItem.Id, "menu" }, { ControlType.TabItem.Id, "tab" }, { ControlType.ListItem.Id, "item" }, { ControlType.TreeItem.Id, "item" }, { ControlType.DataItem.Id, "item" }, { ControlType.Slider.Id, "slider" }, { ControlType.Text.Id, "text" }, { ControlType.Document.Id, "document" }, { ControlType.Image.Id, "image" }
  };
  static string Cut(string s, int n) { if (s == null) return ""; s = System.Text.RegularExpressions.Regex.Replace(s, "\\s+", " ").Trim(); return s.Length > n ? s.Substring(0, n) : s; }

  static object Look() {
    IntPtr h = Front(); target = h; seen = new List<AutomationElement>();
    if (h == IntPtr.Zero) return new { window = (object)null, elements = new object[0] };
    RECT w; GetWindowRect(h, out w);
    var list = new List<object>();
    var cache = new CacheRequest { TreeScope = TreeScope.Element, AutomationElementMode = AutomationElementMode.Full };
    foreach (var p in new[] { AutomationElement.NameProperty, AutomationElement.ControlTypeProperty, AutomationElement.BoundingRectangleProperty, AutomationElement.IsPasswordProperty, AutomationElement.IsEnabledProperty, AutomationElement.IsOffscreenProperty, AutomationElement.HelpTextProperty, AutomationElement.AutomationIdProperty, AutomationElement.IsKeyboardFocusableProperty, AutomationElement.HasKeyboardFocusProperty, ValuePattern.ValueProperty, ValuePattern.IsReadOnlyProperty, AutomationElement.ClassNameProperty, TogglePattern.ToggleStateProperty, SelectionItemPattern.IsSelectedProperty, AutomationElement.IsInvokePatternAvailableProperty }) cache.Add(p);
    var root = AutomationElement.FromHandle(h);
    var types = Roles.Keys.Select(id => (Condition)new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.LookupById(id))).ToArray();
    var cond = new AndCondition(new PropertyCondition(AutomationElement.IsOffscreenProperty, false), new OrCondition(types));
    AutomationElementCollection all;
    using (cache.Activate()) all = root.FindAll(TreeScope.Descendants, cond);
    foreach (AutomationElement e in all) {
      if (seen.Count >= 600) break;
      try {
        var c = e.Cached; var r = c.BoundingRectangle;
        if (r.IsEmpty || r.Width < 3 || r.Height < 3 || r.Right <= w.L || r.Left >= w.R || r.Bottom <= w.T || r.Top >= w.B) continue;
        string role = Roles[c.ControlType.Id]; string name = Cut(c.Name, 140); if (name == "") name = Cut(c.HelpText, 100); if (name == "" && role != "text" && role != "image" && role != "document") name = Cut(c.AutomationId, 60);
        bool invoke = true.Equals(e.GetCachedPropertyValue(AutomationElement.IsInvokePatternAvailableProperty));
        if (role == "image" && !invoke) continue;
        // The page of an editor such as Notepad is a place to write, a web page is not.
        if (role == "document" && (c.ClassName.StartsWith("RichEdit") || c.ClassName == "Edit" || c.ClassName == "Scintilla" || (c.IsKeyboardFocusable && false.Equals(e.GetCachedPropertyValue(ValuePattern.IsReadOnlyProperty, true))))) role = "field";
        // A search box with suggestions is a list you can write in.
        if (role == "list" && c.IsKeyboardFocusable && false.Equals(e.GetCachedPropertyValue(ValuePattern.IsReadOnlyProperty, true)) && c.ClassName != "ComboBox") role = "field";
        if (name == "" && role != "field") continue;
        string value = ""; if (!c.IsPassword && (role == "field" || role == "list" || role == "slider")) value = Cut(e.GetCachedPropertyValue(ValuePattern.ValueProperty) as string, 200);
        object t = e.GetCachedPropertyValue(TogglePattern.ToggleStateProperty, true), s = e.GetCachedPropertyValue(SelectionItemPattern.IsSelectedProperty, true);
        bool on = (t is ToggleState && (ToggleState)t == ToggleState.On) || true.Equals(s);
        list.Add(new { n = seen.Count, role = role, name = name, value = value, on = on, off = !c.IsEnabled, password = c.IsPassword, focus = c.HasKeyboardFocus, id = Cut(c.AutomationId, 60), x = (int)r.X, y = (int)r.Y, w = (int)r.Width, h = (int)r.Height });
        seen.Add(e);
      } catch (ElementNotAvailableException) { }
    }
    return new { window = new { title = Title(h), app = ProcessName(Pid(h)), handle = h.ToInt64(), x = w.L, y = w.T, w = w.R - w.L, h = w.B - w.T }, elements = list };
  }

  static AutomationElement Get(IDictionary<string, object> q) { int n = Convert.ToInt32(q["n"]); if (n < 0 || n >= seen.Count) throw new Exception("gone"); return seen[n]; }
  // The window may have changed since the last look. Then nothing is pressed.
  // A menu or a hint of the same program, or Pixpaw itself, may be in front.
  static void SameWindow() {
    if (!Real(target) || IsIconic(target)) throw new Exception("window changed");
    IntPtr f = GetForegroundWindow(); if (f == target || f == IntPtr.Zero) return;
    uint p = Pid(f); if (p == owner || p == Pid(target) || !Real(f)) return;
    throw new Exception("window changed");
  }
  // Real key presses and clicks go to the window in front, so it has to be the right one.
  static void Activate() {
    if (GetForegroundWindow() == target) return;
    Send(Key(18, 0, 0), Key(18, 0, 2)); SetForegroundWindow(target); Thread.Sleep(180);
    if (GetForegroundWindow() != target) throw new Exception("window changed");
  }
  static void Send(params INPUT[] i) { if (SendInput((uint)i.Length, i, Marshal.SizeOf(typeof(INPUT))) != i.Length) throw new Exception("blocked"); }
  static INPUT Mouse(uint flags, uint data) { var i = new INPUT { type = 0 }; i.u.m.flags = flags; i.u.m.data = data; return i; }
  static INPUT Key(ushort vk, ushort scan, uint flags) { var i = new INPUT { type = 1 }; i.u.k.vk = vk; i.u.k.scan = scan; i.u.k.flags = flags; return i; }

  static void ClickAt(int x, int y, int times) {
    Activate(); POINT before; GetCursorPos(out before);
    SetCursorPos(x, y); Thread.Sleep(40);
    for (int i = 0; i < times; i++) { Send(Mouse(2, 0), Mouse(4, 0)); Thread.Sleep(60); }
    SetCursorPos(before.X, before.Y); // the user's own pointer goes back to where it was
  }
  static string Press(AutomationElement e) {
    if (!e.Current.IsEnabled) throw new Exception("disabled");
    object p;
    // Pressing through the program itself does not touch the user's mouse at all.
    if (e.TryGetCurrentPattern(InvokePattern.Pattern, out p)) { var press = (InvokePattern)p; var t = new Thread(delegate() { try { press.Invoke(); } catch (Exception) { } }); t.IsBackground = true; t.Start(); t.Join(1500); return "invoke"; }
    if (e.TryGetCurrentPattern(TogglePattern.Pattern, out p)) { ((TogglePattern)p).Toggle(); return "toggle"; }
    if (e.TryGetCurrentPattern(SelectionItemPattern.Pattern, out p)) { ((SelectionItemPattern)p).Select(); return "select"; }
    if (e.TryGetCurrentPattern(ExpandCollapsePattern.Pattern, out p)) { var x = (ExpandCollapsePattern)p; if (x.Current.ExpandCollapseState == ExpandCollapseState.Expanded) x.Collapse(); else x.Expand(); return "expand"; }
    var r = e.Current.BoundingRectangle; ClickAt((int)(r.X + r.Width / 2), (int)(r.Y + r.Height / 2), 1); return "click";
  }
  static void Text(string s) {
    foreach (char c in s) {
      if (c == '\n') { Send(Key(13, 0, 0), Key(13, 0, 2)); } else Send(Key(0, c, 4), Key(0, c, 6));
      Thread.Sleep(4);
    }
  }
  static readonly Dictionary<string, ushort> Names = new Dictionary<string, ushort> { { "enter", 13 }, { "tab", 9 }, { "escape", 27 }, { "space", 32 }, { "backspace", 8 }, { "delete", 46 }, { "up", 38 }, { "down", 40 }, { "left", 37 }, { "right", 39 }, { "home", 36 }, { "end", 35 }, { "pageup", 33 }, { "pagedown", 34 }, { "ctrl", 17 }, { "shift", 16 }, { "alt", 18 } };
  static void Keys(string combo) {
    var vks = combo.ToLowerInvariant().Split('+').Select(k => { ushort v; if (Names.TryGetValue(k, out v)) return v; if (k.Length == 1 && char.IsLetterOrDigit(k[0])) return (ushort)char.ToUpperInvariant(k[0]); throw new Exception("key"); }).ToList();
    Send(vks.Select(v => Key(v, 0, 0)).Concat(Enumerable.Reverse(vks).Select(v => Key(v, 0, 2))).ToArray());
  }
  static void Write(AutomationElement e, string text, bool enter) {
    if (e.Current.IsPassword) throw new Exception("password");
    Activate(); e.SetFocus(); Thread.Sleep(120);
    if (!e.Current.HasKeyboardFocus) { var r = e.Current.BoundingRectangle; ClickAt((int)(r.X + Math.Min(r.Width / 2, 60)), (int)(r.Y + r.Height / 2), 1); Thread.Sleep(150); }
    var f = AutomationElement.FocusedElement;
    if (f != null && f.Current.IsPassword) throw new Exception("password");
    Keys("ctrl+a"); Thread.Sleep(40);
    if (text.Length == 0) Keys("delete"); else Text(text);
    if (enter) { Thread.Sleep(80); Keys("enter"); }
  }

  static object Do(IDictionary<string, object> q) {
    switch ((string)q["do"]) {
      case "look": return Look();
      case "windows": return Windows().Select(h => new { handle = h.ToInt64(), title = Title(h), app = ProcessName(Pid(h)) }).ToArray();
      case "focus": { var h = new IntPtr(Convert.ToInt64(q["handle"])); if (!Real(h)) throw new Exception("gone"); if (IsIconic(h)) ShowWindow(h, 9); target = h; Send(Key(18, 0, 0), Key(18, 0, 2)); SetForegroundWindow(h); Thread.Sleep(200); return new { ok = GetForegroundWindow() == h }; }
      case "press": SameWindow(); return new { how = Press(Get(q)) };
      case "double": { SameWindow(); var r = Get(q).Current.BoundingRectangle; ClickAt((int)(r.X + r.Width / 2), (int)(r.Y + r.Height / 2), 2); return new { how = "double" }; }
      case "point": SameWindow(); ClickAt(Convert.ToInt32(q["x"]), Convert.ToInt32(q["y"]), 1); return new { how = "click" };
      case "write": SameWindow(); Write(Get(q), (string)q["text"], q.ContainsKey("enter") && true.Equals(q["enter"])); return new { ok = true };
      case "key": { SameWindow(); Activate(); var f = AutomationElement.FocusedElement; if (f != null && f.Current.IsPassword) throw new Exception("password"); Keys((string)q["keys"]); return new { ok = true }; }
      case "scroll": { SameWindow(); Activate(); RECT w; GetWindowRect(target, out w); POINT b; GetCursorPos(out b); SetCursorPos((w.L + w.R) / 2, (w.T + w.B) / 2); Thread.Sleep(30); Send(Mouse(0x800, unchecked((uint)(Convert.ToInt32(q["by"]) * 120)))); Thread.Sleep(60); SetCursorPos(b.X, b.Y); return new { ok = true }; }
      case "show": { object p; var e = Get(q); if (e.TryGetCurrentPattern(ScrollItemPattern.Pattern, out p)) ((ScrollItemPattern)p).ScrollIntoView(); return new { ok = true }; }
      default: throw new Exception("unknown");
    }
  }

  [MTAThread]
  static void Main(string[] args) {
    try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch (EntryPointNotFoundException) { }
    if (args.Length > 0) uint.TryParse(args[0], out owner);
    // Without a console window Console.In cannot be told to use UTF-8.
    var input = new System.IO.StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false)); var o = new System.IO.StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false)) { AutoFlush = true };
    var json = new JavaScriptSerializer { MaxJsonLength = 50000000 };
    string line;
    while ((line = input.ReadLine()) != null) {
      if (line.Length == 0) continue;
      object id = null;
      try { var q = json.Deserialize<Dictionary<string, object>>(line); id = q["id"]; o.WriteLine(json.Serialize(new { id = id, result = Do(q) })); }
      catch (Exception e) { o.WriteLine(json.Serialize(new { id = id, error = e is ElementNotAvailableException ? "gone" : e.Message })); }
    }
  }
}
