/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#080C14',
          secondary: '#0D1422',
          card: '#111827',
        },
        accent: {
          cyan: '#00F5FF',
          amber: '#FF9500',
          red: '#FF3B3B',
          green: '#22FFA7',
        },
        text: {
          primary: '#F0F4FF',
          muted: '#6B7A99',
        },
        border: 'rgba(0, 245, 255, 0.12)',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"IBM Plex Mono"', 'monospace'],
        body: ['"DM Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'glow-cyan': '0 0 20px rgba(0, 245, 255, 0.4)',
        'glow-amber': '0 0 20px rgba(255, 149, 0, 0.4)',
        'glow-red': '0 0 20px rgba(255, 59, 59, 0.45)',
      },
      backgroundImage: {
        'grid-lines':
          'linear-gradient(rgba(0,245,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(0,245,255,0.04) 1px, transparent 1px)',
      },
      backgroundSize: {
        grid: '40px 40px',
      },
      keyframes: {
        'pulse-ring': {
          '0%': { transform: 'scale(0.8)', opacity: '0.8' },
          '100%': { transform: 'scale(2.4)', opacity: '0' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        'live-dot': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.3' },
        },
      },
      animation: {
        'pulse-ring': 'pulse-ring 1.8s cubic-bezier(0.215,0.61,0.355,1) infinite',
        'live-dot': 'live-dot 1.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
