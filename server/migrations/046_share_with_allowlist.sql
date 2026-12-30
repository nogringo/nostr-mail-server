-- Who has addresses on the domain besides those the admins give: the keys of the allowlist, everyone, or nobody.
alter table domains
  alter column shared drop default,
  alter column shared drop not null,
  alter column shared type text using case when shared then 'everyone' end,
  add constraint domains_shared check (shared in ('allowlist', 'everyone'));
