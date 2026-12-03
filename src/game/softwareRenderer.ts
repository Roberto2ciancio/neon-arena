/**
 * Riconosce quando il browser disegna senza GPU (accelerazione hardware spenta, macchine virtuali,
 * server di CI): SwiftShader di Chrome, llvmpipe/softpipe di Mesa, driver di base di Windows. Lì ogni
 * pixel costa alla CPU e il gioco usa un profilo minimo: niente mappa d'ambiente e modelli semplici
 * al posto di quelli dettagliati. I preset delle GPU vere non cambiano.
 */
const SOFTWARE_RENDERERS = /swiftshader|llvmpipe|softpipe|basic render driver|software rasterizer/i

export function isSoftwareRenderer(name: string): boolean {
  return SOFTWARE_RENDERERS.test(name)
}

/** Nome del renderer di un contesto WebGL (quello vero, se il browser lo espone). */
export function rendererName(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '')
}

/** Prova con un contesto temporaneo, prima che esista il renderer del gioco. */
export function detectSoftwareRenderer(): boolean {
  if (typeof document === 'undefined') return false
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
  if (!gl) return false
  const software = isSoftwareRenderer(rendererName(gl))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return software
}
