/**
 * Percorso di un file di `public/` rispetto alla base del sito: in locale `/`, su GitHub Pages
 * `/neon-arena/`. Un percorso assoluto scritto a mano (`/assets/...`) online darebbe 404.
 */
export function assetUrl(path: string, base: string = import.meta.env.BASE_URL): string {
  return `${base.endsWith('/') ? base : `${base}/`}${path.replace(/^\/+/, '')}`
}
