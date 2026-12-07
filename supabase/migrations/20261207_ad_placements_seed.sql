-- Seed ad placement slot keys (Phase 4).
-- Keep enabled=false by default so ads do not show until you set unit_id and enable in admin SQL.

insert into public.ad_placements (slot_key, network, unit_id, enabled, platforms, fill_priority, notes)
values
  (
    'profile_footer_banner',
    'admob',
    null,
    false,
    array['ios', 'android', 'web']::text[],
    100,
    'Profile footer banner. Enable + set AdMob ad unit id when ready.'
  ),
  (
    'lists_footer_banner',
    'admob',
    null,
    false,
    array['ios', 'android', 'web']::text[],
    100,
    'Target lists footer banner. Enable + set AdMob ad unit id when ready.'
  ),
  (
    'tonight_inline_banner',
    'admob',
    null,
    false,
    array['ios', 'android', 'web']::text[],
    100,
    'Tonight shortlist inline banner (every few rows).'
  ),
  (
    'planner_footer_banner',
    'admob',
    null,
    false,
    array['ios', 'android', 'web']::text[],
    100,
    'Planner hub footer banner.'
  ),
  (
    'equipment_footer_banner',
    'admob',
    null,
    false,
    array['ios', 'android', 'web']::text[],
    100,
    'Equipment list footer banner.'
  ),
  (
    'locations_footer_banner',
    'admob',
    null,
    false,
    array['ios', 'android', 'web']::text[],
    100,
    'Locations list footer banner.'
  ),
  (
    'catalogue_footer_banner',
    'admob',
    null,
    false,
    array['ios', 'android', 'web']::text[],
    100,
    'Catalogue settings footer banner.'
  ),
  (
    'subscription_footer_banner',
    'admob',
    null,
    false,
    array['ios', 'android', 'web']::text[],
    100,
    'Subscription page footer banner.'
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
