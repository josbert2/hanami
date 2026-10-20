# Ajustes → Luces Govee → Pantallas: the brightness of the external monitors, over DDC/CI. Runs on Windows (WSL can't
# reach the monitors), kept alive by the Workspaces server, one JSON command per line on stdin and one answer per line
# on stdout. Finding the monitors takes Windows ~25 s, so it's done once and reused; "refresh" looks again.
#
# Uses the same venv as govee-sound.py, with: .\venv\Scripts\python.exe -m pip install monitorcontrol
import json
import sys
import threading

from monitorcontrol import get_monitors

monitors = []
names = {}
lock = threading.Lock()


def model_of(monitor):
    try:
        return monitor.get_vcp_capabilities().get("model")
    except Exception:
        return None


def find_monitors():
    global monitors
    found = get_monitors()
    with lock:
        monitors = found
    for index, monitor in enumerate(found):
        try:
            with monitor:
                model = model_of(monitor)
            if model:
                names[index] = model
        except Exception:
            pass


def describe():
    result = []
    with lock:
        for index, monitor in enumerate(monitors):
            item = {"index": index, "name": names.get(index) or f"Pantalla {index + 1}"}
            try:
                with monitor:
                    item["brightness"] = monitor.get_luminance()
            except Exception as error:
                item["error"] = str(error)
            result.append(item)
    return result


def set_brightness(index, value):
    with lock:
        monitor = monitors[index]
        with monitor:
            monitor.set_luminance(max(0, min(100, int(value))))


def answer(payload):
    sys.stdout.write(json.dumps(payload) + "\n")
    sys.stdout.flush()


def main():
    find_monitors()
    answer({"ready": True, "screens": describe()})
    for line in sys.stdin:
        command = {}
        try:
            command = json.loads(line)
            if command.get("cmd") == "refresh":
                find_monitors()
            elif command.get("cmd") == "set":
                for index in command.get("indexes", [command.get("index")]):
                    set_brightness(int(index), command["value"])
            answer({"id": command.get("id"), "screens": describe()})
        except Exception as error:
            answer({"id": command.get("id"), "error": str(error)})


if __name__ == "__main__":
    main()
