import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 2200,
    rollupOptions: {
      // Ikki sahifa: asosiy sayt va admin panel (/admin)
      input: { main: 'index.html', admin: 'admin.html' },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three') || id.includes('globe')) return 'globe';
          if (id.includes('node_modules/framer-motion') || id.includes('node_modules/motion')) return 'motion';
        },
      },
    },
  },
});
