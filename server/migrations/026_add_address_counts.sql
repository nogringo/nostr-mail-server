-- What each address did, as SimpleLogin shows it: the mail delivered to its
-- keys, the mail it dropped because it is disabled or blocks the sender, and
-- the mail sent from it. Counts only: no message is kept.
alter table addresses
  add column received_count integer not null default 0,
  add column blocked_count integer not null default 0,
  add column sent_count integer not null default 0;
