-- Mail from other servers runs larger than what members send: Gmail sends 25 MB of files, about 34 MB once encoded.
alter table server_settings rename column max_message_bytes to max_sent_message_bytes;
alter table server_settings add column max_received_message_bytes integer not null default 52428800;
