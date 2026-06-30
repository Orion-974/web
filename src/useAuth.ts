import { useEffect, useState } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from './supabase'

// Ce hook surveille l'état de connexion (la « session »).
//
// - session = null  → personne n'est connecté (on montrera l'écran d'auth)
// - session != null → quelqu'un est connecté (on montrera le frigo)
// - loading         → on ne sait pas encore (au tout début, le temps de
//                     vérifier si une session est déjà enregistrée)
//
// Supabase garde la session dans le localStorage et la renouvelle tout seul ;
// on n'a donc qu'à l'écouter.
export function useAuth() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // 1) Au démarrage : récupère une éventuelle session déjà enregistrée.
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    // 2) Ensuite : on s'abonne aux changements (connexion, déconnexion,
    //    renouvellement du jeton…) pour rester à jour automatiquement.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })

    // 3) Quand le composant disparaît, on se désabonne (bonne hygiène).
    return () => sub.subscription.unsubscribe()
  }, [])

  const user: User | null = session?.user ?? null
  return { session, user, loading }
}
