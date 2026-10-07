#!/usr/bin/env python3
"""Lens Workspaces helper for the new-tab extension (Chrome native messaging).

It answers exactly three commands and nothing else: "status", "start" and "restart" of Lens Workspaces.
Messages are a 4-byte little-endian length followed by JSON, both ways.
"""
import json
import os
import shutil
import struct
import subprocess
import sys

UNIT = "lens-workspaces.service"
# Without the systemd unit (another PC), this folder is started with `node server.mjs` instead.
FALLBACK_DIR = os.path.expanduser(os.environ.get("LENS_WORKSPACES_DIR", "~/root/personal/react-scan-lens/packages/workspaces"))


def read_message():
    raw = sys.stdin.buffer.read(4)
    if len(raw) < 4:
        return None
    size = struct.unpack("<I", raw)[0]
    return json.loads(sys.stdin.buffer.read(size) or b"{}")


def send(message):
    data = json.dumps(message).encode()
    sys.stdout.buffer.write(struct.pack("<I", len(data)) + data)
    sys.stdout.buffer.flush()


def env():
    # Chrome may launch us without the session bus: point systemctl --user at it.
    out = dict(os.environ)
    out.setdefault("XDG_RUNTIME_DIR", f"/run/user/{os.getuid()}")
    out.setdefault("DBUS_SESSION_BUS_ADDRESS", f"unix:path={out['XDG_RUNTIME_DIR']}/bus")
    return out


def systemctl(*args):
    return subprocess.run(["systemctl", "--user", *args], capture_output=True, text=True, timeout=20, env=env())


def has_unit():
    return systemctl("cat", UNIT).returncode == 0


def handle(command):
    if command == "status":
        if has_unit():
            return {"ok": True, "via": "systemd", "active": systemctl("is-active", UNIT).stdout.strip()}
        return {"ok": True, "via": "node", "active": "unknown"}
    if command in ("start", "restart"):
        if has_unit():
            result = systemctl(command, UNIT)
            return {"ok": result.returncode == 0, "via": "systemd", "error": result.stderr.strip()[-300:]}
        node = shutil.which("node", path=env().get("PATH")) or os.path.expanduser("~/.nvm/versions/node/current/bin/node")
        if not os.path.isfile(os.path.join(FALLBACK_DIR, "server.mjs")):
            return {"ok": False, "error": f"No encuentro Workspaces en {FALLBACK_DIR}"}
        log = open(os.path.expanduser("~/.cache/lens-workspaces-from-newtab.log"), "ab")
        subprocess.Popen([node, "server.mjs"], cwd=FALLBACK_DIR, stdout=log, stderr=log, stdin=subprocess.DEVNULL, start_new_session=True, env=env())
        return {"ok": True, "via": "node"}
    return {"ok": False, "error": "Comando desconocido"}


if __name__ == "__main__":
    message = read_message()
    try:
        send(handle((message or {}).get("cmd")))
    except Exception as error:  # noqa: BLE001 - the extension shows whatever went wrong
        send({"ok": False, "error": str(error)[-300:]})
