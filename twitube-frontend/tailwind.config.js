export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#1e1f22', // Discord Server Rail / Deepest
          900: '#2b2d31', // Discord Channel Sidebar / Cards
          800: '#313338', // Discord Main Chat / Content Canvas
          700: '#3f4147', // Discord Borders / Hover Surfaces
        },
        discord: {
          dock: '#232428',    // Bottom user status bar
          blurple: '#5865f2', // Discord Primary Blurple
          blurpleHover: '#4752c4',
          green: '#23a559',   // Online status / Create
          red: '#da373c',     // Danger / Like
        },
        volt: '#5865f2',
        flare: '#da373c',
        sun: '#f0b232',
        mist: '#f2f3f5',
      },
      fontFamily: {
        display: ['"gg sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['"gg sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
