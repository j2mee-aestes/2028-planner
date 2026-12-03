/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: { extend: { fontFamily: { sans: ['Memoment', 'system-ui', 'sans-serif'] } } },
  plugins: [],
};
