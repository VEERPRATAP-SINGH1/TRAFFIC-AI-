/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],

  theme: {
    extend: {
      // 🎨 COLOR SYSTEM
      colors: {
        // Traffic signal colors
        signal: {
          red: '#FF3B30',
          yellow: '#FF9F0A',
          green: '#34C759',
        },

        // Full surface scale (FIXED)
        surface: {
          50:  '#F8FAFC',
          100: '#E2E8F0',
          200: '#CBD5E1',
          300: '#94A3B8',
          400: '#64748B',
          500: '#475569',
          600: '#1E2840',
          700: '#161D33',
          800: '#0F1525',
          900: '#0A0E1A',
        },

        // Accent system (normalized)
        accent: {
          100: '#E0F7FF',
          200: '#B3ECFF',
          300: '#80E1FF',
          400: '#4DD6FF',
          500: '#00D4FF', // cyan base
          600: '#0A84FF', // blue
          700: '#0066CC',
          800: '#004C99',
          900: '#003366',
        },

        // Optional semantic colors (helps UI consistency)
        success: '#34C759',
        warning: '#FF9F0A',
        danger:  '#FF3B30',
      },

      // 🔤 TYPOGRAPHY
      fontFamily: {
        mono:    ['"JetBrains Mono"', 'monospace'],
        display: ['"Space Grotesk"', 'sans-serif'],
        body:    ['"Inter"', 'sans-serif'],
      },

      // ✨ ANIMATIONS
      animation: {
        'pulse-slow': 'pulse 2s cubic-bezier(0.4,0,0.6,1) infinite',
        'signal-blink': 'signalBlink 1s ease-in-out infinite',
        'slide-in': 'slideIn 0.3s ease-out',
        'fade-in': 'fadeIn 0.4s ease-out',
      },

      keyframes: {
        signalBlink: {
          '0%,100%': { opacity: '1' },
          '50%': { opacity: '0.3' },
        },
        slideIn: {
          from: { transform: 'translateX(-10px)', opacity: '0' },
          to:   { transform: 'translateX(0)', opacity: '1' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to:   { opacity: '1' },
        },
      },

      // 🌫️ SHADOWS (for dashboard feel)
      boxShadow: {
        glow: '0 0 15px rgba(0, 212, 255, 0.3)',
        soft: '0 4px 20px rgba(0,0,0,0.3)',
      },

      // 🔲 BORDER RADIUS
      borderRadius: {
        xl: '1rem',
        '2xl': '1.5rem',
      },

      // 📏 SPACING (optional tuning)
      spacing: {
        18: '4.5rem',
        22: '5.5rem',
      },
    },
  },

  plugins: [],
}