#!/usr/bin/env bash
#
# The only safe way to ship PickerWhale.
#
# Bare `clasp deploy` creates a NEW deployment on a NEW URL while the old one stays live
# serving old code forever. No error, no symptom — the teacher simply never receives the fix.
# This script exists so that form cannot be typed by accident: it always updates the one
# recorded deployment, which keeps the URL teachers have bookmarked.
#
# Usage:  ./redeploy.sh "what changed"
#
set -euo pipefail

cd "$(dirname "$0")"

ID_FILE=".deployment-id"
DESCRIPTION="${1:-}"

if [ -z "$DESCRIPTION" ]; then
  echo "Refusing to deploy without a description." >&2
  echo "Usage: ./redeploy.sh \"what changed\"" >&2
  exit 1
fi

if [ ! -f .clasp.json ]; then
  echo "No .clasp.json here. Create the project first:" >&2
  echo "  clasp create-script --type standalone --title PickerWhale --rootDir ." >&2
  exit 1
fi

if [ ! -f "$ID_FILE" ]; then
  cat >&2 <<'MISSING'
No .deployment-id file.

This is deliberate. Create the deployment ONCE, by hand:

  clasp create-deployment --description "initial"

then record the deployment id it prints:

  echo '<deploymentId>' > apps-script/.deployment-id

and also write it, with the /exec URL, into wayfinder-apps-script/tickets/003-project-and-clasp-path.md.
Neither is a secret, and the pointer belongs with the map.

After that, always use this script. Never `clasp deploy` again.
MISSING
  exit 1
fi

DEPLOYMENT_ID="$(tr -d '[:space:]' < "$ID_FILE")"
if [ -z "$DEPLOYMENT_ID" ]; then
  echo "$ID_FILE is empty." >&2
  exit 1
fi

echo "Pushing source..."
clasp push --force

echo "Updating deployment $DEPLOYMENT_ID (URL unchanged)..."
clasp update-deployment --description "$DESCRIPTION" "$DEPLOYMENT_ID"

echo
echo "Done. Teachers' bookmarks still work."
echo "Deployments now on this project:"
clasp list-deployments
