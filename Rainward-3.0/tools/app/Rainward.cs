// Rainward as a Windows program: one window with the game in it. Windows' own
// WebView2 runtime draws the page, and the page comes from the "game" folder
// beside this program. Nothing is loaded from the internet.
//
//   Rainward.exe [--data <folder>]     another place for the saves (tests)
//
// Built by tools/app/build.mjs with the C# 5 compiler that is part of Windows.
using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

[assembly: AssemblyTitle("Rainward")]
[assembly: AssemblyProduct("Rainward")]
[assembly: AssemblyDescription("Rainward 3.0 · Helm’s Deep")]
[assembly: AssemblyVersion("3.0.0.0")]
[assembly: AssemblyFileVersion("3.0.0.0")]

static class Program {
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int RegisterWindowMessage(string name);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window, int message, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int process);

  public static readonly string Here = AppDomain.CurrentDomain.BaseDirectory;
  public static string Data;
  public static int ShowMessage;
  public static EventWaitHandle Shown;

  public static void Say(string text) {
    MessageBox.Show(text, "Rainward", MessageBoxButtons.OK, MessageBoxIcon.Information);
  }

  [STAThread]
  static int Main(string[] args) {
    Application.EnableVisualStyles();
    Application.SetCompatibleTextRenderingDefault(false);
    Data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Rainward");
    for (int i = 0; i + 1 < args.Length; i++) if (args[i] == "--data") Data = Path.GetFullPath(args[i + 1]);

    // One game at a time for each set of saves. A second start shows the first one.
    string id;
    using (var sha = SHA256.Create())
      id = "Rainward-" + BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(Data.ToLowerInvariant())), 0, 8).Replace("-", "");
    ShowMessage = RegisterWindowMessage(id + "-show");
    Shown = new EventWaitHandle(false, EventResetMode.AutoReset, id + "-shown");
    using (var only = new Mutex(false, id)) {
      if (!Mine(only)) return 0;
      try {
        if (!File.Exists(Path.Combine(Here, "game", "index.html"))) {
          Say("The game files are missing. Rainward.exe needs the “game” folder beside it.");
          return 1;
        }
        try { Directory.CreateDirectory(Data); }
        catch (Exception e) { Say("Rainward cannot make its folder for saved games.\n\n" + Data + "\n\n" + e.Message); return 1; }
        Application.Run(new GameWindow());
      }
      finally { only.ReleaseMutex(); }
    }
    return 0;
  }

  /** Waits for a game that is just closing, or brings an open one to the front. */
  static bool Mine(Mutex only) {
    for (int i = 0; i < 40; i++) {
      try { if (only.WaitOne(0)) return true; }
      catch (AbandonedMutexException) { return true; }
      AllowSetForegroundWindow(-1);
      Shown.Reset();
      PostMessage((IntPtr)0xffff, ShowMessage, IntPtr.Zero, IntPtr.Zero);
      if (Shown.WaitOne(250)) return false;
    }
    Say("Rainward is already open but does not answer. Close it in Task Manager, then start it again.");
    return false;
  }
}

class GameWindow : Form {
  const string Home = "https://rainward.example/";
  static readonly Color Night = Color.FromArgb(11, 19, 24);
  readonly string remembered = Path.Combine(Program.Data, "window.txt");
  CoreWebView2Environment browser;
  CoreWebView2Controller view;
  bool full = true, closing, gone;
  /** The page has asked for its window, or F11 was pressed before it could. */
  bool heard, early;
  /** The ordinary window, for when it is not full screen. */
  bool maximized = true;
  Rectangle ordinary;
  DateTime recovered = DateTime.MinValue;

  public GameWindow() {
    Text = "Rainward";
    Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    BackColor = Night;
    AutoScaleMode = AutoScaleMode.None;
    StartPosition = FormStartPosition.Manual;
    KeyPreview = true;
    var area = Screen.PrimaryScreen.WorkingArea;
    ordinary = Usual(area);
    MinimumSize = new Size(Math.Min(900, area.Width), Math.Min(600, area.Height));
    Recall();
    Arrange();
  }

