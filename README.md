# Glycerins host

**14.04 only.** Not 14.00, not 14.02, not 13.xx. Every page reads the firmware
out of the user agent and refuses to do anything if it is not 14.04 — a stage
written for one kernel build is not valid on another.

Live: https://glycerinsjb.pages.dev

## pages

| path | what it does |
| --- | --- |
| `/` | installer. reads the user agent, refuses anything but 14.04, one `location.replace` into the stage. no countdown, no upload. |
| `/chain/1404/?v=b10` | the 14.04 stage. loads + verifies the payload container, then WebKit r/w -> syscall bridge -> `/dev/dce` kqueue sweep. ships one file with the whole run. |
| `/chain/1404/?stop=payload` | payload check only: fetch `payload.bin`, verify entry byte, size word, zlib header and sha256, stop before any exploit. |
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
| `payload.json` / `payload.bin` | payload metadata (size, sha, container layout) and the packaged payload itself. the stage refuses a container whose size word, zlib header or sha do not match. |
| `firmware.json` | per-firmware webkit addresses and kernel table availability. |

## state of 14.04

The WebKit primitive is proven on hardware (`PRIMITIVE-OK`, 15/15 gadgets,
libkernel re-aligned to `0x4000`). What was missing was a kernel stage: afterglow
carries an apm-UAF for 14.00/14.02 whose device is not present on 14.04
(`ag probe apm refused, errno 2`). Build 9 drops that stage and drives the lane
`seeds.log` already left open: `open("/dev/dce")`, `kqueue()`, and a
`kevent` sweep over filter ids `-47..-11`, from the WebKit process itself.

No 14.04 kernel RVA is used, because the dce filters are reached by syscall
number, not by kernel offset. The stage stops at `FILTERS-LIVE` (filters accept
`EV_ADD`), `CANARY-WRITE` (a filter wrote into a user buffer), or a clean
failure. It does not patch the kernel and does not claim GoldHEN loaded. The
canvas/`bitmaprenderer` construction is retired: it only ever produced a
detached context.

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
