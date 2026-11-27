-- wss://nos.lol/ no longer answers.
alter table server_settings alter column domain_relays set default
  '{wss://relay.nmail.li/,wss://relay.ditto.pub/,wss://relay.primal.net/}';
update server_settings set
  domain_relays = array_remove(domain_relays, 'wss://nos.lol/'),
  retired_domain_relays = retired_domain_relays - 'wss://nos.lol/';
