import {
  BriefcaseBusiness,
  Code2,
  GraduationCap,
  Heart,
  Layers3,
  Palette,
  Rocket,
  UserRound,
} from 'lucide-react'
import type { WorkspaceIcon } from '@/types/domain'
import { cn } from '@/lib/utils'

const ICONS = {
  briefcase: BriefcaseBusiness,
  graduation: GraduationCap,
  user: UserRound,
  code: Code2,
  rocket: Rocket,
  palette: Palette,
  heart: Heart,
  layers: Layers3,
} satisfies Record<WorkspaceIcon, typeof BriefcaseBusiness>

export function WorkspaceGlyph({
  icon,
  color,
  size = 'md',
  className,
}: {
  icon: WorkspaceIcon
  color: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const Icon = ICONS[icon] ?? Layers3
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-[10px] text-white shadow-sm',
        size === 'sm' ? 'size-7 [&_svg]:size-3.5' : size === 'lg' ? 'size-11 rounded-[13px] [&_svg]:size-5' : 'size-9 [&_svg]:size-4',
        className,
      )}
      style={{ backgroundColor: color }}
      aria-hidden="true"
    >
      <Icon />
    </span>
  )
}
