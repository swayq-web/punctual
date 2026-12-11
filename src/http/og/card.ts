/**
 * The satori element tree for a booking page's dynamic OG card.
 *
 * Pure and Cloudflare-free on purpose — it is exercised in `test/core` without
 * satori or the wasm runtime, so the "what does the card actually say" logic
 * is checkable in milliseconds rather than only under `test/workers`.
 *
 * satori takes React-element-like plain objects (no JSX transpiler is wired
 * up for this package, and pulling in `react` as a runtime dependency just
 * for OG rendering is not worth it) — see satori's "Use without JSX" mode.
 */

// Loose enough to avoid depending on satori's own (React-typed) element
// shape here; render.ts hands this straight to `satori()`, which is where it
// actually gets checked against satori's types.
export interface OgElement {
  type: string
  props: { children?: OgElement | OgElement[] | string; style?: Record<string, string | number>; [key: string]: unknown }
}

/** One face on the card: a PNG data URI when the host uploaded a photo, else an initial on the brand green. */
export interface OgAvatar {
  src?: string
  initial: string
  /** Width over height of an uncropped logo; absent = a square crop shown round. */
  aspect?: number
}

export interface OgCardProps {
  /** "Book {duration} min" — already formatted, so card.ts has no duration/pluralisation policy of its own. */
  titleLine: string
  /** "with {host}" / "with Alice, Bob and Carol" / "with the Support team" */
  subtitleLine: string
  /** e.g. "10:30 GMT+3" */
  timeLabel: string
  brandName: string
  /**
   * Who the meeting is with, as faces: one for a personal event type, up
   * to three for a team's. Empty renders the text-only card.
   */
  avatars?: OgAvatar[]
  /** Hosts beyond the three shown, as a "+N" disc after the stack. */
  extraCount?: number
  /** SwayQ's colours and `swayq.` wordmark; absent keeps the upstream card. */
  swayq?: boolean
}

interface Palette {
  ink: string
  paper: string
  paperMuted: string
  accent: string
  avatarFill: string
  avatarInk: string
  chip: string
}

/** Personal: one large face. Team: a stack of up to three, overlapping, plus the "+N" disc. */
const SINGLE_SIZE = 220
const STACK_SIZE = 132

function avatarNode(a: OgAvatar, size: number, p: Palette, overlap = 0): OgElement {
  const ring = { border: `6px solid ${p.ink}`, borderRadius: '50%' }
  if (a.src && a.aspect) {
    // A logo in its own proportions: height-aligned, width from the
    // aspect, capped so a banner stays inside the card, soft corners
    // rather than a circle.
    const width = Math.min(Math.round(size * a.aspect), 720)
    return {
      type: 'img',
      props: { src: a.src, width, height: size, style: { width: `${width}px`, height: `${size}px`, objectFit: 'contain', borderRadius: '16px' } },
    }
  }
  if (a.src) {
    return {
      type: 'img',
      props: {
        src: a.src,
        width: size,
        height: size,
        style: { ...ring, width: `${size}px`, height: `${size}px`, objectFit: 'cover', marginLeft: `${-overlap}px` },
      },
    }
  }
  return {
    type: 'div',
    props: {
      style: {
        ...ring,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: `${size}px`,
        height: `${size}px`,
        marginLeft: `${-overlap}px`,
        backgroundColor: p.avatarFill,
        color: p.avatarInk,
        fontFamily: MONO,
        fontSize: `${Math.round(size * 0.42)}px`,
        fontWeight: 600,
      },
      children: a.initial,
    },
  }
}

