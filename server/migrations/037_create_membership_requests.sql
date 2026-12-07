-- The keys that ask the admins to become members, once each. A refused request
-- stays, without its message, so that the key does not ask again.
create table membership_requests (
  pubkey text primary key,
  message text not null,
  requested_at timestamptz not null default now(),
  refused_at timestamptz,
  constraint membership_requests_pubkey_hex check (pubkey ~ '^[0-9a-f]{64}$')
);

alter table server_settings alter column quotas set default
  '{"addressesPerHour": null, "recipientsPerDay": null, "addressesPerIpPerHour": null, "recipientsPerIpPerHour": null, "invitations": 5, "daysBeforeInviting": 30, "requestsPerIpPerHour": 3}';
update server_settings set quotas = quotas || '{"requestsPerIpPerHour": 3}';
