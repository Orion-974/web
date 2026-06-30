import { useState } from 'react'
import { supabase } from '../supabase'

// L'écran qu'on voit tant qu'on n'est pas connecté.
// Deux modes : « Connexion » (compte existant) et « Inscription » (nouveau).
// On bascule de l'un à l'autre avec un lien en bas.
export function AuthScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // Message affiché sous le formulaire (erreur en rouge, info en vert).
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null)
  // Vrai pendant l'appel réseau (pour bloquer le bouton et montrer « … »).
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    setBusy(true)

    try {
      if (mode === 'signup') {
        // Créer un compte. Selon les réglages Supabase, un email de
        // confirmation peut être envoyé avant de pouvoir se connecter.
        const { data, error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        // Si aucune session n'est ouverte tout de suite, c'est qu'il faut
        // confirmer l'email d'abord.
        if (!data.session) {
          setMessage({
            text: 'Compte créé ! Vérifie ta boîte mail pour confirmer ton adresse, puis connecte-toi.',
            ok: true,
          })
          setMode('signin')
        }
        // Si une session existe, le hook useAuth basculera tout seul vers le frigo.
      } else {
        // Se connecter à un compte existant.
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        // En cas de succès, useAuth détecte la session → on passe au frigo.
      }
    } catch (err) {
      setMessage({ text: traduireErreur(err), ok: false })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <form className="auth__card" onSubmit={handleSubmit}>
        <div className="auth__brand">
          <img className="auth__logo" src="/pwa-192.png" alt="" aria-hidden="true" />
          <h1 className="auth__title">Frigloo</h1>
        </div>
        <p className="auth__subtitle">
          {mode === 'signin'
            ? 'Connecte-toi pour retrouver tes listes.'
            : 'Crée un compte pour avoir ton frigo partout.'}
        </p>

        <label className="auth__label">
          Email
          <input
            type="email"
            className="auth__input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </label>

        <label className="auth__label">
          Mot de passe
          <input
            type="password"
            className="auth__input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            minLength={6}
            required
          />
        </label>

        {message && (
          <p className={`auth__message ${message.ok ? 'auth__message--ok' : 'auth__message--error'}`}>
            {message.text}
          </p>
        )}

        <button type="submit" className="auth__submit" disabled={busy}>
          {busy ? '…' : mode === 'signin' ? 'Se connecter' : 'Créer mon compte'}
        </button>

        <p className="auth__switch">
          {mode === 'signin' ? (
            <>
              Pas encore de compte ?{' '}
              <button type="button" onClick={() => { setMode('signup'); setMessage(null) }}>
                Inscription
              </button>
            </>
          ) : (
            <>
              Déjà un compte ?{' '}
              <button type="button" onClick={() => { setMode('signin'); setMessage(null) }}>
                Connexion
              </button>
            </>
          )}
        </p>
      </form>
    </div>
  )
}

// Transforme les messages d'erreur (souvent en anglais) en français lisible.
function traduireErreur(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err)
  if (/invalid login credentials/i.test(raw)) return 'Email ou mot de passe incorrect.'
  if (/user already registered/i.test(raw)) return 'Un compte existe déjà avec cet email.'
  if (/email not confirmed/i.test(raw)) return 'Confirme ton email avant de te connecter.'
  if (/password should be at least/i.test(raw)) return 'Le mot de passe doit faire au moins 6 caractères.'
  if (/network|fetch/i.test(raw)) return 'Problème de connexion. Vérifie ta connexion internet.'
  return raw
}
