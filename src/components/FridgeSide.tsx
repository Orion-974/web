import type { DragEvent } from 'react'
import type { FridgePhoto } from '../types'

type Props = {
  side: 'left' | 'right'
  photos: FridgePhoto[]
  draggingId: string | null
  onMove: (id: string) => void
  onRemove: (id: string) => void
  onCycleSize: (id: string) => void
  onCaption: (id: string, caption: string) => void
  onDragStartPhoto: (id: string) => void
  onDragEndPhoto: () => void
  onDropOnPhoto: (draggedId: string, targetId: string) => void
  onDropOnZone: (draggedId: string, zone: 'left' | 'right') => void
  // Lecture seule : quand on visite le frigo de quelqu'un d'autre.
  // On masque les boutons et on désactive le glisser-déposer.
  readOnly?: boolean
}

// Une colonne de photos sur un côté du frigo (gauche ou droite).
// Les photos sont des polaroïds aimantés, déplaçables au glisser-déposer
// (l'image sert de poignée), avec légende et taille réglable.
export function FridgeSide({
  side,
  photos,
  draggingId,
  onMove,
  onRemove,
  onCycleSize,
  onCaption,
  onDragStartPhoto,
  onDragEndPhoto,
  onDropOnPhoto,
  onDropOnZone,
  readOnly = false,
}: Props) {
  // Récupère l'id de la photo glissée depuis l'événement.
  function draggedId(e: DragEvent) {
    return e.dataTransfer.getData('text/plain')
  }

  return (
    <aside
      className={`fridge-side fridge-side--${side}`}
      // Autoriser le dépôt dans la zone (espace vide) — sauf en lecture seule.
      onDragOver={(e) => !readOnly && e.preventDefault()}
      onDrop={(e) => {
        if (readOnly) return
        const id = draggedId(e)
        if (id) onDropOnZone(id, side)
      }}
    >
      {photos.map((photo) => {
        const size = photo.size ?? 'M'
        return (
          <div
            key={photo.id}
            className={
              'photo photo--' +
              size.toLowerCase() +
              (draggingId === photo.id ? ' photo--dragging' : '')
            }
            // Déposer SUR ce polaroïd : réordonne avant lui (sauf lecture seule).
            onDragOver={(e) => {
              if (readOnly) return
              e.preventDefault()
              e.stopPropagation()
            }}
            onDrop={(e) => {
              if (readOnly) return
              e.stopPropagation()
              const id = draggedId(e)
              if (id) onDropOnPhoto(id, photo.id)
            }}
          >
            {/* L'image est la "poignée" de glissement */}
            <img
              className="photo__img"
              src={photo.src}
              alt={photo.caption || 'Photo du frigo'}
              draggable={!readOnly}
              onDragStart={(e) => {
                if (readOnly) return
                e.dataTransfer.setData('text/plain', photo.id)
                e.dataTransfer.effectAllowed = 'move'
                onDragStartPhoto(photo.id)
              }}
              onDragEnd={onDragEndPhoto}
            />

            {/* Légende : éditable chez soi, simple texte en visite. */}
            {readOnly ? (
              photo.caption && <p className="photo__caption">{photo.caption}</p>
            ) : (
              <input
                className="photo__caption"
                value={photo.caption ?? ''}
                placeholder="Légende…"
                onChange={(e) => onCaption(photo.id, e.target.value)}
              />
            )}

            {!readOnly && (
              <div className="photo__actions">
                <button
                  className="photo__btn"
                  onClick={() => onCycleSize(photo.id)}
                  aria-label="Changer la taille"
                  title="Taille (S/M/L)"
                >
                  {size}
                </button>
                <button
                  className="photo__btn"
                  onClick={() => onMove(photo.id)}
                  aria-label={side === 'left' ? 'Déplacer à droite' : 'Déplacer à gauche'}
                  title={side === 'left' ? 'Déplacer à droite' : 'Déplacer à gauche'}
                >
                  {side === 'left' ? '▶' : '◀'}
                </button>
                <button
                  className="photo__btn photo__btn--remove"
                  onClick={() => onRemove(photo.id)}
                  aria-label="Retirer la photo"
                  title="Retirer"
                >
                  ✕
                </button>
              </div>
            )}
          </div>
        )
      })}
    </aside>
  )
}
