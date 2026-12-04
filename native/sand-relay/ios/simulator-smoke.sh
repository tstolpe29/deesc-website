#!/bin/bash
# Capture the actual native app on available iPhone/iPad simulators; no signing/upload.
set -euo pipefail
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
APP="$SCRIPT_DIR/build/Simulator/Build/Products/Debug-iphonesimulator/SandRelay.app"
EVIDENCE="$SCRIPT_DIR/build/evidence"
test -d "$APP" || { echo 'Run check-ios.sh first.' >&2; exit 1; }
mkdir -p "$EVIDENCE"
BUNDLE_ID=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$APP/Info.plist")
xcrun simctl list devices available --json > "$EVIDENCE/simulator-devices.json"
python3 - "$EVIDENCE/simulator-devices.json" > "$EVIDENCE/selected-devices.tsv" <<'PY'
import json, re, sys
devices = json.load(open(sys.argv[1]))['devices']
runtimes = sorted((key for key in devices if '.iOS-' in key),
                  key=lambda key: tuple(map(int, re.findall(r'\d+', key))), reverse=True)
for family in ('iPhone', 'iPad'):
    selected = None
    for runtime in runtimes:
        matches = [d for d in devices[runtime] if d.get('isAvailable') and d['name'].startswith(family)]
        if matches:
            matches.sort(key=lambda d: ('Pro Max' in d['name'], '13-inch' in d['name'], d['name']), reverse=True)
            selected = matches[0]
            break
    if selected is None:
        raise SystemExit('No available ' + family + ' simulator runtime on this runner')
    print(family + '\t' + selected['udid'] + '\t' + selected['name'])
PY

while IFS=$'\t' read -r family udid device_name; do
  printf '\nLaunching on %s (%s)\n' "$device_name" "$udid"
  # Already-booted simulators are harmless; bootstatus still verifies readiness.
  xcrun simctl boot "$udid" || true
  xcrun simctl bootstatus "$udid" -b
  xcrun simctl status_bar "$udid" override --time '9:41' --dataNetwork wifi \
    --wifiMode active --wifiBars 3 --batteryState charged --batteryLevel 100
  xcrun simctl install "$udid" "$APP"
  xcrun simctl launch --terminate-running-process "$udid" "$BUNDLE_ID" | tee "$EVIDENCE/$family-launch.txt"
  sleep 6
  xcrun simctl spawn "$udid" launchctl list > "$EVIDENCE/$family-processes.txt"
  if ! grep -Fq "$BUNDLE_ID" "$EVIDENCE/$family-processes.txt"; then
    echo "$family app process did not remain running after launch." >&2
    exit 1
  fi
  xcrun simctl io "$udid" screenshot "$EVIDENCE/$family-native-launch.png"
  xcrun simctl terminate "$udid" "$BUNDLE_ID"
  xcrun simctl shutdown "$udid"
done < "$EVIDENCE/selected-devices.tsv"
printf '\nNative simulator launch smoke checks passed. Inspect the screenshots; gameplay is not automated here.\n'
