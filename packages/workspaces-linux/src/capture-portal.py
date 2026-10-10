#!/usr/bin/env python3
# Asks GNOME (xdg-desktop-portal) for a screenshot with its own interactive picker: the user chooses a region, a window
# or the whole screen. Prints the file path on success, exits 1 if cancelled. Wayland gives apps no other way to see
# the screen, and the portal is what asks.
import sys
import gi
gi.require_version("Gio", "2.0")
from gi.repository import Gio, GLib

bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)
loop = GLib.MainLoop()
result = {"path": None}

token = "workspaces_capture"
sender = bus.get_unique_name().lstrip(":").replace(".", "_")
request_path = f"/org/freedesktop/portal/desktop/request/{sender}/{token}"


def on_response(_connection, _sender, _path, _interface, _signal, parameters):
    code, results = parameters.unpack()
    if code == 0 and results.get("uri", "").startswith("file://"):
        result["path"] = GLib.filename_from_uri(results["uri"])[0]
    loop.quit()


bus.signal_subscribe("org.freedesktop.portal.Desktop", "org.freedesktop.portal.Request", "Response", request_path, None, Gio.DBusSignalFlags.NO_MATCH_RULE, on_response)
bus.call_sync(
    "org.freedesktop.portal.Desktop",
    "/org/freedesktop/portal/desktop",
    "org.freedesktop.portal.Screenshot",
    "Screenshot",
    GLib.Variant("(sa{sv})", ("", {"handle_token": GLib.Variant("s", token), "interactive": GLib.Variant("b", True)})),
    None,
    Gio.DBusCallFlags.NONE,
    -1,
    None,
)
GLib.timeout_add_seconds(300, loop.quit)
loop.run()
if not result["path"]:
    sys.exit(1)
print(result["path"])
