import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { FridgeTheme } from './components/FridgeSettings'
import type {
  FridgeNote,
  FridgePhoto,
  FridgeVisitor,
  NoteColor,
  PhotoSize,
  Sticker,
  VisitableFridge,
  VisitInvite,
} from './types'

// Le contenu d'un frigo qu'on visite (lecture seule).
export type VisitedFridge = {
  ownerId: string
  ownerEmail: string
  photos: FridgePhoto[]
  stickers: Sticker[]
  notes: FridgeNote[]
  theme: FridgeTheme
  customColor: string
}

const BUCKET = 'fridge-photos'

// ============================================================
//  useFridgeVisits : tout ce qui touche à « visiter un frigo ».
//    - inviter quelqu'un à visiter le mien / voir mes visiteurs
//    - mes invitations reçues en attente (pop-up accepter / refuser)
//    - la liste des frigos que je peux visiter
//    - charger le contenu d'un frigo à visiter (lecture seule)
// ============================================================
export function useFridgeVisits() {
  const [myEmail, setMyEmail] = useState<string | null>(null)
  const [pendingVisits, setPendingVisits] = useState<VisitInvite[]>([])
  const [visitableFridges, setVisitableFridges] = useState<VisitableFridge[]>([])
  const [error, setError] = useState<string | null>(null)

  async function reload() {
    const { data: userData } = await supabase.auth.getUser()
    const email = userData.user?.email ?? null
    setMyEmail(email)
    if (!email) return

    // Les invitations à visiter qui me sont adressées.
    const { data: rows } = await supabase
      .from('fridge_visitors')
      .select('owner_id, owner_email, accepted')
      .eq('email', email)

    const pending: VisitInvite[] = []
    const visitable: VisitableFridge[] = []
    for (const r of rows ?? []) {
      const entry = {
        ownerId: r.owner_id as string,
        ownerEmail: (r.owner_email as string) || 'quelqu’un',
      }
      if (r.accepted) visitable.push(entry)
      else pending.push(entry)
    }
    setPendingVisits(pending)
    setVisitableFridges(visitable)
  }

  useEffect(() => {
    reload()
  }, [])

  // --- Côté propriétaire : inviter / voir / retirer mes visiteurs ---
  async function inviteVisitor(email: string) {
    setError(null)
    const clean = email.trim().toLowerCase()
    const { data: userData } = await supabase.auth.getUser()
    const me = userData.user
    if (!me) return
    if (clean === me.email?.toLowerCase()) {
      setError('Tu ne peux pas t’inviter toi-même 🙂')
      return
    }
    const { error } = await supabase.from('fridge_visitors').upsert(
      { owner_id: me.id, email: clean, owner_email: me.email },
      { onConflict: 'owner_id,email' },
    )
    if (error) setError(messageErreur(error))
  }

  async function fetchVisitors(): Promise<FridgeVisitor[]> {
    const { data: userData } = await supabase.auth.getUser()
    const me = userData.user
    if (!me) return []
    const { data, error } = await supabase
      .from('fridge_visitors')
      .select('email, accepted')
      .eq('owner_id', me.id)
      .order('created_at', { ascending: true })
    if (error) {
      setError(messageErreur(error))
      return []
    }
    return (data ?? []).map((v) => ({
      email: v.email as string,
      accepted: Boolean(v.accepted),
    }))
  }

  async function removeVisitor(email: string) {
    const { data: userData } = await supabase.auth.getUser()
    const me = userData.user
    if (!me) return
    await supabase
      .from('fridge_visitors')
      .delete()
      .eq('owner_id', me.id)
      .eq('email', email)
  }

  // --- Côté invité : répondre à une invitation de visite ---
  async function respondToVisit(ownerId: string, accept: boolean) {
    setError(null)
    setPendingVisits((cur) => cur.filter((v) => v.ownerId !== ownerId))
    const { error } = await supabase.rpc('respond_to_visit', {
      p_owner: ownerId,
      p_accept: accept,
    })
    if (error) {
      setError(messageErreur(error))
      return
    }
    await reload()
  }

  // --- Charger le contenu d'un frigo à visiter (lecture seule) ---
  async function loadFridge(
    ownerId: string,
    ownerEmail: string,
  ): Promise<VisitedFridge | null> {
    setError(null)
    try {
      const { data: photoRows, error: pe } = await supabase
        .from('photos')
        .select('*')
        .eq('owner_id', ownerId)
        .order('position', { ascending: true })
      if (pe) throw pe

      const photos: FridgePhoto[] = []
      for (const row of photoRows ?? []) {
        const { data: signed } = await supabase.storage
          .from(BUCKET)
          .createSignedUrl(row.path as string, 3600)
        photos.push({
          id: row.id as string,
          src: signed?.signedUrl ?? '',
          zone: row.zone as 'left' | 'right',
          size: row.size as PhotoSize,
          caption: (row.caption as string) || undefined,
        })
      }

      const { data: stickerRows } = await supabase
        .from('stickers')
        .select('*')
        .eq('owner_id', ownerId)
      const stickers: Sticker[] = (stickerRows ?? []).map((s) => ({
        id: s.id as string,
        emoji: s.emoji as string,
        x: Number(s.x),
        y: Number(s.y),
      }))

      const { data: noteRows } = await supabase
        .from('notes')
        .select('*')
        .eq('owner_id', ownerId)
      const notes: FridgeNote[] = (noteRows ?? []).map((n) => ({
        id: n.id as string,
        text: n.text as string,
        x: Number(n.x),
        y: Number(n.y),
        color: n.color as NoteColor,
      }))

      const { data: settingsRow } = await supabase
        .from('settings')
        .select('*')
        .eq('owner_id', ownerId)
        .maybeSingle()

      return {
        ownerId,
        ownerEmail,
        photos,
        stickers,
        notes,
        theme: (settingsRow?.theme as FridgeTheme) ?? 'acier',
        customColor: (settingsRow?.custom_color as string) ?? '#cdd2d8',
      }
    } catch (e) {
      setError(messageErreur(e))
      return null
    }
  }

  return {
    myEmail,
    pendingVisits,
    visitableFridges,
    error,
    clearError: () => setError(null),
    inviteVisitor,
    fetchVisitors,
    removeVisitor,
    respondToVisit,
    loadFridge,
  }
}

function messageErreur(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err)
  if (/network|fetch/i.test(raw)) return 'Problème de connexion à la base.'
  if (/relation .* does not exist/i.test(raw))
    return 'Le script SQL de la visite n’est pas encore lancé dans Supabase.'
  return 'Erreur : ' + raw
}
