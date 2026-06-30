// Transforme un fichier image choisi par l'utilisateur en "data URL"
// (texte base64 stockable dans le navigateur), en le RÉDUISANT d'abord
// pour ne pas saturer le localStorage (limité à ~5 Mo).
export function fileToDataUrl(file: File, maxSize = 280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reject
    reader.onload = () => {
      const img = new Image()
      img.onerror = reject
      img.onload = () => {
        // Calcule la nouvelle taille en gardant les proportions.
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height))
        const w = Math.round(img.width * scale)
        const h = Math.round(img.height * scale)

        // On redessine l'image réduite sur un canvas, puis on l'exporte
        // en JPEG compressé (qualité 0.82).
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error('Canvas indisponible'))
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}
