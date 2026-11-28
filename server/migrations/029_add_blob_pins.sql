-- The keys each blob is kept for (blob pinning BUD): those an upload names in
-- its p tags, else its signer. The server serves a blob to them alone.
create table blob_pins (
  sha256 text not null references blobs (sha256) on delete cascade,
  pubkey text not null,
  pinned_at timestamptz not null default now(),
  primary key (sha256, pubkey)
);

insert into blob_pins (sha256, pubkey, pinned_at) select sha256, uploader, uploaded_at from blobs;

alter table blobs drop column uploader;

-- The domain keys now publish an inbox server list (kind 11708) too: with no
-- Blossom server announced, the next start publishes every list again.
update server_settings set domain_blossom_server = null;
