# Headless GNOME Shell e2e check for moji, run on the Ubuntu test laptop (LPX1) over SSH.
# Never run it in the user's real session: it starts its own gnome-shell and D-Bus.
# See tests/e2e/README.md.
import os, sys, time, subprocess, signal, json, re
import gi
from gi.repository import Gio, GLib
T = '/tmp/moji-test'
EXT = sys.argv[1]            # 'on' | 'off'
LANGS = sys.argv[2] if len(sys.argv) > 2 else ''   # optional, e.g. 'es' or 'es,pt'
KEY = dict(a=30, e=18, u=22, n=49, b=48, one=2, two=3, enter=28, esc=1, left=105, right=106,
           space=57, shift=42, ctrl=29, x=45, apos=40)
bus = Gio.bus_get_sync(Gio.BusType.SESSION)
def call(dest, path, iface, method, args=None, sig=None):
    return bus.call_sync(dest, path, iface, method, args, None, Gio.DBusCallFlags.NONE, 5000, None)
env = os.environ
# settings before the shell starts
def gs(*a): subprocess.run(['gsettings', *a], check=True)
gs('set', 'org.gnome.shell', 'enabled-extensions', "['moji@devidence.dev']" if EXT == 'on' else '[]')
gs('set', 'org.gnome.shell', 'disable-user-extensions', 'false')
gs('set', 'org.gnome.shell', 'welcome-dialog-last-shown-version', "'999'")
gs('set', 'org.gnome.desktop.interface', 'enable-animations', 'true')
# us+intl makes the apostrophe key a dead acute (dead key check); the other runs stay on plain us.
LAYOUT = 'us+intl' if EXT == 'on' and not LANGS else 'us'
gs('set', 'org.gnome.desktop.input-sources', 'sources', f"[('xkb','{LAYOUT}')]")
if EXT == 'on' and LANGS:
    if not re.fullmatch(r'[A-Za-z]{2,3}(-[A-Za-z0-9]+)?(,[A-Za-z]{2,3}(-[A-Za-z0-9]+)?)*', LANGS):
        sys.exit(f'bad LANGS {LANGS!r}')
    gs('set', 'org.gnome.shell.extensions.moji', 'languages', '[' + ', '.join(f"'{l}'" for l in LANGS.split(',')) + ']')
# --unsafe-mode enables org.gnome.Shell Eval, used to read picker state. Isolated test shell only.
shell = subprocess.Popen(['gnome-shell', '--headless', '--no-x11', '--unsafe-mode', '--wayland-display', 'moji-wl',
                          '--virtual-monitor', '1280x800'], stdout=open(f'{T}/shell.log', 'w'), stderr=subprocess.STDOUT)
