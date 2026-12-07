import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const proyectos = defineCollection({
  loader: glob({
    base: './src/content/proyectos',
    pattern: '**/[^_]*.{md,mdx}',
  }),
  schema: z.object({
    title: z.string().max(80),
    summary: z.string().max(280),
    // Nada se publica sin cambiar esto a mano: el default es borrador.
    status: z.enum(['borrador', 'publicado']).default('borrador'),
    stack: z.array(z.string()).default([]),
    repo: z.url().optional(),
    demo: z.url().optional(),
    order: z.number().default(100),
  }),
});

export const collections = { proyectos };
