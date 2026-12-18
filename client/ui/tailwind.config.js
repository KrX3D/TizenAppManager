/** @type {import('tailwindcss').Config} */
export default {
  content: [
      "./index.html",
      "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
      extend: {
        fontSize: {
          base: ['2.4vh', '2vh'],
        },
        // Dark neutral surfaces and the "Ember" accent (red to orange, like the
        // logo). slate/gray/indigo/violet are remapped so every page follows.
        colors: (function () {
          const neutral = {
            50: '#f6f8fa', 100: '#eef2f6', 200: '#e2e7ec', 300: '#cfd6dd', 400: '#9aa6b2',
            500: '#6b7785', 600: '#3d4853', 700: '#2e3740', 800: '#232a32', 900: '#1b2128', 950: '#0f1216'
          };
          const ember = {
            50: '#fff7ed', 100: '#ffedd5', 200: '#fed7aa', 300: '#fdba74', 400: '#fb923c',
            500: '#f97316', 600: '#ea580c', 700: '#c2410c', 800: '#9a3412', 900: '#7c2d12', 950: '#431407'
          };
          return { ink: '#101418', slate: neutral, gray: neutral, indigo: ember, violet: ember, ember: ember };
        })()
      },
      screens: {
        'xs': '320px',
        'sm': '640px',
        'md': '768px',
        'lg': '1024px',
        'xl': '1280px',
        '2xl': '1536px'
      }
  },
  plugins: [],
}