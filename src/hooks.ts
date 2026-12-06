import { useCallback, useEffect, useRef, useState } from 'react'

export type Theme = 'light' | 'dark'
const THEME_KEY = 'heem-theme'

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return reduced
}

function readTheme(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}

function applyTheme(next: Theme): void {
  document.documentElement.setAttribute('data-theme', next)
  const meta = document.querySelector('meta[name="theme-color"]')
  meta?.setAttribute('content', next === 'dark' ? '#07080C' : '#F4F5F9')
  try {
    localStorage.setItem(THEME_KEY, next)
  } catch {
    // Storage can be blocked (private mode); the theme still applies for this visit.
  }
}

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void) => { ready: Promise<void> }
}

/**
 * Light is the default. Switching opens a circle from the toggle (View Transitions);
 * without support or with reduced motion it crossfades the colors instead.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readTheme)

  const toggle = useCallback((origin?: { x: number; y: number }) => {
    const next: Theme = readTheme() === 'dark' ? 'light' : 'dark'
    const doc = document as ViewTransitionDoc
    const commit = () => {
      applyTheme(next)
      setTheme(next)
    }
    if (!doc.startViewTransition || prefersReducedMotion() || !origin) {
      document.documentElement.classList.add('theme-fade')
      commit()
      window.setTimeout(() => document.documentElement.classList.remove('theme-fade'), 200)
      return
    }
    const r = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y))
    const vt = doc.startViewTransition(commit)
    vt.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${r}px at ${origin.x}px ${origin.y}px)`] },
        { duration: 500, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
  }, [])

  return { theme, toggle }
}

/** Fires once when the element first enters the viewport. */
export function useInView<T extends Element>(threshold = 0.15) {
  const ref = useRef<T | null>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || inView) return
    if (!('IntersectionObserver' in window)) {
      setInView(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true)
          io.disconnect()
        }
      },
      { threshold },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [inView, threshold])
  return { ref, inView }
}

/**
 * Page scroll progress (0..1) and the chapter currently on screen.
 * One rAF-throttled scroll listener drives the timeline playhead.
 */
export function useScrollChapter(ids: string[]) {
  const [progress, setProgress] = useState(0)
  const [active, setActive] = useState<string | null>(null)

  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const max = document.documentElement.scrollHeight - innerHeight
      setProgress(max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0)
      const probe = innerHeight * 0.35
      let current: string | null = null
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= probe) current = id
      }
      setActive(current)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
    }
  }, [ids])

  return { progress, active }
}

/** True once the intro has finished (or immediately when it is skipped). */
export function useIntroDone(): boolean {
  const [done, setDone] = useState(() => {
    const root = document.documentElement
    const intro = document.getElementById('hi-intro')
    return root.classList.contains('hi-off') || !intro || intro.classList.contains('done')
  })
  useEffect(() => {
    if (done) return
    const intro = document.getElementById('hi-intro')
    const root = document.documentElement
    const check = () => {
      if (root.classList.contains('hi-off') || intro?.classList.contains('done')) setDone(true)
    }
    const mo = new MutationObserver(check)
    if (intro) mo.observe(intro, { attributes: true, attributeFilter: ['class'] })
    mo.observe(root, { attributes: true, attributeFilter: ['class'] })
    const fallback = window.setTimeout(() => setDone(true), 8000)
    return () => {
      mo.disconnect()
      window.clearTimeout(fallback)
    }
  }, [done])
  return done
}

const DRAG_THRESHOLD = 6

/** Distance from the scroller's start edge (right in RTL) to a child's start edge. */
function offsetFromStart(el: HTMLElement, child: HTMLElement): number {
  const isRtl = getComputedStyle(el).direction === 'rtl'
  const pr = el.getBoundingClientRect()
  const cr = child.getBoundingClientRect()
  return isRtl ? pr.right - cr.right : cr.left - pr.left
}

/**
 * A horizontal row that people can drag with the mouse (touch scrolls natively),
 * that advances one card every few seconds, and that reports which card is first.
 * Motion pauses while hovered, focused, dragged, offscreen, on hidden tabs and under
 * reduced motion; the returned toggle stops it entirely.
 */