  // ---- The window ----
  void Recall() {
    try {
      var kept = File.ReadAllText(remembered).Split('|');
      var r = new Rectangle(int.Parse(kept[2]), int.Parse(kept[3]), int.Parse(kept[4]), int.Parse(kept[5]));
      full = kept[0] == "full"; maximized = kept[1] == "max";
      if (Reachable(r)) ordinary = r;
    } catch { }
  }
  /** Only where a screen still is, with the title bar in reach. */
  static bool Reachable(Rectangle r) {
    var bar = new Rectangle(r.X, r.Y, r.Width, 40);
    foreach (var s in Screen.AllScreens) {
      var seen = Rectangle.Intersect(s.WorkingArea, bar);
      if (seen.Width > 200 && seen.Height > 20 && r.Width >= 400 && r.Height >= 300) return true;
    }
    return false;
  }
  static Rectangle Usual(Rectangle area) {
    return new Rectangle(area.X + area.Width / 10, area.Y + area.Height / 10, area.Width * 4 / 5, area.Height * 4 / 5);
  }
  void Remember() {
    Note();
    try {
      File.WriteAllText(remembered, String.Join("|", new[] { full ? "full" : "window", maximized ? "max" : "free",
        "" + ordinary.X, "" + ordinary.Y, "" + ordinary.Width, "" + ordinary.Height }));
    } catch { }
  }
  /** Keep the place of the ordinary window while it is on the screen. */
  void Note() {
    if (full || !IsHandleCreated || WindowState == FormWindowState.Minimized) return;
    maximized = WindowState == FormWindowState.Maximized;
    ordinary = maximized ? RestoreBounds : Bounds;
  }
  void Arrange() {
    if (full) {
      var screen = Screen.FromRectangle(IsHandleCreated && WindowState != FormWindowState.Minimized ? Bounds : ordinary);
      WindowState = FormWindowState.Normal;
      FormBorderStyle = FormBorderStyle.None;
      Bounds = screen.Bounds;
    } else {
      if (!Reachable(ordinary)) ordinary = Usual((IsHandleCreated ? Screen.FromHandle(Handle) : Screen.PrimaryScreen).WorkingArea);
      WindowState = FormWindowState.Normal;
      FormBorderStyle = FormBorderStyle.Sizable;
      Bounds = ordinary;
      if (maximized) WindowState = FormWindowState.Maximized;
    }
  }
  void SetFull(bool to) {
    if (to == full) return;
    Note(); full = to; Arrange(); Fit(); Remember();
  }
  /** F11 works everywhere. The page keeps the choice with its other settings. */
  void Turn() {
    if (!heard) early = true;
    SetFull(!full);
    if (view != null) try { view.CoreWebView2.PostWebMessageAsString(full ? "full" : "window"); } catch { }
  }
  void Fit() {
    if (view == null) return;
    bool there = WindowState != FormWindowState.Minimized;
    if (there) view.Bounds = ClientRectangle;
    if (view.IsVisible != there) {
      view.IsVisible = there;
      if (there) BeginInvoke((Action)Back);
    }
  }
  /** Up from the taskbar. The screen may have changed, and the keys go to the page again. */
  void Back() {
    if (closing || gone || WindowState == FormWindowState.Minimized) return;
    if (full) { var all = Screen.FromHandle(Handle).Bounds; if (Bounds != all) Bounds = all; }
    if (Form.ActiveForm == this) TakeFocus();
  }
  protected override void OnResize(EventArgs e) { base.OnResize(e); if (!gone) Fit(); }
  protected override void OnMove(EventArgs e) { base.OnMove(e); if (view != null && !gone) view.NotifyParentWindowPositionChanged(); }
  protected override void OnActivated(EventArgs e) { base.OnActivated(e); TakeFocus(); }
  void TakeFocus() { if (view != null && !gone && view.IsVisible) try { view.MoveFocus(CoreWebView2MoveFocusReason.Programmatic); } catch { } }
  protected override void OnKeyDown(KeyEventArgs e) {
    if (e.KeyCode == Keys.F11) { e.Handled = true; Turn(); }
    base.OnKeyDown(e);
  }
  protected override void WndProc(ref Message m) {
    if (m.Msg == Program.ShowMessage && Program.ShowMessage != 0 && !closing) {
      if (WindowState == FormWindowState.Minimized) WindowState = full || !maximized ? FormWindowState.Normal : FormWindowState.Maximized;
      Activate();
      Program.Shown.Set();
      return;
    }
    base.WndProc(ref m);
    // Windows was about to shut down and did not. The page is gone by now, so the program goes too.
    if (m.Msg == 0x16 && m.WParam == IntPtr.Zero && closing && IsHandleCreated) BeginInvoke((Action)Close);
    // Another resolution or scale: a full screen has to fill the new one.
    if ((m.Msg == 0x7e || m.Msg == 0x2e0) && full && !closing && IsHandleCreated && WindowState == FormWindowState.Normal)
      BeginInvoke((Action)(() => { if (full && !closing) Bounds = Screen.FromHandle(Handle).Bounds; }));
  }

