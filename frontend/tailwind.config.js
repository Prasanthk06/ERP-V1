/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#F0F4F8',
          100: '#D9E2EC',
          200: '#BCCCDC',
          300: '#9FB3C8',
          400: '#829AB1',
          500: '#627D98',
          600: '#486581',
          700: '#334E68',
          800: '#1D3557',
          900: '#0B1B35',
          950: '#061124',
        },
        corporate: {
          blue: '#1D4ED8',
          blueHover: '#1E40AF',
          blueSoft: '#EFF6FF',
          charcoal: '#1E293B',
          slate: '#475569',
          muted: '#64748B',
          border: '#E2E8F0',
          surface: '#F8FAFC',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        subtle: '0 1px 2px 0 rgba(11, 27, 53, 0.04)',
        card: '0 4px 16px -2px rgba(11, 27, 53, 0.06), 0 1px 3px 0 rgba(11, 27, 53, 0.04)',
        elevated: '0 16px 40px -8px rgba(11, 27, 53, 0.12), 0 4px 12px -2px rgba(11, 27, 53, 0.05)',
      },
      maxWidth: {
        container: '1280px',
      },
    },
  },
  plugins: [],
};
