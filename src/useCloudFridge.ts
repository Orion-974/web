import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { FridgeTheme } from './components/FridgeSettings'
import { NOTE_COLORS, type FridgeNote, type FridgePhoto, type NoteColor, type PhotoSize, type Sticker } from './types'

// ============================================================
//  useCloudFridge : la personnalisation du frigo, branchée sur Supabase.
//    - photos   → fichiers dans Storage (bucket « fridge-photos ») + table
//                 « photos » qui garde leur chemin et leur mise en place
//    - stickers → table « stickers »
//    - réglages → table « settings » (thème + couleur perso), 1 ligne/compte
//
//  Comme pour les listes : mise à jour « optimiste » (l'écran réagit tout de
//  suite) puis écriture en base/Storage en arrière-plan.
// ============================================================

const BUCKET = 'fridge-photos'

// On garde le chemin Storage de chaque photo à côté de l'objet d'affichage
// (FridgePhoto.src contient, lui, une URL signée temporaire pour l'<img>).
type PhotoRecord = FridgePhoto & { path: string }

export function useCloudFridge() {
  const [uid, setUid] = useState<string | null>(null)
  const [photos, setPhotos] = useState<PhotoRecord[]>([])
  const [stickers, setStickers] = useState<Sticker[]>([])
  const [notes, setNotes] = useState<FridgeNote[]>([])
  const [theme, setThemeState] = useState<FridgeTheme>('acier')
  const [customColor, setCustomColorState] = useState<string>('#cdd2d8')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function run(promise: PromiseLike<{ error: unknown }>) {
    const { error } = await promise
    if (error) {
      console.error(error)
      setError(String((error as { message?: unknown })?.message ?? error))
    }
  }

  // --- Chargement initial ---
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data: userData } = await supabase.auth.getUser()
      const id = userData.user?.id ?? null
      if (cancelled) return
      setUid(id)

      // Photos : on lit la table, puis on demande une URL signée par image.
      const { data: photoRows } = await supabase
        .from('photos')
        .select('*')
        .order('position', { ascending: true })
      const records: PhotoRecord[] = []
      for (const row of photoRows ?? []) {
        const { data: signed } = await supabase.storage
          .from(BUCKET)
          .createSignedUrl(row.path as string, 3600)
        records.push({
          id: row.id as string,
          src: signed?.signedUrl ?? '',
          path: row.path as string,
          zone: row.zone as 'left' | 'right',
          size: row.size as PhotoSize,
          caption: (row.caption as string) || undefined,
        })
      }

      const { data: stickerRows } = await supabase.from('stickers').select('*')
      const { data: noteRows } = await supabase.from('notes').select('*')
      const { data: settingsRow } = await supabase
        .from('settings')
        .select('*')
        .maybeSingle()

      if (cancelled) return
      setPhotos(records)
      setStickers(
        (stickerRows ?? []).map((s) => ({
          id: s.id as string,
          emoji: s.emoji as string,
          x: Number(s.x),
          y: Number(s.y),
        })),
      )
      setNotes(
        (noteRows ?? []).map((n) => ({
          id: n.id as string,
          text: n.text as string,
          x: Number(n.x),
          y: Number(n.y),
          color: n.color as NoteColor,
        })),
      )
      if (settingsRow) {
        setThemeState(settingsRow.theme as FridgeTheme)
        setCustomColorState(settingsRow.custom_color as string)
      }
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // ----------------------------------------------------------
  //  PHOTOS
  // ----------------------------------------------------------
  async function addPhotoFromFile(file: File) {
    if (!uid) return
    const id = crypto.randomUUID()
    // On garde l'extension du fichier pour rester propre dans Storage.
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const path = `${uid}/${id}.${ext}`
    const position = photos.length
    setError(null)
    try {
      // 1) envoyer le fichier dans Storage
      const up = await supabase.storage.from(BUCKET).upload(path, file)
      if (up.error) throw up.error
      // 2) enregistrer la ligne en base
      const ins = await supabase
        .from('photos')
        .insert({ id, path, zone: 'left', size: 'M', position })
      if (ins.error) throw ins.error
      // 3) URL signée pour l'afficher tout de suite
      const { data: signed } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(path, 3600)
      setPhotos((cur) => [
        ...cur,
        { id, src: signed?.signedUrl ?? '', path, zone: 'left', size: 'M' },
      ])
    } catch (e) {
      setError(String((e as { message?: unknown })?.message ?? e))
    }
  }

  function movePhoto(id: string) {
    let newZone: 'left' | 'right' = 'left'
    setPhotos((cur) =>
      cur.map((p) => {
        if (p.id !== id) return p
        newZone = p.zone === 'left' ? 'right' : 'left'
        return { ...p, zone: newZone }
      }),
    )
    run(supabase.from('photos').update({ zone: newZone }).eq('id', id))
  }

  async function removePhoto(id: string) {
    const target = photos.find((p) => p.id === id)
    setPhotos((cur) => cur.filter((p) => p.id !== id))
    run(supabase.from('photos').delete().eq('id', id))
    if (target) await supabase.storage.from(BUCKET).remove([target.path])
  }

  function cyclePhotoSize(id: string) {
    const order: PhotoSize[] = ['S', 'M', 'L']
    let newSize: PhotoSize = 'M'
    setPhotos((cur) =>
      cur.map((p) => {
        if (p.id !== id) return p
        newSize = order[(order.indexOf(p.size ?? 'M') + 1) % order.length]
        return { ...p, size: newSize }
      }),
    )
    run(supabase.from('photos').update({ size: newSize }).eq('id', id))
  }

  function setPhotoCaption(id: string, caption: string) {
    setPhotos((cur) => cur.map((p) => (p.id === id ? { ...p, caption } : p)))
    run(supabase.from('photos').update({ caption }).eq('id', id))
  }

  // Réordonner / changer de zone par glisser-déposer, puis on enregistre la
  // nouvelle position (et zone) de toutes les photos.
  function persistOrder(next: PhotoRecord[]) {
    next.forEach((p, i) => {
      run(supabase.from('photos').update({ position: i, zone: p.zone }).eq('id', p.id))
    })
  }

  function dropOnPhoto(draggedId: string, targetId: string) {
    if (draggedId === targetId) return
    setPhotos((cur) => {
      const dragged = cur.find((p) => p.id === draggedId)
      const target = cur.find((p) => p.id === targetId)
      if (!dragged || !target) return cur
      const without = cur.filter((p) => p.id !== draggedId)
      const index = without.findIndex((p) => p.id === targetId)
      const moved = { ...dragged, zone: target.zone }
      const next = [...without.slice(0, index), moved, ...without.slice(index)]
      persistOrder(next)
      return next
    })
  }

  function dropOnZone(draggedId: string, zone: 'left' | 'right') {
    setPhotos((cur) => {
      const dragged = cur.find((p) => p.id === draggedId)
      if (!dragged) return cur
      const without = cur.filter((p) => p.id !== draggedId)
      const next = [...without, { ...dragged, zone }]
      persistOrder(next)
      return next
    })
  }

  // ----------------------------------------------------------
  //  STICKERS
  // ----------------------------------------------------------
  function addSticker(emoji: string) {
    const id = crypto.randomUUID()
    const x = window.innerWidth / 2 - 20 + (Math.random() * 80 - 40)
    const y = 110 + Math.random() * 80
    setStickers((cur) => [...cur, { id, emoji, x, y }])
    run(supabase.from('stickers').insert({ id, emoji, x, y }))
  }

  function moveSticker(id: string, x: number, y: number) {
    setStickers((cur) => cur.map((s) => (s.id === id ? { ...s, x, y } : s)))
    run(supabase.from('stickers').update({ x, y }).eq('id', id))
  }

  function removeSticker(id: string) {
    setStickers((cur) => cur.filter((s) => s.id !== id))
    run(supabase.from('stickers').delete().eq('id', id))
  }

  // ----------------------------------------------------------
  //  POST-ITS (notes texte)
  // ----------------------------------------------------------
  // On pose le nouveau post-it dans l'espace de DROITE du frigo (vide en
  // général), un peu vers le haut, avec un léger décalage aléatoire.
  function addNote() {
    const id = crypto.randomUUID()
    const x = Math.min(window.innerWidth - 200, window.innerWidth * 0.78)
    const y = 130 + Math.random() * 120
    const note: FridgeNote = { id, text: '', x, y, color: 'jaune' }
    setNotes((cur) => [...cur, note])
    run(supabase.from('notes').insert({ id, text: '', x, y, color: 'jaune' }))
  }

  function updateNoteText(id: string, text: string) {
    setNotes((cur) => cur.map((n) => (n.id === id ? { ...n, text } : n)))
    run(supabase.from('notes').update({ text }).eq('id', id))
  }

  function moveNote(id: string, x: number, y: number) {
    setNotes((cur) => cur.map((n) => (n.id === id ? { ...n, x, y } : n)))
    run(supabase.from('notes').update({ x, y }).eq('id', id))
  }

  // Change la couleur du post-it (fait défiler la palette).
  function cycleNoteColor(id: string) {
    let next: NoteColor = 'jaune'
    setNotes((cur) =>
      cur.map((n) => {
        if (n.id !== id) return n
        next = NOTE_COLORS[(NOTE_COLORS.indexOf(n.color) + 1) % NOTE_COLORS.length]
        return { ...n, color: next }
      }),
    )
    run(supabase.from('notes').update({ color: next }).eq('id', id))
  }

  function removeNote(id: string) {
    setNotes((cur) => cur.filter((n) => n.id !== id))
    run(supabase.from('notes').delete().eq('id', id))
  }

  // ----------------------------------------------------------
  //  RÉGLAGES (thème + couleur)
  // ----------------------------------------------------------
  function setTheme(next: FridgeTheme) {
    setThemeState(next)
    if (!uid) return
    run(
      supabase
        .from('settings')
        .upsert({ owner_id: uid, theme: next }, { onConflict: 'owner_id' }),
    )
  }

  // Choisir une couleur libre bascule automatiquement en thème 'perso'.
  function chooseCustomColor(color: string) {
    setCustomColorState(color)
    setThemeState('perso')
    if (!uid) return
    run(
      supabase
        .from('settings')
        .upsert(
          { owner_id: uid, custom_color: color, theme: 'perso' },
          { onConflict: 'owner_id' },
        ),
    )
  }

  return {
    photos: photos as FridgePhoto[],
    stickers,
    notes,
    theme,
    customColor,
    loading,
    error,
    clearError: () => setError(null),
    addPhotoFromFile,
    movePhoto,
    removePhoto,
    cyclePhotoSize,
    setPhotoCaption,
    dropOnPhoto,
    dropOnZone,
    addSticker,
    moveSticker,
    removeSticker,
    addNote,
    updateNoteText,
    moveNote,
    cycleNoteColor,
    removeNote,
    setTheme,
    chooseCustomColor,
  }
}
