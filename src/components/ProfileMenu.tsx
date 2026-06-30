type Props = {
  email?: string
  onAddPhoto: () => void
  onPersonalize: () => void
  onShareFridge: () => void
  onSignOut?: () => void
  onClose: () => void
}

// Fenêtre « Mon profil » : regroupe les actions liées au compte et au frigo
// (ajouter une photo, personnaliser, partage de frigo, déconnexion).
export function ProfileMenu({
  email,
  onAddPhoto,
  onPersonalize,
  onShareFridge,
  onSignOut,
  onClose,
}: Props) {
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="profile" onClick={(e) => e.stopPropagation()}>
        <h2 className="profile__title">👤 Mon profil</h2>
        {email && <p className="profile__email">{email}</p>}

        <div className="profile__actions">
          <button className="profile__btn" onClick={onAddPhoto}>
            📷 Ajouter une photo
          </button>
          <button className="profile__btn" onClick={onPersonalize}>
            🎨 Personnaliser
          </button>
          <button className="profile__btn" onClick={onShareFridge}>
            🏠 Partage de frigo
          </button>
          {onSignOut && (
            <button className="profile__btn profile__btn--signout" onClick={onSignOut}>
              👋 Déconnexion
            </button>
          )}
        </div>

        <button className="share__close" onClick={onClose}>
          Fermer
        </button>
      </div>
    </div>
  )
}
