import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [tailwindcss(), sveltekit()],
  server: {
    port: 5811,
    host: '127.0.0.1'
  },
  preview: {
    port: 5811,
    host: '127.0.0.1'
  }
});
