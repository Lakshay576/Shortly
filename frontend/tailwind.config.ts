import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F7F7F5',
        ink: '#14171A',
        muted: '#6B7280',
        line: '#E5E4E0',
        signal: {
          DEFAULT: '#2954E5',
          hover: '#1E3FBF',
        },
        trust: {
          trusted: '#1F9D55',
          caution: '#C9820A',
          malicious: '#D1453B',
          unverified: '#8B8D94',
        },
      },
      fontFamily: {
        display: ['var(--font-space-grotesk)', 'sans-serif'],
        body: ['var(--font-inter)', 'sans-serif'],
        mono: ['var(--font-plex-mono)', 'monospace'],
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '6px',
      },
    },
  },
  plugins: [],
};

export default config;