import { useState, type FormEvent } from 'react'
import { CATEGORIES, UNITS, type Category, type Unit } from '../types'

type Props = {
  onAdd: (name: string, quantity: number, unit: Unit, category: Category) => void
}

// Le formulaire d'ajout d'un article. Il garde son propre petit état
// (le texte tapé, la quantité, l'unité, le rayon) puis appelle onAdd au
// moment de valider.
export function AddItemForm({ onAdd }: Props) {
  const [name, setName] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [unit, setUnit] = useState<Unit>('')
  const [category, setCategory] = useState<Category>('Fruits & Légumes')

  function handleSubmit(event: FormEvent) {
    event.preventDefault() // empêche le rechargement de la page
    const trimmed = name.trim()
    if (!trimmed) return // on n'ajoute pas un article vide

    onAdd(trimmed, quantity, unit, category)

    // On remet le formulaire à zéro pour le prochain ajout.
    setName('')
    setQuantity(1)
  }

  return (
    <form className="add-form" onSubmit={handleSubmit}>
      <input
        className="add-form__name"
        type="text"
        placeholder="Ajouter un article…"
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoFocus
      />
      <input
        className="add-form__qty"
        type="number"
        min={0}
        step="any"
        value={quantity}
        onChange={(e) => setQuantity(Math.max(0, Number(e.target.value)))}
      />
      <select
        className="add-form__unit"
        value={unit}
        onChange={(e) => setUnit(e.target.value as Unit)}
      >
        <option value=""></option>
        {UNITS.map((u) => (
          <option key={u} value={u}>
            {u}
          </option>
        ))}
      </select>
      <select
        className="add-form__category"
        value={category}
        onChange={(e) => setCategory(e.target.value as Category)}
      >
        {CATEGORIES.map((cat) => (
          <option key={cat} value={cat}>
            {cat}
          </option>
        ))}
      </select>
      <button className="add-form__submit" type="submit">
        Ajouter
      </button>
    </form>
  )
}
