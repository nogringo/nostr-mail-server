-- The domain keys announce the server's own relay alone, which serves nothing:
-- the relays they announced before are no longer listened to. The relay is kept,
-- like domain_blossom_server, to publish their lists again when it changes.
alter table server_settings add column domain_relay text;
update server_settings set domain_relay = domain_relays[1] where cardinality(domain_relays) = 1;
alter table server_settings
  drop column domain_relays,
  drop column retired_domain_relays;
