# Glycerins host

A PS4 console host. Open it on the console:

    https://<your-domain>/

- `/` - installer. reads the firmware out of the user agent, matches it against
  `chains.json`, logs the run, hands the browser to the chain page.
- `/status.html` - firmware matrix: webkit address coverage, kernel table
  availability, which chain covers what.
- `/dump.html` - recon dump. collects the page-visible console surface and can
  post it to a webhook you paste in (kept in that browser's localStorage).

Everything is static. There is no backend: firmware detection is done in the
browser by `assets/app.js`, payload metadata is `payload.json`, and the chain
list is `chains.json`.

## deploying

Any static host. Cloudflare Pages: point it at this repo, no build command,
output directory `/`.

## the chain

`chain/1400/` is not written here - it is the public 14.00-14.02 chain, pulled
in as-is and kept under its own authorship. It covers 14.00 and 14.02 only; the
installer will not hand a 14.04 console to it, because that kernel is not the
same one.
