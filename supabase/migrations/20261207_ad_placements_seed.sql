-- Seed ad placement slot keys (Phase 4).
-- Keep enabled=false by default so ads do not show until you set unit_id and enable in admin SQL.

insert into public.ad_placements (slot_key, network, unit_id, enabled, platforms, fill_priority, notes)
values
  (
    'profile_footer_banner',
    'admob',
    null,
    false,
    array['ios', 'android']::text[],
    100,
    'Profile footer banner (mobile). Enable + set AdMob ad unit id when ready.'
  ),
  (
    'lists_footer_banner',
    'admob',
    null,
    false,
    array['ios', 'android']::text[],
    100,
    'Target lists footer banner (mobile). Enable + set AdMob ad unit id when ready.'
  )
on conflict (slot_key) do update
set
  network = excluded.network,
  enabled = excluded.enabled,
  unit_id = excluded.unit_id,
  platforms = excluded.platforms,
  fill_priority = excluded.fill_priority,
  notes = excluded.notes,
  updated_at = now();

