-- SwayQ data migration: Peter's 30-minute meeting type, the one the website's
-- booking buttons point to. It copies the 15-minute type's settings once, when it
-- runs. Later dashboard edits to one type do not reach the other. To take the new
-- type back, switch it off in the dashboard.
--
-- The 15-minute type stays, for links already sent. Inserts nothing without that
-- type, or where the host already has a `30-min` slug.
INSERT INTO event_types
  (id, owner_user_id, owner_team_id, scheduling_type, slug, title, description,
   duration_minutes, slot_interval_minutes, buffer_before_minutes,
   buffer_after_minutes, min_notice_minutes, max_horizon_days, max_per_day,
   location_type, location_value, questions_json, active, created_at,
   schedule_id, logo_key, logo_shape)
SELECT 'evt_swayq_pv_30min', e.owner_user_id, e.owner_team_id, e.scheduling_type,
       '30-min', '30 minutter med Peter', e.description, 30,
       e.slot_interval_minutes, e.buffer_before_minutes, e.buffer_after_minutes,
       e.min_notice_minutes, e.max_horizon_days, e.max_per_day, e.location_type,
       e.location_value, e.questions_json, e.active, unixepoch() * 1000,
       e.schedule_id, e.logo_key, e.logo_shape
FROM event_types e
JOIN users u ON u.id = e.owner_user_id
WHERE u.slug = 'pv'
  AND e.slug = '15-min'
  AND NOT EXISTS (
    SELECT 1 FROM event_types x WHERE x.owner_user_id = u.id AND x.slug = '30-min'
  );
