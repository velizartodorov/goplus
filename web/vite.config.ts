import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/goplus/',
  plugins: [react()],
  server: { fs: { allow: ['..'] } },
  test: { environment: 'jsdom' },
});
