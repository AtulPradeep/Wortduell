import { locale } from '../../lib/i18n'
import { animate, useMotionValue, useTransform, motion } from 'framer-motion'
import { useEffect } from 'react'

export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const mv = useMotionValue(0)
  const rounded = useTransform(mv, (v) => Math.round(v).toLocaleString(locale))
  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.9, ease: [0.16, 1, 0.3, 1] })
    return () => controls.stop()
  }, [mv, value])
  return <motion.span className={className ? `tabular ${className}` : 'tabular'}>{rounded}</motion.span>
}
