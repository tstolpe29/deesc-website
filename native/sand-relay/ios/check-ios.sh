#!/bin/sh
# Compile checks only: no signing, account access, archive, upload, or simulator launch.
set -eu
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PROJECT="$SCRIPT_DIR/SandRelay.xcodeproj"
BUILD_DIR="$SCRIPT_DIR/build"

test "$(uname -s)" = Darwin || { echo 'Run this check on a Mac with Xcode installed.' >&2; exit 1; }
command -v xcodebuild >/dev/null 2>&1 || { echo 'Xcode command-line tools are unavailable.' >&2; exit 1; }
XCODE_MAJOR=$(xcodebuild -version | awk '/^Xcode / { split($2, v, "."); print v[1]; exit }')
SDK_VERSION=$(xcrun --sdk iphoneos --show-sdk-version)
SDK_MAJOR=${SDK_VERSION%%.*}
test "${XCODE_MAJOR:-0}" -ge 26 && test "$SDK_MAJOR" -ge 26 || {
  echo 'App Store builds currently require Xcode 26+ and iOS SDK 26+.' >&2; exit 1;
}
test -f "$SCRIPT_DIR/SandRelay/Game/game.bundle.js" || {
  echo 'Missing bundled game. Run node build.mjs from the project root.' >&2; exit 1;
}
plutil -lint "$SCRIPT_DIR/SandRelay/Info.plist" "$SCRIPT_DIR/SandRelay/PrivacyInfo.xcprivacy" "$PROJECT/project.pbxproj"
xcodebuild -version
xcodebuild -project "$PROJECT" -scheme SandRelay -configuration Debug \
  -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$BUILD_DIR/Simulator" CODE_SIGNING_ALLOWED=NO build
xcodebuild -project "$PROJECT" -scheme SandRelay -configuration Release \
  -sdk iphoneos -destination 'generic/platform=iOS' \
  -derivedDataPath "$BUILD_DIR/Device" CODE_SIGNING_ALLOWED=NO build
printf '\nUnsigned simulator and device compilation passed. Device testing and signing are still required.\n'
