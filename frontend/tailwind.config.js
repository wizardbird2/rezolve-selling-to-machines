/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: '#1B1E23',
        surface: '#262A31',
        surfaceAlt: '#30353E',
        cloud: '#F3F5F7',
        sunshine: '#FFC93C',
        muted: '#8A919C',
        violation: '#E5484D',
      },
      borderRadius: {
        card: '12px',
        DEFAULT: '12px',
        xl: '12px',
        '2xl': '12px',
        '3xl': '12px',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
