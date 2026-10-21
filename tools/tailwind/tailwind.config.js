/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["../../public/**/*.html"],
  theme: {
    extend: {
      colors: {
        clifford: "#da373d",
      },
      fontFamily: {
        display: ['"Cyborg Punk"', "sans-serif"],
      },
    },
  },
  plugins: [require("@tailwindcss/forms"), require("@tailwindcss/container-queries")],
};
