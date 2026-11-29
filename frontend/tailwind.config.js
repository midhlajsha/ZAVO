/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        zavo: {
          black: '#101010',
          gold: '#C9A45B',
          'gold-light': '#DFC285',
          'gold-dark': '#A6833E',
          ivory: '#F7F5F0',
          white: '#FFFFFF',
          grey: '#777777',
          'grey-light': '#E6E2D8',
          charcoal: '#1A1A1A',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      letterSpacing: {
        luxury: '0.2em',
        widest: '0.3em',
      },
    },
  },
  plugins: [],
};
