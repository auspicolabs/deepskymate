**Short answer:** for colorful DSS-style thumbs of the whole catalogue, expect roughly **~100 MB–700 MB** of image storage (not “database rows”), depending on resolution. Putting those blobs *inside* Postgres/Supabase tables is usually a bad idea — use object storage and keep only a path/URL in the DB (a few KB of metadata).

### What you have today
Thumbnails are **not stored**. They’re cut out on demand from DSS2 color via `/api/sky` (hips2fits / HiPS tiles), then cached briefly (server memory/`/tmp`, browser HTTP cache, mobile keeps last 8). Catalogue JSON is metadata only (~2 MB total).

### Catalogue scale
- **Core** (what imagers search first): **4,000+** objects  
- **Extended**: larger than core (together typically on the order of **~20k–25k** objects)

Exact count isn’t printed in the docs; it’s whatever `core.json` + `extended.json` currently contain.

### Rough size if you pre-generate JPEGs
Current app sizes are about **96 / 256 / 640 px** squares, JPEG quality ~82.

| What you store | Per image (typical) | ~4.5k core | ~25k full catalogue |
|---|---|---|---|
| Small picker thumb (96px) | ~3–8 KB (~5 KB avg) | **~20–35 MB** | **~100–150 MB** |
| List thumb (256px) | ~15–40 KB (~25 KB avg) | **~80–150 MB** | **~500–800 MB** |
| Click preview (640px) | ~60–150 KB (~90 KB avg) | **~300–500 MB** | **~1.5–3 GB** |

So:
- **Core + 256px colorful thumbs** → about **100–150 MB** (sweet spot for “instant thumbs”)
- **Full catalogue + 256px** → roughly **0.5–0.8 GB**
- **Full catalogue + large click previews** → multi‑GB

DB metadata (object id → storage path) is tiny: tens of KB to a few MB.

### Practical recommendation
1. Store images in **Supabase Storage / S3 / R2**, not as binary columns in the DB.  
2. Precompute **core only** first; generate extended on first view (or never).  
3. Keep **one size** for list thumbs (96 or 128–256); still fetch 640 only when the user opens preview, unless you want the multi‑GB cost.  
4. Check DSS2 redistribution terms if you host permanent copies (credit/licence already noted in the app).

If you say which set (core vs all) and which size (list only vs list+preview), I can narrow this to a single target number.