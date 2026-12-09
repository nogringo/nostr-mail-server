-- Gmail counts its 25 MB of attachments before base64, about 34 MiB once encoded. Servers on the old default follow.
alter table server_settings alter column max_sent_message_bytes set default 35651584;
update server_settings set max_sent_message_bytes = 35651584 where max_sent_message_bytes = 26214400;
