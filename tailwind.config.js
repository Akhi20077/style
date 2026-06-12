/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        style: {
          bg: '#0A0A0A',
          surface: '#141414',
          elevated: '#1C1C1C',
          border: '#2A2A2A',
          muted: '#6B6B6B',
          text: '#F5F5F5',
          indigo: '#3D348B',
          periwinkle: '#7678ED',
          gold: '#F7B801',
          orange: '#F18701',
          vermillion: '#F35B04',
        },
      },
      fontFamily: {
        sans: ['System'],
      },
    },
  },
  plugins: [],
};
