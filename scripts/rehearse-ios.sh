#!/bin/bash
# Runs only in a disposable, public macOS runner using the just-compiled simulator bundle.
set -euo pipefail
app="${RUNNER_TEMP:?}/liftcut-ios/Build/Products/Release-iphonesimulator/LiftCut.app"
out="$RUNNER_TEMP/simulator-evidence"
mkdir -p "$out"
JAVA_HOME="$(/usr/libexec/java_home -v 21)"
export JAVA_HOME
export MAESTRO_CLI_NO_ANALYTICS=true MAESTRO_DISABLE_UPDATE_CHECK=true
export MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true MAESTRO_DRIVER_STARTUP_TIMEOUT=180000
test "$EXPO_PUBLIC_API_URL" = http://127.0.0.1:55273
test "$EXPO_PUBLIC_SUPABASE_URL" = "$EXPO_PUBLIC_API_URL"
test "$EXPO_PUBLIC_SUPABASE_ANON_KEY" = simulator-only
test "$EXPO_PUBLIC_MOBILE_EMAIL_SIGNUP" = true
test "$EXPO_PUBLIC_MOBILE_ACCOUNT_DELETION" = true
LC_ALL=C grep -aFq "$EXPO_PUBLIC_API_URL" "$app/main.jsbundle"
LC_ALL=C grep -aFq "$EXPO_PUBLIC_SUPABASE_ANON_KEY" "$app/main.jsbundle"

# Use a release archive pinned by digest. No installer, account or cloud run.
archive="$RUNNER_TEMP/maestro.zip"
curl -fLsS --max-time 160 --retry 2 -o "$archive" \
  https://github.com/mobile-dev-inc/Maestro/releases/download/cli-2.14.0/maestro.zip
echo "8ec4d45b57d8fe1cabac5063fba93fe8badd1b0768a01918be2c192b28b96500  $archive" | shasum -a 256 -c -
unzip -q "$archive" -d "$RUNNER_TEMP"
chmod +x "$RUNNER_TEMP/maestro/bin/maestro"

udid=$(xcrun simctl create 'LiftCut local rehearsal' com.apple.CoreSimulator.SimDeviceType.iPhone-16-Pro)
node tests/ci/ios-fixture.mjs > "$RUNNER_TEMP/fixture.log" 2>&1 &
server=$!
cleanup() {
  if [ "$1" != 0 ]; then
    xcrun simctl io "$udid" screenshot "$out/failure.png" || true
    cat "$RUNNER_TEMP/fixture.log"
  fi
  kill "$server" 2>/dev/null || true
  xcrun simctl shutdown "$udid" || true
}
trap 'cleanup $?' EXIT
defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
xcrun simctl boot "$udid"
xcrun simctl bootstatus "$udid" -b
kill -0 "$server"
curl -fsS "$EXPO_PUBLIC_API_URL/health"
xcrun simctl install "$udid" "$app"
"$RUNNER_TEMP/maestro/bin/maestro" --device "$udid" test --test-output-dir "$out" \
  --debug-output "$RUNNER_TEMP/maestro-debug" tests/ci/ios-coach.yaml
curl -sS --fail-with-body "$EXPO_PUBLIC_API_URL/evidence" -o "$out/events.json"
cat "$out/events.json"
echo
grep '^Simulator timing ' "$RUNNER_TEMP/fixture.log"
echo 'iOS simulator only. Guide, synthetic callback, replay rejection, login, quick log, undo, opt-in chat, restart and deletion recovery passed on loopback. No email, production data or model calls.' >> "$GITHUB_STEP_SUMMARY"
