import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import type {
  Category,
  Item,
  ListMember,
  PendingInvite,
  ShoppingListData,
  Unit,
} from './types'

// ============================================================
//  useCloudLists : la « source de vérité » des listes, branchée sur Supabase.
//
//  Idée générale (mise à jour « optimiste ») :
//    - on garde une copie des listes en mémoire (state React) pour afficher
//      tout de suite, sans attendre le réseau ;
//    - à chaque action, on met à jour cette copie IMMÉDIATEMENT (l'écran
//      réagit instantanément) PUIS on envoie le changement à la base en
//      arrière-plan. Si la base renvoie une erreur, on l'affiche.
//
//  Les photos / stickers / réglages restent en localStorage pour l'instant
//  (ce sera l'étape 4).
// ============================================================

export function useCloudLists() {
  const [lists, setLists] = useState<ShoppingListData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Mon email (pour le partage : éviter de m'inviter moi-même, etc.)
  const [myEmail, setMyEmail] = useState<string | null>(null)
  // Les invitations reçues en attente de réponse (pop-up accepter / refuser).
  const [pendingInvitations, setPendingInvitations] = useState<PendingInvite[]>([])
  // Y a-t-il un ancien frigo dans le localStorage de ce navigateur ?
  // (sert à proposer le bouton « importer mon frigo local »)
  const [hasLocalData, setHasLocalData] = useState(false)

  // Quand ai-je modifié quelque chose pour la dernière fois ? (temps réel)
  // Sert à NE PAS recharger pendant que l'utilisateur agit, pour ne pas
  // écraser sa modification optimiste par une lecture base un peu en retard.
  const lastLocalMutation = useRef(0)
  const reloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // --- Petit utilitaire : exécute un appel base et récupère l'erreur ---
  async function run(promise: PromiseLike<{ error: unknown }>) {
    // Toute écriture compte comme une activité locale récente.
    lastLocalMutation.current = Date.now()
    const { error } = await promise
    if (error) {
      console.error(error)
      setError(traduireErreur(error))
    }
  }

  // --- Chargement des listes + articles depuis la base ---
  // silent = true : rechargement discret (temps réel) sans afficher le
  // « Chargement… » ni recréer une liste par défaut si la base est vide.
  async function reload(silent = false) {
    if (!silent) setLoading(true)
    setError(null)
    // On note où en était l'activité locale AVANT de charger.
    const mutationAtStart = lastLocalMutation.current
    try {
      const { data: userData } = await supabase.auth.getUser()
      const uid = userData.user?.id ?? null
      const email = userData.user?.email ?? null
      setMyEmail(email)

      const loaded = await fetchLists(uid, email)

      // Temps réel : si l'utilisateur a modifié quelque chose PENDANT qu'on
      // chargeait, on abandonne (sinon on écraserait sa modif optimiste par
      // des données déjà périmées). Un prochain rechargement resynchronisera.
      if (silent && lastLocalMutation.current !== mutationAtStart) return

      // Compte neuf (aucune liste à moi NI partagée acceptée) → liste vide.
      // (uniquement au chargement normal, pas sur un rafraîchissement temps réel)
      if (loaded.length === 0 && !silent) {
        const fresh = await createListInDb('Ma liste', 0)
        setLists([fresh])
      } else {
        setLists(loaded)
      }

      // Les invitations reçues en attente (pour la pop-up accepter/refuser).
      setPendingInvitations(email ? await fetchPendingInDb(email) : [])
    } catch (e) {
      setError(traduireErreur(e))
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    reload()
    // Détecte un ancien frigo local non vide.
    const raw = localStorage.getItem('shopping-lists')
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as ShoppingListData[]
        setHasLocalData(parsed.some((l) => l.items.length > 0))
      } catch {
        setHasLocalData(false)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // --- TEMPS RÉEL ---
  // On écoute les changements en base sur lists / items / list_members.
  // À chaque changement, on programme un rechargement discret — MAIS on attend
  // que l'utilisateur ait arrêté d'agir depuis ~1 s avant de recharger. Sinon
  // un rechargement tomberait au milieu de ses clics et écraserait sa coche
  // (lecture base un peu en retard). Le rechargement repasse par la RLS.
  const QUIET_MS = 1000
  useEffect(() => {
    function tick() {
      const sinceMutation = Date.now() - lastLocalMutation.current
      if (sinceMutation < QUIET_MS) {
        // L'utilisateur vient d'agir : on repousse le rechargement.
        reloadTimer.current = setTimeout(tick, QUIET_MS - sinceMutation)
        return
      }
      reload(true)
    }
    function scheduleReload() {
      if (reloadTimer.current) clearTimeout(reloadTimer.current)
      reloadTimer.current = setTimeout(tick, 300)
    }

    const channel = supabase
      .channel('lists-temps-reel')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lists' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'list_members' }, scheduleReload)
      .subscribe()

    return () => {
      if (reloadTimer.current) clearTimeout(reloadTimer.current)
      supabase.removeChannel(channel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ----------------------------------------------------------
  //  Opérations sur les LISTES
  // ----------------------------------------------------------

  // Crée une liste, l'ajoute à l'écran et renvoie son id (pour l'activer).
  function createList(): string {
    const id = crypto.randomUUID()
    const position = lists.length
    const newList: ShoppingListData = { id, name: 'Nouvelle liste', items: [] }
    setLists((cur) => [...cur, newList])
    run(supabase.from('lists').insert({ id, name: newList.name, position }))
    return id
  }

  function renameList(id: string, name: string) {
    setLists((cur) => cur.map((l) => (l.id === id ? { ...l, name } : l)))
    run(supabase.from('lists').update({ name }).eq('id', id))
  }

  // Supprime une liste (ses articles partent avec, via le « cascade » SQL).
  // Renvoie l'id d'une liste restante à activer (ou d'une nouvelle si plus aucune).
  function deleteList(id: string): string {
    const remaining = lists.filter((l) => l.id !== id)
    run(supabase.from('lists').delete().eq('id', id))
    if (remaining.length > 0) {
      setLists(remaining)
      return remaining[0].id
    }
    // C'était la dernière : on en recrée une vide pour ne jamais avoir 0 liste.
    const newId = crypto.randomUUID()
    const fresh: ShoppingListData = { id: newId, name: 'Ma liste', items: [] }
    setLists([fresh])
    run(supabase.from('lists').insert({ id: newId, name: fresh.name, position: 0 }))
    return newId
  }

  // Déplace une liste à gauche (-1) ou à droite (+1) en échangeant sa place.
  function moveList(id: string, direction: -1 | 1) {
    const index = lists.findIndex((l) => l.id === id)
    const target = index + direction
    if (target < 0 || target >= lists.length) return
    const next = [...lists]
    ;[next[index], next[target]] = [next[target], next[index]]
    setLists(next)
    // On enregistre la nouvelle position des deux listes échangées.
    run(supabase.from('lists').update({ position: index }).eq('id', next[index].id))
    run(supabase.from('lists').update({ position: target }).eq('id', next[target].id))
  }

  function setBudget(id: string, value: number | null) {
    setLists((cur) =>
      cur.map((l) => (l.id === id ? { ...l, budget: value ?? undefined } : l)),
    )
    run(supabase.from('lists').update({ budget: value }).eq('id', id))
  }

  // ----------------------------------------------------------
  //  Opérations sur les ARTICLES
  // ----------------------------------------------------------

  function addItem(
    listId: string,
    name: string,
    quantity: number,
    unit: Unit,
    category: Category,
  ) {
    const id = crypto.randomUUID()
    const list = lists.find((l) => l.id === listId)
    const position = list ? list.items.length : 0
    const item: Item = { id, name, quantity, unit, category, checked: false }
    setLists((cur) =>
      cur.map((l) => (l.id === listId ? { ...l, items: [...l.items, item] } : l)),
    )
    run(
      supabase.from('items').insert({
        id,
        list_id: listId,
        name,
        quantity,
        unit,
        category,
        position,
      }),
    )
  }

  function toggleItem(itemId: string) {
    let nextChecked = false
    setLists((cur) =>
      cur.map((l) => ({
        ...l,
        items: l.items.map((it) => {
          if (it.id !== itemId) return it
          nextChecked = !it.checked
          return { ...it, checked: nextChecked }
        }),
      })),
    )
    run(supabase.from('items').update({ checked: nextChecked }).eq('id', itemId))
  }

  function updateItem(itemId: string, changes: Partial<Item>) {
    setLists((cur) =>
      cur.map((l) => ({
        ...l,
        items: l.items.map((it) => (it.id === itemId ? { ...it, ...changes } : it)),
      })),
    )
    // On n'envoie à la base que les colonnes modifiables connues.
    const dbChanges: Record<string, unknown> = {}
    if (changes.name !== undefined) dbChanges.name = changes.name
    if (changes.quantity !== undefined) dbChanges.quantity = changes.quantity
    if (changes.unit !== undefined) dbChanges.unit = changes.unit
    if (changes.category !== undefined) dbChanges.category = changes.category
    if (changes.checked !== undefined) dbChanges.checked = changes.checked
    run(supabase.from('items').update(dbChanges).eq('id', itemId))
  }

  function removeItem(itemId: string) {
    setLists((cur) =>
      cur.map((l) => ({ ...l, items: l.items.filter((it) => it.id !== itemId) })),
    )
    run(supabase.from('items').delete().eq('id', itemId))
  }

  function clearChecked(listId: string) {
    setLists((cur) =>
      cur.map((l) =>
        l.id === listId ? { ...l, items: l.items.filter((it) => !it.checked) } : l,
      ),
    )
    run(supabase.from('items').delete().eq('list_id', listId).eq('checked', true))
  }

  function clearAll(listId: string) {
    setLists((cur) =>
      cur.map((l) => (l.id === listId ? { ...l, items: [] } : l)),
    )
    run(supabase.from('items').delete().eq('list_id', listId))
  }

  // ----------------------------------------------------------
  //  Importer l'ancien frigo local dans la base (au 1er passage)
  // ----------------------------------------------------------
  async function importLocal() {
    const raw = localStorage.getItem('shopping-lists')
    if (!raw) return
    setError(null)
    try {
      const localLists = JSON.parse(raw) as ShoppingListData[]
      let position = lists.length
      for (const local of localLists) {
        if (local.items.length === 0) continue
        const newListId = crypto.randomUUID()
        const { error: le } = await supabase
          .from('lists')
          .insert({ id: newListId, name: local.name, position, budget: local.budget ?? null })
        if (le) throw le
        position += 1
        // Les articles de cette liste. On comble les valeurs manquantes
        // (vieilles données) : sinon un import groupé enverrait des null et
        // la base les refuserait (colonnes NOT NULL).
        const rows = local.items.map((it, i) => ({
          id: crypto.randomUUID(),
          list_id: newListId,
          name: it.name ?? '',
          quantity: it.quantity ?? 1,
          unit: it.unit ?? '',
          category: it.category ?? 'Autre',
          checked: it.checked ?? false,
          position: i,
        }))
        if (rows.length > 0) {
          const { error: ie } = await supabase.from('items').insert(rows)
          if (ie) throw ie
        }
      }
      // On marque l'ancien frigo comme importé pour ne plus le proposer.
      localStorage.setItem('shopping-lists-imported', '1')
      setHasLocalData(false)
      await reload()
    } catch (e) {
      setError(traduireErreur(e))
    }
  }

  // ----------------------------------------------------------
  //  PARTAGE : gérer les invités d'une liste (propriétaire seulement)
  // ----------------------------------------------------------

  // Charge les invités d'une liste (appelé à l'ouverture de la fenêtre).
  async function fetchMembers(listId: string): Promise<ListMember[]> {
    try {
      return await fetchMembersInDb(listId)
    } catch (e) {
      setError(traduireErreur(e))
      return []
    }
  }

  // Inviter quelqu'un (ou changer son rôle s'il est déjà invité).
  // On enregistre le nom de la liste et qui invite, pour que la pop-up côté
  // invité puisse les afficher avant qu'il ait accès à la liste.
  async function addMember(listId: string, email: string, role: 'editor' | 'viewer') {
    setError(null)
    const clean = email.trim().toLowerCase()
    const listName = lists.find((l) => l.id === listId)?.name ?? 'une liste'
    const { error } = await supabase
      .from('list_members')
      .upsert(
        { list_id: listId, email: clean, role, list_name: listName, invited_by: myEmail },
        { onConflict: 'list_id,email' },
      )
    if (error) setError(traduireErreur(error))
  }

  function removeMember(listId: string, email: string) {
    run(
      supabase
        .from('list_members')
        .delete()
        .eq('list_id', listId)
        .eq('email', email),
    )
  }

  // Répondre à une invitation reçue (accepter = true, refuser = false).
  async function respondToInvitation(listId: string, accept: boolean) {
    setError(null)
    // On retire l'invitation de la pop-up tout de suite (réactivité).
    setPendingInvitations((cur) => cur.filter((inv) => inv.listId !== listId))
    const { error } = await supabase.rpc('respond_to_invitation', {
      p_list_id: listId,
      p_accept: accept,
    })
    if (error) {
      setError(traduireErreur(error))
      return
    }
    // Si acceptée, la liste devient accessible : on recharge tout.
    if (accept) await reload()
  }

  // On masque le bouton d'import si on l'a déjà fait une fois.
  const alreadyImported = localStorage.getItem('shopping-lists-imported') === '1'

  return {
    lists,
    loading,
    error,
    myEmail,
    createList,
    renameList,
    deleteList,
    moveList,
    setBudget,
    addItem,
    toggleItem,
    updateItem,
    removeItem,
    clearChecked,
    clearAll,
    importLocal,
    canImportLocal: hasLocalData && !alreadyImported,
    fetchMembers,
    addMember,
    removeMember,
    pendingInvitations,
    respondToInvitation,
    reload,
    clearError: () => setError(null),
  }
}

// ------------------------------------------------------------
//  Fonctions « base de données » (lecture / création de liste)
// ------------------------------------------------------------

// Charge toutes les listes accessibles (les miennes + celles partagées avec
// moi, grâce à la RLS) + leurs articles, et calcule mon rôle sur chacune.
async function fetchLists(
  uid: string | null,
  email: string | null,
): Promise<ShoppingListData[]> {
  const { data: listRows, error: e1 } = await supabase
    .from('lists')
    .select('*')
    .order('position', { ascending: true })
  if (e1) throw e1

  const { data: itemRows, error: e2 } = await supabase
    .from('items')
    .select('*')
    .order('position', { ascending: true })
  if (e2) throw e2

  // Mes partages ACCEPTÉS (rôle par liste). Les invitations en attente ne
  // comptent pas ici : la liste n'apparaît qu'une fois acceptée.
  const myRoles = new Map<string, 'editor' | 'viewer'>()
  if (email) {
    const { data: memberRows } = await supabase
      .from('list_members')
      .select('list_id, role')
      .eq('email', email)
      .eq('accepted', true)
    for (const m of memberRows ?? []) {
      myRoles.set(m.list_id as string, m.role as 'editor' | 'viewer')
    }
  }

  return (listRows ?? []).map((l) => {
    const ownerId = l.owner_id as string
    // Mon rôle : propriétaire si la liste est à moi, sinon le rôle d'invité.
    const role: 'owner' | 'editor' | 'viewer' =
      ownerId === uid ? 'owner' : myRoles.get(l.id as string) ?? 'viewer'
    return {
      id: l.id as string,
      name: l.name as string,
      budget: l.budget == null ? undefined : Number(l.budget),
      ownerId,
      role,
      items: (itemRows ?? [])
        .filter((it) => it.list_id === l.id)
        .map(
          (it): Item => ({
            id: it.id as string,
            name: it.name as string,
            quantity: Number(it.quantity),
            unit: it.unit as Unit,
            category: it.category as Category,
            checked: Boolean(it.checked),
          }),
        ),
    }
  })
}

// Charge la liste des invités d'une liste (pour la fenêtre de partage).
async function fetchMembersInDb(listId: string): Promise<ListMember[]> {
  const { data, error } = await supabase
    .from('list_members')
    .select('email, role, accepted')
    .eq('list_id', listId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []).map((m) => ({
    email: m.email as string,
    role: m.role as 'editor' | 'viewer',
    accepted: Boolean(m.accepted),
  }))
}

// Charge mes invitations EN ATTENTE (pour la pop-up accepter / refuser).
async function fetchPendingInDb(email: string): Promise<PendingInvite[]> {
  const { data, error } = await supabase
    .from('list_members')
    .select('list_id, list_name, invited_by, role')
    .eq('email', email)
    .eq('accepted', false)
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []).map((m) => ({
    listId: m.list_id as string,
    listName: (m.list_name as string) || 'une liste',
    invitedBy: (m.invited_by as string) || 'quelqu’un',
    role: m.role as 'editor' | 'viewer',
  }))
}

async function createListInDb(name: string, position: number): Promise<ShoppingListData> {
  const id = crypto.randomUUID()
  const { error } = await supabase.from('lists').insert({ id, name, position })
  if (error) throw error
  return { id, name, items: [] }
}

// Traduit les erreurs techniques en message lisible.
function traduireErreur(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err)
  if (/JWT|auth|not authenticated/i.test(raw)) return 'Session expirée, reconnecte-toi.'
  if (/network|fetch/i.test(raw)) return 'Problème de connexion à la base.'
  if (/relation .* does not exist|table/i.test(raw))
    return "Les tables ne sont pas encore créées dans Supabase (script SQL à lancer)."
  return 'Erreur : ' + raw
}
