#!/bin/bash
# Restarts the built app without the test-only COMPETITOR_ALLOW_PRIVATE flag (used by growth.js to check SSRF refusals).
HERE="$(cd "$(dirname "$0")" && pwd)"; cd "$HERE/../.."
pkill -f next-server; pkill -f "next start"; sleep 1
. "$HERE/env.sh"; unset COMPETITOR_ALLOW_PRIVATE
nohup npx next start -p 3100 > /tmp/start2.log 2>&1 &
exit 0
