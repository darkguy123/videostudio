/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 950: '#070b18', 900: '#0b1226', 800: '#111a35', 700: '#1a2547', 600: '#26345f' },
        accent: { DEFAULT: '#6366f1', soft: '#a5b4fc', warm: '#fb923c', mint: '#34d399' },
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
