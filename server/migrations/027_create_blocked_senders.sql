-- Mail from a blocked sender is taken and dropped without telling it. A sender
-- is an address, or a domain with its subdomains.
create table blocked_senders (
  domain text not null,
  local_part text not null,
  sender text not null,
  blocked_at timestamptz not null default now(),
  primary key (domain, local_part, sender),
  foreign key (domain, local_part) references addresses (domain, local_part) on delete cascade
);
