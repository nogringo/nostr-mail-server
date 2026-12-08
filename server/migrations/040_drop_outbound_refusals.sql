-- A refused email is checked again when its client sends it again: what refused
-- it may have changed since.
delete from outbound_messages where refusal is not null;
alter table outbound_messages drop column refusal;
