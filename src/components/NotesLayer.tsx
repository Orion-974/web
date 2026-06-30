import type { PointerEvent } from 'react'
import type { FridgeNote } from '../types'

type Props = {
  notes: FridgeNote[]
  onMove: (id: string, x: number, y: number) => void
  onText: (id: string, text: string) => void
  onCycleColor: (id: string) => void
  onRemove: (id: string) => void
  // Lecture seule : visite du frigo d'un autre (on regarde, on ne touche pas).
  readOnly?: boolean
}

// Les post-its texte collés sur le frigo. Chacun se déplace en attrapant sa
// barre du haut (la punaise), pour qu'on puisse écrire dans le texte sans le
// déplacer par accident. Position « absolute » = ils restent à leur place sur
// le frigo et défilent avec la page (coordonnées relatives au document).
export function NotesLayer({ notes, onMove, onText, onCycleColor, onRemove, readOnly = false }: Props) {
  function startDrag(e: PointerEvent, note: FridgeNote) {
    if (readOnly) return
    e.preventDefault()
    // clientX/Y (écran) + scroll = position dans la page, comme note.x/y.
    const offsetX = e.clientX + window.scrollX - note.x
    const offsetY = e.clientY + window.scrollY - note.y

    function onPointerMove(ev: globalThis.PointerEvent) {
      const doc = document.documentElement
      const x = Math.max(0, Math.min(doc.scrollWidth - 170, ev.clientX + window.scrollX - offsetX))
      const y = Math.max(0, Math.min(doc.scrollHeight - 60, ev.clientY + window.scrollY - offsetY))
      onMove(note.id, x, y)
    }
    function onPointerUp() {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }

  return (
    <>
      {notes.map((note) => (
        <div
          key={note.id}
          className={`note note--${note.color}`}
          style={{ left: note.x, top: note.y }}
        >
          {/* Barre du haut = poignée de déplacement + punaise + boutons. */}
          <div
            className={'note__bar' + (readOnly ? '' : ' note__bar--grab')}
            onPointerDown={(e) => startDrag(e, note)}
          >
            <span className="note__pin" />
            {!readOnly && (
              <span className="note__tools">
                <button
                  className="note__btn"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onCycleColor(note.id)}
                  title="Changer la couleur"
                  aria-label="Changer la couleur"
                >
                  🎨
                </button>
                <button
                  className="note__btn"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onRemove(note.id)}
                  title="Retirer le post-it"
                  aria-label="Retirer"
                >
                  ✕
                </button>
              </span>
            )}
          </div>

          {readOnly ? (
            <p className="note__text">{note.text}</p>
          ) : (
            <textarea
              className="note__text"
              value={note.text}
              placeholder="Écris ta note…"
              onChange={(e) => onText(note.id, e.target.value)}
            />
          )}
        </div>
      ))}
    </>
  )
}
