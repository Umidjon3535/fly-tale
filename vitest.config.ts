import { defineConfig } from 'vitest/config';

// Testlar uchun alohida konfiguratsiya: React/Tailwind plaginlari kerak emas
export default defineConfig({
  test: {
    environment: 'node',
    // Standart forks/threads pool'i bu muhitda (Windows, Node 24) test faylini yuklay olmaydi
    pool: 'vmThreads',
    include: ['src/**/*.test.ts', 'middleware.test.js'],
  },
});
