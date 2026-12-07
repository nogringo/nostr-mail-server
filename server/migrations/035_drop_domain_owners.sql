-- A domain belongs to the server: every admin manages it, and it is in service
-- from the moment one connects it. This fails, and changes nothing, while a
-- verified domain is suspended, since it would go back into service: lift the
-- suspension or release the domain first.
do $$
begin
  if exists (
    select 1 from domains where verified_at is not null and domain in (select domain from suspended_domains)
  ) then
    raise exception 'a verified domain is suspended: lift its suspension or release it first';
  end if;
end
$$;

-- Complaints about a suspended domain still come to its abuse@.
alter table served_domains rename column first_verified_at to first_served_at;
insert into served_domains (domain) select domain from suspended_domains on conflict (domain) do nothing;
drop table suspended_domains;

-- The claims that never proved their domain.
delete from domains where verified_at is null;

-- The key the catch-all creates addresses for, null while it is off.
alter table domains
  add column catch_all_pubkey text,
  add constraint domains_catch_all_pubkey_hex check (catch_all_pubkey ~ '^[0-9a-f]{64}$');
update domains set catch_all_pubkey = pubkey where catch_all;
update domains set checks = checks - 'ownership' where checks is not null;

-- Dropping a column drops the keys it is part of.
alter table addresses drop column owner_pubkey;
alter table deleted_addresses drop column owner_pubkey;
drop index domains_one_verified_owner;
alter table domains
  drop column pubkey,
  drop column verification_token,
  drop column verified_at,
  drop column catch_all;
alter table domains add primary key (domain);
alter table addresses add foreign key (domain) references domains (domain) on delete cascade;
alter table deleted_addresses add foreign key (domain) references domains (domain) on delete cascade;

-- The admins are the only ones to read the abuse reports.
delete from abuse_reports where admin_deleted_at is not null;
alter table abuse_reports
  drop column admin_deleted_at,
  drop column owner_deleted_at;
