/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Custom colors for the "Premium" look
        'glass-white': 'rgba(255, 255, 255, 0.9)', 
        'glass-border': 'rgba(255, 255, 255, 0.5)',
        'primary-red': '#c53030', // Matches the "Log In" button color in design [cite: 688]
      },
      backdropBlur: {
        'xs': '2px',
      },
      backgroundImage: {
        // Placeholder for the background image mentioned in Design Report 
        'restaurant-bg': "url('https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80')",
      }
    },
  },
  plugins: [],
}