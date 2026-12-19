import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
// Only expose the frontend and shared PUBLIC WOTS implementation to Vite.
// Never permit the project root: it contains private demo credentials and .env.
const ui=fileURLToPath(new URL('.',import.meta.url));
const crypto=fileURLToPath(new URL('../lib',import.meta.url));
export default defineConfig({
  plugins:[react()],
  server:{host:'127.0.0.1',fs:{allow:[ui,crypto]},proxy:{'/api':'http://127.0.0.1:8787'}},
});
