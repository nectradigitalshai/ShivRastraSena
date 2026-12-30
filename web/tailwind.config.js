/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Mapped to the exact Royal Maroon palette from the reference UI
        navy: {
          950: '#31050A',
          900: '#4A0B13',
          800: '#64131E',
          700: '#7E1E2A',
        },
        maroon: {
          950: '#31050A',
          900: '#4A0B13',
          800: '#64131E',
          700: '#7E1E2A',
          600: '#932634',
        },
        gold: {
          50: '#FFFAEE',
          100: '#FEEECA',
          200: '#FDE1A2',
          300: '#F0CFA0',
          400: '#E2BB80',
          500: '#C8A15A',
          600: '#B0863B',
        },
        saffron: {
          50: '#FFF7ED',
          100: '#FFEDD5',
          400: '#FF8A2B',
          500: '#FD7102',
          600: '#EE6600',
          700: '#C24B00',
        },
      },
      fontFamily: {
        sans: ['"Noto Sans Devanagari"', 'Inter', '"Segoe UI"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
