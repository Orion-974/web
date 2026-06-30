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
    // Décalage entre le clic et le coin du sticker, pour qu'il ne "saute" pas.
    const offsetX = e.clientX - sticker.x
    const offsetY = e.clientY - sticker.y

    function onPointerMove(ev: globalThis.PointerEvent) {
      // On garde le sticker dans la fenêtre.
      const x = Math.max(0, Math.min(window.innerWidth - 40, ev.clientX - offsetX))
      const y = Math.max(0, Math.min(window.innerHeight - 40, ev.clientY - offsetY))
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
