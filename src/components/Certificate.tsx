import { lang, locale, tr, trServer } from '../lib/i18n'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Certificate as Cert } from '../lib/types'

// A certificate on paper: always light, whatever the app theme. Sizes are in cqw (percent of the
// certificate's width), so it looks the same as a small card on the profile, in the sheet and on A4.
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, "Times New Roman", serif'

const THEMES = {
  champion: { ink: '#3b2a0f', accent: '#b8860b', soft: '#e9cf86', paper: '#fffaf0', seal: ['#f7d774', '#c9971c', '#8a6510'] },
  participant: { ink: '#1d2b44', accent: '#2f5d8a', soft: '#b9cbe0', paper: '#fbfaf6', seal: ['#d9e3ee', '#7d95b0', '#43607f'] },
} as const

export function ordinal(n: number) {
  if (lang === 'de') return `${n}.`
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'
  return `${n}${s}`
}

export function Certificate({ cert }: { cert: Cert }) {
  const t = THEMES[cert.kind]
  const champion = cert.kind === 'champion'
  const event = trServer(cert.event)
  const title = trServer(cert.title)
  const date = new Date(cert.held_on + 'T12:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
  const cq = (n: number) => `${n}cqw`

  return (
    <div style={{ containerType: 'inline-size' }} className="w-full">
      <div
        className="relative w-full overflow-hidden select-none"
        style={{
          aspectRatio: '1.414 / 1',
          background: `radial-gradient(ellipse at 50% 40%, #ffffff 0%, ${t.paper} 60%, ${t.soft}55 140%)`,
          color: t.ink,
          fontFamily: SERIF,
          borderRadius: cq(1),
          boxShadow: '0 1px 2px rgba(0,0,0,.08), 0 8px 24px rgba(0,0,0,.10)',
        }}
        role="img"
        aria-label={`${champion ? title : tr('Certificate of Participation')}: ${cert.display_name}`}
      >
        {/* guilloche-like background pattern */}
        <svg className="absolute inset-0 size-full" viewBox="0 0 1414 1000" preserveAspectRatio="none" aria-hidden>
          <defs>
            <pattern id={`p-${cert.id}`} width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <path d="M0 14h28M14 0v28" stroke={t.accent} strokeOpacity=".05" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="1414" height="1000" fill={`url(#p-${cert.id})`} />
          {/* double frame */}
          <rect x="22" y="22" width="1370" height="956" fill="none" stroke={t.accent} strokeWidth="10" />
          <rect x="44" y="44" width="1326" height="912" fill="none" stroke={t.accent} strokeWidth="2.5" />
          <rect x="56" y="56" width="1302" height="888" fill="none" stroke={t.soft} strokeWidth="1.5" strokeDasharray="2 6" />
          {/* corner ornaments */}
          {[[44, 44, 0], [1370, 44, 90], [1370, 956, 180], [44, 956, 270]].map(([x, y, r]) => (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${r})`} fill="none" stroke={t.accent} strokeWidth="2.5">
              <path d="M0 70 C 10 30 30 10 70 0" />
              <path d="M0 110 C 20 50 50 20 110 0" strokeOpacity=".5" />
              <circle cx="26" cy="26" r="8" fill={t.accent} stroke="none" />
            </g>
          ))}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center text-center" style={{ padding: `${cq(6.5)} ${cq(9)} ${cq(4.5)}` }}>
          <div style={{ fontSize: cq(1.6), letterSpacing: '.35em', color: t.accent, fontWeight: 700 }}>WORTDUELL · {event.toUpperCase()}</div>

          <div style={{ fontSize: cq(6.2), lineHeight: 1, marginTop: cq(2.2), fontWeight: 700, letterSpacing: '.06em' }}>
            {tr('Certificate').toUpperCase()}
          </div>
          <div style={{ fontSize: cq(2.6), marginTop: cq(0.9), fontStyle: 'italic', color: t.accent, fontWeight: 600 }}>
            {champion ? title : tr('of Participation')}
          </div>

          <Flourish color={t.accent} width={cq(26)} />

          <div style={{ fontSize: cq(1.8), marginTop: cq(1.2), opacity: 0.8 }}>{tr('This certifies that')}</div>
          <div
            style={{
              fontSize: cq(cert.display_name.length > 22 ? 4.2 : 5.4),
              fontStyle: 'italic',
              fontWeight: 600,
              marginTop: cq(0.6),
              lineHeight: 1.15,
              borderBottom: `${cq(0.12)} solid ${t.accent}`,
              padding: `0 ${cq(3)} ${cq(0.6)}`,
              maxWidth: '90%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {cert.display_name}
          </div>
          <p style={{ fontSize: cq(1.75), lineHeight: 1.5, marginTop: cq(1.6), maxWidth: cq(62) }}>
            {champion
              ? tr('won the {0}, placing first of {1} players with {2} points and {3} of {4} answers right.', event, cert.participants, cert.score, cert.correct, cert.total)
              : tr('took part in the {0} and placed {1} of {2} players with {3} points and {4} of {5} answers right.', event, ordinal(cert.rank), cert.participants, cert.score, cert.correct, cert.total)}
          </p>

          {/* signatures and seal */}
          <div className="mt-auto grid w-full grid-cols-3 items-end">
            <Signature label={tr('Date')} value={date} color={t.accent} cq={cq} />
            <div className="flex justify-center">
              <Seal colors={t.seal} champion={champion} year={cert.year} cq={cq} id={cert.id} />
            </div>
            <Signature label={tr('The Wortduell team')} value="Wortduell" script color={t.accent} cq={cq} />
          </div>
          <div style={{ fontSize: cq(1.05), marginTop: cq(1.2), letterSpacing: '.18em', opacity: 0.55 }}>
            {tr('No.')} {cert.serial}
          </div>
        </div>
      </div>
    </div>
  )
}

function Flourish({ color, width }: { color: string; width: string }) {
  return (
    <svg viewBox="0 0 260 20" style={{ width, marginTop: '1.4cqw' }} aria-hidden>
      <path d="M2 10 H100 M160 10 H258" stroke={color} strokeWidth="1.5" />
      <path d="M100 10 C 115 0 125 0 130 10 C 135 20 145 20 160 10" fill="none" stroke={color} strokeWidth="1.5" />
      <path d="M130 3 L134 10 L130 17 L126 10 Z" fill={color} />
    </svg>
  )
}

function Signature({ label, value, color, script, cq }: { label: string; value: string; color: string; script?: boolean; cq: (n: number) => string }) {
  return (
    <div className="flex flex-col items-center" style={{ paddingBottom: cq(1.2) }}>
      <div style={{ fontSize: cq(script ? 2.6 : 1.7), fontStyle: script ? 'italic' : 'normal', fontWeight: script ? 600 : 500, transform: script ? 'rotate(-4deg)' : undefined }}>
        {value}
      </div>
      <div style={{ width: '78%', borderTop: `${cq(0.1)} solid ${color}`, marginTop: cq(0.5) }} />
      <div style={{ fontSize: cq(1.15), marginTop: cq(0.5), letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 }}>{label}</div>
    </div>
  )
}

function Seal({ colors, champion, year, cq, id }: { colors: readonly string[]; champion: boolean; year: number; cq: (n: number) => string; id: string }) {
  const points = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2
    const r = i % 2 ? 46 : 50
    return `${60 + r * Math.cos(a)},${60 + r * Math.sin(a)}`
  }).join(' ')
  return (
    <svg viewBox="0 0 120 150" style={{ width: cq(12.5) }} aria-hidden>
      <defs>
        <radialGradient id={`s-${id}`} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor={colors[0]} />
          <stop offset=".6" stopColor={colors[1]} />
          <stop offset="1" stopColor={colors[2]} />
        </radialGradient>
      </defs>
      {/* ribbons */}
      <path d="M38 95 L26 146 L42 136 L50 150 L58 100 Z" fill={colors[2]} />
      <path d="M82 95 L94 146 L78 136 L70 150 L62 100 Z" fill={colors[1]} />
      <polygon points={points} fill={`url(#s-${id})`} />
      <circle cx="60" cy="60" r="37" fill="none" stroke={colors[0]} strokeWidth="1.5" strokeDasharray="1.5 3" />
      <circle cx="60" cy="60" r="31" fill="none" stroke={colors[2]} strokeOpacity=".5" strokeWidth="1" />
      <text x="60" y="58" textAnchor="middle" fontSize="24">{champion ? '🏆' : '📜'}</text>
      <text x="60" y="80" textAnchor="middle" fontSize="11" fontWeight="700" fill={colors[2]} fontFamily={SERIF} letterSpacing="1.5">{year}</text>
    </svg>
  )
}

/** Prints only the certificate (or saves it as a PDF from the print dialog), A4 landscape. */
export function usePrintCertificate() {
  const [cert, setCert] = useState<Cert | null>(null)
  useEffect(() => {
    if (!cert) return
    const done = () => setCert(null)
    window.addEventListener('afterprint', done)
    // let the portal render (and the seal emoji paint) before the dialog opens
    const t = setTimeout(() => window.print(), 150)
    return () => {
      clearTimeout(t)
      window.removeEventListener('afterprint', done)
    }
  }, [cert])
  const node = cert
    ? createPortal(<div className="cert-print-root"><Certificate cert={cert} /></div>, document.body)
    : null
  return { print: setCert, node }
}
