type Props = {
  message: string
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}

// Une boîte de confirmation maison, dans le thème du site (bloc-notes
// aimanté), avec un bouton "Non" (vert, sûr) et un bouton de confirmation
// rouge (action dangereuse). Remplace le confirm() moche du navigateur.
export function ConfirmDialog({ message, confirmLabel, onConfirm, onCancel }: Props) {
  return (
    // Le voile sombre. Cliquer à côté de la boîte = annuler.
    <div className="confirm-overlay" onClick={onCancel}>
      {/* stopPropagation : un clic SUR la boîte ne doit pas l'annuler. */}
      <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
        <p className="confirm-message">{message}</p>
        <div className="confirm-actions">
          <button className="confirm-btn confirm-btn--no" onClick={onCancel}>
            Non
          </button>
          <button className="confirm-btn confirm-btn--yes" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
