# Glycerins host

**14.04 only.** Not 14.00, not 14.02, not 13.xx. The page reads the firmware out of
your user agent and refuses to do anything if it is not 14.04 - a kernel stage
written for one build is not valid on another.

Live: https://glycerinjv.pages.dev

## pages

- `/` - installer. detects the firmware, checks it against the 14.04 target,
  logs the run, and hands off to the 14.04 stage when one is present.
- `/status.html` - firmware matrix: webkit address coverage, kernel table
  availability.
- `/dump.html` - recon dump. collects the page-visible console surface and can
  post it to a webhook pasted into the page.

Every run ships its transcript to the webhook in `assets/app.js` (`LOG_URL`) so
you can see what the console did after the fact - including when it navigates
away mid-chain.

## state of 14.04

Userland is solved on 14.04: the bitmaprenderer UAF gives a read/write primitive,
the WebKit base leaks, and 15/15 gadgets verify on a real console (see
`reports/seeds_findings.json`). The kernel lane is not landed yet - `-16..-23`
kqueue filters accept `EV_ADD` on `/dev/dce`, `N0VA` leaves a survivor in zone
128, and `LAPSE14` lands a marker plus a heap leak. Details and the run order
are in `docs/PS4_1404_LEADS.md`.

## deploying

Static host, no build step, no functions. Cloudflare Pages: repo
`glycerintuff/Glycerinsjb`, framework preset None, build command empty, output
directory `/`.
