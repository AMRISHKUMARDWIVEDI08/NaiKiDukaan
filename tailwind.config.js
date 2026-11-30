/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        platinum: {
          DEFAULT: '#E2E8F0',
          light:   '#F8FAFC',
          dim:     'rgba(226,232,240,0.08)',
        },
        obsidian: {
          DEFAULT: '#0B0D10',
          card:    '#14171D',
          light:   '#1B1F27',
        },
        pearl:  '#F8FAFC',
        silver: '#94A3B8',
      },
      fontFamily: {
        display: ['Space Grotesk', 'sans-serif'],
        body:    ['DM Sans', 'sans-serif'],
        mono:    ['JetBrains Mono', 'Menlo', 'monospace'],
        serif:   ['Georgia', 'Times New Roman', 'serif'],
      },
    },
  },
  plugins: [],
}
