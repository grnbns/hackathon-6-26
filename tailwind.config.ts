import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#f5f6fa',
        panel: '#ffffff',
        'panel-2': '#f0f1f6',
        border: '#dde1eb',
        'border-strong': '#c7cddd',
        faint: '#8790a3',
        muted: '#59647a',
        accent: '#7769e8',
        pos: '#168c68',
        caution: '#b47713',
        neg: '#c64f6a',
        unver: '#7b8495',
        cold: '#5f52c9',
        ink: '#0b1b45',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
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
