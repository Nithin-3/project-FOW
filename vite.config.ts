import { defineConfig } from 'vite';

export default defineConfig({
  base: '/project-FOW/',
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        game: 'game.html'
      }
    }
  }
});