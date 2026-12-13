// skip.ts: a "Skip to graph" link at the top of a view. The site uses the address hash for its screens,
// so the link never changes the hash: it moves focus straight to the target.
export function skipLink(root: HTMLElement, target: () => HTMLElement | null, label = 'Skip to graph'): void {
  const link = document.createElement('a')
  link.href = '#'
  link.className = 'skip-link'
  link.textContent = label
  link.addEventListener('click', (event) => {
    event.preventDefault()
    const el = target()
    if (!el) return
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1')
    el.focus()
  })
  root.prepend(link)
}
