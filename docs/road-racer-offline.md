# Optional offline browser prototype

Online Free Drive > World remains primary. World > Pobierz region is optional, requires an explicit download, and uses no installer. Four small genuine OpenStreetMap samples from Geofabrik extracts are available; these are not entire regions or countries. OSM PBF has no DEM, so all samples are explicitly flat, including Interlaken.

| Sample | Tiles | Bytes (manifest + gzip tiles) |
| --- | ---: | ---: |
| Węgorzewo, Mazury | 20 | 297,359 |
| Lipawa, Latvia | 20 | 691,563 |
| Kłajpeda, Lithuania | 30 | 683,873 |
| Interlaken, Switzerland | 36 | 1,343,316 |

An additional approximately 1.16 MB shell is shared. Each pack manifest records the date, exact geographic extent, dataset source, attribution, ODbL and hashes. Distinct from online OSM+DEM, downloaded areas use no external provider and no fictional roads. The rolling window keeps at most three active areas. Unsupported boundaries remain unavailable. Four regions maximum, 256 files and 120 MiB per pack, 15 MiB application shell and two shell versions. Maps represent the dated snapshot until removed/re-downloaded. Browser storage may be evicted. Downloads have progress/cancel/ready markers; remove/reset and explicit shell updates affect only Road Racer caches. No automatic background update.

Regenerate offline-shell.json after changes to referenced application/shared assets or version tokens: `node tests/build-offline-shell.cjs games/road-racer` and `node tests/build-offline-shell.cjs /path/to/public/arcade/road-racer`. Generate the public manifest in the public checkout because shared relative paths differ. Canonical LF text and exact gzip bytes have SHA256 manifests. Verify them against published assets before deployment. Worker scope is Road Racer only; normal visits are network-first and explicitly downloaded sessions cache-first.

With QA_ROOT pointing at the public mirror, QA_OUT at an output directory and Playwright installed, run `node tests/offline-region.browser.cjs` and `node tests/offline-all-regions.browser.cjs`. Actual desktop/mobile Chromium verified cancellation, app update, scope isolation, disconnected reload, physical transition across a real OSM seam in Węgorzewo, unsupported-coordinate rejection, deletion/reset, and every downloaded region starting and accelerating offline. No external provider requests or page errors in offline play. Complete-area datasets and downloadable elevation remain future work.
