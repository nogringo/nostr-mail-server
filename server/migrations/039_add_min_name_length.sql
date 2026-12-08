-- The short names of a domain open to everyone are left for the admins to give.
alter table server_settings alter column quotas set default
  '{"minNameLength": 6, "addressesPerHour": null, "recipientsPerDay": null, "addressesPerIpPerHour": null, "recipientsPerIpPerHour": null, "invitations": 5, "daysBeforeInviting": 30, "requestsPerIpPerHour": 3}';
update server_settings set quotas = quotas || '{"minNameLength": 6}';
