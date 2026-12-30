#!/bin/sh
# One-time setup after generating or cloning the app.
set -eu
cd "$(dirname "$0")/.."

tey install --approve-plugins
sh script/setup-odbc.sh db/odbc
echo "Ready: tey server"
