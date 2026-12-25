set -euo pipefail
mode="$1"
out="$RUNNER_TEMP/d110/$mode"
profile="$RUNNER_TEMP/d110-$mode-profile"
mkdir -p "$out" "$profile"
args=()
if [ "$mode" = dark ]; then args+=(--force-dark-mode); export GTK_THEME=Adwaita:dark; else export GTK_THEME=Adwaita; fi
files=()
for theme in minimal brutalist glass classic craft dossier; do files+=("file://$RUNNER_TEMP/d110/export/$theme.html"); done
google-chrome --no-sandbox --no-first-run --no-default-browser-check --disable-background-networking --disable-sync --disable-component-update --disable-default-apps --no-proxy-server --host-resolver-rules="MAP * ~NOTFOUND, EXCLUDE localhost" --remote-debugging-port=0 --user-data-dir="$profile" --window-position=0,0 --window-size=1280,800 "${args[@]}" "${files[@]}" >"$out/chrome.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true' EXIT
node tools/d110-tabcheck.mjs "$profile" "$out"
sleep 3
/usr/bin/python3 - "$out" <<'PY'
from PIL import ImageGrab
import sys
im=ImageGrab.grab()
im.save(sys.argv[1]+"/full-browser.png")
im.crop((0,0,im.width,115)).save(sys.argv[1]+"/native-tabs.png")
PY
