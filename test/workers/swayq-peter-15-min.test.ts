/**
 * The data migration is a no-op on an empty database, which is all the shared
 * setup ever sees, so this re-runs its statement against seeded hosts.
 */
import { env } from 'cloudflare:test'
import { beforeEach, describe, expect, it } from 'vitest'

const migration = env.TEST_MIGRATIONS.find((m) => m.name.startsWith('0020_'))!

async function apply() {
  for (const query of migration.queries) await env.DB.prepare(query).run()
}

async function addUser(id: string, slug: string) {
  await env.DB.prepare('INSERT INTO users (id,email,name,slug,tz,created_at) VALUES (?,?,?,?,?,?)')
    .bind(id, `${slug}@example.com`, slug, slug, 'Europe/Copenhagen', 1)
    .run()
}

async function rows() {
  return (await env.DB.prepare('SELECT * FROM event_types').all()).results
}

describe('0020 swayq peter 15 min', () => {
  beforeEach(async () => {
    await env.DB.batch([env.DB.prepare('DELETE FROM event_types'), env.DB.prepare('DELETE FROM users')])
  })

  it('inserts nothing without host pv', async () => {
    await addUser('usr_other', 'jh')
    await apply()
    expect(await rows()).toEqual([])
  })

  it('creates one active type for pv, once', async () => {
    await addUser('usr_other', 'jh')
    await addUser('usr_pv', 'pv')
    await apply()
    await apply()
    expect(await rows()).toMatchObject([
      {
        id: 'evt_swayq_pv_15min',
        owner_user_id: 'usr_pv',
        owner_team_id: null,
        scheduling_type: 'personal',
        slug: '15-min',
        title: '15 minutter med Peter',
        duration_minutes: 15,
        buffer_before_minutes: 0,
        min_notice_minutes: 60,
        max_horizon_days: 60,
        location_type: 'google_meet',
        schedule_id: null,
        questions_json: '[]',
        active: 1,
      },
    ])
  })

  it('leaves a type pv already made under the same slug alone', async () => {
    await addUser('usr_pv', 'pv')
    await env.DB.prepare(
      "INSERT INTO event_types (id,owner_user_id,slug,title,duration_minutes,created_at) VALUES ('evt_own','usr_pv','15-min','Own',30,1)",
    ).run()
    await apply()
    expect(await rows()).toMatchObject([{ id: 'evt_own', title: 'Own', duration_minutes: 30 }])
  })

  it('still creates it when another host owns the same slug', async () => {
    await addUser('usr_other', 'jh')
    await addUser('usr_pv', 'pv')
    await env.DB.prepare(
      "INSERT INTO event_types (id,owner_user_id,slug,title,duration_minutes,created_at) VALUES ('evt_jh','usr_other','15-min','Jh',15,1)",
    ).run()
    await apply()
    expect(await rows()).toHaveLength(2)
  })
})
