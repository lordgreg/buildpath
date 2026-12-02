# Brand Assets — ExileFoundry

| **Brand name** | ExileFoundry |
| **Tagline** | Forged by AI. Validated by data. |

## Approved asset

- **Variant**: #3 (approved by owner)
- **Source**: <https://github.com/user-attachments/assets/e9a740e2-7b89-43e4-9779-b4ca30192d34>
  - 1254×1254 RGB PNG, downloaded verbatim with `curl`
- **Generated files** (all in `public/brand/`):

  | File | Size | Purpose |
  |------|------|---------|
  | `exilefoundry-icon-1254.png` | 1254×1254 px, 2.5 MiB | Master icon; exact byte-copy of source |
  | `exilefoundry-icon-512.png` | 512×512 px, 459 KB | Truecolour display icon; `-strip -depth 8` |
  | `exilefoundry-icon-192.png` | 192×192 px | Smaller display icon |
  | `favicon-32.png` | 32×32 px | Browser tab favicon |
  | `favicon-16.png` | 16×16 px | Small favicon |
  | `favicon.ico` | 48/32/16 px | Multi-size favicon |
  | `apple-touch-icon.png` | 180×180 px | iOS home screen icon (opaque background) |
  | `exilefoundry-icon-512.webp` | 512×512 px, 61 KB | Preferred web alternative, quality 82 |
  | `og-image.png` | 1200×630 px | Open Graph preview image |

## Palette

Top 5 dominant colours from `exilefoundry-icon-512.png` (histogram, pixel count):

| Pixels | Hex | sRGB |
|--------|-----|------|
| 16182 | `#070708` | `rgb(7,7,8)` |
| 15621 | `#050403` | `rgb(5,4,3)` |
| 12668 | `#0C0A0A` | `rgb(12,10,10)` |
| 11699 | `#130C0B` | `rgb(19,12,11)` |
| 7485 | `#0B0504` | `rgb(11,5,4)` |

- **Site base colour**: `#0f1115` (ink)
- **Gold accent**: not present in the approved artwork

## Usage rules

- **Clear space**: minimum 25% of icon height around the logo mark
- **Minimum digital size**: 32px at any resolution; do not scale below this limit
- **Recolouring**: never recolour the logo or add a stroke/outline
- **Background**: never place on a background that implies Grinding Gear Games affiliation

## Rights

- Owner-supplied original artwork for this project; no third-party or GGG artwork.
- **ExileFoundry is not affiliated with or endorsed by Grinding Gear Games.**
- **Name/rights checklist for release gate** (recorded in issue #146):
  - Trademark/name availability sign-off — owner approval
  - Asset provenance sign-off — owner approval, source recorded above

## File regeneration

All files are regenerated from the source PNG using the following ImageMagick commands:

```bash
# Download source (master)
curl -L -o /tmp/exilefoundry-source.png \
  "https://github.com/user-attachments/assets/e9a740e2-7b89-43e4-9779-b4ca30192d34"

# Master copy (exact byte copy)
cp /tmp/exilefoundry-source.png public/brand/exilefoundry-icon-1254.png

# Scaled icons (example: 512px)
magick public/brand/exilefoundry-icon-1254.png -resize 512 -strip -depth 8 \
  public/brand/exilefoundry-icon-512.png

# WebP (512px, quality 82)
magick public/brand/exilefoundry-icon-1254.png -resize 512 -strip -quality 82 \
  public/brand/exilefoundry-icon-512.webp

# og-image.png (1200×630: #0f1115 background, 1px #2a2f3a border, icon centered)
# (composited via Python/imwrite for proper pixel-level control)

# Favicons (example: 32px)
magick public/brand/exilefoundry-icon-1254.png -resize 32 \
  public/brand/favicon-32.png

# apple-touch-icon (180×180, opaque, no transparency)
magick public/brand/exilefoundry-icon-1254.png -background white -flatten +repage \
  -resize 180 public/brand/apple-touch-icon.png
```