import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' keeps asset URLs relative so the same build works on
// GitHub Pages (served from /name-time-machine/) and Vercel (served from /).
export default defineConfig({
  base: './',
  plugins: [react()],
});