  // ---- The page ----
  protected override async void OnShown(EventArgs e) {
    base.OnShown(e);
    try {
      var options = new CoreWebView2EnvironmentOptions();
      // The fast graphics chip on a laptop with two. The rest is what WebView2 switches off by itself.
      options.AdditionalBrowserArguments = "--force_high_performance_gpu --disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection";
      CoreWebView2Environment.SetLoaderDllFolderPath(Program.Here);
      browser = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Data, "Saves"), options);
      if (closing) return;
      var made = await browser.CreateCoreWebView2ControllerAsync(Handle);
      if (closing) { made.Close(); return; }
      view = made;
    } catch (WebView2RuntimeNotFoundException) {
      Fail("Rainward needs the Microsoft Edge WebView2 Runtime, which is part of Windows 11. It is missing here. Install it from Microsoft, then start Rainward again.\n\nYou can also open Rainward-3.0.html in a browser.");
      return;
    } catch (Exception x) { Fail("Rainward could not start.\n\n" + x.Message); return; }

    var page = view.CoreWebView2; var s = page.Settings;
    view.DefaultBackgroundColor = Night;
    view.AllowExternalDrop = false;
    s.AreDefaultContextMenusEnabled = s.AreDevToolsEnabled = s.AreBrowserAcceleratorKeysEnabled = false;
    s.IsStatusBarEnabled = s.IsZoomControlEnabled = s.IsPinchZoomEnabled = s.IsSwipeNavigationEnabled = false;
    s.IsGeneralAutofillEnabled = s.IsPasswordAutosaveEnabled = s.IsBuiltInErrorPageEnabled = s.AreHostObjectsAllowed = false;

    page.SetVirtualHostNameToFolderMapping("rainward.example", Path.Combine(Program.Here, "game"), CoreWebView2HostResourceAccessKind.Deny);
    page.NavigationStarting += (o, a) => { if (a.Uri.StartsWith(Home)) heard = false; else if (!closing) a.Cancel = true; };
    page.NewWindowRequested += (o, a) => a.Handled = true;
    page.DownloadStarting += (o, a) => a.Cancel = true;
    page.PermissionRequested += (o, a) => a.State = a.PermissionKind == CoreWebView2PermissionKind.Autoplay ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
    page.WebMessageReceived += (o, a) => {
      if (closing || !a.Source.StartsWith(Home)) return;
      string word; try { word = a.TryGetWebMessageAsString(); } catch { return; }
      if (word == "quit") BeginInvoke((Action)Close);
      else if (word == "full" || word == "window") {
        heard = true;
        // F11 came first. The page is told, and keeps it.
        if (early) { early = false; page.PostWebMessageAsString(full ? "full" : "window"); }
        else SetFull(word == "full");
      }
    };
    page.ProcessFailed += Failed;
    page.WindowCloseRequested += (o, a) => BeginInvoke((Action)Close);
    view.AcceleratorKeyPressed += (o, a) => {
      if (a.VirtualKey == (uint)Keys.F11) {
        a.Handled = true;
        if (a.KeyEventKind == CoreWebView2KeyEventKind.KeyDown && a.PhysicalKeyStatus.WasKeyDown == 0) BeginInvoke((Action)Turn);
      }
    };
    Fit(); TakeFocus();

    // After an update nothing old may come out of the cache.
    string edition = "0";
    try { edition = File.GetLastWriteTimeUtc(Path.Combine(Program.Here, "game", "index.html")).Ticks.ToString(); } catch { }
    var last = Path.Combine(Program.Data, "edition.txt");
    try {
      if (!File.Exists(last) || File.ReadAllText(last) != edition) {
        await page.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.DiskCache);
        File.WriteAllText(last, edition);
      }
    } catch { }
    if (!closing) page.Navigate(Home + "index.html?edition=" + edition);
  }
  void Fail(string why) {
    if (closing) return;
    Program.Say(why); closing = gone = true; Close();
  }
  void Failed(object from, CoreWebView2ProcessFailedEventArgs a) {
    if (closing) return;
    var kind = a.ProcessFailedKind;
    if (kind == CoreWebView2ProcessFailedKind.BrowserProcessExited) {
      gone = true;
      BeginInvoke((Action)(() => Fail("The game stopped unexpectedly. Start Rainward again to go on from your last save.")));
    } else if (kind == CoreWebView2ProcessFailedKind.RenderProcessExited) {
      // Once is bad luck: the page comes back with the battle as it was last saved.
      if (DateTime.UtcNow - recovered < TimeSpan.FromMinutes(1))
        BeginInvoke((Action)(() => Fail("The game keeps stopping. Start Rainward again to go on from your last save.")));
      else { recovered = DateTime.UtcNow; BeginInvoke((Action)(() => { if (!closing) try { view.CoreWebView2.Reload(); } catch { } })); }
    }
  }

  // ---- The end ----
  /** The page puts the battle away when it is left. Wait for that, and for the
   * browser to write it down, before the program ends. */
  protected override void OnFormClosing(FormClosingEventArgs e) {
    base.OnFormClosing(e);
    if (closing) return;
    Remember(); closing = true;
    if (view == null) return;
    Hide();
    bool left = false, ended = false;
    try {
      var page = view.CoreWebView2;
      browser.BrowserProcessExited += (o, a) => ended = true;
      page.NavigationCompleted += (o, a) => left = true;
      page.Navigate("about:blank");
      Until(() => left, 3000);
      gone = true;
      view.Close();
      Until(() => ended, 5000);
    } catch { gone = true; }
  }
  static void Until(Func<bool> done, int milliseconds) {
    var end = DateTime.UtcNow.AddMilliseconds(milliseconds);
    while (!done() && DateTime.UtcNow < end) { Application.DoEvents(); Thread.Sleep(5); }
  }
}
