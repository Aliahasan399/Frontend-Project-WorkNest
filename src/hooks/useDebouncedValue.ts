import { useEffect, useRef, useState } from 'react'

/** Debounced value for search inputs and similar fast-changing fields. */
export function useDebouncedValue<T>(value: T, delay = 200): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(id)
  }, [value, delay])
  return debounced
}

/** Returns a timer value that works across re-renders without recreating the handle. */
export function useDebouncedCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  delay: number,
): (...args: Args) => void {
  const callbackRef = useRef(callback)
  const timerRef = useRef<number | null>(null)
  useEffect(() => {
    callbackRef.current = callback
  }, [callback])
  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    },
    [],
  )
  return (...args: Args) => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => callbackRef.current(...args), delay)
  }
}
