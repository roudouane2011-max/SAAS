#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
EL GOLEA CLOUD — Video Game Lounge station agent (Wave 16, ADR-051).

Runs ON the station machine (PC mode) or on a small bridge box next to the
TV/console (bridge mode). It polls the platform every few seconds with the
station pairing token and executes queued control commands:

  PC mode     : 'unlock' hides the lock overlay, 'launch' starts the game/app
                (payload.app), 'lock' kills the tracked app + shows overlay.
  Bridge mode : 'power_on' / 'power_off' drive the TV/console power through
                the configured driver: Tasmota smart plug (HTTP), HDMI-CEC
                (cec-client), or a generic JSON webhook.

Consoles (PS5/Xbox) expose NO official lock API, so TV/console control is
power control — exactly like the smart-plug setups gaming lounges deploy.
The PC overlay is an application lock screen (it does not replace the
Windows logon); pair it with a password-less autologin account.

Config: edit the constants below OR set env vars (env wins), OR drop a
`gaming_agent.env` next to this file with KEY=VALUE lines.
Required: SERVER_URL, STATION_ID, TOKEN (from GamingView → ربط عامل جديد).
Optional: POLL_SECONDS (default 5), MODE ('pc'|'bridge', else server decides).

Usage:
  python gaming_agent.py            # run
  python gaming_agent.py --selftest # config/driver sanity check, then exit
