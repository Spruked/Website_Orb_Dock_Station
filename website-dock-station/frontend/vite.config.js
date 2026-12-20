import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Port 1431 keeps the Website Dock clear of the Desktop Dock (1421).
// The station calls Orb Weaver directly at the address set on the sign-in screen
// (default http://127.0.0.1:16500), so there is no dev proxy.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: '127.0.0.1', port: 1431, strictPort: true },
  build: { outDir: 'dist' },
});
