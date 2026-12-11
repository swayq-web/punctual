/**
 * The "You're booked" page: what it says, and the rules its one animation
 * keeps (once, never in the way of the details, off under reduced motion).
 */

import { describe, expect, it } from 'vitest'

import { bookedConfirmation, type BookedConfirmationData } from '../../src/http/pages/booking.js'
import { guestPageCss, SWAYQ_BOOKED_CSS } from '../../src/http/swayq-skin.js'

const base: BookedConfirmationData = {
  eventTitle: 'Intro call',
  hostName: 'Peter',
  guestEmail: 'anna@example.com',
  start: Date.UTC(2030, 0, 15, 13, 0),
  end: Date.UTC(2030, 0, 15, 13, 15),
  guestTimezone: 'Europe/Copenhagen',
  manageUrl: 'https://book.example/booking/bk_1?token=t',
  locationType: 'google_meet',
}

describe('bookedConfirmation', () => {
  it('says when, with whom, how to join and how to change it', () => {
    const html = bookedConfirmation(base)
    expect(html).toContain('Tuesday 15 January')
    expect(html).toContain('14:00 – 14:15')
    expect(html).toContain('Europe/Copenhagen (GMT+1)')
    expect(html).toContain('<strong>Peter</strong>')
    expect(html).toContain('<small>Intro call</small>')
    expect(html).toContain('Google Meet')
    expect(html).toContain('The link to join is in your invitation.')
    expect(html).toContain('href="https://book.example/booking/bk_1?token=t"')
  })

  it('links the Meet room when one already exists', () => {
    const html = bookedConfirmation({ ...base, conferenceUrl: 'https://meet.google.com/abc-defg-hij' })
    expect(html).toContain('href="https://meet.google.com/abc-defg-hij"')
    expect(html).not.toContain('The link to join is in your invitation.')
  })

  it('never turns a non-http location into a link', () => {
    const html = bookedConfirmation({ ...base, locationType: 'custom_link', locationValue: 'javascript:alert(1)' })
    expect(html).not.toContain('href="javascript:')
    const meet = bookedConfirmation({ ...base, conferenceUrl: 'javascript:alert(1)' })
    expect(meet).not.toContain('href="javascript:')
  })

  it.each([
    ['phone', '+45 12 34 56 78', 'Phone call'],
    ['in_person', 'Vesterbrogade 1', 'Vesterbrogade 1'],
    ['custom_link', 'https://zoom.example/j/1', 'href="https://zoom.example/j/1"'],
  ] as const)('shows a %s location', (locationType, locationValue, shown) => {
    expect(bookedConfirmation({ ...base, locationType, locationValue })).toContain(shown)
  })

  it('escapes what the guest and the host typed', () => {
    const html = bookedConfirmation({ ...base, guestEmail: '<b>@x.dk', hostName: '<i>', eventTitle: '"><script>' })
    expect(html).not.toContain('<b>@x.dk')
    expect(html).not.toContain('<i>')
    expect(html).not.toContain('<script>')
  })

  it('draws the SwayQ mark and needs no script', () => {
    const html = bookedConfirmation(base)
    expect(html).toContain('data-mark="swayq"')
    expect(html).not.toContain('<script')
  })
})

describe('the booked animation', () => {
  const start = SWAYQ_BOOKED_CSS.indexOf('@media (prefers-reduced-motion:no-preference){')
  const end = SWAYQ_BOOKED_CSS.indexOf('\n}\n', start)
  const inside = SWAYQ_BOOKED_CSS.slice(start, end)
  const outside = SWAYQ_BOOKED_CSS.slice(0, start) + SWAYQ_BOOKED_CSS.slice(end)

  it('ships with the guest stylesheet', () => {
    expect(guestPageCss()).toContain(SWAYQ_BOOKED_CSS)
  })

  it('runs only when the guest has not asked for reduced motion', () => {
    expect(start).toBeGreaterThan(-1)
    expect(inside).toContain('animation:pu-q-draw')
    expect(outside).not.toMatch(/animation\s*:/)
  })

  it('runs once', () => {
    expect(SWAYQ_BOOKED_CSS).not.toMatch(/infinite|animation-iteration-count/)
  })

  it('never hides the details or the way to change the booking', () => {
    for (const selector of ['.pu-booked-lead{animation:', '.pu-booked-details{animation:', '.pu-booked-change,.pu-booked-hint{animation:']) {
      expect(inside).toContain(`${selector}pu-slide `)
    }
    expect(SWAYQ_BOOKED_CSS).toContain('@keyframes pu-slide{from{transform:translateY(10px)}to{transform:none}}')
  })

  it('is over within a second and a quarter', () => {
    const runs = [...inside.matchAll(/animation:[\w-]+ ([\d.]+)s (?:cubic-bezier\([^)]*\)|ease-out) ([\d.]+)s/g)]
    expect(runs.length).toBe(8)
    for (const [, duration, delay] of runs) expect(Number(duration) + Number(delay)).toBeLessThanOrEqual(1.25)
  })
})
