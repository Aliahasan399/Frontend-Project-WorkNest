import { describe, expect, it } from 'vitest'
import type { BoardElement } from '@/types/domain'
import { areBoardElementsEqual, createPen, createSticky } from './board'

describe('areBoardElementsEqual', () => {
  it('short-circuits on the same reference and handles key order differences', () => {
    const sticky = createSticky(10, 20, 'Draft', '#f3c878')
    expect(areBoardElementsEqual([sticky], [sticky])).toBe(true)

    const sameInDifferentOrder = {
      color: sticky.color,
      text: sticky.text,
      height: sticky.height,
      width: sticky.width,
      y: sticky.y,
      x: sticky.x,
      type: sticky.type,
      id: sticky.id,
    } as BoardElement
    expect(areBoardElementsEqual([sticky], [sameInDifferentOrder])).toBe(true)
  })

  it('detects geometry, text, pointer and connector changes', () => {
    const base = createSticky(10, 20, 'Draft')
    expect(areBoardElementsEqual([base], [{ ...base, x: 11 }])).toBe(false)
    expect(areBoardElementsEqual([base], [{ ...base, text: 'Final' }])).toBe(false)

    const pen = createPen(
      [
        { x: 0, y: 0 },
        { x: 10, y: 10 },
        { x: 20, y: 4 },
      ],
      '#1b7a67',
      3,
    )
    const movedPoint = { ...pen, points: pen.points?.map((point, index) => (index === 1 ? { ...point, x: 12 } : point)) }
    expect(areBoardElementsEqual([pen], [movedPoint])).toBe(false)
    expect(areBoardElementsEqual([pen], [{ ...pen, points: pen.points?.map((point) => ({ ...point })) }])).toBe(true)

    const connector: BoardElement = {
      id: 'el-connector',
      type: 'arrow',
      x: 0,
      y: 0,
      width: 100,
      height: 40,
      fromId: 'el-a',
      toId: 'el-b',
    }
    expect(areBoardElementsEqual([connector], [{ ...connector, toId: 'el-c' }])).toBe(false)
  })

  it('detects list length and element identity changes', () => {
    const a = createSticky(0, 0, 'A')
    const b = createSticky(50, 0, 'B')
    expect(areBoardElementsEqual([a, b], [a])).toBe(false)
    expect(areBoardElementsEqual([a, b], [b, a])).toBe(false)
    expect(areBoardElementsEqual([], [])).toBe(true)
  })
})
