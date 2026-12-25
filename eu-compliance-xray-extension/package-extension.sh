#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DIST_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)/dist"
mkdir -p "${DIST_DIR}"

VERSION="$(node -p "require('${SCRIPT_DIR}/manifest.json').version")"
OUT_CHROMIUM="${DIST_DIR}/liebreich-eu-compliance-xray-chrome-edge-v${VERSION}.zip"
OUT_FIREFOX="${DIST_DIR}/liebreich-eu-compliance-xray-firefox-v${VERSION}.zip"

rm -f "${OUT_CHROMIUM}" "${OUT_FIREFOX}"

# 1. Chrome Web Store + Microsoft Edge Add-ons ($0 fee!) MV3 bundle
(
  cd "${SCRIPT_DIR}"
  zip -r -X "${OUT_CHROMIUM}" \
    manifest.json \
    background \
    lib \
    popup \
    sidepanel \
    styles \
    icons \
    -x "*.DS_Store" \
    -x "*Thumbs.db" \
    -x "*.map"
)

# 2. Mozilla Firefox Add-ons (AMO, $0 fee!) MV3 bundle with sidebar_action + gecko metadata
TMP_FF="$(mktemp -d)"
trap 'rm -rf "${TMP_FF}"' EXIT
cp -r "${SCRIPT_DIR}/background" "${SCRIPT_DIR}/lib" "${SCRIPT_DIR}/popup" "${SCRIPT_DIR}/sidepanel" "${SCRIPT_DIR}/styles" "${SCRIPT_DIR}/icons" "${TMP_FF}/"

node -e '
const fs = require("fs");
const m = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
delete m.side_panel;
m.permissions = m.permissions.filter((p) => p !== "sidePanel");
m.sidebar_action = {
  default_title: "Liebreich EU Compliance X-Ray",
  default_panel: "sidepanel/sidepanel.html",
  default_icon: m.icons
};
m.background = {
  scripts: ["background/service-worker.js"],
  type: "module"
};
m.browser_specific_settings = {
  gecko: {
    id: "eu-compliance-xray@liebreichsoftware.com",
    strict_min_version: "121.0",
    data_collection_permissions: {
      required: ["none"]
    }
  }
};
fs.writeFileSync(process.argv[2], JSON.stringify(m, null, 2) + "\n", "utf8");
' "${SCRIPT_DIR}/manifest.json" "${TMP_FF}/manifest.json"

(
  cd "${TMP_FF}"
  zip -r -X "${OUT_FIREFOX}" \
    manifest.json \
    background \
    lib \
    popup \
    sidepanel \
    styles \
    icons
)

echo "Packaged Chromium (Chrome + \$0 Edge Add-ons): ${OUT_CHROMIUM}"
echo "Packaged Firefox (\$0 AMO MV3):               ${OUT_FIREFOX}"
ls -lh "${OUT_CHROMIUM}" "${OUT_FIREFOX}"
