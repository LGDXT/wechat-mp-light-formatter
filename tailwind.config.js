/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#07C160',
          hover: '#06AD56',
        },
      },
    },
  },
  corePlugins: {
    // Keep preflight scoped cleanly inside Shadow DOM root
    preflight: true,
  },
  plugins: [],
};
