// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// El repositorio se llama <usuario>.github.io, así que el sitio se sirve en la
// raíz del dominio y no hace falta `base`.
// https://astro.build/config
export default defineConfig({
  site: 'https://mozarella-dot.github.io',
  output: 'static',
  vite: {
    plugins: [tailwindcss()],
  },
});
