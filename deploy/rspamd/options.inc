# Unbound, so that the blocklists answer, then Docker's own resolver while Unbound does not.
dns {
  nameserver = "master-slave:192.0.2.254,127.0.0.11";
}
# Its own scan history would keep the client address and Message-ID of the last 200 messages, and write them to
# disk at every stop.
history_rows = 0;
# Rspamd skips mail over 50 MiB by default: the server's own limit, set on /admin, goes up to 1 GiB.
max_message = 1024mb;
