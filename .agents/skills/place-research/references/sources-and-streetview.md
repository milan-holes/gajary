# Sources, Audit Checklist, and Street View Free-Tier Rules

## 1. Open geographic & official sources

### Slovakia (default)
- **Overture Maps (OSM + Microsoft + RÚIAN/register of addresses):** fetched
  automatically by `scripts/build_place.py fetch <id>`.
- **Aerial imagery:** Esri World Imagery (fetched by `build_place.py aerial <id>`
  for roof colours and tree canopies; keep `.splash-credits` in `index.html`).
- **Lidar building roof traces:** ÚGKK SR LLS traced by Freemap Slovakia
  (`download.freemap.sk/lidar-budovy/<square>.geojson`, 20 km JTSK squares,
  CC BY 4.0) → `scripts/place_survey.py roofs`.
- **Cadastral parcels:** ÚGKK SR INSPIRE Cadastral Parcels
  (`opendata.skgeodesy.sk/static/INSPIRE/Cadastral_parcels/`, CC BY 4.0) →
  `scripts/place_survey.py plots`.
- **Heritage & local facts (look-only unless open licence):**
  - Official municipal/city site (`obec-*.sk`, `*.sk`), coat of arms, annual
    calendar of cultural and sports events (*kalendár podujatí*).
  - `pamiatkynaslovensku.sk`, `e-obce.sk`, Wikipedia, Wikimedia Commons (open
    photos of churches, squares, stations, châteaux).
  - Public transport: IDS BK (`idsbk.sk`), Arriva, ZSSK timetables & station
    names.
  - Local football/sports: Sportnet (`sportnet.sme.sk`) for real club name,
    division, jersey colours, and stadium address.

### Outside Slovakia
- Check the country's national open geospatial portal for: (1) open LiDAR/DSM or
  3D building models (LoD1/LoD2), (2) open cadastral parcel polygons, and
  (3) open address register.
- Where a survey does not exist, fall back to Overture + OSM + aerial and state
  clearly in the wiki page which layers are measured vs estimated.

## 2. Street-by-street geometry & visual audit checklist

Run this check across **every named street** after building `<id>-map.json`
(lessons learned from auditing Gajary, Kostolište, Jakubov, and Malacky):

- **Street names:** Merge spelling/capitalisation/diacritic variants with
  `streetNames` in `scripts/places/<id>.json` (e.g. `Na Brehu` → `Na brehu`).
- **Road widths & links:** Flag residential/living streets narrower than ~4.2 m
  or clipped by default widths; verify border roads connect cleanly to
  neighbouring places and spawns do not sit in walls or fences.
- **Road-blocking footprints:** Drop ML/lidar building slivers overlapping
  drivable carriageways.
- **Trees on roads/sidewalks:** Ensure aerial canopy trees are filtered off
  carriageways and narrow paved sidewalks.
- **Lidar false buildings:** Drop green aerial tree canopies falsely traced as
  small lidar buildings (`place_survey.py`).
- **Collapsed eaves:** Check for tall buildings (> 4 m) with tiny eave height
  (< 2 m) producing giant ground-level A-frames (`lidar_buildings.py`).
- **Flat vs gabled roofs:** Verify *paneláky* (multi-storey apartment blocks),
  halls, hospitals, supermarkets, and tall untagged blocks (≥ 15 m) are flat
  where reality is flat; override specific OSM IDs with `roofFlat` when needed.
- **Tall unmatched sheds:** Verify lidar pieces ≥ 6.5 m inherit their neighbour
  kind or become `industrial`, not giant `shed` boxes.
- **Fences & barriers (`unfenced`):** Cut `unfenced` circles out of both
  cadastral `fences` and stale OSM `barriers` around spawns, churchyards,
  cultural houses, stations, sports arenas, and public squares so players and
  AI are never trapped.
- **Missing POI names & types:** Check unnamed municipal halls, schools,
  churches, stadiums, and shops against online sources; add verified public
  names to `named` in `scripts/places/<id>.json` (never private people's names).

## 3. Google Street View API — free usage tier & ToS rules

Verified Google Maps Platform pricing structure (per-SKU monthly free caps;
replaces the legacy \$200 credit):

| API / Endpoint | Free Tier | Paid Rate After Cap | Allowed Use Here |
|---|---|---|---|
| **Maps Embed API** (`/maps/embed/v1/streetview`) | **Free, unlimited** | \$0 | In-game live view & report mode (`src/ui/StreetView.ts`). |
| **Street View Static Metadata** (`/maps/api/streetview/metadata`) | **Free, unlimited** | \$0 | Road centerline snap checks, coverage checks, `pano_id` + capture date manifests. |
| **Street View Static API** (`/maps/api/streetview` images, Essentials) | **10,000 req/month** | \$7.00 / 1,000 | **Targeted, hard-capped spot-checks only** (≤ 1,000 pictures a month in all). |

### Mandatory safeguards
1. **Never print, copy, or commit `.env` or `.env.local`.** Read
   `VITE_GOOGLE_MAPS_API_KEY` inside the process only.
2. **Metadata first, always:** Call `/streetview/metadata` (free) before any
   Static image request so you never spend image quota on `ZERO_RESULTS`,
   indoor panos (`source=outdoor`), or duplicate `pano_id`s. Note that
   `source=outdoor` can still return user-uploaded `CAoS...` photospheres
   (often business interiors); filter for official 22-character Google Street
   View car `pano_id`s (not starting with `CAoS`) before requesting a Static
   image.
3. **Hard-cap every script:** Any validation script that calls `/streetview`
   must enforce an explicit `--max-images` limit (default ≤ 50–200 a run) and abort
   before exceeding it. Never run bulk loops over all streets of a town.
4. **No image caching or storage (Google Maps Platform ToS 3.2.3(b)):**
   - Do **not** save, archive, commit, or ship Static Street View images.
   - Only `pano_id` (plus snapped coordinates and capture date from `/metadata`)
     and derived factual observations (storey count, roof form, facade colour,
     fence type, shop sign text) may be written to repo files or the wiki.
   - If an image is fetched temporarily for visual inspection during an audit,
     keep it outside the repo (or in memory) and delete it immediately once the
     observations are recorded.
5. **Cloud Console safety net (recommended to the user):** In Google Cloud
   Console → *APIs & Services → Street View Static API → Quotas*, set a hard
   daily cap (e.g. 300/day, ~9,000/month) so total spend stays strictly **\$0**.
6. **Still forbidden:** Scraping Google Maps web pages, working around
   automated-browser blocks, bulk downloading Street View tiles, or running
   `scripts/capture_streetview_frames.mjs`.
