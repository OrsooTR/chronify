/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/renderer/**/*.{html,tsx,ts}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Neutral surfaces (Notion/Arc-like) + a calm accent.
        bg: 'var(--pt-bg)',
        surface: 'var(--pt-surface)',
        'surface-2': 'var(--pt-surface-2)',
        border: 'var(--pt-border)',
        muted: 'var(--pt-muted)',
        fg: 'var(--pt-fg)',
        accent: 'var(--pt-accent)',
        'accent-soft': 'var(--pt-accent-soft)',
        positive: 'var(--pt-positive)',
        negative: 'var(--pt-negative)'
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace']
      },
      borderRadius: {
        xl: '14px',
        '2xl': '18px'
      },
      boxShadow: {
        card: '0 1px 2px rgba(0,0,0,0.04), 0 1px 3px rgba(0,0,0,0.06)'
      }
    }
  },
  plugins: []
}
