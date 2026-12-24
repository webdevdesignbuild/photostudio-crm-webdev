/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/client/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        studio: {
          50: '#f6f7f9',
          100: '#ebedf2',
          200: '#d3d7e3',
          300: '#adb6cc',
          400: '#818fb0',
          500: '#607097',
          600: '#4c587c',
          700: '#3e4765',
          800: '#353c54',
          900: '#2f3448',
          950: '#1b1d28',
        },
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          800: '#3730a3',
          900: '#312e81',
          950: '#1e1b4b',
        }
      },
      fontFamily: {
        sans: ['var(--studio-font-family)', 'var(--font-poppins)', 'Poppins', 'system-ui', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
