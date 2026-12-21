/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F8FAFC',
        hair: '#E2E8F0',
        navy: { DEFAULT: '#0F2942', 900: '#0A1D30', 800: '#0F2942', 700: '#173A5C', 600: '#21507D' },
        sapphire: { DEFAULT: '#2563EB', 50: '#EFF4FF', 100: '#DBE6FE', 200: '#BFD3FE', 500: '#3B82F6', 600: '#2563EB', 700: '#1D4ED8' },
        pilot: { DEFAULT: '#059669', 50: '#ECFDF5', 100: '#D1FAE5', 700: '#047857' },
        incubate: { DEFAULT: '#D97706', 50: '#FFFBEB', 100: '#FEF3C7', 700: '#B45309' },
        archive: { DEFAULT: '#E11D48', 50: '#FFF1F2', 100: '#FFE4E6', 700: '#BE123C' },
        ink: { DEFAULT: '#0F172A', 2: '#334155', 3: '#64748B', 4: '#94A3B8' },
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,23,42,0.04), 0 0 0 1px rgba(15,23,42,0.04)',
        lift: '0 8px 24px -8px rgba(15,41,66,0.18), 0 0 0 1px rgba(15,23,42,0.05)',
        pop: '0 24px 48px -12px rgba(15,41,66,0.28), 0 0 0 1px rgba(15,23,42,0.06)',
        ring: '0 0 0 3px rgba(37,99,235,0.18)',
      },
      transitionTimingFunction: { snap: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        pulseRing: { '0%': { transform: 'scale(0.9)', opacity: '0.7' }, '100%': { transform: 'scale(1.8)', opacity: '0' } },
      },
      animation: { shimmer: 'shimmer 1.4s infinite', pulseRing: 'pulseRing 1.6s cubic-bezier(0.16,1,0.3,1) infinite' },
    },
  },
  plugins: [],
}
