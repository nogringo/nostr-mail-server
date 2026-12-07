-- The server holds every domain key again. This fails, and changes nothing,
-- while a claim still has its key in a bunker: give it an nsec first.
alter table domains
  drop constraint domains_bridge_key_held,
  drop column bridge_bunker,
  alter column bridge_private_key set not null;
