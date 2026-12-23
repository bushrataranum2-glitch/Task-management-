/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        taskflow: {
          bg: '#f7f6f3',
          sidebar: '#fbfaf8',
          sidebarDark: '#18191a',
          surfaceDark: '#1d1f20',
          primary: '#c65340',
          primaryHover: '#ad4535',
          success: '#16836d',
          warning: '#bb762d',
          danger: '#c65340',
        },
      },
    },
  },
  plugins: [],
};
