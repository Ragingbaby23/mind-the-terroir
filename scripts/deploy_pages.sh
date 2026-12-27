#!/bin/bash
# Publish site/dist to a branch as one fresh commit, without touching the
# current checkout, branch or index. Usage: deploy_pages.sh [branch]
set -euo pipefail
cd "$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel)"
BRANCH="${1:-gh-pages}"
DIST=site/dist
if [ "$BRANCH" = main ]; then echo "ABORT: refusing to publish to main"; exit 1; fi
for page in index.html coffees/index.html green/index.html roasters/index.html id/index.html; do
    [ -s "$DIST/$page" ] || { echo "ABORT: $DIST/$page missing; run site/generate.py first"; exit 1; }
done
INDEX_DIR="$(mktemp -d)"
trap 'rm -rf "$INDEX_DIR"' EXIT
export GIT_INDEX_FILE="$INDEX_DIR/index"
git --work-tree="$DIST" add -A -f .
COMMIT="$(git commit-tree "$(git write-tree)" -m "$BRANCH: daily render $(date -u +%F)")"
git push -q --force origin "$COMMIT:refs/heads/$BRANCH"
echo "Published $DIST to $BRANCH ($COMMIT)"
