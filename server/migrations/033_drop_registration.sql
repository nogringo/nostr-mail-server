-- Only the admins of the server connect domains.
drop table allowed_keys;
alter table server_settings drop column open_registration;
