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
          DEFAULT: '#E6C168',
          light:   '#FBF5E6',
          dim:     'rgba(230,193,104,0.10)',
        },
        obsidian: {
          DEFAULT: '#06130E',
          card:    '#0E2A20',
          light:   '#143A2D',
        },
        pearl:  '#FBF5E6',
        silver: '#D8CDAE',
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
