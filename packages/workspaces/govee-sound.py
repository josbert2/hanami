# Luces Govee → «Reaccionar al sonido»: runs on Windows (WSL can't hear Windows' audio nor reach the LAN), started and
# stopped by the Workspaces server. Listens to what the PC plays (WASAPI loopback), and on every sharp peak (a shot, an
# explosion) flashes the chosen lights over Govee's LAN API, then puts each one back as it was.
#
# Setup, once, in PowerShell:
#   cd $HOME\.govee-sound; python -m venv venv; .\venv\Scripts\python.exe -m pip install pyaudiowpatch numpy
# The server copies this file there and runs it with that venv. Each light needs «LAN Control» on in Govee Home.
import json
import os
import subprocess
import socket
import sys
import threading
import time
import urllib.request

import numpy as np
import pyaudiowpatch as pyaudio

SERVER_URL = "http://localhost:4360/api/govee/sound"
MULTICAST_ADDRESS = ("239.255.255.250", 4001)
LISTEN_PORT = 4002
CONTROL_PORT = 4003
POLL_SECONDS = 2
SCAN_SECONDS = 3
# The server can't stop this process when it restarts (WSL leaves Windows children running): without the server for
# this long it exits on its own, and each new one closes the previous one through the pid file.
SERVER_GONE_SECONDS = 15
PID_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "govee-sound.pid")
BLOCK_FRAMES = 480
# The baseline is the quiet between hits: it drops fast and climbs slow, so in a burst every bullet stands out
# against the dip before it instead of against a level the burst itself raised.
BASELINE_DROP = 0.5
BASELINE_RISE = 0.01
NOISE_FLOOR = 0.015
MIN_GAP_SECONDS = 0.05
# A light takes a few commands a second over LAN; flooding it makes it hang and go dark. One command per hit, never
# closer than this, and back to its color only after the shooting stops.
MIN_COMMAND_GAP_SECONDS = 0.06
RELEASE_SECONDS = 0.15
TICK_SECONDS = 0.015
BURST_LOW_BRIGHTNESS = 45

config = {"enabled": True, "devices": [], "color": "#ffffff", "sensitivity": 5, "output": ""}
hits = {"count": 0, "last": 0.0}
statuses = {}
status_lock = threading.Lock()


def server(method="GET", body=None):
    data = None if body is None else json.dumps(body).encode()
    request = urllib.request.Request(SERVER_URL + ("/status" if body is not None else ""), data=data, method=method, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=3) as response:
        return json.loads(response.read() or b"{}")


def hex_to_rgb(hex_color):
    value = int(hex_color.lstrip("#"), 16)
    return {"r": value >> 16 & 255, "g": value >> 8 & 255, "b": value & 255}


receiver = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
receiver.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
receiver.bind(("", LISTEN_PORT))
receiver.settimeout(0.5)


def lan_address():
    """The address Windows reaches the router with: multicast would otherwise leave through a virtual adapter
    (VirtualBox, Hyper-V) and no light would hear the scan."""
    probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        probe.connect(("8.8.8.8", 80))
        return probe.getsockname()[0]
    finally:
        probe.close()


sender = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
sender.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_TTL, 2)
sender.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_IF, socket.inet_aton(lan_address()))


def send(ip, command, data):
    sender.sendto(json.dumps({"msg": {"cmd": command, "data": data}}).encode(), (ip, CONTROL_PORT))


def listen():
    """Scan answers and devStatus answers both arrive on 4002."""
    while True:
        try:
            payload, (ip, _) = receiver.recvfrom(4096)
            message = json.loads(payload).get("msg", {})
        except (socket.timeout, ValueError):
            continue
        except OSError:
            return
        data = message.get("data", {})
        with status_lock:
            if message.get("cmd") == "scan" and data.get("device"):
                lights[data["device"]] = ip
            elif message.get("cmd") == "devStatus" and ip not in statuses:
                statuses[ip] = data


lights = {}


def scan():
    sender.sendto(json.dumps({"msg": {"cmd": "scan", "data": {"account_topic": "reserve"}}}).encode(), MULTICAST_ADDRESS)


def chosen_ips():
    wanted = {device["device"] for device in config["devices"]}
    with status_lock:
        return [ip for device, ip in lights.items() if device in wanted]


def restore(ip):
    saved = statuses.get(ip)
    if not saved:
        return
    if saved.get("colorTemInKelvin"):
        send(ip, "colorwc", {"color": {"r": 0, "g": 0, "b": 0}, "colorTemInKelvin": saved["colorTemInKelvin"]})
    else:
        send(ip, "colorwc", {"color": saved.get("color", {"r": 255, "g": 255, "b": 255}), "colorTemInKelvin": 0})
    send(ip, "brightness", {"value": saved.get("brightness", 50)})
    if saved.get("onOff") == 0:
        send(ip, "turn", {"value": 0})


