import { CATEGORIES, type Item } from '../types'
import { ListItem } from './ListItem'

type Props = {
  items: Item[]
  onToggle: (id: string) => void
  onRemove: (id: string) => void
  onUpdate: (id: string, changes: Partial<Item>) => void
}

// Affiche tous les articles, regroupés par rayon. On parcourt les rayons
// dans l'ordre défini dans types.ts et on n'affiche que ceux qui ont
// au moins un article.
export function ShoppingList({ items, onToggle, onRemove, onUpdate }: Props) {
  if (items.length === 0) {
    return <p className="empty">Ta liste est vide. Ajoute ton premier article ! 🛒</p>
  }

  return (
    <div className="list">
      {CATEGORIES.map((category) => {
        const itemsInCategory = items.filter((item) => item.category === category)
        if (itemsInCategory.length === 0) return null

        return (
          <section key={category} className="list__group">
            <h2 className="list__title">{category}</h2>
            <ul className="list__items">
              {itemsInCategory.map((item) => (
                <ListItem
                  key={item.id}
                  item={item}
                  onToggle={onToggle}
                  onRemove={onRemove}
                  onUpdate={onUpdate}
                />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
