#!/bin/sh
# scripts/gate.sh
set -e          # the first error stops the script with a non-zero code
npm run lint
npm test
npm run test:hooks
# No typecheck: the stack is plain JS (decision in docs/decisions.md, ADR-001).
# No build: the site is static files served as-is.