def flasher():
    """Lit on the first hit, then each hit flips brightness between full and half so a burst flickers with the
    bullets, and the original color comes back after RELEASE_SECONDS of quiet."""
    is_lit = False
    is_bright = False
    seen_count = 0
    last_command = 0.0
    while True:
        time.sleep(TICK_SECONDS)
        now = time.monotonic()
        ips = [ip for ip in chosen_ips() if ip in statuses]
        if not ips:
            continue
        if hits["count"] != seen_count and now - last_command >= MIN_COMMAND_GAP_SECONDS:
            seen_count = hits["count"]
            last_command = now
            if not is_lit:
                for ip in ips:
                    send(ip, "colorwc", {"color": hex_to_rgb(config["color"]), "colorTemInKelvin": 0})
                    send(ip, "brightness", {"value": 100})
                is_lit = True
                is_bright = True
            else:
                is_bright = not is_bright
                for ip in ips:
                    send(ip, "brightness", {"value": 100 if is_bright else BURST_LOW_BRIGHTNESS})
        elif is_lit and now - hits["last"] > RELEASE_SECONDS and now - last_command >= MIN_COMMAND_GAP_SECONDS:
            for ip in ips:
                restore(ip)
            is_lit = False
            seen_count = hits["count"]
            last_command = now


def ratio_for(sensitivity):
    # 1 → only very sharp peaks (×3.5 over the recent level), 10 → almost any hit (×1.5).
    return 3.5 - 0.22 * (max(1, min(10, int(sensitivity))) - 1)


def replace_previous():
    try:
        with open(PID_FILE) as pid_file:
            previous = int(pid_file.read().strip())
        if previous != os.getpid():
            subprocess.run(["taskkill", "/PID", str(previous), "/F"], capture_output=True)
    except (OSError, ValueError):
        pass
    with open(PID_FILE, "w") as pid_file:
        pid_file.write(str(os.getpid()))


def main():
    replace_previous()
    threading.Thread(target=listen, daemon=True).start()
    threading.Thread(target=flasher, daemon=True).start()
    scan()
    time.sleep(SCAN_SECONDS)

    state = {"baseline": 0.0}

    def on_audio(data, frame_count, time_info, flags):
        samples = np.frombuffer(data, dtype=np.float32)
        energy = float(np.sqrt(np.mean(samples * samples))) if samples.size else 0.0
        now = time.monotonic()
        if energy > NOISE_FLOOR and energy > state["baseline"] * ratio_for(config["sensitivity"]) and now - hits["last"] > MIN_GAP_SECONDS:
            hits["last"] = now
            hits["count"] += 1
        drift = BASELINE_DROP if energy < state["baseline"] else BASELINE_RISE
        state["baseline"] += (energy - state["baseline"]) * drift
        return (None, pyaudio.paContinue)

    def pick_loopback(audio):
        """The output chosen in Ajustes when it's plugged in, Windows' default otherwise."""
        chosen = next((device for device in audio.get_loopback_device_info_generator() if device["name"] == config.get("output")), None)
        return chosen or audio.get_default_wasapi_loopback()

    def open_default():
        audio = pyaudio.PyAudio()
        loopback = pick_loopback(audio)
        stream = audio.open(format=pyaudio.paFloat32, channels=loopback["maxInputChannels"], rate=int(loopback["defaultSampleRate"]), frames_per_buffer=BLOCK_FRAMES, input=True, input_device_index=loopback["index"], stream_callback=on_audio)
        return audio, loopback, stream

    def close(audio, stream):
        stream.stop_stream()
        stream.close()
        audio.terminate()

    def read_outputs():
        # PortAudio reads the device list once per instance: a fresh one is the only way to see a new or changed output.
        probe = pyaudio.PyAudio()
        try:
            return pick_loopback(probe)["name"], [device["name"] for device in probe.get_loopback_device_info_generator()]
        finally:
            probe.terminate()

    audio, loopback, stream = open_default()

    last_scan = time.monotonic()
    last_answer = time.monotonic()
    try:
        while True:
            try:
                config.update(server())
                last_answer = time.monotonic()
            except Exception:
                if time.monotonic() - last_answer > SERVER_GONE_SECONDS:
                    break
            if not config.get("enabled"):
                break
            # Headset → speaker (or back) while it's on: follow whatever Windows plays through now.
            outputs = []
            try:
                wanted, outputs = read_outputs()
                if wanted != loopback["name"]:
                    close(audio, stream)
                    state["baseline"] = 0.0
                    audio, loopback, stream = open_default()
            except Exception:
                pass
            ips = chosen_ips()
            for ip in ips:
                if ip not in statuses:
                    send(ip, "devStatus", {})
            if time.monotonic() - last_scan > 30:
                scan()
                last_scan = time.monotonic()
            try:
                server("POST", {"device": loopback["name"], "outputs": outputs, "lan": [device for device, ip in lights.items() if ip in ips], "found": len(lights)})
            except Exception:
                pass
            time.sleep(POLL_SECONDS)
    finally:
        close(audio, stream)
        time.sleep(RELEASE_SECONDS)
        for ip in chosen_ips():
            restore(ip)
        time.sleep(0.3)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(0)
