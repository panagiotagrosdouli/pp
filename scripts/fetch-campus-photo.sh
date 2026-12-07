#!/usr/bin/env bash
set -euo pipefail
mkdir -p public/media
target=public/media/duth-campus-2026.jpg
sha=be33ef5aac499b5dc4c17269bea11b22f085c47d
if test -f "$target" && printf '%s  %s\n' "$sha" "$target" | sha1sum -c -; then
  echo "Verified existing aerial photograph"
else
tmp="$(mktemp public/media/duth-campus-XXXXXX)"
trap 'rm -f "$tmp"' EXIT
curl --fail --location --retry 3 --retry-all-errors --connect-timeout 15 --max-time 60 \
  --user-agent 'PanagiotaPortfolio/1.0 (CC0 campus reference; https://github.com/panagiotagrosdouli/personalportfolio)' \
  'https://upload.wikimedia.org/wikipedia/commons/3/3f/Democritus_University_of_Thrace_buildings_in_Xanthi.jpg' -o "$tmp"
printf '%s  %s\n' "$sha" "$tmp" | sha1sum -c -
mv "$tmp" "$target"
fi
