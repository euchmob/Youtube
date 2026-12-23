#!/bin/bash
# run.sh hero... : draws the sheets of these heroes into the scratch folder and reports mistakes
cd "$(dirname "$0")"; O=${OUT:-/tmp/claude-0/s/635344577639/scratchpad/out}; for h in "$@"; do node sheet.cjs hero $h $O/$h.png 2>&1 | grep -E "Error|\.js:" | head -5 & done; wait
