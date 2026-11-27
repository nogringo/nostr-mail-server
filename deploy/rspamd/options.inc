# Unbound, so that the blocklists answer, then Docker's own resolver while Unbound does not.
dns {
  nameserver = "master-slave:192.0.2.254,127.0.0.11";
}
