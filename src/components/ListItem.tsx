import { useState, type CSSProperties } from 'react'
import {
  CATEGORIES,
  CATEGORY_COLORS,
  UNITS,
  type Category,
  type Item,
  type Unit,
} from '../types'

type Props = {
  item: Item
  onToggle: (id: string) => void
  onRemove: (id: string) => void
  onUpdate: (id: string, changes: Partial<Item>) => void
}

// Un article affiché comme un post-it collé au frigo.
// Au clic sur ✎, le post-it se transforme en mini-formulaire d'édition.
export function ListItem({ item, onToggle, onRemove, onUpdate }: Props) {
  const [editing, setEditing] = useState(false)

  // Couleur du rayon transmise au CSS via la variable --postit.
  const style = { '--postit': CATEGORY_COLORS[item.category] } as CSSProperties

  // --- Mode édition : le post-it devient un petit formulaire ---
  if (editing) {
    return (
      <li className="item item--editing" style={style}>
        <ItemEditor
          item={item}
          onCancel={() => setEditing(false)}
          onSave={(changes) => {
            onUpdate(item.id, changes)
            setEditing(false)
          }}
        />
      </li>
    )
  }

  // --- Mode normal ---
  const unit = item.unit ?? ''
  const showQty = unit === '' ? item.quantity > 1 : true
  const qtyLabel = unit === '' ? `×${item.quantity}` : `${item.quantity} ${unit}`

  return (
    <li className={'item' + (item.checked ? ' item--checked' : '')} style={style}>
      <button
        className="item__edit"
        onClick={() => setEditing(true)}
        aria-label={`Modifier ${item.name}`}
        title="Modifier"
      >
        ✎
      </button>
      <button
        className="item__remove"
        onClick={() => onRemove(item.id)}
        aria-label={`Supprimer ${item.name}`}
        title="Supprimer"
      >
        ✕
      </button>

      <label className="item__label">
        <span className="item__name">{item.name}</span>
        {showQty && <span className="item__qty">{qtyLabel}</span>}
        <input
          type="checkbox"
          checked={item.checked}
          onChange={() => onToggle(item.id)}
        />
      </label>

      {/* Réglage rapide de la quantité */}
      <div className="item__stepper">
        <button
          onClick={() => onUpdate(item.id, { quantity: Math.max(0, item.quantity - 1) })}
          aria-label="Diminuer la quantité"
        >
          −
        </button>
        <span>{item.quantity}</span>
        <button
          onClick={() => onUpdate(item.id, { quantity: item.quantity + 1 })}
          aria-label="Augmenter la quantité"
        >
          +
        </button>
      </div>
    </li>
  )
}

// Le mini-formulaire d'édition affiché dans le post-it.
function ItemEditor({
  item,
  onSave,
  onCancel,
}: {
  item: Item
  onSave: (changes: Partial<Item>) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(item.name)
  const [quantity, setQuantity] = useState(item.quantity)
  const [unit, setUnit] = useState<Unit>(item.unit ?? '')
  const [category, setCategory] = useState<Category>(item.category)

  function save() {
    const trimmed = name.trim()
    if (!trimmed) return
    onSave({ name: trimmed, quantity, unit, category })
  }

  return (
    <div className="item-editor">
      <input
        className="item-editor__name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoFocus
        onKeyDown={(e) => {
          if (e.key === 'Enter') save()
          if (e.key === 'Escape') onCancel()
        }}
      />
      <div className="item-editor__row">
        <input
          className="item-editor__qty"
          type="number"
          min={0}
          step="any"
          value={quantity}
          onChange={(e) => setQuantity(Math.max(0, Number(e.target.value)))}
        />
        <select value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
          <option value=""></option>
          {UNITS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
      </div>
      <select
        value={category}
        onChange={(e) => setCategory(e.target.value as Category)}
      >
        {CATEGORIES.map((cat) => (
          <option key={cat} value={cat}>
            {cat}
          </option>
        ))}
      </select>
      <div className="item-editor__actions">
        <button className="item-editor__cancel" onClick={onCancel}>
          Annuler
        </button>
        <button className="item-editor__save" onClick={save}>
          OK
        </button>
      </div>
    </div>
  )
}
