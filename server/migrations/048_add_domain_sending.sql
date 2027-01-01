-- Who sends from the addresses it creates on the domain: the members and the keys of the allowlist, or the admins alone.
alter table domains
  add column sending text not null default 'members',
  add constraint domains_sending check (sending in ('members', 'admins'));
