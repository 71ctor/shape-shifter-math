// experiments-view.ts: the "My experiments" panel. The list logic is in experiments.ts.
import { loadExperiments, saveExperiments, addExperiment, renameExperiment, removeExperiment, MAX_NAME, type Experiment } from './experiments.ts'
import { encodeShare, decodeShare, type ShareState } from './share.ts'
import { browserStorage, memoryStorage } from '../storage.ts'

export const EXPERIMENTS_HTML = `
  <h3 id="explorer-saved-title" class="explorer-h">My experiments</h3>
  <label class="explorer-label" for="explorer-save-name">Name (optional)</label>
  <input id="explorer-save-name" class="explorer-input" type="text" maxlength="${MAX_NAME}" autocomplete="off">
  <button type="button" id="explorer-save" class="view-btn">Save</button>
  <p id="explorer-saved-message" class="explorer-note" role="status" aria-live="polite"></p>
  <ul id="explorer-saved-list" class="saved-list"></ul>`

export function createExperiments(root: HTMLElement, current: () => ShareState, open: (s: ShareState) => void): void {
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
  const nameBox = q<HTMLInputElement>('#explorer-save-name')
  const message = q('#explorer-saved-message')
  const list = q<HTMLUListElement>('#explorer-saved-list')
  const real = browserStorage()
  const store = real ?? memoryStorage()
  const loaded = loadExperiments(store)
  let entries: Experiment[] = loaded.entries
  message.textContent = real ? loaded.message : 'This browser does not allow saving. Experiments are kept only until the page is closed.'

  function commit(next: Experiment[], said: string): void {
    entries = next
    const kept = saveExperiments(store, entries) && real !== null
    message.textContent = kept ? said : `${said} It could not be stored, so it will be gone when the page closes.`
    draw()
  }

  function button(text: string, label: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'view-btn'
    b.textContent = text
    b.setAttribute('aria-label', label)
    b.addEventListener('click', onClick)
    return b
  }

  const focusRow = (id: string, what: string) => list.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] [data-do="${what}"]`)?.focus()

  function row(e: Experiment): HTMLLIElement {
    const li = document.createElement('li')
    li.dataset.id = e.id
    const name = document.createElement('span')
    name.className = 'saved-name'
    name.textContent = e.name
    const openButton = button('Open', `Open ${e.name}`, () => {
      open(decodeShare(e.q))
      message.textContent = `Opened ${e.name}.`
    })
    openButton.dataset.do = 'open'
    const rename = button('Rename', `Rename ${e.name}`, () => {
      const box = document.createElement('input')
      box.type = 'text'
      box.className = 'explorer-input'
      box.maxLength = MAX_NAME
      box.value = e.name
      box.setAttribute('aria-label', `New name for ${e.name}`)
      const done = (save: boolean) => {
        if (save) commit(renameExperiment(entries, e.id, box.value), 'Renamed.')
        else draw()
        focusRow(e.id, 'rename')
      }
      box.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') done(true)
        else if (event.key === 'Escape') done(false)
      })
      li.replaceChildren(box, button('OK', 'Save the new name', () => done(true)), button('Cancel', 'Keep the old name', () => done(false)))
      box.focus()
      box.select()
    })
    rename.dataset.do = 'rename'
    // Delete asks once more, on the same button, before anything is removed.
    let sure = false
    const remove = button('Delete', `Delete ${e.name}`, () => {
      if (!sure) {
        sure = true
        remove.textContent = 'Really delete?'
        remove.setAttribute('aria-label', `Really delete ${e.name}? Press again.`)
        return
      }
      commit(removeExperiment(entries, e.id), `Deleted ${e.name}.`)
      nameBox.focus()
    })
    remove.addEventListener('blur', () => {
      sure = false
      remove.textContent = 'Delete'
      remove.setAttribute('aria-label', `Delete ${e.name}`)
    })
    li.append(name, openButton, rename, remove)
    return li
  }

  function draw(): void {
    list.replaceChildren(...entries.map(row))
  }

  q('#explorer-save').addEventListener('click', () => {
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
    const added = addExperiment(entries, nameBox.value, encodeShare(current()), id)
    if (!added.ok) {
      message.textContent = added.message
      return
    }
    nameBox.value = ''
    commit(added.entries, `Saved ${added.entries[0].name}.`)
  })
  draw()
}
