---
/*
  Plantilla de ficha de proyecto. El loader ignora los archivos que empiezan
  con guion bajo, así que este archivo no se publica.

  Para publicar una ficha:
  1. Copiar este archivo a `mi-proyecto.md`.
  2. Completar los campos y cambiar `status` a `publicado`.
  3. Verificar que no haya nombres reales, correos, IDs de servidor ni
     capturas con datos de terceros: `npm run check:identity`.
*/
title: 'Nombre del proyecto'
summary: 'Una o dos frases: qué problema resuelve y para quién. Sin adjetivos.'
status: borrador
stack: ['Python', 'SQLite']
order: 100
---

## Problema

Qué fallaba o qué faltaba, en términos concretos.

## Qué hace

Comportamiento observable. Sin recorrer la implementación línea por línea.

## Cómo se verifica

Comandos para correrlo y qué debería verse. Si no se puede ejecutar desde un
clon limpio en un minuto, no está listo para publicarse.
