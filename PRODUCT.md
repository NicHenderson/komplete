# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Una sola persona: el dueño de la cuenta. Registra lo que juega, normalmente al terminar una sesión, y vuelve a mirar su colección con calma. No hay registro público, perfiles ni comunidad.

## Product Purpose

Reemplaza un Excel de seguimiento de videojuegos. Guarda lo que quiere jugar, lo que está jugando, lo que terminó y lo que abandonó, y asegura que ningún juego terminado se quede sin nota ni reseña.

## Positioning

El juego y cada partida son cosas distintas. Un juego puede terminarse varias veces y cada partida conserva sus propias fechas, sus 3 notas y su reseña, sin mezclarse.

## Operating Context

Se usa en monitor 16:9 y en el teléfono. Los metadatos y portadas vienen de IGDB al agregar un juego y se guardan en la base propia. Entra solo su dueño, con correo y contraseña. Lo que falta por construir está en `PENDIENTE.md`.

## Capabilities and Constraints

- Cinco vistas, cada una con su contador: Quiero jugar, Jugando, Terminados, Abandonados y Por reseñar.
- Nota final = 50% Historia + 35% Gameplay + 15% Gráficos, con 2 decimales como máximo.
- Colores obligatorios de la evaluación: Historia amarillo, Gameplay verde, Gráficos azul. Solo aparecen en los modales; en las tarjetas va únicamente la nota final.
- Terminados: una tarjeta por juego, nota de la última partida terminada, `×N` arriba a la derecha si N > 1, de más reciente a más antiguo.
- Abandonados: marca `Partida N` si es una rejugada.
- HTML, CSS y JavaScript nativos, sin librerías ni paso de build.
- Fuentes de verdad: `SPEC.md`, `arquitectura_juegos.drawio` y `CLAUDE.md`.

## Brand Commitments

- Nombre: Komplete.
- Textos de la interfaz en español, directos y en segunda persona.
- Identidad propia. La interfaz anterior imitaba a la app Slate y se descarta por completo; no se copia ninguna otra app.
- El usuario pidió que toda la app se sienta suave, animada y con *game feel*.

## Evidence on Hand

- Portadas reales servidas por IGDB (`images.igdb.com`).
- La colección real vive en la base del usuario: no hay datos de ejemplo en el proyecto.

## Product Principles

1. La portada es la protagonista; la interfaz la sostiene.
2. El título siempre se lee completo.
3. Cada partida es intocable: nunca se mezclan datos entre partidas.
4. Lo pendiente se nota sin regañar.
5. El movimiento explica qué cambió; nunca hace esperar.

## Accessibility & Inclusion

Navegable con teclado, foco visible, contraste AA y respeto por `prefers-reduced-motion`.
