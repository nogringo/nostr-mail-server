-- The keys told about each membership request besides the admins.
alter table server_settings add column request_watchers text[] not null default '{}';
