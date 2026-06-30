import { createClient } from '@supabase/supabase-js'

// Le client Supabase : c'est lui qui parle au back-end (auth + base de
// données). On le crée une seule fois ici et on le réutilise partout.
//
// Les deux valeurs viennent du fichier .env (voir .env.example).
// Vite les injecte au build via import.meta.env.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

// Vrai seulement si les 2 variables sont bien renseignées. Permet à l'app
// de fonctionner en mode « local uniquement » tant que Supabase n'est pas
// configuré (utile en dev, et pour ne pas planter au démarrage).
export const isSupabaseConfigured = Boolean(url && anonKey)

if (!isSupabaseConfigured) {
  console.warn(
    "Supabase n'est pas configuré : copie .env.example en .env et remplis " +
      'VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY.',
  )
}

// Si non configuré, on passe des valeurs bidon : createClient ne plante pas,
// mais tout appel réseau échouera (ce qui est attendu tant qu'on n'a pas .env).
export const supabase = createClient(
  url ?? 'http://localhost',
  anonKey ?? 'public-anon-key',
)
