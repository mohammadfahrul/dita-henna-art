/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ivory: {
          50: '#FDFBF7',
          100: '#FAF7F2',
          200: '#F5EFE6',
          300: '#EFE5D6',
          DEFAULT: '#FAF7F2',
        },
        champagne: {
          50: '#FBF9F6',
          100: '#F9F5EF',
          200: '#F3ECE2',
          300: '#E8DDD0',
          400: '#D9C8B5',
          500: '#C8B29C',
          DEFAULT: '#F3ECE2',
        },
        blush: {
          50: '#FDF7F5',
          100: '#FAF0ED',
          200: '#F5E1DA',
          300: '#EBCDC3',
          400: '#DFB5A8',
          DEFAULT: '#F5E1DA',
        },
        taupe: {
          50: '#F7F5F4',
          100: '#EAE5E3',
          200: '#D5CBC7',
          300: '#BDB0AB',
          400: '#9E8D88',
          500: '#7E6D68',
          600: '#63544F',
          700: '#4A3E3D',
          800: '#3D3130',
          900: '#2D2424',
          DEFAULT: '#4A3E3D',
        },
        gold: {
          50: '#FBF8F2',
          100: '#F5EFE0',
          200: '#EADEC2',
          300: '#DCBE96',
          400: '#C5A880',
          500: '#A68244',
          600: '#8A6832',
          DEFAULT: '#C5A880',
        },
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Cormorant Garamond', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        script: ['"Great Vibes"', 'Allura', 'cursive'],
      },
      boxShadow: {
        'soft': '0 4px 20px -2px rgba(74, 62, 61, 0.05)',
        'soft-md': '0 6px 30px -4px rgba(74, 62, 61, 0.08)',
        'soft-lg': '0 10px 40px -6px rgba(74, 62, 61, 0.12)',
        'gold-glow': '0 0 25px rgba(197, 168, 128, 0.25)',
      },
      borderRadius: {
        'luxury': '14px',
      }
    },
  },
  plugins: [],
}