Stdlib only — no pip installs. Python 3.9+.
"""
import json
import os
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request

VERSION = "1.0.0"

# ── Configuration (env / gaming_agent.env override these) ────────────────────
SERVER_URL = "http://100.74.170.116:3000"   # platform base URL (no trailing slash)
STATION_ID = ""                              # e.g. gm-station-1735... (shown at pairing)
TOKEN = ""                                   # pairing token, shown ONCE in GamingView
POLL_SECONDS = 5
MODE = ""                                    # 'pc' | 'bridge' | '' (server decides)


def _load_env_file():
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gaming_agent.env")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                os.environ.setdefault(key.strip(), value.strip())


_load_env_file()
SERVER_URL = os.environ.get("SERVER_URL", SERVER_URL).rstrip("/")
STATION_ID = os.environ.get("STATION_ID", STATION_ID)
TOKEN = os.environ.get("TOKEN", TOKEN)
MODE = os.environ.get("MODE", MODE)
try:
    POLL_SECONDS = max(1, int(os.environ.get("POLL_SECONDS", POLL_SECONDS)))
except ValueError:
    pass


def log(msg):
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


# ── HTTP client (stdlib) ──────────────────────────────────────────────────────
def api_post(path, body):
    req = urllib.request.Request(
        f"{SERVER_URL}{path}",
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {TOKEN}",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=10) as res:
        return json.loads(res.read().decode("utf-8"))


# ── Drivers ───────────────────────────────────────────────────────────────────
class BridgeDriver:
    """Power control for TV/console stations."""

    def __init__(self):
        self.driver = "tasmota"
        self.target = ""

    def configure(self, driver, target):
        self.driver = driver or "tasmota"
        self.target = target or ""

    def set_power(self, on):
        action = "power_on" if on else "power_off"
        if self.driver == "tasmota":
            if not self.target:
                raise RuntimeError("driverTarget (plug IP) is empty")
            cmd = "Power on" if on else "Power off"
            url = f"http://{self.target}/cm?cm={urllib.parse.quote(cmd)}"
            with urllib.request.urlopen(url, timeout=6) as res:
                res.read()
            return f"tasmota {cmd} @ {self.target}"
        if self.driver == "cec":
            logical = self.target or "0"
            cec_cmd = f"on {logical}" if on else f"standby {logical}"
            proc = subprocess.run(
                ["cec-client", "-s", "-d", "1"],
                input=(cec_cmd + "\n").encode("utf-8"),
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                timeout=15,
            )
            if proc.returncode != 0:
                raise RuntimeError(f"cec-client failed: {proc.stdout.decode('utf-8', 'replace')[:120]}")
            return f"cec '{cec_cmd}'"
        if self.driver == "webhook":
            if not self.target:
                raise RuntimeError("driverTarget (webhook URL) is empty")
            req = urllib.request.Request(
                self.target,
                data=json.dumps({"action": action}).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=6) as res:
                res.read()
            return f"webhook {action} @ {self.target}"
        raise RuntimeError(f"unknown driver: {self.driver}")


class PcController:
    """Lock overlay + game launch/kill for PC stations."""

    def __init__(self):
        self.launched_pids = []
        self.launched_images = set()
        self.locked = True
        self._tk_root = None
        self._overlay = None
        self._label = None

    # -- overlay (tkinter, main thread) --
    def build_overlay(self, station_label):
        try:
            import tkinter as tk

            root = tk.Tk()
            root.withdraw()
            win = tk.Toplevel(root)
            win.attributes("-fullscreen", True)
            win.attributes("-topmost", True)
            win.configure(bg="#0f172a")
            self._label = tk.Label(
                win,
                text=f"{station_label}\n\nالجلسة منتهية\nيرجى التوجه إلى الكاونتر لبدء جلسة جديدة",
                font=("Segoe UI", 28, "bold"),
                fg="#e2e8f0",
                bg="#0f172a",
                justify="center",
            )
            self._label.pack(expand=True)
            self._overlay = win
            self._tk_root = root
            root.after(400, self._sync_overlay)
        except Exception as err:  # headless / no tkinter → lock is a no-op overlay
            log(f"[pc] overlay unavailable ({err}); lock will only kill the app")
            self._tk_root = None

    def _sync_overlay(self):
        try:
            if self._overlay is not None:
                if self.locked:
                    self._overlay.deiconify()
                    self._overlay.lift()
                    self._overlay.focus_force()
                else:
                    self._overlay.withdraw()
            if self._tk_root is not None:
                self._tk_root.after(400, self._sync_overlay)
        except Exception:
            pass

    def run_ui(self):
        if self._tk_root is not None:
            self._tk_root.mainloop()

    # -- process control --
    def launch(self, app):
        if not app:
            raise RuntimeError("launch command without app path")
        if os.name == "nt" and app.lower().endswith((".exe", ".bat", ".lnk")):
            proc = subprocess.Popen([app])
            self.launched_pids.append(proc.pid)
            self.launched_images.add(os.path.basename(app).lower())
            return f"launched pid {proc.pid}"
        if os.name == "nt":
            os.startfile(app)  # noqa: S606 - operator-configured path
            self.launched_images.add(os.path.basename(app).lower())
            return "launched via shell"
        proc = subprocess.Popen([app])
        self.launched_pids.append(proc.pid)
        return f"launched pid {proc.pid}"

    def kill_tracked(self):
        killed = []
        for pid in self.launched_pids:
            try:
                if os.name == "nt":
                    subprocess.run(["taskkill", "/PID", str(pid), "/T", "/F"],
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=10)
                else:
                    os.kill(pid, 15)
                killed.append(pid)
            except Exception:
                pass
        self.launched_pids = []
        for image in self.launched_images:
            try:
                if os.name == "nt":
                    subprocess.run(["taskkill", "/IM", image, "/T", "/F"],
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=10)
                    killed.append(image)
            except Exception:
                pass
        self.launched_images = set()
        return killed

    def set_locked(self, locked):
        self.locked = locked
        if locked:
            self.kill_tracked()


# ── Agent core ────────────────────────────────────────────────────────────────
class Agent:
    def __init__(self):
        self.bridge = BridgeDriver()
        self.pc = PcController()
        self.mode = MODE or None
        self.status = "locked" if (MODE == "pc") else "unknown"
        self.station_label = STATION_ID

    def execute(self, command):
        ctype = command.get("type")
        payload = command.get("payload") or {}
        if self.mode == "bridge":
            if ctype == "power_on":
                note = self.bridge.set_power(True)
                self.status = "on"
                return True, note
            if ctype == "power_off":
                note = self.bridge.set_power(False)
                self.status = "off"
                return True, note
            return False, f"command {ctype} not applicable in bridge mode"
        # pc mode (default when server says pc or unknown)
        if ctype == "unlock":
            self.pc.set_locked(False)
            self.status = "unlocked"
            return True, "overlay hidden"
        if ctype == "lock":
            self.pc.set_locked(True)
            self.status = "locked"
            return True, "overlay shown, app killed"
        if ctype == "launch":
            note = self.pc.launch(payload.get("app", ""))
            self.status = "unlocked"
            return True, note
        return False, f"command {ctype} not applicable in pc mode"

    def poll_once(self):
        resp = api_post(
            f"/api/gaming/agent/{STATION_ID}/heartbeat",
            {"version": VERSION, "status": self.status},
        )
        data = resp.get("data") or {}
        if data.get("stationLabel"):
            self.station_label = data["stationLabel"]
        if not self.mode:
            self.mode = data.get("controlKind") or "pc"
            if self.mode == "pc" and self.pc._tk_root is None and not getattr(self.pc, "_overlay_built", False):
                self.pc._overlay_built = True
                threading.Thread(target=self._build_overlay_safe, daemon=True).start()
        self.bridge.configure(data.get("driver"), data.get("driverTarget"))
        for command in data.get("commands") or []:
            try:
                ok, note = self.execute(command)
            except Exception as err:
                ok, note = False, f"{type(err).__name__}: {err}"
            log(f"[cmd] {command.get('type')} -> ok={ok} ({note})")
            try:
                api_post(
                    f"/api/gaming/agent/{STATION_ID}/ack",
                    {"commandId": command.get("id"), "ok": ok, "note": note},
                )
            except Exception as err:
                log(f"[ack] failed for {command.get('id')}: {err}")
        return data

    def _build_overlay_safe(self):
        # tkinter must live in the main thread on most platforms; when the
        # poller runs in a thread we fall back to kill-only locking.
        log("[pc] overlay requires main-thread UI; running kill-only locking in thread mode")
        self.pc._overlay_built = False


def selftest():
    ok = True
    def check(label, good, extra=""):
        nonlocal ok
        print(f"{'OK ' if good else 'FAIL'}  {label} {extra}")
        ok = ok and good

    check("SERVER_URL set", bool(SERVER_URL), SERVER_URL)
    check("STATION_ID set", bool(STATION_ID), STATION_ID or "(pair from GamingView first)")
    check("TOKEN set", bool(TOKEN), f"(hint ••••{TOKEN[-4:]})" if TOKEN else "(shown once at pairing)")
    try:
        import tkinter  # noqa: F401
        check("tkinter available (PC overlay)", True)
    except Exception as err:
        check("tkinter available (PC overlay)", False, str(err))
    import shutil
    check("cec-client (optional, CEC driver)", True, shutil.which("cec-client") or "not found — Tasmota/webhook still work")
    print("selftest:", "PASS" if ok else "INCOMPLETE (config needed)")
    return 0 if ok else 1


def main():
    if "--selftest" in sys.argv:
        return selftest()
    if not (SERVER_URL and STATION_ID and TOKEN):
        print("Missing config: set SERVER_URL / STATION_ID / TOKEN (env, constants, or gaming_agent.env).")
        print("Pair the station from EL GOLEA CLOUD → صالة ألعاب الفيديو → ربط عامل جديد.")
        return 2

    agent = Agent()
    log(f"gaming-agent v{VERSION} starting — station {STATION_ID} @ {SERVER_URL} (mode={agent.mode or 'server-decides'})")

    if agent.mode == "pc":
        # Build the overlay on the MAIN thread; poll from a worker thread.
        agent.pc.build_overlay(agent.station_label)

        def worker():
            while True:
                try:
                    agent.poll_once()
                except Exception as err:
                    log(f"[poll] {err}")
                time.sleep(POLL_SECONDS)

        threading.Thread(target=worker, daemon=True).start()
        agent.pc.run_ui()
        return 0

    # bridge mode (or server-decided): simple blocking poll loop
    while True:
        try:
            agent.poll_once()
            if agent.mode == "pc" and agent.pc._tk_root is None:
                log("[pc] server reports pc mode but no main-thread UI in this run; kill-only locking active")
        except Exception as err:
            log(f"[poll] {err}")
        time.sleep(POLL_SECONDS)


if __name__ == "__main__":
    raise SystemExit(main())
