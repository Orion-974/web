import App from './App'
import { AuthScreen } from './components/AuthScreen'
import { useAuth } from './useAuth'
import { isSupabaseConfigured, supabase } from './supabase'

// Le composant tout en haut de l'app. Il décide quoi montrer selon l'état
// de connexion :
//   - Supabase non configuré → message d'aide (.env à remplir)
//   - chargement initial      → un petit écran d'attente
//   - pas connecté            → l'écran d'auth (AuthScreen)
//   - connecté                → le frigo (App), avec déconnexion
export function Root() {
  const { user, loading } = useAuth()

  if (!isSupabaseConfigured) {
    return (
      <div className="auth">
        <div className="auth__card">
          <h1 className="auth__title">⚙️ Config manquante</h1>
          <p className="auth__subtitle">
            Copie <code>.env.example</code> en <code>.env</code> et remplis
            l'URL + la clé Supabase, puis relance l'app.
          </p>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="auth">
        <p className="auth__loading">Chargement…</p>
      </div>
    )
  }

  if (!user) {
    return <AuthScreen />
  }

  return <App user={user.email ?? ''} onSignOut={() => supabase.auth.signOut()} />
}
