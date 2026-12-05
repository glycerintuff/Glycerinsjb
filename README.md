# Glycerins host

**14.04 only.** Not 14.00, not 14.02, not 13.xx. Every page reads the firmware
out of the user agent and refuses to do anything if it is not 14.04 — a stage
written for one kernel build is not valid on another.

Live: https://glycerinsjb.pages.dev

## pages

| path | what it does |
| --- | --- |
| `/` | installer. reads the user agent, refuses anything but 14.04, one `location.replace` into the Glycerin lane. no countdown, no upload. |
| `/chain/1404/glycerin/` | the 14.04 Glycerin lane. proven WebKit r/w (`mem.js` read/write1/2/4/8), 15/15 gadgets. `kprobe` and `kfind` are read-only; the `glycerin` AIO landing pad is retained but closed. |
| `/chain/1404/glycerin/jb.html?afterglow=kprobe&log=1` | safe read-only base probe. |
| `/chain/1404/?v=b10` | legacy b10 dce stage. kept at the old path, not the installer target. |
| `/chain/1404/?stop=payload` | legacy b10 payload check. |
| `/chain/1404/lapse/` | LAPSE host page, Glycerin-branded. the AIO lane is dead on 14.04; the page is kept for the record. |
| `/dump` | inventory. percentage counter, then one `.txt` of everything the browser admits to. |
| `/status` | this console, the firmware matrix, the build. |
| `/t` | bare probe: no css, no external script, plain XHR. if `/` fails on a console, this tells you whether the console can reach the host at all. |

## what leaves the browser

One `.txt` attachment per console, per page. Nothing else — no loose messages,
no chunking, no beacons. The stage is a flight recorder: it writes the entire
trace, the recon bundle and the lane table into that one file, and mirrors the
trace to `localStorage` while it runs. A run that panics the console never
reaches `pagehide`, so the next visit recovers it and prepends it to that
run's file as `previous run (never uploaded)`. Still one attachment.

## support files

| file | used by |
| --- | --- |
| `chains.json` | the installer's handoff. source of truth for `host/server.py` too. |
| `site.json` | `status` — build number, chain entry, payload sha. |
| `payload.json` / `payload.bin` | legacy b10 payload metadata and container. the b10 stage refuses a container whose size word, zlib header or sha do not match. |
| `chain/1404/glycerin/goldhen.bin` | Glycerin lane payload (298,776 B). `chain/1404/glycerin/glycerin.bin` is the 641 B AIO landing pad. |
| `firmware.json` | per-firmware webkit addresses and kernel table availability. |

## state of 14.04

The installer enters the Glycerin lane. The WebKit primitive is proven on
hardware (`PRIMITIVE-OK`, 15/15 gadgets, libkernel re-aligned to `0x4000`);
`mem.js` exposes read/write1/2/4/8. The kernel is still closed: AIO delete
ESRCH, Prolapse ESRCH, UMTX SHM EINVAL, dce/kevent no hold, missing `/dev/apm`
and a closed AIO landing pad are recorded in the lane notes. `kprobe` and
`kfind` are the safe read-only runs; the `glycerin` link is retained for the
record and can panic.

The b10 dce stage remains at `/chain/1404/` as legacy. It opened `/dev/dce`,
`kqueue()` and swept filter ids `-47..-11`; it stopped at `FILTERS-LIVE` or a
clean failure and never patched the kernel. The installer no longer points at
it.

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
