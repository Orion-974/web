// Les thèmes de frigo prédéfinis. `swatch` est juste l'aperçu coloré
// affiché sur le bouton ; le vrai fond est défini en CSS via
// body[data-theme="..."] (voir index.css).
export const FRIDGE_THEMES = [
  { id: 'acier', name: 'Acier', swatch: 'linear-gradient(135deg,#e9ecef,#b9bfc6)' },
  { id: 'blanc', name: 'Blanc', swatch: '#eef0f2' },
  { id: 'bleu', name: 'Bleu', swatch: 'linear-gradient(180deg,#dbeafe,#bfdbfe)' },
  { id: 'rose', name: 'Rose', swatch: 'linear-gradient(180deg,#fce7f3,#fbcfe8)' },
  { id: 'nuit', name: 'Nuit', swatch: 'linear-gradient(180deg,#374151,#111827)' },
] as const

// Un thème prédéfini, ou 'perso' (couleur libre choisie par l'utilisateur).
export type FridgeTheme = (typeof FRIDGE_THEMES)[number]['id'] | 'perso'

// La palette de stickers à coller sur le frigo.
export const STICKERS = [
  // Fruits
  '🍎', '🍏', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇',
  '🍓', '🫐', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝',
  // Légumes
  '🍅', '🥑', '🍆', '🥦', '🥬', '🥒', '🌶️', '🌽',
  '🥕', '🧄', '🧅', '🥔', '🍄',
  // Plats & encas
  '🍞', '🥐', '🥖', '🧀', '🥚', '🥓', '🍗', '🍖',
  '🍔', '🍟', '🍕', '🌭', '🥪', '🌮', '🍝', '🍣',
  '🍱', '🥗', '🍿', '🧂',
  // Sucré
  '🍦', '🍩', '🍪', '🎂', '🧁', '🍫', '🍬', '🍭',
  '🍯', '🥞',
  // Boissons
  '☕', '🍵', '🧃', '🥤', '🍷', '🍺', '🥛', '🍾',
  // Cuisine / maison
  '🛒', '🧺', '🍽️', '🥄', '🔪', '🧊', '🧈',
  // Cœurs & expressions
  '❤️', '🧡', '💛', '💚', '💙', '💜', '😋', '😍',
  '🤤', '👍', '👌', '🙌',
  // Nature & météo
  '🌸', '🌻', '🌹', '🌈', '🍀', '⭐', '✨', '🔥',
  '❄️', '☀️',
  // Fête & divers
  '🎉', '🎈', '🎁', '✅', '❗', '💡', '📌', '⏰',
  // Animaux
  '🐱', '🐶', '🐰', '🦄', '🐻', '🐼', '🐧', '🐥',
]

type Props = {
  theme: FridgeTheme
  customColor: string
  onSelectTheme: (theme: FridgeTheme) => void
  onCustomColor: (color: string) => void
  onAddSticker: (emoji: string) => void
  onClose: () => void
}

// Panneau de personnalisation du frigo : couleur de fond + stickers.
export function FridgeSettings({
  theme,
  customColor,
  onSelectTheme,
  onCustomColor,
  onAddSticker,
  onClose,
}: Props) {
  return (
    <div className="confirm-overlay" onClick={onClose}>
      <div className="settings" onClick={(e) => e.stopPropagation()}>
        <button className="calc__close" onClick={onClose} aria-label="Fermer">
          ✕
        </button>
        <h2 className="settings__title">Personnaliser le frigo</h2>

        <h3 className="settings__subtitle">Couleur du frigo</h3>
        <div className="settings__swatches">
          {FRIDGE_THEMES.map((t) => (
            <button
              key={t.id}
              className={'swatch' + (t.id === theme ? ' swatch--active' : '')}
              onClick={() => onSelectTheme(t.id)}
            >
              <span className="swatch__preview" style={{ background: t.swatch }} />
              {t.name}
            </button>
          ))}

          {/* Couleur libre : l'input color sert d'aperçu ET de sélecteur */}
          <label
            className={'swatch' + (theme === 'perso' ? ' swatch--active' : '')}
          >
            <input
              type="color"
              className="swatch__color"
              value={customColor}
              onChange={(e) => onCustomColor(e.target.value)}
              aria-label="Couleur personnalisée"
            />
            Perso
          </label>
        </div>

        <h3 className="settings__subtitle">Stickers</h3>
        <p className="settings__hint">
          Clique pour en ajouter, puis glisse-les sur le frigo.
        </p>
        <div className="settings__stickers">
          {STICKERS.map((emoji) => (
            <button
              key={emoji}
              className="sticker-pick"
              onClick={() => onAddSticker(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
