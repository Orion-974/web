import type { PointerEvent } from 'react'
import type { Sticker } from '../types'

type Props = {
  stickers: Sticker[]
  onMove: (id: string, x: number, y: number) => void
  onRemove: (id: string) => void
  // Lecture seule : visite du frigo d'un autre (pas de déplacement ni retrait).
  readOnly?: boolean
}

// Couche transparente posée sur tout le frigo, qui contient les stickers.
// Chaque sticker se déplace au glissement (pointer events = compatible
// souris ET tactile, contrairement au drag natif).
export function StickerLayer({ stickers, onMove, onRemove, readOnly = false }: Props) {
  function startDrag(e: PointerEvent, sticker: Sticker) {
    e.preventDefault()
    // Les coordonnées du sticker sont relatives à la PAGE (scroll inclus).
    // clientX/Y sont relatives à l'écran → on ajoute le scroll pour comparer.
    // Décalage entre le clic et le coin du sticker, pour qu'il ne "saute" pas.
    const offsetX = e.clientX + window.scrollX - sticker.x
    const offsetY = e.clientY + window.scrollY - sticker.y

    function onPointerMove(ev: globalThis.PointerEvent) {
      const doc = document.documentElement
      // Position visée dans la page, gardée à l'intérieur du document.
      const x = Math.max(0, Math.min(doc.scrollWidth - 40, ev.clientX + window.scrollX - offsetX))
      const y = Math.max(0, Math.min(doc.scrollHeight - 40, ev.clientY + window.scrollY - offsetY))
      onMove(sticker.id, x, y)
    }
    function onPointerUp() {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }

  return (
    <div className="sticker-layer">
      {stickers.map((sticker) => (
        <div
          key={sticker.id}
          className={'sticker' + (readOnly ? ' sticker--readonly' : '')}
          style={{ left: sticker.x, top: sticker.y }}
          onPointerDown={(e) => !readOnly && startDrag(e, sticker)}
        >
          {sticker.emoji}
          {!readOnly && (
            <button
              className="sticker__remove"
              // pointerdown stoppé pour ne pas démarrer un glissement.
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onRemove(sticker.id)}
              aria-label="Retirer le sticker"
              title="Retirer"
            >
              ✕
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
