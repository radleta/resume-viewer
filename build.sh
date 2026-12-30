#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

# The app uses the built library through file:../lib. Neither checkout nor
# lockfile needs to change to test the package that a consumer would receive.
(
  cd lib
  npm ci
  npm run lint
  npm test -- --run
  npm run build
)
node scripts/check-package.mjs
(
  cd app
  npm ci
  npm run lint
  npm run build
)
