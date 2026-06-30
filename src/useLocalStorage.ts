import { useEffect, useState } from 'react'

// Un "hook" personnalisé : il marche comme useState, mais en plus il
// sauvegarde la valeur dans le localStorage du navigateur. Résultat :
// la liste est conservée même si on ferme l'onglet.
export function useLocalStorage<T>(key: string, initialValue: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    const stored = localStorage.getItem(key)
    if (stored) return JSON.parse(stored) as T
    // Pas encore de valeur sauvegardée : on part de la valeur initiale.
    // Elle peut être une fonction (calculée une seule fois) ou une valeur.
    return initialValue instanceof Function ? initialValue() : initialValue
  })

  // À chaque changement de la valeur, on (re)sauvegarde.
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch (e) {
      // Par ex. quota dépassé (trop de photos). On évite de planter l'app.
      console.warn('Sauvegarde impossible pour', key, e)
    }
  }, [key, value])

  return [value, setValue] as const
}
