import { useEffect, useState } from 'react'
import type { FridgeVisitor, VisitableFridge } from '../types'

type Props = {
  visitableFridges: VisitableFridge[]
  fetchVisitors: () => Promise<FridgeVisitor[]>
  inviteVisitor: (email: string) => Promise<void>
  removeVisitor: (email: string) => Promise<void>
  onVisit: (ownerId: string, ownerEmail: string) => void
  onClose: () => void
}

// Fenêtre « Frigos » : visiter le frigo de quelqu'un (qui m'a invité), et
// inviter des gens à visiter le mien.
export function FridgeVisitDialog({
  visitableFridges,
  fetchVisitors,
  inviteVisitor,
  removeVisitor,
  onVisit,
  onClose,
}: Props) {
  const [visitors, setVisitors] = useState<FridgeVisitor[]>([])
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function refresh() {
    setVisitors(await fetchVisitors())
  }
  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    const clean = email.trim().toLowerCase()
    if (!clean) return
    setBusy(true)
    await inviteVisitor(clean)
    await refresh()
    setBusy(false)
    setEmail('')
    setMessage('Invitation envoyée à ' + clean)
  }

  async function handleRemove(visitorEmail: string) {
    await removeVisitor(visitorEmail)
    setVisitors((cur) => cur.filter((v) => v.email !== visitorEmail))
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="share" onClick={(e) => e.stopPropagation()}>
        <h2 className="share__title">🏠 Frigos</h2>

        {/* --- Visiter le frigo de quelqu'un --- */}
        <h3 className="visit__subtitle">Visiter un frigo</h3>
        {visitableFridges.length === 0 ? (
          <p className="share__empty">
            Personne ne t'a (encore) invité à visiter son frigo.
          </p>
        ) : (
          <ul className="share__list">
            {visitableFridges.map((f) => (
              <li key={f.ownerId} className="share__member">
                <span className="share__email">{f.ownerEmail}</span>
                <button
                  className="visit__go"
                  onClick={() => onVisit(f.ownerId, f.ownerEmail)}
                >
                  Visiter
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* --- Inviter quelqu'un à visiter le mien --- */}
        <h3 className="visit__subtitle">Inviter à visiter mon frigo</h3>
        <p className="share__hint">
          La personne pourra regarder ton frigo (photos, stickers, déco), sans
          rien modifier.
        </p>
        <form className="share__form" onSubmit={handleInvite}>
          <input
            type="email"
            className="share__input"
            placeholder="email@exemple.fr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <button type="submit" className="share__add" disabled={busy}>
            {busy ? '…' : 'Inviter'}
          </button>
        </form>
        {message && <p className="share__message">{message}</p>}

        <ul className="share__list">
          {visitors.map((v) => (
            <li key={v.email} className="share__member">
              <span className="share__email">
                {v.email}
                {!v.accepted && <em className="share__pending"> · en attente</em>}
              </span>
              <button
                className="share__remove"
                onClick={() => handleRemove(v.email)}
                aria-label="Retirer"
                title="Retirer"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>

        <button className="share__close" onClick={onClose}>
          Fermer
        </button>
      </div>
    </div>
  )
}
