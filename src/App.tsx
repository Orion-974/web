import { useEffect, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import { AddItemForm } from './components/AddItemForm'
import { ListsBar } from './components/ListsBar'
import { ConfirmDialog } from './components/ConfirmDialog'
import { Calculator } from './components/Calculator'
import { FridgeSettings } from './components/FridgeSettings'
import { FridgeSide } from './components/FridgeSide'
import { StickerLayer } from './components/StickerLayer'
import { ShoppingList } from './components/ShoppingList'
import { ShareDialog } from './components/ShareDialog'
import { InvitationDialog } from './components/InvitationDialog'
import { FridgeVisitDialog } from './components/FridgeVisitDialog'
import { ProfileMenu } from './components/ProfileMenu'
import { NotesLayer } from './components/NotesLayer'
import { useFridgeVisits, type VisitedFridge } from './useFridgeVisits'
import { useLocalStorage } from './useLocalStorage'
import { useCloudLists } from './useCloudLists'
import { useCloudFridge } from './useCloudFridge'
import type { Category, Item, Unit } from './types'

// Ce qu'on demande de confirmer (null = aucune confirmation en cours).
type Confirmation = {
  message: string
  confirmLabel: string
  onConfirm: () => void
}

// Props optionnelles : qui est connecté (son email) et comment se déconnecter.
// Optionnelles car en mode local (sans Supabase) l'app marche sans compte.
type AppProps = {
  user?: string
  onSignOut?: () => void
}

export default function App({ user, onSignOut }: AppProps = {}) {
  // Toutes les listes viennent maintenant de la base Supabase (par compte).
  // Le hook gère le chargement, la sauvegarde et l'import du frigo local.
  const {
    lists,
    loading: listsLoading,
    error: listsError,
    clearError,
    createList: createListDb,
    renameList,
    deleteList: deleteListDb,
    moveList,
    setBudget: setBudgetDb,
    addItem: addItemDb,
    toggleItem,
    updateItem,
    removeItem,
    clearChecked: clearCheckedDb,
    clearAll: clearAllDb,
    importLocal,
    canImportLocal,
    myEmail,
    fetchMembers,
    addMember,
    removeMember,
    pendingInvitations,
    respondToInvitation,
  } = useCloudLists()

  // Tout ce qui concerne « visiter un frigo » (étape 6).
  const {
    pendingVisits,
    visitableFridges,
    inviteVisitor,
    fetchVisitors,
    removeVisitor,
    respondToVisit,
    loadFridge,
  } = useFridgeVisits()

  // Le frigo qu'on est en train de visiter (null = je suis chez moi).
  const [visiting, setVisiting] = useState<VisitedFridge | null>(null)

  async function startVisit(ownerId: string, ownerEmail: string) {
    const fridge = await loadFridge(ownerId, ownerEmail)
    if (fridge) {
      setVisiting(fridge)
      setPanel(null)
    }
  }

  // L'id de la liste actuellement affichée (préférence locale au navigateur).
  const [activeId, setActiveId] = useLocalStorage<string>('active-list-id', '')

  // La confirmation en cours (suppression, vidage…), affichée dans une
  // boîte maison plutôt que via le confirm() du navigateur.
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)

  // Le panneau ouvert sur le frigo (profil, calculatrice, perso, frigos).
  const [panel, setPanel] = useState<
    'calc' | 'settings' | 'visitors' | 'profil' | null
  >(null)

  // Personnalisation du frigo (photos, stickers, thème, couleur) : tout vient
  // maintenant de la base Supabase, par compte. Le hook gère Storage + tables.
  const {
    photos,
    stickers,
    notes,
    theme,
    customColor,
    error: fridgeError,
    clearError: clearFridgeError,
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
  } = useCloudFridge()

  // Ce qu'on affiche : mon frigo, ou celui que je visite (lecture seule).
  const shownTheme = visiting ? visiting.theme : theme
  const shownColor = visiting ? visiting.customColor : customColor
  const shownPhotos = visiting ? visiting.photos : photos
  const shownStickers = visiting ? visiting.stickers : stickers
  const shownNotes = visiting ? visiting.notes : notes

  // On applique le thème au <body> via un attribut data-theme lu par le CSS.
  useEffect(() => {
    document.body.dataset.theme = shownTheme
    // En thème 'perso', on applique la couleur libre directement sur le body
    // (elle l'emporte sur le CSS). Sinon on laisse le CSS gérer le fond.
    document.body.style.background = shownTheme === 'perso' ? shownColor : ''
  }, [shownTheme, shownColor])

  // Référence vers le <input type="file"> caché, déclenché par le bouton.
  const fileInputRef = useRef<HTMLInputElement>(null)
  // Quelle photo est en train d'être glissée (pour le style).
  const [draggingId, setDraggingId] = useState<string | null>(null)

  async function handlePhotoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    await addPhotoFromFile(file)
    e.target.value = '' // permet de réimporter la même image ensuite
  }

  // La liste active : celle dont l'id correspond, sinon la première.
  // Pendant le chargement (lists encore vide), on retombe sur une liste vide
  // neutre pour ne jamais planter l'affichage.
  const activeList =
    lists.find((list) => list.id === activeId) ??
    lists[0] ?? { id: '', name: '', items: [] as Item[] }

  // Suis-je en lecture seule sur la liste affichée ? (invité 'viewer')
  const readOnly = activeList.role === 'viewer'

  // La liste dont on a ouvert la fenêtre de partage (null = fermée).
  const [sharingListId, setSharingListId] = useState<string | null>(null)
  const sharingList = lists.find((l) => l.id === sharingListId) ?? null

  // --- Articles de la liste active ---
  // Ces fonctions sont de simples « raccourcis » : elles ajoutent l'id de la
  // liste active puis délèguent au hook cloud (qui écrit dans Supabase).
  function addItem(name: string, quantity: number, unit: Unit, category: Category) {
    addItemDb(activeList.id, name, quantity, unit, category)
  }

  // Définit (ou efface) le budget maximal de la liste active.
  function setBudget(value: number | null) {
    setBudgetDb(activeList.id, value)
  }

  function clearChecked() {
    clearCheckedDb(activeList.id)
  }

  function clearAll() {
    if (activeList.items.length === 0) return
    setConfirmation({
      message: `Vider tous les articles de « ${activeList.name} » ?`,
      confirmLabel: 'Oui, vider',
      onConfirm: () => clearAllDb(activeList.id),
    })
  }

  // --- Gérer les LISTES elles-mêmes ---
  function createNewList() {
    const id = createListDb()
    setActiveId(id)
  }

  function deleteList(id: string) {
    const target = lists.find((list) => list.id === id)
    if (!target) return
    setConfirmation({
      message: `Supprimer la liste « ${target.name} » ?`,
      confirmLabel: 'Oui, supprimer',
      onConfirm: () => {
        const nextActiveId = deleteListDb(id)
        if (id === activeList.id) setActiveId(nextActiveId)
      },
    })
  }

  // (renameList, moveList, toggleItem, updateItem, removeItem viennent
  //  directement du hook useCloudLists — voir le destructuring plus haut.)

  // Versions « protégées » : si je suis en lecture seule (invité 'viewer'),
  // les actions de modification ne font rien.
  const safeToggle = (id: string) => !readOnly && toggleItem(id)
  const safeUpdate = (id: string, changes: Partial<Item>) =>
    !readOnly && updateItem(id, changes)
  const safeRemove = (id: string) => !readOnly && removeItem(id)

  // --- Confettis quand la liste active est entièrement cochée ---
  const items = activeList.items
  const checkedCount = items.filter((item) => item.checked).length
  const allChecked = items.length > 0 && checkedCount === items.length

  const wasAllChecked = useRef(false)
  useEffect(() => {
    if (allChecked && !wasAllChecked.current) {
      confetti({ particleCount: 140, spread: 75, origin: { y: 0.6 } })
    }
    wasAllChecked.current = allChecked
  }, [allChecked])

  return (
    <div className="page">
      {/* Pop-up d'invitation (une par une). On traite d'abord les invitations
          de liste, puis celles de visite de frigo. Rien n'apparaît tant qu'on
          n'a pas accepté. */}
      {pendingInvitations.length > 0 ? (
        <InvitationDialog
          icon="✉️"
          remaining={pendingInvitations.length + pendingVisits.length}
          message={
            <>
              <strong>{pendingInvitations[0].invitedBy}</strong> t'invite à la liste
              <br />« {pendingInvitations[0].listName} »
              <br />
              <span className="invite__role">
                {pendingInvitations[0].role === 'editor'
                  ? 'Tu pourras la modifier'
                  : 'En lecture seule'}
              </span>
            </>
          }
          onAccept={() => respondToInvitation(pendingInvitations[0].listId, true)}
          onDecline={() => respondToInvitation(pendingInvitations[0].listId, false)}
        />
      ) : pendingVisits.length > 0 ? (
        <InvitationDialog
          icon="🏠"
          remaining={pendingVisits.length}
          message={
            <>
              <strong>{pendingVisits[0].ownerEmail}</strong> t'invite à visiter
              <br />son frigo 🧲
              <br />
              <span className="invite__role">Tu pourras le regarder (lecture seule)</span>
            </>
          }
          onAccept={() => respondToVisit(pendingVisits[0].ownerId, true)}
          onDecline={() => respondToVisit(pendingVisits[0].ownerId, false)}
        />
      ) : null}

      <FridgeSide
        side="left"
        photos={shownPhotos.filter((p) => p.zone === 'left')}
        draggingId={draggingId}
        onMove={movePhoto}
        onRemove={removePhoto}
        onCycleSize={cyclePhotoSize}
        onCaption={setPhotoCaption}
        onDragStartPhoto={setDraggingId}
        onDragEndPhoto={() => setDraggingId(null)}
        onDropOnPhoto={dropOnPhoto}
        onDropOnZone={dropOnZone}
        readOnly={!!visiting}
      />

      <div className="app">
      <div className="fridge-tools">
        {visiting ? (
          <button className="magnet-btn" onClick={() => setVisiting(null)}>
            ← Revenir chez moi
          </button>
        ) : (
          <>
            {/* Sur l'écran principal : la calculatrice + l'accès au profil.
                Le reste (photo, perso, partage de frigo, déconnexion) est
                rangé dans « Mon profil ». */}
            <button className="magnet-btn" onClick={() => setPanel('calc')}>
              Calculatrice
            </button>
            <button className="magnet-btn" onClick={addNote}>
              📝 Post-it
            </button>
            <button
              className="magnet-btn magnet-btn--account"
              onClick={() => setPanel('profil')}
              title={user ? `Connecté : ${user}` : undefined}
            >
              👤 Mon profil
            </button>
            {/* Champ fichier caché, déclenché depuis « Mon profil ». */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handlePhotoFile}
            />
          </>
        )}
      </div>

      {visiting ? (
        <div className="visit-card">
          <h1>🏠 Tu visites le frigo de</h1>
          <p className="visit-card__name">{visiting.ownerEmail}</p>
          <p className="visit-card__hint">
            Regarde ses photos, ses stickers et sa déco — sans rien changer.
          </p>
          <button className="visit-card__back" onClick={() => setVisiting(null)}>
            ← Revenir chez moi
          </button>
        </div>
      ) : (
        <>

      <header className="app__header">
        <h1>🛒 Mes listes de courses</h1>
        {listsLoading ? (
          <p className="app__count">Chargement de tes listes…</p>
        ) : (
          items.length > 0 && (
            <p className="app__count">
              {checkedCount} / {items.length} pris
            </p>
          )
        )}
      </header>

      {/* Bandeau d'erreur réseau / base, refermable (listes ou frigo). */}
      {(listsError || fridgeError) && (
        <div className="cloud-error">
          <span>⚠️ {listsError || fridgeError}</span>
          <button
            onClick={() => {
              clearError()
              clearFridgeError()
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Proposé une seule fois : récupérer l'ancien frigo de ce navigateur. */}
      {canImportLocal && (
        <div className="import-banner">
          <span>📦 Un frigo existe sur ce navigateur. L'importer dans ton compte ?</span>
          <button onClick={importLocal}>Importer mon frigo local</button>
        </div>
      )}

      <ListsBar
        lists={lists}
        activeId={activeList.id}
        onSelect={setActiveId}
        onCreate={createNewList}
        onRename={renameList}
        onDelete={deleteList}
        onMove={moveList}
        onShare={setSharingListId}
      />

      {/* Liste partagée en lecture seule : on prévient et on masque l'ajout. */}
      {readOnly && (
        <p className="readonly-tag">👁 Liste partagée en lecture seule</p>
      )}

      {!readOnly && <AddItemForm onAdd={addItem} />}

      <ShoppingList
        items={items}
        onToggle={safeToggle}
        onRemove={safeRemove}
        onUpdate={safeUpdate}
      />

      {!readOnly && items.length > 0 && (
        <div className="actions">
          {checkedCount > 0 && (
            <button className="clear-btn" onClick={clearChecked}>
              Retirer les {checkedCount} articles cochés
            </button>
          )}
          <button className="clear-btn clear-btn--all" onClick={clearAll}>
            Vider toute la liste
          </button>
        </div>
      )}

      {confirmation && (
        <ConfirmDialog
          message={confirmation.message}
          confirmLabel={confirmation.confirmLabel}
          onConfirm={() => {
            confirmation.onConfirm()
            setConfirmation(null)
          }}
          onCancel={() => setConfirmation(null)}
        />
      )}

      {panel === 'calc' && (
        <Calculator
          budget={activeList.budget ?? null}
          onBudget={setBudget}
          onClose={() => setPanel(null)}
        />
      )}

      {panel === 'settings' && (
        <FridgeSettings
          theme={theme}
          customColor={customColor}
          onSelectTheme={setTheme}
          onCustomColor={chooseCustomColor}
          onAddSticker={addSticker}
          onClose={() => setPanel(null)}
        />
      )}

      {sharingList && (
        <ShareDialog
          list={sharingList}
          myEmail={myEmail}
          fetchMembers={fetchMembers}
          addMember={addMember}
          removeMember={removeMember}
          onClose={() => setSharingListId(null)}
        />
      )}
        </>
      )}

      {/* Fenêtre « Frigos » : visiter un frigo / inviter des visiteurs. */}
      {panel === 'visitors' && (
        <FridgeVisitDialog
          visitableFridges={visitableFridges}
          fetchVisitors={fetchVisitors}
          inviteVisitor={inviteVisitor}
          removeVisitor={removeVisitor}
          onVisit={startVisit}
          onClose={() => setPanel(null)}
        />
      )}

      {/* Menu « Mon profil » : regroupe photo, perso, partage frigo, déconnexion. */}
      {panel === 'profil' && (
        <ProfileMenu
          email={user}
          onAddPhoto={() => {
            setPanel(null)
            fileInputRef.current?.click()
          }}
          onPersonalize={() => setPanel('settings')}
          onShareFridge={() => setPanel('visitors')}
          onSignOut={onSignOut}
          onClose={() => setPanel(null)}
        />
      )}
      </div>

      <FridgeSide
        side="right"
        photos={shownPhotos.filter((p) => p.zone === 'right')}
        draggingId={draggingId}
        onMove={movePhoto}
        onRemove={removePhoto}
        onCycleSize={cyclePhotoSize}
        onCaption={setPhotoCaption}
        onDragStartPhoto={setDraggingId}
        onDragEndPhoto={() => setDraggingId(null)}
        onDropOnPhoto={dropOnPhoto}
        onDropOnZone={dropOnZone}
        readOnly={!!visiting}
      />

      <StickerLayer
        stickers={shownStickers}
        onMove={moveSticker}
        onRemove={removeSticker}
        readOnly={!!visiting}
      />

      <NotesLayer
        notes={shownNotes}
        onMove={moveNote}
        onText={updateNoteText}
        onCycleColor={cycleNoteColor}
        onRemove={removeNote}
        readOnly={!!visiting}
      />
    </div>
  )
}
