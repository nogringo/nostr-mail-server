-- blossom.yakihonne.com only takes images, audio and video now, so it refuses every encrypted email.
alter table server_settings alter column blossom_servers set default
  '{https://blossom.nmail.li,https://nostr.download,https://blossom.ditto.pub}';
update server_settings set blossom_servers = array_replace(
  array_remove(blossom_servers, 'https://nostr.download'), 'https://blossom.yakihonne.com', 'https://nostr.download')
where 'https://blossom.yakihonne.com' = any(blossom_servers);
update domains set blossom_servers = array_replace(
  array_remove(blossom_servers, 'https://nostr.download'), 'https://blossom.yakihonne.com', 'https://nostr.download')
where 'https://blossom.yakihonne.com' = any(blossom_servers);
