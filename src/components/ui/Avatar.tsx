import clsx from 'clsx'

export function Avatar({ emoji, tone, size = 'md', ring, className }: {
  emoji: string
  tone: 'p1' | 'p2'
  size?: 'sm' | 'md' | 'lg' | 'xl'
  ring?: boolean
  className?: string
}) {
  const s = { sm: 'size-8 text-base', md: 'size-11 text-2xl', lg: 'size-16 text-4xl', xl: 'size-24 text-6xl' }[size]
  return (
    <div
      className={clsx(
        'grid shrink-0 place-items-center rounded-full',
        tone === 'p1' ? 'bg-p1-soft' : 'bg-p2-soft',
        ring && (tone === 'p1' ? 'ring-4 ring-p1' : 'ring-4 ring-p2'),
        s,
        className,
      )}
    >
      <span className="leading-none">{emoji}</span>
    </div>
  )
}
