/**
 * The data migration is a no-op on an empty database, which is all the shared
 * setup ever sees, so this re-runs its statement against seeded hosts.
 */
import { env } from 'cloudflare:test'
import { beforeEach, describe, expect, it } from 'vitest'

const migration = env.TEST_MIGRATIONS.find((m) => m.name.startsWith('0021_'))!

async function apply() {
  for (const query of migration.queries) await env.DB.prepare(query).run()
}

async function addUser(id: string, slug: string) {
  await env.DB.prepare('INSERT INTO users (id,email,name,slug,tz,created_at) VALUES (?,?,?,?,?,?)')
    .bind(id, `${slug}@example.com`, slug, slug, 'Europe/Copenhagen', 1)
    .run()
}

async function addType(id: string, owner: string, slug: string, minutes: number) {
  await env.DB.prepare(
    `INSERT INTO event_types (id,owner_user_id,slug,title,duration_minutes,buffer_after_minutes,
       min_notice_minutes,schedule_id,created_at) VALUES (?,?,?,?,?,10,60,'sch_work',1)`,
  )
    .bind(id, owner, slug, `Title ${id}`, minutes)
    .run()
}

async function thirty() {
  return (await env.DB.prepare("SELECT * FROM event_types WHERE slug = '30-min'").all()).results
}

describe('0021 swayq peter 30 min', () => {
  beforeEach(async () => {
    await env.DB.batch([env.DB.prepare('DELETE FROM event_types'), env.DB.prepare('DELETE FROM users')])
  })

  it('copies the 15-minute type of pv into an active 30-minute type, once', async () => {
    await addUser('usr_pv', 'pv')
    await addType('evt_15', 'usr_pv', '15-min', 15)
    await apply()
    await apply()
    expect(await thirty()).toMatchObject([
      {
        id: 'evt_swayq_pv_30min',
        owner_user_id: 'usr_pv',
        title: '30 minutter med Peter',
        duration_minutes: 30,
        buffer_after_minutes: 10,
        min_notice_minutes: 60,
        schedule_id: 'sch_work',
        active: 1,
      },
    ])
    const old = await env.DB.prepare("SELECT duration_minutes FROM event_types WHERE id = 'evt_15'").first()
    expect(old).toEqual({ duration_minutes: 15 })
  })

  it('copies location, active state and description', async () => {
    await addUser('usr_pv', 'pv')
    await addType('evt_15', 'usr_pv', '15-min', 15)
    await env.DB.prepare(
      "UPDATE event_types SET location_type='custom', location_value='Office', active=0, description='About the call' WHERE id='evt_15'",
    ).run()
    await apply()
    expect(await thirty()).toMatchObject([
      { location_type: 'custom', location_value: 'Office', active: 0, description: 'About the call' },
    ])
  })

  it('ignores a 15-min type of another host', async () => {
    await addUser('usr_jh', 'jh')
    await addType('evt_jh', 'usr_jh', '15-min', 15)
    await apply()
    expect(await thirty()).toEqual([])
  })

  it('copies only the 15-min type', async () => {
    await addUser('usr_pv', 'pv')
    await addType('evt_intro', 'usr_pv', 'intro', 45)
    await apply()
    expect(await thirty()).toEqual([])
  })

  it('leaves a type pv already made under the same slug alone', async () => {
    await addUser('usr_pv', 'pv')
    await addType('evt_15', 'usr_pv', '15-min', 15)
    await addType('evt_own', 'usr_pv', '30-min', 30)
    await apply()
    expect(await thirty()).toMatchObject([{ id: 'evt_own' }])
  })

  it('still creates it when another host owns a 30-min slug', async () => {
    await addUser('usr_jh', 'jh')
    await addUser('usr_pv', 'pv')
    await addType('evt_jh', 'usr_jh', '30-min', 30)
    await addType('evt_15', 'usr_pv', '15-min', 15)
    await apply()
    expect(await thirty()).toHaveLength(2)
  })
})
