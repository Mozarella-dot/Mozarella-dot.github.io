import { getCollection } from 'astro:content';

/**
 * Fichas publicadas, ordenadas de forma estable.
 *
 * Es la única fuente de verdad del filtro y del orden: el listado, la home y
 * las rutas de detalle la usan. `order` empata por defecto en 100, así que el
 * desempate por `id` evita que el orden dependa del loader y cambie entre
 * builds.
 */
export async function proyectosPublicados() {
  const publicados = await getCollection(
    'proyectos',
    ({ data }) => data.status === 'publicado'
  );

  return publicados.sort(
    (a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id)
  );
}
