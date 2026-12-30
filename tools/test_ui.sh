#!/usr/bin/env bash
# Browser tests (B9) and renderer unit tests for the course app.
#
#   tools/test_ui.sh                      build to a scratch path, run the unit tests and the Chromium suite
#   tools/test_ui.sh --browser firefox    the same suite in Firefox (WebKit needs system libraries this sandbox lacks)
#   tools/test_ui.sh --only keyboard      run the browser tests whose name contains "keyboard"
#   tools/test_ui.sh --quick              walk only the key screens instead of every route
#   UI_SCREENS=/path tools/test_ui.sh     also save review screenshots there (default: $OUT_DIR/screens)
#
# Never writes genai-llm-engineering-course.html: the app is built to $UI_APP (default /root/.cache/preview/ui-test.html).
# Prints a summary and exits non-zero when any check fails.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
[ -f /root/.cache/tools/env.sh ] && source /root/.cache/tools/env.sh
PY="${COURSE_PY:-/root/.cache/venvs/course/bin/python}"
command -v "$PY" >/dev/null 2>&1 || PY=python3
APP="${UI_APP:-/root/.cache/preview/ui-test.html}"
OUT_DIR="$(dirname "$APP")"
SCREENS="${UI_SCREENS:-$OUT_DIR/screens}"
mkdir -p "$OUT_DIR"

# Fonts: this sandbox has a single font (Noto Sans), which lacks ≈ ≤ → ✓ ✗ and has no monospace face, so headless
# Chromium draws blanks where Windows, macOS, iOS and Android draw those glyphs. When matplotlib's DejaVu fonts are
# available, add them as fallbacks (for the browser run only) so the screenshots look like a real machine.
if [ -z "${FONTCONFIG_FILE:-}" ] && command -v fc-list >/dev/null 2>&1 && [ -z "$(fc-list ':charset=2248' 2>/dev/null)" ]; then
  MPL_FONTS="$("$PY" -c 'import matplotlib, os; print(os.path.join(os.path.dirname(matplotlib.__file__), "mpl-data", "fonts", "ttf"))' 2>/dev/null || true)"
  if [ -n "$MPL_FONTS" ] && [ -f "$MPL_FONTS/DejaVuSans.ttf" ]; then
    mkdir -p "$OUT_DIR/fonts" "$OUT_DIR/fontconfig-cache"
    ln -sf "$MPL_FONTS"/DejaVuSans.ttf "$MPL_FONTS"/DejaVuSans-Bold.ttf "$MPL_FONTS"/DejaVuSansMono.ttf "$MPL_FONTS"/DejaVuSansMono-Bold.ttf "$OUT_DIR/fonts/"
    cat > "$OUT_DIR/fonts.conf" <<EOF
<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <include ignore_missing="yes">/etc/fonts/fonts.conf</include>
  <dir>$OUT_DIR/fonts</dir>
  <cachedir>$OUT_DIR/fontconfig-cache</cachedir>
</fontconfig>
EOF
    export FONTCONFIG_FILE="$OUT_DIR/fonts.conf"
    echo "fonts: added DejaVu Sans as a symbol fallback for the browser tests (the sandbox's only font lacks ≈ ≤ → ✓ ✗)"
  fi
fi

status=0
summary=()
step() { # name, command...
  local name="$1"; shift
  echo "== $name"
  if "$@"; then summary+=("PASS  $name"); else summary+=("FAIL  $name"); status=1; fi
}

step "build to $APP" "$PY" tools/build.py --out "$APP" --quiet
if [ ! -f "$APP" ]; then echo "build failed: no $APP"; exit 1; fi
step "diagram renderer unit tests" node tests/unit/diagram.test.mjs
step "Markdown list rendering unit tests" "$PY" tests/unit/markdown_lists.test.py
step "lab lock-file packing unit tests" "$PY" tests/unit/labfiles.test.py
step "validator build-check unit tests" "$PY" tests/unit/validate_checks.test.py
for t in tests/unit/widgets/*.test.mjs; do
  [ -e "$t" ] && step "widget unit test $(basename "$t" .test.mjs)" node "$t"
done
step "browser tests (B9)" node tests/ui/run.mjs --app "$APP" --screens "$SCREENS" "$@"

echo
echo "Summary"
printf '  %s\n' "${summary[@]}"
[ $status -eq 0 ] && echo "All checks passed." || echo "Some checks failed."
exit $status
