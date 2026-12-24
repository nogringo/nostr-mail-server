-- A list of keys kept elsewhere, which send without being members, and its keys when it was last read.
alter table server_settings add column allowlist_url text;

create table listed_keys (
  pubkey text primary key,
  constraint listed_keys_pubkey_hex check (pubkey ~ '^[0-9a-f]{64}$')
);
