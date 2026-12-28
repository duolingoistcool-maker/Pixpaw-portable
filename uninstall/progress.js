// The window with the bar while Pixpaw is removed from a Mac.
// osascript -l JavaScript progress.js <status file> <de or en>
// The status file holds "percent|text". "done|text" ends it, "gone|" closes at once.
ObjC.import('AppKit');

function run(argv) {
  const [file, lang] = argv; const de = lang === 'de';
  const app = $.NSApplication.sharedApplication; app.setActivationPolicy($.NSApplicationActivationPolicyAccessory); app.finishLaunching;
  const win = $.NSWindow.alloc.initWithContentRectStyleMaskBackingDefer($.NSMakeRect(0, 0, 440, 130), 1, 2, false);
  win.title = $(de ? 'Pixpaw löschen' : 'Remove Pixpaw'); win.level = 3;
  const label = (y, size, bold) => { const l = $.NSTextField.labelWithString($('')); l.frame = $.NSMakeRect(22, y, 396, 24); l.font = bold ? $.NSFont.boldSystemFontOfSize(size) : $.NSFont.systemFontOfSize(size); win.contentView.addSubview(l); return l; };
  const head = label(88, 15, true); const step = label(20, 12, false);
  head.stringValue = $(de ? 'Pixpaw wird gelöscht …' : 'Removing Pixpaw …');
  const bar = $.NSProgressIndicator.alloc.initWithFrame($.NSMakeRect(22, 52, 396, 20)); bar.indeterminate = false; bar.minValue = 0; bar.maxValue = 100; win.contentView.addSubview(bar);
  win.center; win.makeKeyAndOrderFront(null); app.activateIgnoringOtherApps(true);
  let shown = 0; let end = 0;
  for (let i = 0; i < 12000; i++) {
    $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.05));
    // -1 is every kind of event. Without this the window would seem to hang.
    const e = app.nextEventMatchingMaskUntilDateInModeDequeue(-1, $.NSDate.distantPast, $.NSDefaultRunLoopMode, true); if (e && !e.isNil()) app.sendEvent(e);
    const raw = $.NSString.stringWithContentsOfFileEncodingError($(file), 4, null); if (raw.isNil()) break;
    const [state, text] = ObjC.unwrap(raw).trim().split('|');
    if (state === 'gone') break;
    const goal = state === 'done' ? 100 : Number(state) || 0;
    shown += (goal - shown) * 0.12; bar.doubleValue = goal === 100 && shown > 99 ? 100 : shown;
    if (state === 'done') { head.stringValue = $(de ? 'Pixpaw ist vollständig gelöscht.' : 'Pixpaw is completely removed.'); step.stringValue = $(''); if (!end) end = i; if (i - end > 70) break; } else step.stringValue = $(text || '');
  }
  win.close;
}