export function useAutoScroll<T extends HTMLElement>(intervalMs = 3500) {
  const ref = useRef<T | null>(null)
  const reduced = useReducedMotion()
  const [isStopped, setStopped] = useState(false)
  const [active, setActive] = useState(0)

  const goTo = useCallback((index: number) => {
    const el = ref.current
    if (!el) return
    const items = Array.from(el.children) as HTMLElement[]
    if (!items.length) return
    const target = items[(index + items.length) % items.length]
    const dir = getComputedStyle(el).direction === 'rtl' ? -1 : 1
    el.scrollBy({ left: dir * offsetFromStart(el, target), behavior: 'smooth' })
  }, [])

  // Which card sits at the start edge.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let frame = 0
    const measure = () => {
      frame = 0
      const items = Array.from(el.children) as HTMLElement[]
      let best = 0
      let bestDist = Infinity
      items.forEach((item, i) => {
        const d = Math.abs(offsetFromStart(el, item))
        if (d < bestDist) { bestDist = d; best = i }
      })
      const atEnd = Math.abs(el.scrollLeft) >= el.scrollWidth - el.clientWidth - 4
      setActive(atEnd && items.length ? items.length - 1 : best)
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure) }
    el.addEventListener('scroll', onScroll, { passive: true })
    measure()
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('scroll', onScroll)
    }
  }, [])

  // Mouse drag: grab and throw the row; a drag never counts as a click.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let startX = 0
    let startScroll = 0
    let isDown = false
    let moved = false
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      isDown = true
      moved = false
      startX = e.clientX
      startScroll = el.scrollLeft
    }
    const onMove = (e: PointerEvent) => {
      if (!isDown) return
      const dx = e.clientX - startX
      if (!moved && Math.abs(dx) < DRAG_THRESHOLD) return
      if (!moved) {
        moved = true
        el.classList.add('is-dragging')
        el.setPointerCapture(e.pointerId)
      }
      el.scrollLeft = startScroll - dx
    }
    const onUp = () => {
      if (!isDown) return
      isDown = false
      if (!moved) return
      // Settle on the nearest card: measure while snapping is still off, then aim at an absolute
      // position so the re-enabled snap and this scroll agree instead of adding up.
      const items = Array.from(el.children) as HTMLElement[]
      let bestOffset = 0
      let bestDist = Infinity
      for (const item of items) {
        const offset = offsetFromStart(el, item)
        if (Math.abs(offset) < bestDist) { bestDist = Math.abs(offset); bestOffset = offset }
      }
      const dir = getComputedStyle(el).direction === 'rtl' ? -1 : 1
      const target = el.scrollLeft + dir * bestOffset
      el.classList.remove('is-dragging')
      el.scrollTo({ left: target, behavior: 'smooth' })
    }
    const onClick = (e: MouseEvent) => {
      if (!moved) return
      e.preventDefault()
      e.stopPropagation()
      moved = false
    }
    const onDragStart = (e: DragEvent) => e.preventDefault()
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    el.addEventListener('click', onClick, true)
    el.addEventListener('dragstart', onDragStart)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('click', onClick, true)
      el.removeEventListener('dragstart', onDragStart)
    }
  }, [])

  // Auto-advance.
  useEffect(() => {
    const el = ref.current
    if (!el || reduced || isStopped) return
    let isVisible = false
    // Any hand on the row (drag, wheel, touch, keys) postpones the next step by a full interval.
    let lastTouched = 0
    const touched = () => { lastTouched = Date.now() }
    const events = ['pointerdown', 'pointerup', 'wheel', 'touchstart', 'touchend', 'keydown'] as const
    events.forEach((name) => el.addEventListener(name, touched, { passive: true }))
    const io = new IntersectionObserver(([e]) => { isVisible = e.isIntersecting }, { threshold: 0.4 })
    io.observe(el)

    const isHeld = () =>
      el.matches(':hover') || el.querySelector(':focus-visible') !== null || Date.now() - lastTouched < intervalMs

    const tick = () => {
      if (isHeld() || !isVisible || document.hidden) return
      const items = Array.from(el.children) as HTMLElement[]
      if (items.length < 2) return
      const atEnd = Math.abs(el.scrollLeft) >= el.scrollWidth - el.clientWidth - 4
      if (atEnd) el.scrollTo({ left: 0, behavior: 'smooth' })
      else {
        const gap = parseFloat(getComputedStyle(el).columnGap) || 0
        const dir = getComputedStyle(el).direction === 'rtl' ? -1 : 1
        el.scrollBy({ left: dir * (items[0].offsetWidth + gap), behavior: 'smooth' })
      }
    }
    const id = window.setInterval(tick, intervalMs)
    return () => {
      window.clearInterval(id)
      io.disconnect()
      events.forEach((name) => el.removeEventListener(name, touched))
    }
  }, [reduced, isStopped, intervalMs])

  return { ref, active, goTo, isStopped, toggle: () => setStopped((v) => !v), isAuto: !reduced && !isStopped }
}
