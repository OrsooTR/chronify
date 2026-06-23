// Raw text imports handled by Vite (electron-vite) — schema.sql, .ps1, etc.
declare module '*?raw' {
  const content: string
  export default content
}
