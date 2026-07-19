import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#080b11',
        panel: '#0d131d',
        'panel-2': '#111925',
        border: '#1c2635',
        'border-strong': '#2a3646',
        faint: '#59647a',
        muted: '#8b98a9',
        accent: '#22d3ee',
        pos: '#34d399',
        caution: '#fbbf24',
        neg: '#fb7185',
        unver: '#94a3b8',
        cold: '#a78bfa',
      },
      fontFamily: {
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.4s ease-out both',
      },
    },
  },
  plugins: [],
};

export default config;
