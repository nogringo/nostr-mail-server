-- The keys that send mail from the addresses they create, each brought in by an
-- admin or by another member. A blocked member stays here, so that those it
-- brought in can still be traced back to it.
create table members (
  pubkey text primary key,
  invited_by text not null,
  joined_at timestamptz not null default now(),
  constraint members_pubkey_hex check (pubkey ~ '^[0-9a-f]{64}$'),
  constraint members_invited_by_hex check (invited_by ~ '^[0-9a-f]{64}$')
);

create index members_invited_by on members (invited_by);

alter table server_settings alter column quotas set default
  '{"addressesPerHour": null, "recipientsPerDay": null, "addressesPerIpPerHour": null, "recipientsPerIpPerHour": null, "invitations": 5, "daysBeforeInviting": 30}';
update server_settings set quotas = quotas || '{"invitations": 5, "daysBeforeInviting": 30}';
