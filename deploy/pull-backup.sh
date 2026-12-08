#!/bin/bash
# pull-backup.sh <user@mail server> <directory>
# Fetches a backup and deletes those older than 30 days. Runs on another machine, see "Backups" in README.md.
set -euo pipefail
umask 077

server=$1
mkdir -p "$2"
cd "$2"

file=nostrmail-$(date -u +%Y%m%d-%H%M%S).dump.age
trap 'rm -f "$file.partial"' EXIT
ssh -n -i ~/.ssh/nostr-mail-backup -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=30 \
  -o ServerAliveInterval=30 "$server" > "$file.partial"
mv "$file.partial" "$file"

# Only reached after a successful backup, so a broken one never empties the directory.
find . -maxdepth 1 -name 'nostrmail-*.dump.age' -mtime +30 -delete
