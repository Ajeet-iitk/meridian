import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base keeps the production build portable across GitHub Pages,
// custom domains, and simple static file hosts.
export default defineConfig({
  base: './',
  plugins: [react()],
});
