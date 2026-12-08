#!/bin/bash
# Writes the database to stdout, encrypted to BACKUP_RECIPIENT. Runs on the mail server, see "Backups" in README.md.
set -euo pipefail
cd "$(dirname "$0")"

recipient=$(sed -n 's/^BACKUP_RECIPIENT=//p' .env)
: "${recipient:?is empty: set BACKUP_RECIPIENT in .env}"

# The mail waiting to be sent stays out: restored a day later, it would go out twice.
sudo docker compose exec -T postgres pg_dump -U nostrmail -d nostrmail -Fc \
  --exclude-table-data=outbound_messages --exclude-table-data=outbound_recipients \
  --exclude-table-data=blobs --exclude-table-data=blob_pins < /dev/null |
  age -r "$recipient"
