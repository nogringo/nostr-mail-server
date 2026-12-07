-- The keys an admin keeps from sending mail and from creating addresses. They
-- still receive.
create table blocked_keys (
  pubkey text primary key,
  blocked_at timestamptz not null default now(),
  constraint blocked_keys_pubkey_hex check (pubkey ~ '^[0-9a-f]{64}$')
);

-- A new key costs nothing, so a limit on what one key holds stops nobody.
alter table server_settings alter column quotas set default
  '{"addressesPerHour": null, "recipientsPerDay": null, "addressesPerIpPerHour": null, "recipientsPerIpPerHour": null}';
update server_settings set quotas = quotas - 'addresses' - 'pendingDomains' - 'keysPerAddress';
