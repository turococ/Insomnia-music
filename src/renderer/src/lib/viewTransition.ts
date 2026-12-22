import { flushSync } from 'react-dom'
import type { NavigateFunction, To } from 'react-router-dom'

let viewTransitionActive = false

export function isViewTransitionActive(): boolean {
  return viewTransitionActive
}

export function navigateWithViewTransition(navigate: NavigateFunction, to: To | number): void {
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (typeof document.startViewTransition !== 'function' || reduceMotion) {
    if (typeof to === 'number') navigate(to)
    else navigate(to)
    return
  }

  viewTransitionActive = true
  const transition = document.startViewTransition(() => {
    flushSync(() => {
      if (typeof to === 'number') navigate(to)
      else navigate(to)
    })
  })
  void transition.finished
    .catch(() => undefined)
    .finally(() => {
      viewTransitionActive = false
    })
}
