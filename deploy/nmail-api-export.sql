-- The accounts nmail-api holds for a domain, as the JSON that `node dist/import.js` reads:
-- psql -At -v domain=example.com < nmail-api-export.sql > accounts.json
select json_build_object(
  'addresses', (
    select coalesce(json_agg(json_build_object(
      'localPart', local_part,
      'pubkey', pubkey,
      'private', visibility = 'private',
      'createdAt', created_at
    ) order by created_at, id), '[]')
    from identities
    where domain = :'domain'
  ),
  -- Those that sent mail, from any domain: nmail-api does not keep which.
  'members', (
    select coalesce(json_agg(pubkey order by created_at, pubkey), '[]')
    from accounts
    where active and mail_enabled and pubkey in (select pubkey from outbound_sends)
  ),
  'disabledKeys', (
    select coalesce(json_agg(pubkey order by created_at, pubkey), '[]')
    from accounts
    where not (active and mail_enabled)
  )
);
