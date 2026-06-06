import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Accent palette — emerald = success/balance, neon-sky = interactive.
        neon: {
          sky:     '#38bdf8',
          cyan:    '#22d3ee',
          emerald: '#34d399',
        },
      },
      boxShadow: {
        'glow-sky':     '0 0 30px -10px rgba(56, 189, 248, 0.8)',
        'glow-emerald': '0 0 30px -10px rgba(52, 211, 153, 0.7)',
      },
      fontFamily: {
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
