import { useState } from 'react'
import type { ShoppingListData } from '../types'

type Props = {
  lists: ShoppingListData[]
  activeId: string
  onSelect: (id: string) => void
  onCreate: () => void
  onRename: (id: string, name: string) => void
  onDelete: (id: string) => void
  onMove: (id: string, direction: -1 | 1) => void
  onShare: (id: string) => void
}

// La barre des listes.
//  - Mode normal : un onglet cliquable par liste (pour changer de liste).
//  - Mode édition (bouton "Éditer") : on peut renommer, réordonner,
//    supprimer chaque liste, et en créer de nouvelles.
export function ListsBar({
  lists,
  activeId,
  onSelect,
  onCreate,
  onRename,
  onDelete,
  onMove,
  onShare,
}: Props) {
  const [editing, setEditing] = useState(false)

  return (
    <div className="lists-bar">
      {lists.map((list, index) => {
        // Une liste « à moi » (que je peux gérer) ou partagée avec moi ?
        const isOwner = list.role === 'owner' || list.role === undefined

        // --- Mode édition : nom modifiable + flèches + partager + supprimer ---
        if (editing) {
          return (
            <div key={list.id} className="list-tab--edit">
              <button
                className="list-tab__move"
                onClick={() => onMove(list.id, -1)}
                disabled={index === 0}
                aria-label="Déplacer à gauche"
                title="Déplacer à gauche"
              >
                ◀
              </button>
              <input
                className="list-tab__edit-input"
                value={list.name}
                onChange={(e) => onRename(list.id, e.target.value)}
                aria-label="Nom de la liste"
                disabled={list.role === 'viewer'}
              />
              <button
                className="list-tab__move"
                onClick={() => onMove(list.id, 1)}
                disabled={index === lists.length - 1}
                aria-label="Déplacer à droite"
                title="Déplacer à droite"
              >
                ▶
              </button>
              {/* Partager / supprimer : réservé au propriétaire de la liste. */}
              {isOwner ? (
                <>
                  <button
                    className="list-tab__share"
                    onClick={() => onShare(list.id)}
                  >
                    Partager
                  </button>
                  <button
                    className="list-tab__delete"
                    onClick={() => onDelete(list.id)}
                  >
                    Supprimer
                  </button>
                </>
              ) : (
                <span className="list-tab__shared-tag">
                  {list.role === 'viewer' ? '👁 partagée' : '✎ partagée'}
                </span>
              )}
            </div>
          )
        }

        // --- Mode normal : un simple onglet cliquable ---
        const active = list.id === activeId
        return (
          <button
            key={list.id}
            className={'list-tab' + (active ? ' list-tab--active' : '')}
            onClick={() => onSelect(list.id)}
          >
            {!isOwner && <span className="list-tab__shared">🔗 </span>}
            {list.name}
            <span className="list-tab__count">{list.items.length}</span>
          </button>
        )
      })}

      {editing && (
        <button className="lists-bar__add" onClick={onCreate}>
          + Nouvelle liste
        </button>
      )}

      <button
        className="lists-bar__edit"
        onClick={() => setEditing((e) => !e)}
      >
        {editing ? 'Terminé' : 'Éditer'}
      </button>
    </div>
  )
}
