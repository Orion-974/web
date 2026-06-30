import { useEffect, useState } from 'react'
import type { ListMember, ShoppingListData } from '../types'

type Props = {
  list: ShoppingListData
  myEmail: string | null
  fetchMembers: (listId: string) => Promise<ListMember[]>
  addMember: (listId: string, email: string, role: 'editor' | 'viewer') => Promise<void>
  removeMember: (listId: string, email: string) => void
  onClose: () => void
}

// Fenêtre « Partager une liste » : inviter par email avec un rôle, voir la
// liste des invités, changer un rôle ou retirer quelqu'un.
export function ShareDialog({
  list,
  myEmail,
  fetchMembers,
  addMember,
  removeMember,
  onClose,
}: Props) {
  const [members, setMembers] = useState<ListMember[]>([])
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'editor' | 'viewer'>('editor')
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Charge les invités à l'ouverture.
  async function refresh() {
    setMembers(await fetchMembers(list.id))
  }
  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.id])

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    const clean = email.trim().toLowerCase()
    if (!clean) return
    if (clean === myEmail?.toLowerCase()) {
      setMessage('Tu ne peux pas t’inviter toi-même 🙂')
      return
    }
    setBusy(true)
    await addMember(list.id, clean, role)
    await refresh()
    setBusy(false)
    setEmail('')
    setMessage('Invitation envoyée à ' + clean)
  }

  async function handleRemove(memberEmail: string) {
    removeMember(list.id, memberEmail)
    setMembers((cur) => cur.filter((m) => m.email !== memberEmail))
  }

  async function handleRole(memberEmail: string, newRole: 'editor' | 'viewer') {
    await addMember(list.id, memberEmail, newRole) // upsert = met à jour le rôle
    setMembers((cur) =>
      cur.map((m) => (m.email === memberEmail ? { ...m, role: newRole } : m)),
    )
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="share" onClick={(e) => e.stopPropagation()}>
        <h2 className="share__title">Partager « {list.name} »</h2>
        <p className="share__hint">
          La personne verra cette liste en se connectant avec cet email.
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
          <select
            className="share__role"
            value={role}
            onChange={(e) => setRole(e.target.value as 'editor' | 'viewer')}
          >
            <option value="editor">Peut modifier</option>
            <option value="viewer">Lecture seule</option>
          </select>
          <button type="submit" className="share__add" disabled={busy}>
            {busy ? '…' : 'Inviter'}
          </button>
        </form>

        {message && <p className="share__message">{message}</p>}

        <ul className="share__list">
          {members.length === 0 && (
            <li className="share__empty">Personne pour l'instant.</li>
          )}
          {members.map((m) => (
            <li key={m.email} className="share__member">
              <span className="share__email">
                {m.email}
                {!m.accepted && <em className="share__pending"> · en attente</em>}
              </span>
              <select
                className="share__role"
                value={m.role}
                onChange={(e) =>
                  handleRole(m.email, e.target.value as 'editor' | 'viewer')
                }
              >
                <option value="editor">Peut modifier</option>
                <option value="viewer">Lecture seule</option>
              </select>
              <button
                className="share__remove"
                onClick={() => handleRemove(m.email)}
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
