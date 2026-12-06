const v = (n) => `rgb(var(--${n}) / <alpha-value>)`;
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { paper: v('paper'), surface: v('surface'), raised: v('raised'), ink: v('ink'), mute: v('mute'), line: v('line'), volt: v('volt'), orchid: v('orchid'), flame: v('flame') },
      fontFamily: { display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'], sans: ['Figtree', 'system-ui', 'sans-serif'] },
      boxShadow: { lift: '0 18px 40px -18px rgb(var(--volt) / .45)', soft: '0 1px 2px rgb(0 0 0 / .04), 0 8px 24px -12px rgb(var(--ink) / .18)' },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        pop: { '0%': { transform: 'scale(.6)' }, '60%': { transform: 'scale(1.25)' }, '100%': { transform: 'scale(1)' } },
        burst: { '0%': { opacity: 1, transform: 'translate(0,0) scale(.6)' }, '100%': { opacity: 0, transform: 'translate(var(--dx),var(--dy)) scale(1.1)' } },
        rise: { '0%': { opacity: 0, transform: 'translateY(14px)' }, '100%': { opacity: 1, transform: 'none' } },
      },
      animation: { shimmer: 'shimmer 1.4s infinite', pop: 'pop .35s ease-out', burst: 'burst .7s ease-out forwards', rise: 'rise .6s cubic-bezier(.2,.7,.2,1) both' },
    },
  },
  plugins: [],
};