function avatarsNode(avatars: OgAvatar[], extraCount: number, p: Palette): OgElement {
  if (avatars.length === 1 && extraCount === 0) {
    return { type: 'div', props: { style: { display: 'flex' }, children: [avatarNode(avatars[0]!, SINGLE_SIZE, p)] } }
  }
  const faces = avatars.slice(0, 3).map((a, i) => avatarNode(a, STACK_SIZE, p, i === 0 ? 0 : 28))
  if (extraCount > 0) {
    faces.push({
      type: 'div',
      props: {
        style: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: `${STACK_SIZE}px`,
          height: `${STACK_SIZE}px`,
          marginLeft: '-28px',
          borderRadius: '50%',
          border: `6px solid ${p.ink}`,
          backgroundColor: p.chip,
          color: p.paper,
          fontFamily: MONO,
          fontSize: '44px',
          fontWeight: 600,
        },
        children: `+${extraCount}`,
      },
    })
  }
  return { type: 'div', props: { style: { display: 'flex', alignItems: 'center' }, children: faces } }
}

const UPSTREAM_PALETTE: Palette = {
  ink: '#0F1512',
  paper: '#FAFAF7',
  /** Paper at reduced opacity reads as "muted label" without a third color token. */
  paperMuted: 'rgba(250,250,247,0.55)',
  accent: '#1FC16B',
  avatarFill: '#0E7C4C',
  avatarInk: '#FAFAF7',
  chip: '#2A332E',
}

/** Carbon, white and Learning Lime (swayq-skin.ts); the wordmark is white, never accented. */
const SWAYQ_PALETTE: Palette = {
  ink: '#0e0e0e',
  paper: '#ffffff',
  paperMuted: '#ffffff',
  accent: '#dbed72',
  avatarFill: '#dbed72',
  avatarInk: '#0e0e0e',
  chip: '#2e2e2e',
}

const MONO = 'IBM Plex Mono'
const DISPLAY = 'Schibsted Grotesk'

/** Longer host/event combinations still fit at 1200x630 without overflowing satori's layout. */
function titleFontSize(titleLine: string, subtitleLine: string): number {
  const longest = Math.max(titleLine.length, subtitleLine.length)
  if (longest <= 16) return 76
  if (longest <= 24) return 60
  return 48
}

export function buildOgCard(props: OgCardProps): OgElement {
  const fontSize = titleFontSize(props.titleLine, props.subtitleLine)
  const avatars = props.avatars ?? []
  const p = props.swayq ? SWAYQ_PALETTE : UPSTREAM_PALETTE
  const faces = avatars.length > 0 ? [avatarsNode(avatars, props.extraCount ?? 0, p)] : []

  return {
    type: 'div',
    props: {
      style: {
        display: 'flex',
        flexDirection: 'column',
        width: '1200px',
        height: '630px',
        backgroundColor: p.ink,
        padding: '64px',
        fontFamily: DISPLAY,
      },
      children: [
        wordmark(props.brandName, p, props.swayq === true),
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              flexDirection: 'column',
              flexGrow: 1,
              justifyContent: 'center',
              gap: '12px',
            },
            children: [
              ...faces,
              {
                type: 'div',
                props: {
                  style: { display: 'flex', color: p.paper, fontSize: `${fontSize}px`, fontWeight: 600 },
                  children: props.titleLine,
                },
              },
              {
                type: 'div',
                props: {
                  style: { display: 'flex', color: p.accent, fontSize: `${fontSize}px`, fontWeight: 600 },
                  children: props.subtitleLine,
                },
              },
            ],
          },
        },
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              color: p.accent,
              fontFamily: MONO,
              fontSize: '30px',
              fontWeight: 600,
            },
            children: props.timeLabel,
          },
        },
      ],
    },
  }
}

/** `punctual:` — the wordmark with its colon in signal green (docs/branding/brand.md §1). */
function wordmark(brandName: string, p: Palette, swayq: boolean): OgElement {
  return {
    type: 'div',
    props: {
      style: {
        display: 'flex',
        fontFamily: swayq ? DISPLAY : MONO,
        fontSize: swayq ? '40px' : '28px',
        fontWeight: 600,
        color: p.paperMuted,
      },
      children: [
        { type: 'span', props: { children: brandName.toLowerCase() } },
        { type: 'span', props: { style: { color: swayq ? p.paper : p.accent }, children: swayq ? '.' : ':' } },
      ],
    },
  }
}
