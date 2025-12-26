import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@src': resolve(__dirname, './src'),
    },
  },
  server: {
    cors: {
      origin: '*', // Permitir todas las solicitudes de origen cruzado
      methods: ['GET', 'POST', 'PUT', 'DELETE'], // Métodos permitidos
      allowedHeaders: '*', // Encabezados permitidos
    },
    proxy: {
      '/upload-chunk': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
      '/upload-file': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
})
