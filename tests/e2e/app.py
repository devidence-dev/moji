import gi, sys, signal
gi.require_version('Gtk', '4.0')
from gi.repository import Gtk, GLib
try:
    from gi.repository import GLibUnix
    unix_signal_add = GLibUnix.signal_add
except (ImportError, AttributeError):
    unix_signal_add = GLib.unix_signal_add
purpose = {'normal': Gtk.InputPurpose.FREE_FORM, 'terminal': Gtk.InputPurpose.TERMINAL,
           'password': Gtk.InputPurpose.PASSWORD}[sys.argv[2]]
out = sys.argv[1]
def on_activate(app):
    win = Gtk.ApplicationWindow(application=app, default_width=500, default_height=200)
    e = Gtk.Entry(input_purpose=purpose)
    win.set_child(e)
    def changed(_):
        open(out, 'w').write(e.get_text())
    e.connect('changed', changed)
    unix_signal_add(GLib.PRIORITY_DEFAULT, signal.SIGUSR1, lambda: (e.set_text(''), True)[1])
    win.present(); e.grab_focus()
    open(out, 'w').write('')
app = Gtk.Application(application_id='dev.moji.TestApp')
app.connect('activate', on_activate)
app.run([])
