// Les "rayons" du magasin. On les liste ici pour les réutiliser partout
// (formulaire d'ajout, regroupement, couleurs...).
export const CATEGORIES = [
  'Fruits & Légumes',
  'Boucherie',
  'Crèmerie',
  'Épicerie',
  'Boissons',
  'Surgelés',
  'Hygiène',
  'Autre',
] as const

// Un type TypeScript construit à partir de la liste ci-dessus :
// une catégorie ne peut être que l'une de ces valeurs, rien d'autre.
export type Category = (typeof CATEGORIES)[number]

// Les unités possibles pour la quantité.
export const UNITS = ['pièce', 'kg', 'g', 'L', 'cL', 'paquet', 'boîte'] as const
// '' = aucune unité (valeur par défaut, case vide dans le menu).
export type Unit = '' | (typeof UNITS)[number]

// La forme d'un article de la liste.
export type Item = {
  id: string
  name: string
  quantity: number
  unit: Unit
  category: Category
  checked: boolean
}

// Une liste de courses complète : un nom + ses articles.
// On peut en avoir plusieurs (Carrefour, Drive, fête…).
export type ShoppingListData = {
  id: string
  name: string
  items: Item[]
  // Budget maximal optionnel pour cette liste (en €).
  budget?: number
  // --- Partage (étape 5) ---
  // À qui appartient la liste (id du propriétaire).
  ownerId?: string
  // Mon rôle sur CETTE liste, vu de l'utilisateur connecté :
  //   'owner'  = c'est ma liste
  //   'editor' = partagée avec moi, je peux modifier
  //   'viewer' = partagée avec moi, en lecture seule
  role?: 'owner' | 'editor' | 'viewer'
}

// Un membre invité sur une liste (pour la fenêtre de partage).
export type ListMember = {
  email: string
  role: 'editor' | 'viewer'
  // false = invitation encore en attente (l'invité n'a pas répondu).
  accepted: boolean
}

// Une invitation reçue, en attente de réponse (pop-up accepter / refuser).
export type PendingInvite = {
  listId: string
  listName: string
  invitedBy: string
  role: 'editor' | 'viewer'
}

// --- Visiter un frigo (étape 6) ---

// Une invitation à visiter le frigo de quelqu'un, en attente de réponse.
export type VisitInvite = {
  ownerId: string
  ownerEmail: string
}

// Un frigo que j'ai le droit de visiter (invitation acceptée).
export type VisitableFridge = {
  ownerId: string
  ownerEmail: string
}

// Une personne que j'ai invitée à visiter MON frigo (pour la gestion).
export type FridgeVisitor = {
  email: string
  accepted: boolean
}

// Tailles prédéfinies d'une photo.
export type PhotoSize = 'S' | 'M' | 'L'

// Une photo importée, aimantée sur un côté du frigo.
export type FridgePhoto = {
  id: string
  src: string // l'image en "data URL" (base64)
  zone: 'left' | 'right'
  size?: PhotoSize // taille prédéfinie (M par défaut)
  caption?: string // légende sous le polaroïd
}

// Un sticker (magnet emoji) posé librement sur le frigo.
// x et y sont des coordonnées en pixels dans la fenêtre.
export type Sticker = {
  id: string
  emoji: string
  x: number
  y: number
}

// Les couleurs possibles d'un post-it.
export const NOTE_COLORS = ['jaune', 'menthe', 'bleu', 'rose', 'vert'] as const
export type NoteColor = (typeof NOTE_COLORS)[number]

// Un post-it texte collé librement sur le frigo (note écrite à la main).
export type FridgeNote = {
  id: string
  text: string
  x: number
  y: number
  color: NoteColor
}

// La couleur de post-it associée à chaque rayon.
// Record<Category, string> = un objet qui DOIT avoir une couleur pour
// chaque catégorie (TypeScript râle si on en oublie une).
export const CATEGORY_COLORS: Record<Category, string> = {
  'Fruits & Légumes': '#bbf7d0', // vert
  Boucherie: '#fbcfe8', // rose
  Crèmerie: '#bfdbfe', // bleu
  Épicerie: '#fef08a', // jaune
  Boissons: '#fed7aa', // orange
  Surgelés: '#a5f3fc', // cyan
  Hygiène: '#e9d5ff', // violet
  Autre: '#f1f5f9', // gris clair
}