try:
    for _ in range(60):
        try:
            call('org.gnome.Mutter.RemoteDesktop', '/org/gnome/Mutter/RemoteDesktop', 'org.freedesktop.DBus.Peer', 'Ping'); break
        except Exception: time.sleep(0.5)
    time.sleep(3)
    rd = lambda m, a=None: call('org.gnome.Mutter.RemoteDesktop', '/org/gnome/Mutter/RemoteDesktop', 'org.gnome.Mutter.RemoteDesktop', m, a)
    sess = rd('CreateSession').unpack()[0]
    sc = lambda m, a=None: call('org.gnome.Mutter.RemoteDesktop', sess, 'org.gnome.Mutter.RemoteDesktop.Session', m, a)
    sc('Start')
    def k(name, down): sc('NotifyKeyboardKeycode', GLib.Variant('(ub)', (KEY[name], down)))
    def tap(n, gap=0.04): k(n, True); time.sleep(gap); k(n, False); time.sleep(0.05)
    k('esc', True); k('esc', False); time.sleep(1)
    try:
        ext = call('org.gnome.Shell.Extensions', '/org/gnome/Shell/Extensions', 'org.gnome.Shell.Extensions', 'ListExtensions').unpack()[0]
        print('EXT STATE', {u: v.get('state') for u, v in ext.items() if 'moji' in u})
    except Exception as e: print('ext list failed', e)
    results = []
    def run_app(purpose, tests):
        out = f'{T}/out.txt'
        app = subprocess.Popen(['python3', f'{T}/app.py', out, purpose], env={**env, 'GDK_BACKEND': 'wayland', 'WAYLAND_DISPLAY': 'moji-wl'})
        time.sleep(4)
        for name, fn, expect in tests:
            os.kill(app.pid, signal.SIGUSR1); time.sleep(0.4)
            fn(); time.sleep(0.6)
            got = open(out).read()
            ok = expect(got) if callable(expect) else got == expect
            results.append((purpose, name, ok, got)); print('PASS' if ok else 'FAIL', purpose, name, repr(got), flush=True)
        app.terminate(); app.wait(); time.sleep(1)
    def hold_release(n, hold=0.9): k(n, True); time.sleep(hold); k(n, False); time.sleep(0.1)
    def t_hold_a_digit():
        k('a', True); time.sleep(0.9); k('a', False); time.sleep(0.2); tap('one')
    def t_hold_digit():
        k('u', True); time.sleep(0.9); k('u', False); time.sleep(0.2); tap('one')
    def t_hold_digit_while_held():
        k('n', True); time.sleep(0.9); tap('one'); k('n', False)
    def t_right_enter():
        k('u', True); time.sleep(0.9); k('u', False); time.sleep(0.2); tap('right'); tap('enter')
    def t_esc():
        k('e', True); time.sleep(0.9); k('e', False); time.sleep(0.2); tap('esc')
    def t_caps():
        k('shift', True); tap('a'); k('shift', False)
    def t_ctrl_a():
        k('ctrl', True); tap('a'); k('ctrl', False)
    def shell_eval(code):
        ok, res = call('org.gnome.Shell', '/org/gnome/Shell', 'org.gnome.Shell', 'Eval', GLib.Variant('(s)', (code,))).unpack()
        return res if ok else 'eval failed: ' + res
    popup = {}
    PICKER = "const s = Main.layoutManager.uiGroup.get_children().find(c => c.constructor.name.includes('MojiGlassSurface'));"
    def pill_x():
        # centre x on screen of the pill and of each item (row children), read in one Eval.
        raw = shell_eval("(() => { " + PICKER + " const [pill, row] = s._child.get_children(); const cx = a => Math.round(a.get_transformed_position()[0] + a.get_transformed_size()[0] / 2); return { pill: cx(pill), items: row.get_children().map(cx) }; })()")
        try: return json.loads(raw)
        except ValueError: return None
    def t_pill_tracks_items():
        k('u', True); time.sleep(0.9); k('u', False); time.sleep(0.3)
        opened = pill_x()
        tap('right'); time.sleep(0.5)
        moved = pill_x()
        tap('esc')
        print('pill x at open', opened, 'after right', moved, flush=True)
        popup['pill_ok'] = bool(opened and moved) and opened['pill'] == opened['items'][0] and moved['pill'] == moved['items'][1]
    def t_pill_stays_inside():
        # Quick back-and-forth moves at both ends, watched on every frame. past > 0 means the pill crossed the bar's border.
        k('u', True); time.sleep(0.9); k('u', False); time.sleep(0.3)
        shell_eval("""(() => {
            const picker = Main.extensionManager.lookup('moji@devidence.dev').stateObj._controller._picker;
            const GLib = imports.gi.GLib, pill = picker._pill, panel = picker._panel, last = picker._items.length - 1;
            const seen = globalThis.mojiPill = { past: -99, frames: 0 };
            const watch = global.stage.connect('after-paint', () => {
                const width = pill.width * pill.scale_x;
                const left = pill.x + pill.translation_x + pill.pivot_point.x * (pill.width - width);
                seen.past = Math.max(seen.past, 1 - left, left + width - (panel.width - 1));
                seen.frames++;
            });
            let at = 0;
            const move = (delay, index) => GLib.timeout_add(GLib.PRIORITY_DEFAULT, at += delay, () => { picker.move(index); return GLib.SOURCE_REMOVE; });
            for (const gap of [10, 20, 40]) for (const [a, b] of [[1, 0], [last - 1, last], [0, last]]) { move(450, a); move(gap, b); move(80, a); }
            GLib.timeout_add(GLib.PRIORITY_DEFAULT, at + 450, () => { global.stage.disconnect(watch); seen.done = true; return GLib.SOURCE_REMOVE; });
        })()""")
        time.sleep(6.5)
        raw = shell_eval('globalThis.mojiPill')
        tap('esc')
        print('pill past the border', raw, flush=True)
        try: seen = json.loads(raw)
        except ValueError: seen = {}
        popup['inside_ok'] = seen.get('done') is True and seen.get('frames', 0) > 50 and seen.get('past', 1) <= 0
    def t_glass_tone():
        # Reads the picker's tone (true = light glass) after the backdrop sample has landed.
        k('u', True); time.sleep(0.9); k('u', False); time.sleep(0.3)
        popup['light_glass'] = shell_eval("(() => { " + PICKER + " return s ? s._lightGlass : 'none'; })()")
        # Without linear filtering a grid shows over the blur at whole display scales.
        popup['smooth'] = shell_eval("(() => { " + PICKER + " const f = s?._mask?.get_pipeline()?.get_layer_filters(0); return Array.isArray(f) && f.length === 2 && f.every(v => v === imports.gi.Cogl.PipelineFilter.LINEAR); })()")
        tap('esc')
    def t_reopen_mid_fade():
        # Slow Shell animations so the 120 ms hide fade lasts 2.4 s; the second hold opens the picker inside that fade.
        shell_eval('imports.gi.St.Settings.get().slow_down_factor = 20')
        k('u', True); time.sleep(0.9); k('u', False); time.sleep(0.1); tap('esc')
        k('u', True); time.sleep(0.9); k('u', False); time.sleep(0.1)
        tap('right'); tap('enter')
        time.sleep(3.5)
        popup['visible'] = shell_eval("(() => { " + PICKER + " return s ? s.visible : 'none'; })()")
        shell_eval('imports.gi.St.Settings.get().slow_down_factor = 1')
        print('picker visible after reopen:', popup['visible'], flush=True)
    def t_roll():
        k('u', True); time.sleep(0.05); k('n', True); time.sleep(0.05); k('u', False); k('n', False)
    def t_roll_ub():
        k('u', True); time.sleep(0.05); k('b', True); time.sleep(0.05); k('u', False); k('b', False)
    def t_roll_bu():
        k('b', True); time.sleep(0.05); k('u', True); time.sleep(0.05); k('b', False); k('u', False)
    def ibus_frozen(fn):
        # Stops the test shell's own ibus-daemon while fn types, so every answer comes late and at once.
        def run():
            pid = int(subprocess.run(['pgrep', '-P', str(shell.pid), '-x', 'ibus-daemon'], capture_output=True, text=True).stdout.split()[0])
            os.kill(pid, signal.SIGSTOP)
            try: fn(); time.sleep(0.2)
            finally: os.kill(pid, signal.SIGCONT)
        return run
    def t_ibus_late_bu():
        # Every IBus answer comes 200 ms late.
        shell_eval("""(() => { const c = Main.inputMethod._context, GLib = imports.gi.GLib, send = c.process_key_event_async;
            c.process_key_event_async = function (...args) {
                const done = args.pop();
                send.call(this, ...args, (ctx, res) => GLib.timeout_add(GLib.PRIORITY_DEFAULT, 200, () => { done(ctx, res); return GLib.SOURCE_REMOVE; }));
            }; })()""")
        tap('b'); tap('u'); time.sleep(0.4)
        shell_eval('delete Main.inputMethod._context.process_key_event_async')
    def t_ibus_lost_answer():
        shell_eval("Main.extensionManager.lookup('moji@devidence.dev').stateObj._controller._inputHook._commitQueue.noteKeySent({ get_key_symbol: () => 98 })")
        tap('u'); tap('n'); tap('b')
    def shell_stutter(ms, names):
        # Blocks the shell's main loop while keys are tapped, so it handles them all at once.
        def run():
            shell_eval("imports.gi.GLib.timeout_add(0, 50, () => { const t = Date.now(); while (Date.now() - t < %d); return false; })" % ms)
            time.sleep(0.08)
            for n in names:
                for down in (True, False):
                    bus.call('org.gnome.Mutter.RemoteDesktop', sess, 'org.gnome.Mutter.RemoteDesktop.Session', 'NotifyKeyboardKeycode',
                             GLib.Variant('(ub)', (KEY[n], down)), None, Gio.DBusCallFlags.NONE, 5000, None, None)
                    bus.flush_sync(None); time.sleep(0.02)
            time.sleep(ms / 1000)
        return run
    def t_no_ibus_roll_ub():
        shell_eval('Main.inputMethod._ibus?.exit(false)')
        no_ibus = False
        for _ in range(20):
            if shell_eval('Main.inputMethod._context === null') == 'true':
                no_ibus = True
                break
            time.sleep(0.1)
        popup['no_ibus'] = 'true' if no_ibus else 'false'
        t_roll_ub()
    if EXT == 'on' and LANGS:
        run_app('normal', [
            ('hold a, release, 1 (es)', t_hold_a_digit, 'á'),
            ('hold u, release, 1 (es)', t_hold_digit, 'ú'),
            ('hold n, 1 while held (es)', t_hold_digit_while_held, 'ñ'),
        ])
    elif EXT == 'on':
        run_app('normal', [
            ('tap a', lambda: tap('a'), 'a'),
            ('tap u n', lambda: (tap('u'), tap('n')), 'un'),
            ('rollover u,n', t_roll, 'un'),
            ('rollover u,b', t_roll_ub, 'ub'),
            ('rollover b,u', t_roll_bu, 'bu'),
            ('tap b', lambda: tap('b'), 'b'),
            ('shift+a', t_caps, 'A'),
            ('ctrl+a no insert', t_ctrl_a, ''),
            ('hold a, release, 1', t_hold_a_digit, 'à'),
            ('hold u, release, 1', t_hold_digit, 'û'),
            ('hold n, 1 while held', t_hold_digit_while_held, 'ñ'),
            ('hold u, right, enter', t_right_enter, 'ü'),
            ('hold e, esc', t_esc, 'e'),
            ('hold u, pill x follows right, esc', t_pill_tracks_items, lambda g: g == 'u' and popup.get('pill_ok') is True),
            ('hold u, quick moves: pill stays inside the bar, esc', t_pill_stays_inside, lambda g: g == 'u' and popup.get('inside_ok') is True),
            ('dead acute, a (us+intl)', lambda: (tap('apos'), tap('a')), 'á'),
            ('IBus 200 ms late: b, u', t_ibus_late_bu, 'bu'),
            ('IBus answer lost: u, n, b', t_ibus_lost_answer, lambda g: sorted(g) == ['b', 'n', 'u']),
            ('shell stutter: u, n, a, e', shell_stutter(400, ['u', 'n', 'a', 'e']), 'unae'),
            ('IBus frozen: dead acute, a', ibus_frozen(lambda: (tap('apos'), tap('a'))), 'á'),
            ('esc, reopen mid-fade, right, enter: picker hidden', t_reopen_mid_fade, lambda g: g == 'uü' and popup.get('visible') == 'false'),
        ])
        run_app('terminal', [('terminal: hold u repeats, no picker', lambda: hold_release('u', 1.2), lambda g: len(g) > 3 and set(g) == {'u'})])
        run_app('password', [('password: hold u repeats, no picker', lambda: hold_release('u', 1.2), lambda g: len(g) > 3 and set(g) == {'u'})])
        run_app('light', [('white page: picker is light glass', t_glass_tone, lambda g: g == 'u' and popup.get('light_glass') == 'true' and popup.get('smooth') == 'true')])
        run_app('dark', [('dark page: picker is dark glass', t_glass_tone, lambda g: g == 'u' and popup.get('light_glass') == 'false' and popup.get('smooth') == 'true')])
        run_app('normal', [('no IBus: rollover u,b', t_no_ibus_roll_ub, lambda g: g == 'ub' and popup.get('no_ibus') == 'true')])
    else:
        run_app('normal', [('control: hold a repeats', lambda: hold_release('a', 1.2), lambda g: len(g) > 3 and set(g) == {'a'})])
    if EXT == 'on':
        # A broken GLSL shader only logs an error; no test above would notice.
        ok = 'Shader compilation failed' not in open(f'{T}/shell.log', errors='replace').read()
        results.append(('shader', 'glass shader compiles', ok, 'no error' if ok else 'Shader compilation failed'))
        print('PASS' if ok else 'FAIL', 'shader', 'glass shader compiles', repr(results[-1][3]), flush=True)
    print('SUMMARY', sum(1 for r in results if r[2]), '/', len(results))
finally:
    shell.terminate()
    try: shell.wait(10)
    except Exception: shell.kill()
