-- The DNS blocklists (RFC 5782) that refuse mail from the addresses they list,
-- none until an admin names some.
alter table server_settings add column dnsbl_zones text[] not null default '{}';
