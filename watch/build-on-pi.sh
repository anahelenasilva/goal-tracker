#!/bin/sh
# Builds the watch APK and runs the unit tests on the Pi, which already has the JDK,
# the Android SDK and an arm64 aapt2. The Mac needs none of them.
#
# Usage: watch/build-on-pi.sh [gradle tasks...]   (default: testDebugUnitTest assembleDebug)
# The APK stays on the Pi at ~/builds/goal-tracker-watch/app/build/outputs/apk/debug/app-debug.apk.
# watch/README.md has the steps to install it on the watch from the Mac.
set -eu

HOST="${PI_HOST:-pi}"
REMOTE_DIR="builds/goal-tracker-watch"
TASKS="${*:-testDebugUnitTest assembleDebug}"

cd "$(dirname "$0")"
ssh "$HOST" "mkdir -p ~/$REMOTE_DIR"
rsync -a --delete --exclude .gradle --exclude build --exclude app/build ./ "$HOST:$REMOTE_DIR/"

# 15 minutes is far more than a warm build needs; the timeout stops a stuck build.
ssh "$HOST" "cd ~/$REMOTE_DIR && \
  ANDROID_HOME=\$HOME/Android/Sdk JAVA_HOME=\$HOME/.jdks/jdk-21.0.12+8 \
  timeout 900 ./gradlew --no-daemon --console=plain \
  -Pandroid.aapt2FromMavenOverride=\$HOME/Android/Sdk/build-tools/36.0.0/aapt2 \
  $TASKS"
