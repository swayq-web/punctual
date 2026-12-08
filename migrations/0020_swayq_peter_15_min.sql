-- SwayQ data migration: the one meeting type behind the "Book 15 minutter med
-- Peter" button on swayq.com/da/contact. Values are the dashboard form's own
-- defaults; schedule_id stays NULL so the host's default schedule applies.
--
-- Inserts nothing where user `pv` does not exist (staging, tests, self-hosts),
-- or already has a type with this slug. Editable in the dashboard afterwards.
INSERT INTO event_types
  (id, owner_user_id, scheduling_type, slug, title, duration_minutes,
   min_notice_minutes, max_horizon_days, location_type, created_at)
SELECT 'evt_swayq_pv_15min', u.id, 'personal', '15-min', '15 minutter med Peter', 15,
       60, 60, 'google_meet', unixepoch() * 1000
FROM users u
WHERE u.slug = 'pv'
  AND NOT EXISTS (
    SELECT 1 FROM event_types e WHERE e.owner_user_id = u.id AND e.slug = '15-min'
  );
