#!/bin/bash
# Build the stand-alone Tiviot Dale site (for the charliebrikstudios/tiviot-dale repo, GitHub Pages on main):
# index.html, js/ (the shared engine) and only the assets the page needs, in the layout of underbank-lofts/.
# Usage: tools/bundle_tvd.sh OUT_DIR
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd); OUT=${1:?out dir}
mkdir -p "$OUT/js" "$OUT/assets"
cp "$ROOT/3d/tiviot-dale.html" "$OUT/index.html"
rm -rf "$OUT/js" && cp -r "$ROOT/3d/js" "$OUT/js"
# the Underbank Lofts asset set (the same Stockport world) less its own sales files, plus Tiviot Dale's own
( cd "$ROOT/underbank-lofts/assets" && find . -type f | sed 's#^\./##' ) | grep -vE '^(pano/ubl|cgi/ubl|plans/ubl|plans/osl_|floors/ubl|brand_ubl)' > /tmp/tvd_assets.txt
printf '%s\n' brand_tvd.png cgi/tvd_cgi_2k.jpg scans/index.json >> /tmp/tvd_assets.txt
( cd "$ROOT/3d/assets" && while read -r f; do [ -f "$f" ] && mkdir -p "$OUT/assets/$(dirname "$f")" && cp "$f" "$OUT/assets/$f"; done < /tmp/tvd_assets.txt )
# the cache-bust: every ?v= in the page and the engine set to now, so browsers load the new round (master guide)
V=${V:-$(date +%s)}; grep -rl "v=17966[0-9]*" "$OUT/index.html" "$OUT/js" | xargs sed -i -E "s/v=17966[0-9]+/v=$V/g"
echo "bundle: $(du -sh "$OUT" | cut -f1) in $OUT"
