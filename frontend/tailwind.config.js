/** OBSIDIAN BLACK x GRAND VIOLET design tokens */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: { DEFAULT: '#09080F', 2: '#12101C', card: '#191526' },
        violet: { deep: '#5425A8', electric: '#874BFF', neon: '#B99AFF', soft: '#D9CCFF' },
        ink: { DEFAULT: '#F8F6FF', dim: '#B9B5C7' },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 32px -4px rgba(135,75,255,0.45)',
        'glow-sm': '0 0 16px -4px rgba(135,75,255,0.4)',
      },
    },
  },
  plugins: [],
}
