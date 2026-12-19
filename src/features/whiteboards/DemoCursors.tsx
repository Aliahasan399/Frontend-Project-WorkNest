import { useEffect, useMemo, useRef } from 'react'
import { MousePointer2 } from 'lucide-react'
import { prefersReducedMotion } from '@/lib/utils'

export interface DemoParticipant {
  id: string
  name: string
  color: string
  initials: string
}

const PATHS = [
  { ax: 0.34, ay: 0.24, bx: 0.08, by: 0.06, speed: 0.00013, phase: 0.4 },
  { ax: 0.28, ay: 0.3, bx: 0.07, by: 0.05, speed: 0.0001, phase: 2.3 },
]

/** Simulated cursors for preview participants. Always labelled "Preview" — never used to modify data. */
export function DemoCursors({
  participants,
  containerRef,
  enabled,
}: {
  participants: DemoParticipant[]
  containerRef: React.RefObject<HTMLDivElement | null>
  enabled: boolean
}) {
  const cursorRefs = useRef<Array<HTMLDivElement | null>>([])
  const visibleParticipants = useMemo(() => participants.slice(0, 2), [participants])
  const reducedMotion = prefersReducedMotion()

  useEffect(() => {
    if (!enabled || visibleParticipants.length === 0) return
    if (reducedMotion) {
      const rect = containerRef.current?.getBoundingClientRect()
      if (!rect) return
      visibleParticipants.forEach((_, index) => {
        const node = cursorRefs.current[index]
        if (node) node.style.transform = `translate(${rect.width * (0.38 + index * 0.26)}px, ${rect.height * (0.42 + index * 0.12)}px)`
      })
      return
    }

    let frame = 0
    let lastUpdate = 0
    const animate = (time: number) => {
      frame = requestAnimationFrame(animate)
      if (time - lastUpdate < 33) return
      lastUpdate = time
      const rect = containerRef.current?.getBoundingClientRect()
      if (!rect) return
      visibleParticipants.forEach((_, index) => {
        const node = cursorRefs.current[index]
        if (!node) return
        const path = PATHS[index % PATHS.length]
        const angle = time * path.speed * 12 + path.phase
        const x = rect.width * (0.5 + path.ax * Math.sin(angle) + path.bx * Math.cos(angle * 2.1))
        const y = rect.height * (0.5 + path.ay * Math.cos(angle * 0.83) + path.by * Math.sin(angle * 1.7))
        node.style.transform = `translate(${Math.max(24, Math.min(rect.width - 150, x))}px, ${Math.max(24, Math.min(rect.height - 60, y))}px)`
      })
    }
    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [enabled, reducedMotion, visibleParticipants, containerRef])

  if (!enabled) return null

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden="true">
      {visibleParticipants.map((participant, index) => (
        <div
          key={participant.id}
          ref={(node) => {
            cursorRefs.current[index] = node
          }}
          className="absolute left-0 top-0 will-change-transform"
          style={{ transform: `translate(${160 + index * 240}px, ${180 + index * 90}px)` }}
        >
          <MousePointer2 className="size-4 drop-shadow-sm" style={{ color: participant.color, fill: participant.color }} />
          <span
            className="ml-3 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-dashed px-2 py-0.5 text-[0.64rem] font-bold shadow-sm"
            style={{
              backgroundColor: 'var(--wn-raised)',
              borderColor: participant.color,
              color: 'var(--wn-ink)',
            }}
          >
            <span className="size-2 rounded-full" style={{ backgroundColor: participant.color }} />
            {participant.name.split(' ')[0]}
            <span className="font-semibold uppercase tracking-[0.06em] text-faint">Preview</span>
          </span>
        </div>
      ))}
    </div>
  )
}
