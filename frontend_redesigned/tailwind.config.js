const v = (n) => `rgb(var(--${n}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: v('bg'), surface: v('surface'), raised: v('raised'),
        ink: v('ink'), mute: v('mute'), line: v('line'),
        beam: v('beam'), 'on-beam': v('on-beam'),
        like: v('like'), warn: v('warn'), ok: v('ok'),
      },
      fontFamily: {
        display: ['Anybody', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
        sans: ['"Hanken Grotesk"', '"Noto Sans Devanagari"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      screens: { xs: '420px' },
      keyframes: {
        sheetUp: { from: { transform: 'translateY(100%)' }, to: { transform: 'none' } },
        fadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
        pop: { '0%': { transform: 'scale(.7)' }, '60%': { transform: 'scale(1.25)' }, '100%': { transform: 'scale(1)' } },
        slide: { to: { backgroundPosition: '-200% 0' } },
        shimmer: { to: { transform: 'translateX(100%)' } },
        toastIn: { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
      },
      animation: {
        'sheet-up': 'sheetUp .28s cubic-bezier(.2,.8,.2,1)',
        'fade-in': 'fadeIn .18s ease-out',
        pop: 'pop .3s ease-out',
        slide: 'slide 1.1s linear infinite',
        shimmer: 'shimmer 1.4s infinite',
        'toast-in': 'toastIn .2s ease-out',
      },
    },
  },
  plugins: [],
};
