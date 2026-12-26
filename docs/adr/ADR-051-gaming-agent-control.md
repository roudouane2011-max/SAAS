# ADR-051 — Gaming Station Agents: Remote Power & Lock Control (Wave 16)

**Status:** Accepted · **Date:** 2026-12-26 · **Supersedes:** none · **Context:** The owner wants the TV/console (or PC station) physically started and stopped from the program: starting a session from EL GOLEA CLOUD should turn the game on, and ending it should turn it off. Technical constraint, verified against vendor documentation: **neither Sony nor Microsoft exposes an official API to lock a console or launch/block games remotely** — this is why every global gaming-café product (iCafeCloud, GameBiller, CafeTimer) ships a local client agent instead of a cloud integration. The realistic control surface is therefore: PC stations → local lock overlay + app launch/kill; TV/console stations → **power** via a bridge device on the lounge LAN (Tasmota smart plug, HDMI-CEC adapter, or any HTTP webhook bridge). Cutting power is what actually prevents play, and it is also how the reference products' console support works in practice.

## Decision (Wave 16)

- **Per-station pairing**: `POST /api/gaming/stations/:id/agent/pair` mints a 24-byte random token, stores only its SHA-256 hash (+ 4-char hint), and returns the plaintext **once**. Revoke/renew from the same panel; audit entries never contain the token. Authentication for agent calls is timing-safe (`crypto.timingSafeEqual`) and station-scoped.
- **Pull protocol (NAT-friendly)**: the agent (`agent/gaming_agent.py`, Python stdlib only) polls `POST /api/gaming/agent/:id/heartbeat` every ~5 s with its Bearer token. The server records presence/version/status, and heartbeat **delivers pending commands** (marking them delivered) plus the live-session summary for the overlay. Execution results return via `/ack` (acked/failed + note). No inbound ports are needed in the lounge; the server never dials out.
- **Commands** (`gamingCommands`): `unlock`, `lock`, `launch`, `power_on`, `power_off` with status pending→delivered→acked/failed and a source (`session_start`, `session_stop`, `manual`). Offline agents accumulate commands that flush on next contact; the board shows the pending count and online/offline state (30 s presence window).
- **Automatic policy hooks**: session start/stop consult the station control policy (`controlEnabled`, `controlKind` pc|bridge, `driver` tasmota|cec|webhook, `driverTarget`, `powerOnStart`, `powerOffOnStop`, `lockOnStop`) — PC: unlock (+ auto-launch of `driverTarget` app path when set) / lock; bridge: power_on / power_off. Manual counter commands are always available as operator override. Disabled control ⇒ zero commands (Wave 15 behaviour unchanged).
- **Agent program** (`agent/gaming_agent.py` + `agent/README.md`): PC mode = tkinter fullscreen lock overlay + process launch/kill (taskkill tree); bridge mode = Tasmota `GET /cm?cm=Power on/off`, HDMI-CEC via `cec-client`, or JSON webhook. `--selftest` sanity mode; config via constants/env/`gaming_agent.env`.
- **Frontend**: station cards show agent presence, pending count and manual power/lock buttons; the stations admin gains a collapsible per-station panel (policy form, pair/renew/revoke, one-time token panel with copy + ready-made agent config snippet).

## Verification

New suite `scripts/verify-gaming-agent-16.mjs` (unit: auto-command generation per kind/policy, hash-only tokens, heartbeat delivery, ack scoping, revoke; HTTP: pairing RBAC 403, token 401s, full start→power_on→ack→stop→power_off loop, manual commands, cross-tenant 404; source asserts on view/agent): green. **`npm run verify`: 47/47 suites passed** (Wave 15 suite still green). `tsc` clean; build clean (GamingView chunk 42.9 kB; entry unchanged ~326 kB).

## Consequences / deferred

- Real-hardware acceptance still needs one lounge-side run: pair a PC (overlay + launch) and one TV/console plug (Tasmota), then start/stop from the counter. The protocol is fully covered by the suite; the drivers are thin stdlib calls.
- The PC overlay is an application lock, not a Windows logon lock (`LockWorkStation` would strand password-less autologin stations); documented in `agent/README.md`.
- Distribution of the agent binary (PyInstaller) rides on Wave 14B downloads later; until then it ships in the repo/ZIP.
- Wake-on-LAN power-on for PCs is not emitted (no configured MAC field yet); PC start relies on the always-on station + overlay unlock.
