# Nestwise — Prebid wrapper testbed

A fictional Australian property portal (home / search results / property detail) wrapped around a
configurable Prebid.js header bidding stack. The site is there to give the wrapper somewhere
realistic to run: top leaderboard, results feed with in-feed ads, sticky right rail, in-article MREC
and an outstream video slot.

Live pages: `index.html`, `search.html`, `property.html`.
Full documentation with a config reference and test recipes: **[README.html](README.html)** (rendered
on the site).

## Reviewing changes before they go live

The live site is whatever is on `main`. Work happens on a branch, and
`.github/workflows/preview.yml` publishes that branch to its own URL:

```
https://lewisalee87.github.io/preview/<branch-slug>/publisher/
```

`/preview/` lists what is currently published. Every preview page shows a **PREVIEW** banner
bottom-left with a link back to the live site. Merging the pull request is what changes the live
site; closing it deletes the preview. Previews are committed to `main` under `preview/` because
GitHub Pages serves only one branch — the live `publisher/` directory is never touched.

## Layout

| Path | Purpose |
| --- | --- |
| `prebid-wrapper/config.js` | Defaults, localStorage persistence, `?pbcfg=` and query-string overrides, share URLs |
| `prebid-wrapper/slots.js` | Slot inventory — sizes per device band, GAM paths, lazy/ATF flags, floors |
| `prebid-wrapper/bidders.js` | Bidder catalogue and per-slot param derivation |
| `prebid-wrapper/wrapper.js` | The wrapper — ad units, Prebid load + `setConfig`, GPT, lazy load, refresh, mock demand, instrumentation |
| `prebid-wrapper/lab.js` | The Prebid Lab control panel |
| `assets/js/site.js` | Publisher-side rendering and page first-party data |

## Running it

Any static server works — there is no build step.

```sh
python3 -m http.server 8000
# then open http://localhost:8000/publisher/
```

Open the Lab with the floating button, the "Prebid Lab" nav button, or `Ctrl+Shift+P`. Tabs: Auction,
GPT, Setup, Bidders, Privacy & IDs, Log, JSON.

## GAM account and currency

Setup → **GAM account** points GPT at your own network: change the network code and every slot's ad
unit path is remapped, keeping the inventory structure from `slots.js`. A path template
(`{network}` / `{slot}` / `{page}` tokens), per-slot path overrides and a publisher provided ID field
cover inventory named differently.

Setup → **Currency** has separate **bid currency** and **ad server currency** selectors (USD or AUD).
Prebid's currency module engages by itself when they differ, using a static, editable rate table so
conversions stay identical run to run. Converted bids show both values in the Auction tab.

## GPT tab

Everything Google's Publisher Console shows, alongside the Prebid data: GPT version, network,
correlator, SRA and initial-load state, PPID, page-level key-values; then per slot the requested ad
unit path, sizes, google query id, in-view percentage, a timeline (requested → response → render →
onload → viewable), full delivery details (line item, creative, advertiser, campaign, backfill, label
and yield group IDs) and the slot's own targeting including the `hb_*` keys.

## Mock demand

Mock bidding is on by default: the wrapper builds Prebid `debugging.intercept` rules so bid requests
are answered locally. The auction, price granularity, targeting keys, ad server hand-off and
rendering are all still real. Fill rate, CPM range, latency, timeout rate and deal rate are
adjustable in the Lab, and a non-zero seed makes an auction repeatable. `?pbmock=0` calls the real
bidder test endpoints instead.

## Before using real inventory

The bidder params in `bidders.js` are the public test credentials from the Prebid.js integration
examples, and the GAM paths are Prebid's own test ad units (`/19968336/header-bid-tag-*`). Replace
both, add GAM price-priority line items keyed on `hb_pb`, and swap the jsDelivr all-modules bundle
(~3 MB) for a build containing only the adapters you use.

## Query-string shortcuts

`?pbtimeout=` · `?pbmock=0` · `?pbadserver=none` · `?pbversion=` · `?pbbidders=` · `?pbgranularity=`
· `?pblazy=0` · `?pbrefresh=1` · `?pbfloors=1` · `?pbs2s=1` · `?pbconsent=static` · `?pbdebug=0` ·
`?pbnetwork=<gam network code>` · `?pbcur=AUD` · `?pbadcur=USD` · `?pbcfg=<base64>`

See [README.html](README.html) for what each one does and for test recipes.
