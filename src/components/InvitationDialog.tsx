import type { ReactNode } from 'react'

type Props = {
  icon: string
  message: ReactNode
  remaining: number // nombre total d'invitations en attente (celle-ci comprise)
  onAccept: () => void
  onDecline: () => void
}

// Pop-up générique « tu as reçu une invitation » (liste partagée OU visite de
// frigo). Vert = accepter, rouge = refuser, dans la DA du frigo.
// On les montre une par une.
export function InvitationDialog({ icon, message, remaining, onAccept, onDecline }: Props) {
  return (
    <div className="confirm-overlay">
      <div className="confirm-box">
        <p className="invite__icon">{icon}</p>
        <p className="confirm-message">{message}</p>

        <div className="confirm-actions">
          <button className="confirm-btn invite-btn--no" onClick={onDecline}>
            Refuser
          </button>
          <button className="confirm-btn invite-btn--yes" onClick={onAccept}>
            Accepter
          </button>
        </div>

        {remaining > 1 && (
          <p className="invite__count">
            +{remaining - 1} autre{remaining - 1 > 1 ? 's' : ''} en attente
          </p>
        )}
      </div>
    </div>
  )
}
