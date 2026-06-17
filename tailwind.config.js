/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans:  ['Inter', 'system-ui', 'sans-serif'],
        brand: ['"Syncopate"', 'sans-serif'],
      },
      colors: {
        brand: {
          950: '#020617',
          900: '#0F172A',
          800: '#1E293B',
          700: '#334155',
          600: '#475569',
          100: '#E2E8F0',
          50:  '#F8FAFC',
        },
        accent: {
          700: '#B91C1C',
          600: '#DC2626',
          500: '#EF4444',
          50:  '#FEF2F2',
        },
      },
      keyframes: {
        fadeIn:   { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp:  { from: { opacity: '0', transform: 'translateY(14px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        scanLine: { '0%,100%': { top: '6%' }, '50%': { top: '82%' } },
        checkPop: { '0%': { transform: 'scale(0)' }, '60%': { transform: 'scale(1.2)' }, '100%': { transform: 'scale(1)' } },
        pulse2:   { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.45' } },
      },
      animation: {
        'fade-in':   'fadeIn 0.25s ease-out',
        'slide-up':  'slideUp 0.3s ease-out',
        'scan-line': 'scanLine 2.5s ease-in-out infinite',
        'check-pop': 'checkPop 0.4s cubic-bezier(0.175,0.885,0.32,1.275)',
        'pulse2':    'pulse2 1.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}

