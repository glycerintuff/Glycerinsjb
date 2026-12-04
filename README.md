# Glycerins host

**14.04 only.** Not 14.00, not 14.02, not 13.xx. Every page reads the firmware
out of the user agent and refuses to do anything if it is not 14.04 — a stage
written for one kernel build is not valid on another.

Live: https://glycerinsjb.pages.dev

## pages

| path | what it does |
| --- | --- |
| `/` | installer. detects the firmware, checks it against the 14.04 target, walks to the stage, hands off. |
| `/chain/1404/?v=b5` | the 14.04 stage. builds the bitmaprenderer/2d swap three ways and reports divergence for each. |
| `/dump` | inventory. percentage counter, then one `.txt` of everything the browser admits to. |
| `/status` | this console, the firmware matrix, the build. |
| `/t` | bare probe: no css, no external script, plain XHR. if `/` fails on a console, this tells you whether the console can reach the host at all. |

## what leaves the browser

One `.txt` attachment per console, per page. Nothing else — no loose messages,
no chunking, no beacons. `GJ.upload()` is the only path out and it returns
early for anything that is not a PlayStation user agent.

The stage uploads its own file containing the variants table, both pixel arrays
of every variant and the full trace, so a run can be diagnosed from the
attachment alone.

## support files

| file | used by |
| --- | --- |
| `chains.json` | the installer's handoff. source of truth for `host/server.py` too. |
| `site.json` | `status` — build number, chain entry, payload sha. |
| `payload.json` / `payload.bin` | payload metadata and the packaged payload itself. |
| `firmware.json` | per-firmware webkit addresses and kernel table availability. |

## state of 14.04

Userland surface is confirmed on hardware: the `bitmaprenderer` hand-off fires,
`getContext('2d')` re-enters and returns a context, and pixel readback works
(control canvas returns its own colour). What it produces is a **detached**
context, not a dangling one — build 5 checks all three constructions and finds
no divergence on any of them. See `docs/PS4_1404_LEADS.md`.

There is no kernel write. That is a separate bug for this firmware and nothing
served from a page can substitute for it.

## building

```
python tools/build_pages.py     # inlines theme + shim into every page under web/
```

Idempotent, and it walks every `.html` including the chain stage, so a new page
cannot ship unbuilt by being added in a directory nobody listed.

## deploying

Static host, no build step, no functions. Cloudflare Pages: repo
`glycerintuff/Glycerinsjb`, branch `main`, framework preset None, build command
empty, output directory `/`.
