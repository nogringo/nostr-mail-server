-- An email refused because its sender is no member asks the admins too, without
-- a message. The key may still write one, once, refused meanwhile or not.
alter table membership_requests
  alter column message drop not null,
  add column tried_from text,
  add constraint membership_requests_written_or_tried check (message is not null or tried_from is not null);
