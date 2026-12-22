import { animate, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'

/** Animates a number from 0 to target once `start` becomes true. */
export function useCountUp(target: number, start: boolean, duration = 1.1): number {
  const reduce = useReducedMotion()
  const [value, setValue] = useState(0)
  useEffect(() => {
    if (!start) return
    if (reduce) {
      setValue(target)
      return
    }
    const controls = animate(0, target, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setValue(v),
    })
    return () => controls.stop()
  }, [target, start, duration, reduce])
  return value
}
