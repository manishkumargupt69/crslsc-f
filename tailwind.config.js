/** @type {import('tailwindcss').Config} */
import PrimeUI from 'tailwindcss-primeui';

export default {
    darkMode: ['selector', '[class*="app-dark"]'],
    content: ['./index.html', './src/**/*.{html,js,ts}', './public/**/*.json'],
    plugins: [PrimeUI],
    theme: {
        screens: {
            sm: '640px',
            md: '768px',
            lg: '1220px', // Change this from 1024px to 1220px
            xl: '1280px',
            '2xl': '1536px',
        },
    }
};
