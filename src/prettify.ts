// prettify.ts: shows powers written as x^2 in the page text as x². Typed boxes are not touched.
// The text of the page is built in many places (lessons, explanations, readouts), so this one pass
// covers all of them, and also anything added later. It only changes how the text looks.
import { toSuperscripts } from './lab/superscript.ts'

const SKIP = 'input, textarea, script, style, [contenteditable="true"], [data-raw]'

function fixNode(node: Text): void {
  const text = node.nodeValue
  if (!text || !text.includes('^')) return
  if (node.parentElement?.closest(SKIP)) return
  const next = toSuperscripts(text)
  if (next !== text) node.nodeValue = next
}

function fixTree(root: Node): void {
  if (root.nodeType === 3) return fixNode(root as Text)
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) fixNode(n as Text)
}

// Fixes what is on the page now, and everything that changes later.
export function prettifyPowers(root: HTMLElement): void {
  fixTree(root)
  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') fixNode(r.target as Text)
      else r.addedNodes.forEach(fixTree)
    }
  }).observe(root, { childList: true, characterData: true, subtree: true })
}
