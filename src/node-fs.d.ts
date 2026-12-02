/** Le funzioni di `node:fs` usate dai test (il progetto non installa i tipi di Node). */
declare module 'node:fs' {
  export function readFileSync(path: string): Uint8Array
  export function readFileSync(path: string, encoding: 'utf8'): string
  export function readdirSync(path: string): string[]
  export function statSync(path: string): { size: number }
}
