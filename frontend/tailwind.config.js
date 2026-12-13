/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0A0A0C',
        surface: '#131316',
        text: '#EDEDF0',
        muted: '#8A8A93',
        line: '#2A2A31',
        accent: '#FF4233',
      },
    },
  },
  plugins: [],
};
