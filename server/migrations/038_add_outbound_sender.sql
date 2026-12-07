-- Who sends a queued email, so that one key does not take every place of the
-- outbox. Null once no recipient waits, like the wrap.
alter table outbound_messages add column sender_pubkey text;
