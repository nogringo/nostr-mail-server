-- Who creates addresses on the domain: the keys it is shared with, or the admins alone. Those keys keep an npub address there.
alter table domains
  add column creating text not null default 'users',
  add constraint domains_creating check (creating in ('users', 'admins'));
