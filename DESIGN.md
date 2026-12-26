---
name: Komplete
description: Una colección de juegos de noche, con acentos cálidos encendidos.
colors:
  night: "oklch(0.185 0.045 278)"
  slate: "oklch(0.235 0.05 278)"
  slate-raised: "oklch(0.295 0.055 278)"
  slate-line: "oklch(0.37 0.055 278)"
  moon: "oklch(0.965 0.01 285)"
  haze: "oklch(0.775 0.04 283)"
  coral: "oklch(0.71 0.185 12)"
  coral-bright: "oklch(0.77 0.155 14)"
  berry: "oklch(0.43 0.165 2)"
  berry-haze: "oklch(0.9 0.045 5)"
  amber: "oklch(0.82 0.15 72)"
  score-story: "#facc15"
  score-gameplay: "#4ade80"
  score-graphics: "#60a5fa"
typography:
  display:
    fontFamily: "Bagel Fat One, Arial Rounded MT Bold, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 400
    lineHeight: 1
  display-mobile:
    fontFamily: "Bagel Fat One, Arial Rounded MT Bold, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 400
    lineHeight: 1
  headline:
    fontFamily: "Bagel Fat One, Arial Rounded MT Bold, system-ui, sans-serif"
    fontSize: "2.375rem"
    fontWeight: 400
    lineHeight: 1.1
  headline-mobile:
    fontFamily: "Bagel Fat One, Arial Rounded MT Bold, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 400
    lineHeight: 1.1
  feature-title:
    fontFamily: "Bagel Fat One, Arial Rounded MT Bold, system-ui, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 400
    lineHeight: 1.1
  feature-title-mobile:
    fontFamily: "Bagel Fat One, Arial Rounded MT Bold, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.1
  score:
    fontFamily: "Bagel Fat One, Arial Rounded MT Bold, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 400
    lineHeight: 1
  brand:
    fontFamily: "Bagel Fat One, Arial Rounded MT Bold, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.15
  times:
    fontFamily: "Bagel Fat One, Arial Rounded MT Bold, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1
  review:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  review-mobile:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
  input:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  title:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  small:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.35
  tab:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 500
    lineHeight: 1
rounded:
  notch: "14px"
  control: "14px"
  cover: "20px"
  panel: "28px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.coral}"
    textColor: "{colors.night}"
    rounded: "{rounded.control}"
    height: "46px"
  button-quiet:
    backgroundColor: "{colors.slate-raised}"
    textColor: "{colors.moon}"
    rounded: "{rounded.control}"
    height: "46px"
  input-search:
    backgroundColor: "{colors.slate}"
    textColor: "{colors.moon}"
    rounded: "{rounded.control}"
    height: "46px"
  nav-item-active:
    backgroundColor: "{colors.coral}"
    textColor: "{colors.night}"
    rounded: "{rounded.control}"
  feature-panel:
    backgroundColor: "{colors.berry}"
    textColor: "{colors.moon}"
    rounded: "{rounded.panel}"
---

# Design System: Komplete

## Overview

**Creative North Star: "La muesca"**

Es de noche, la sesión terminó y solo queda encendida la pantalla. El fondo es índigo pizarra, plano y profundo; encima, las portadas ponen casi todo el color. Lo cálido se reserva para lo que importa: coral para actuar y saber dónde estás, ámbar para lo que ganaste.

La forma propia del sistema es la muesca: una portada de esquinas generosas a la que le falta un bocado, y en ese hueco vive el dato de esa vista. No es una etiqueta pegada encima del arte, es espacio que la portada cede.

Se diseña primero para el teléfono y se expande a 16:9. La referencia de Figma aportó solo temperatura (índigo profundo, magenta, coral, ámbar), radios amplios y jerarquía clara; su distribución, sus ilustraciones y sus formas inclinadas no se usan.

**Key Characteristics:**
- Fondos planos; la profundidad sale del tono. Lo que está encendido proyecta luz de su propio color.
- Un solo campo de color grande por pantalla.
- Tres tipografías con papeles fijos: carácter, interfaz y voz propia.
- Movimiento corto, que se puede interrumpir.

## Colors

Índigo pizarra frío abajo, tres cálidos con trabajos distintos arriba.

### Primary
- **Coral** (`coral`): la acción principal y la selección actual. El texto encima siempre va en `night`, nunca en blanco.
- **Berry** (`berry`): el campo grande de la pantalla, uno solo por vista.

### Secondary
- **Ámbar** (`amber`): la nota final y lo que pide atención en Por reseñar. Nunca decora.

### Neutral
- **Night** (`night`): fondo de página. **Slate** (`slate`): panel de navegación y campos. **Slate raised** (`slate-raised`): controles y superficies flotantes. **Slate line** (`slate-line`): bordes.
- **Moon** (`moon`): texto. **Haze** (`haze`): texto secundario.

### Named Rules
**La regla de los tres colores reservados.** Amarillo, verde y azul pertenecen a Historia, Gameplay y Gráficos. No se usan para estados, gráficos, etiquetas ni decoración.

**La regla del trabajo.** Si un cálido no señala una acción, la posición actual o un logro, sobra.

## Typography

Tres familias, cada una con un trabajo que las otras no hacen. Se sirven desde `fonts/`.

- **Carácter: Bagel Fat One** (`--font-display`). Gorda, blanda y con pequeños cortes en las letras que repiten la muesca de las portadas. Títulos de vista, título del panel destacado, marca, notas y `×N`. Tiene un solo peso: la jerarquía sale del tamaño.
- **Interfaz: Hanken Grotesk** (`--font-ui`). Tranquila y legible en pequeño. Navegación, botones, filtros, campos, fechas y títulos de las tarjetas.
- **Voz: Literata** (`--font-voice`). Solo para lo que escribió el usuario: sus reseñas, al leerlas y al redactarlas. La serif las separa de lo que dice la interfaz.

### Hierarchy
- **Display** (2.75rem; 1.875rem en móvil): la nota del panel destacado.
- **Headline** (2.375rem; 1.75rem en móvil, y baja con el ancho en teléfonos de menos de 390px): título de la vista.
- **Feature title** (2.125rem; 1.5rem en móvil): título del panel destacado.
- **Score** (1.375rem): la nota en la muesca de cada tarjeta. **Times** (1.125rem): `×N`.
- **Review** (1rem; 0.875rem en móvil, máximo 65ch): reseñas.
- **Title** (600, 0.9375rem): título del juego en la tarjeta, siempre completo.
- **Body** (400, 0.9375rem): mensajes y controles.
- **Label** (400, 0.8125rem): fechas, contadores, ayudas. Nunca menos de 0.6875rem (0.625rem solo en la barra inferior por debajo de 360px).

### Named Rules
**La regla de las tres voces.** Bagel nunca baja de 1rem ni escribe frases largas, botones o datos que se comparan en columna. Literata nunca aparece en la interfaz. No entra una cuarta familia.

## Layout

- Mobile-first. Hasta 899px: barra inferior con las 5 vistas y grilla de 2 columnas. Desde 900px: panel lateral de 248px y grilla que llena el ancho.
- Las portadas miden 160px o más de ancho.
- Márgenes de página: 16px en móvil, 40px en escritorio. Entre tarjetas: 16px y 24px.

## Elevation & Depth

Las capas se separan por tono: `night`, `slate`, `slate-raised`. Solo lo que flota de verdad (filtros, menú, avisos) lleva sombra oscura: `0 16px 40px oklch(0.1 0.04 278 / 0.5)`.

### Glow
**La regla de lo encendido.** Solo brilla lo que ya tiene un color cálido y un trabajo, y brilla con ese mismo color, hacia abajo. Sale de la referencia de Figma (`0 10px 30px` al 40%).
- **Coral** (`0 10px 30px / 0.42`): botón principal, vista actual, y más tenue en la búsqueda enfocada.
- **Berry** (`0 16px 48px / 0.5`): panel destacado.
- **Ámbar** (`0 4px 16px / 0.45`): contador de Por reseñar y nota del panel destacado.
- **Tarjeta señalada:** su luz es su propia portada desenfocada, por detrás de las vecinas.

Superficies `slate`, controles secundarios, chips y textos no brillan: si todo brilla, nada está encendido.

## Shapes

Radios generosos y proporcionales: 28px en paneles, 20px en portadas, 14px en controles. La muesca usa el mismo radio de 14px en su esquina interior y en sus dos curvas cóncavas. Las esquinas rectas no existen.

## Components

### Portada con muesca (firma)
- **Abajo a la izquierda:** el dato de la vista. En Terminados, la nota final en ámbar, alineada con el título.
- **Arriba a la derecha:** `×N` si el juego se terminó más de una vez. La silueta delata las rejugadas al recorrer la grilla.
- La muesca es un recorte real de la portada (`clip-path: shape()`), con el ancho calculado por el número de cifras. Lo que haya detrás, incluida la luz, se ve a través.
- Con el puntero encima crece la tarjeta completa, portada y texto (`scale(1.05)`; `1.015` en el panel destacado). La imagen nunca se mueve dentro de su marco.
- Sin portada: superficie `slate-raised` con el título del juego.

### Buttons
Alto de 46px, radio 14px. Al pulsar, `scale(0.97)` en 140ms. Foco: anillo `moon` de 2px separado 2px.

### Menú de opción única
Reemplaza al `<select>` nativo en toda la app (`js/ui/dropdown.js`). El botón muestra el icono en coral y el nombre de la opción elegida, con una flecha que gira al abrir. El menú se abre junto al botón en escritorio y como hoja desde abajo en móvil; la opción elegida lleva la pieza coral con una marca. Teclado: flechas, Inicio/Fin, primera letra, Intro y Escape. **No se usan controles con el aspecto del navegador.**

### Marca
`icon.svg`: una carta inclinada con la K calada; le falta la esquina y el punto ámbar es la pieza que la completa. Lo diseñó el usuario y está redibujado en curvas, sin degradados ni contornos. `#mark` es la carta sin color propio: coral en el menú, `moon` sobre `berry` y `slate-line` en el dorso de las cartas. El punto siempre es ámbar.

### Navigation
La posición actual es una pieza coral que se desliza entre vistas. Por reseñar muestra su contador en ámbar cuando hay pendientes.

### Contador de Terminados
El número del menú y del título cuenta partidas: un juego `×3` suma 3. La línea de resultados (`4 de 26 juegos`) sigue contando juegos, que es lo que se ve en la lista.

### Fechas en Terminados
Cada tarjeta, también la destacada, dice cuándo empezó y acabó su última partida terminada: `20 oct – 28 nov 2026`. El mes y el año solo se repiten si cambian; si empezó y acabó el mismo día, va una sola fecha.

### Panel destacado
Primer juego de la lista, salvo mientras se busca por nombre o si un filtro deja uno solo.
- **Dice por qué va en grande,** encima del título, con el icono del orden elegido: `El último que terminaste`, `El primero que terminaste`, `Tu mejor nota`, `Tu peor nota` o `El primero de la A a la Z`. Con filtros añade entre cuáles: `Tu mejor nota, entre los de aventura y 2023`.

Campo `berry`, portada con la nota grande en su muesca, fechas y reseña recortada. Ocupa 3 columnas en escritorio y el ancho completo en móvil.

### Inicio de sesión: la primera carta
La carta `berry` de la baraja, en grande, con dos cartas más en abanico detrás. Es el único campo de color de la pantalla.
- **La muesca es la acción:** a la carta le falta el bocado de abajo a la izquierda y ahí vive `Entrar`, en coral, igual que el dato en una portada.
- Título `¿Seguimos jugando?`, correo y contraseña con su ojo para mostrarla. Campos en pozos `berry` oscuros con anillo `moon` al enfocar.
- **Error:** texto bajo la contraseña y la baraja niega con la cabeza (340ms). El hueco del mensaje está reservado: nada salta.
- **Entrar:** mientras espera, `Entrando…` y la flecha empuja. Al entrar, el abanico se recoge y **la carta vuela al menú**: a la marca en escritorio, al icono de la vista actual en móvil (700ms, como cualquier portada que cambia de sitio).
- En el teléfono las cartas de atrás apenas asoman; apaisado, los dos campos van uno al lado del otro.
- **Arranque:** la marca con su punto latiendo, solo si la carga pasa de medio segundo. Si algo falla, explica qué hacer.

### Quiero jugar: la cartelera
Portadas grandes y a todo color para elegir la siguiente, de la agregada más recientemente a la más antigua. Desde 222px de ancho en escritorio, dos columnas en móvil. Sin campo `berry` ni panel destacado: aquí mandan las portadas.
- **Muesca:** `17 h`, lo que dura la historia principal, en `moon`. Es lo que ayuda a decidir. Sin duración no hay muesca.
- Debajo, título completo y estudio con año. Una rejugada lleva la etiqueta `Partida 2`.
- **`Empezar`** en cada tarjeta, secundario en reposo y coral al señalarla: tantos botones corales a la vez competirían entre sí. Los de una misma fila quedan alineados.
- `Empezar` abre el modal de Volver a jugar, directo en la fecha y puesto en hoy. Una rejugada no puede empezar antes de que acabara la partida anterior. Al guardar, la portada viaja a Jugando, las demás ocupan su hueco y hay 7s para `Deshacer`.
- **La ficha** es la misma composición sin carta, encendida, con `17 horas` en el sitio de los días y `Empezar` en coral.

### Jugando: paneles encendidos
Un panel ancho por partida en curso, de la empezada más recientemente a la más antigua. No hay campo `berry`: cada panel se ilumina con la luz de su propia portada, calculada una vez en un lienzo.
- **Muesca:** `Día 23`, en `moon`. El día en que se empieza es el día 1. El ámbar sigue reservado para notas.
- Si es una rejugada, etiqueta `Partida 2`, igual que `Última partida` en la baraja.
- **`Desde el 22 dic 2026`** es un botón, con un lápiz coral, aquí y en la ficha: abre el calendario y elegir un día ya lo guarda (`js/ui/since.js`). El `Día N` cambia rodando, el panel se coloca en su nuevo sitio de la lista y hay 7s para `Deshacer`. El pie del calendario explica el límite: cuándo acabó la partida anterior o cuántos días estuvo en pausa.
- **Acciones a la vista:** `Terminar` (coral) y `Abandonar` (secundaria). El resto del panel abre la ficha, solo con la partida en curso.
- Dos columnas desde 960px de contenido. Con un número impar, la más reciente ocupa todo el ancho y nunca queda un hueco.
- **Abandonar** abre una hoja (junto al botón en escritorio, desde abajo en móvil) con el día y un motivo opcional en Literata. Cerrarla descarta lo escrito.
- **Terminar** abre la carta para evaluarla. La partida solo se termina al pulsar `Guardar`, con o sin evaluación; si se cierra la carta, sigue en Jugando.
- **Terminar y abandonar**, una vez hechos, ofrecen `Deshacer` durante 7s. Deshacer conserva lo evaluado como borrador.

### Abandonados: la luz apagada
Los mismos paneles de Jugando, pero sin luz: fondo `slate` plano y la portada casi sin color. Al señalar el panel o llegar con el teclado, la portada recupera su color (260ms). De la abandonada más recientemente a la más antigua.
- **Una partida por panel**, no un juego: si se dejó dos veces, aparece dos veces, y entonces todas llevan su etiqueta, también `Partida 1`.
- **Muesca:** `20 días`, lo que duró la partida, contando el primero y el último.
- **`Abandonado el 20 feb 2026`** bajo el título: la frase en `haze` y la fecha en Bagel y `moon`. No se muestra la fecha de inicio: está en la ficha.
- Si es una rejugada, etiqueta `Partida 2` en `moon`: es lo más claro del panel. Debajo de la fecha, `Ya lo habías terminado una vez` si corresponde, o `Más adelante sí lo terminaste`.
- **El motivo** en Literata, hasta cuatro líneas; completo en la ficha. Sin motivo no se muestra nada.
- **Acción:** `Volver a jugar`, secundaria: aquí nada está encendido. Abre el modal de abajo. Si el juego ya tiene una partida activa, no hay botón, sino un aviso con un punto que dice dónde está: `Partida 2 en Jugando` (punto coral) o `Partida 2 en Quiero jugar` (punto `haze`). Entonces la abandonada lleva también su etiqueta, aunque sea la `Partida 1`.
- **`Abandonado el 9 abr 2025`** es un botón con lápiz, aquí y en la ficha, igual que `Desde el…` en Jugando: corrige el día en que se dejó y cambia los días que duró. El pie del calendario dice cuándo empezó o, si hay otra partida después, cuándo empezó esa.
- **El motivo** también es un botón con lápiz (`js/ui/reason.js`): abre una hoja con el texto entero para corregirlo o borrarlo. Sin motivo dice `Anotar por qué`. Se guarda con `Guardar` o Ctrl+Intro, y hay 7s para `Deshacer`.
- No tiene `Agregar juego`: a esta vista solo se llega abandonando.
- **Cada tarjeta abre solo su partida**, sin baraja, aunque el juego se haya abandonado varias veces: para ver otra se pulsa su tarjeta.

### Por reseñar: la carta a medio rellenar
Una tarjeta por partida terminada a la que le falta la nota, la reseña o las dos (`js/views/pending.js`). Lo que falta se ve como un hueco, con la forma de lo que irá ahí.
- **Notas:** los tres anillos en pequeño (`js/ui/dial.js`, los mismos de la ficha). Sin nota, el aro va a trazos en su color. **Reseña:** su principio en Literata, o tres renglones a trazos.
- En ámbar, lo que falta: `Faltan las notas y la reseña`. El botón dice qué hacer: `Evaluar`, `Poner notas` o `Escribir reseña`.
- **Toda la tarjeta abre la evaluación,** no la ficha. Al señalarla se encienden los huecos y el botón pasa a coral.
- **Al guardar una parte,** la tarjeta se queda y sus anillos se llenan. **Al completarla,** la portada salta a Terminados, las demás ocupan el hueco y hay 7s para `Deshacer`.
- Sin nada pendiente: `Estás al día`.

### Ficha de un juego en curso: sin carta
Desde Jugando se ve solo la partida en curso. Todavía no hay nada que leer, así que no hay carta. Todo al centro: portada inclinada, `Día 7` en `moon`, título, `Desde el 18 dic 2026` (se puede corregir), los datos del juego, y dos filas de botones: `Terminar` (coral) y `Abandonar`; debajo, más discretos y sin fondo, `Ver tráiler` y `Eliminar`.
- La luz de la portada llena la pantalla y se apaga hacia los lados.
- **Al terminarla estrena su carta** sin salir de la ficha: la portada se desliza a un lado y la carta releva a la de evaluar en el mismo sitio. **Al abandonarla se apaga** (ver abajo). `Deshacer` la deja como estaba.
- Con teléfono apaisado, la portada va a la izquierda.
- **Una rejugada en curso** se ve igual, sin baraja, con la etiqueta `Partida 4`. Sus partidas anteriores se leen en Terminados y Abandonados.

### Ficha de un juego abandonado: la luz apagada
La misma composición al centro para toda partida abandonada que se abre desde Abandonados, y al abandonar la única partida de un juego. Lleva la etiqueta `Partida N` en los mismos casos que en la lista. Lo demás: portada casi sin color y luz gris; `8 días` en vez de `Día 7`, las fechas y **el motivo** en Literata, tanto más grande cuanto más corto. Sin motivo, en su sitio dice `Anotar por qué`. El motivo se lee entero: si es largo, la ficha se desplaza.
- **Acercarse a `Volver a jugar` la enciende:** portada y fondo recuperan el color (con puntero, foco o al pulsar). En el teléfono no hay «acercarse».
- `Volver a jugar` va en coral; si el juego ya tiene una partida activa, en su lugar va el mismo aviso que en la lista.
- La portada sale de la lista a color y se apaga mientras viaja.

### Agregar juego: la baraja selectora
Pantalla completa (`js/ui/add.js` y `js/ui/reel.js`). Arriba, el buscador; en medio, los resultados en abanico; debajo, el título y los datos de la carta del frente, `Es este` en coral y `No está, lo escribo a mano`. La luz del fondo es la portada del frente.
- **La carta es el dedo:** se arrastra 1:1 y se inclina con la velocidad. Al soltar sigue con el impulso que traía: un gesto corto pasa una y uno fuerte, varias. Se puede agarrar en pleno vuelo. Con cinco cartas o más da la vuelta; con menos, los extremos ceden y regresan.
- También con la rueda horizontal, las flechas, Inicio o tocando una carta de atrás. Tocar la del frente o pulsar Intro la elige.
- **El texto va con la carta:** se apaga a medio camino, que es cuando cambia de juego.
- **Buscar:** al escribir, las cartas se recogen boca abajo y se barajan hasta que llega la respuesta; entonces se reparten en abanico, con las portadas de delante ya cargadas. No hay ruedas de carga. `Buscando…` solo aparece si tarda más de 350ms. Sin resultados o con un error, el mazo se queda quieto y lo explica.
- **Elegir:** la carta viaja a su sitio, las demás salen y aparece lo que falta según la vista. Quiero jugar no pide nada. Jugando pide el día de inicio, con su `Día N`. Terminados pide las dos fechas, vacías, con `Agregar y evaluar` y `Solo agregar`.
- **A mano:** la carta se va rellenando mientras se escribe.
- **Si ya lo tienes,** la carta lleva `Ya lo tienes` y debajo dice qué partida sería. Si tiene una partida activa que lo impide, `Es este` se apaga y se explica por qué.
- **Al agregar,** la portada salta al icono de la vista, arriba, y suma en `N agregados`. El modal no se cierra: el buscador queda vacío y con el foco para el siguiente. Hay 6s para `Deshacer`.
- **Movimiento:** todo sale de muelles que se pueden interrumpir, solo con `transform` y `opacity`. Con movimiento reducido, las cartas aparecen en su sitio.

### Volver a jugar
Un solo modal (`js/ui/again.js`) con la portada asomada por el borde: al centro en escritorio, hoja desde abajo en móvil.
- **Dos caminos**, como dos cartas con el día en enorme: **Retomar** (`Día 21`, encendida con la luz del juego) y **Empezar de cero** (`Día 1`, lisa). Cada una dice qué pasa con la partida abandonada y, si hay motivo, que se borra.
- **Retomar** sigue la misma partida: conserva su fecha de inicio, sale de Abandonados y pierde el motivo. Solo existe en la **última partida** del juego; en las anteriores se abre directamente la fecha.
- **Empezar de cero** hace crecer su carta hasta ocupar el modal (420ms) y dentro aparece el calendario, en hoy. El `Día N` cambia con la fecha elegida. `Atrás` la encoge en su sitio. La fecha va desde que acabó la partida anterior hasta hoy.
- **Desde Terminados**, `Rejugar` abre solo la fecha: un juego terminado no se retoma.
- **La pausa no cuenta como días jugados:** abandonada en el día 20 y retomada meses después, va por el 21. En Jugando dice `Desde el 1 feb 2026, con una pausa`.
- **Al elegir se cierra todo**, también la ficha si se abrió desde ella, y la portada viaja a todo color hasta Jugando. Al retomar, su panel se apaga y los demás ocupan el hueco mientras vuela. Siempre hay 7s para `Deshacer`, que devuelve también el motivo.
- Pulsar fuera, Escape o «atrás» no guarda nada.

### Eliminar
Hoja anclada al botón `Eliminar` de la ficha (`js/ui/remove.js`), igual que la de Abandonar; en móvil sube desde abajo.
- **Dice qué se pierde:** la nota, la reseña o el motivo, que no se pueden volver a pedir a IGDB.
- **Con una sola partida:** `Eliminar` y `Cancelar`. **Con varias**, dos opciones: `Solo la Partida N`, la que se está viendo, y `El juego entero`, con el recuento de todas sus partidas, porque la ficha solo enseña las de su vista. Avisa si otra partida cambia de número.
- El foco empieza en `Cancelar`.
- **La portada se suelta y cae** fuera de la pantalla (620ms), la ficha se cierra y las demás ocupan el hueco. Si quedan más partidas en la baraja, cae solo la carta (380ms) y la ficha sigue abierta. Es lo único que acelera al salir: pesa.
- Hay 10s para `Deshacer`. Si falla, `Reintentar`.

### Ficha: la baraja
Ocupa la pantalla completa, por encima de la vista. A un lado la portada, apenas inclinada, con título y datos; al otro, **una carta por partida**.
- **Acciones a la vista**, bajo el título en escritorio y al pie en móvil: `Rejugar` (coral, si no hay partida activa), `Ver tráiler` y `Eliminar` (secundarias). No hay menú de tres puntos.
- **Salir:** en escritorio, pulsando fuera o con Escape, sin botón de volver. En móvil la ficha ocupa toda la pantalla, así que conserva una flecha arriba.
- **Al frente**, la partida que se lee: campo `berry`, nota grande, tres anillos en los colores reservados y la reseña, que se desplaza dentro de la carta. Si la partida sigue activa, la carta es `slate-line` y no brilla.
- **Partida abandonada:** lo que duró en enorme (`6 días`, `moon`), el motivo al pie y de fondo la luz del juego sin color. El número baja de tamaño según sus cifras y nunca se corta.
- **Detrás**, como máximo tres: dos dejan ver su nota y la tercera es solo un borde que dice "hay más". El resto espera oculto en el fondo. La baraja mide lo mismo con 3 partidas que con 100.
- **Encima**, el contador `Partida 10/10`. No hay botones numerados. El número cambia ya durante el arrastre, en cuanto soltar pasaría de carta. Con una sola partida dice `Partida 1`.
- Cada carta de atrás lleva escrito, muy pequeño y en `haze`, qué partida es: `Partida 9` si hay sitio, solo `9` si apenas asoma. Se borra al llegar al frente.
- **La última partida** (la de número más alto, terminada o no) lleva siempre una etiqueta `moon` con texto `night`: `Última partida` al frente y `Última` junto a su número cuando está detrás, de lado si la carta apenas asoma. Con una sola partida no hace falta.
- El abanico se calcula con el sitio libre a la derecha de la carta. Donde no cabe la nota completa de atrás, no se muestra cortada: se oculta.
- **Ayuda para deslizar:** junto al contador, siempre, una flecha doble en coral y `Arrastra la carta` (`Desliza la carta` en pantallas táctiles). Además, al abrir la ficha un dedo aparta la carta 84px, deja ver la siguiente y la suelta (1,9s, una vez). Se repite en cada ficha hasta que se desliza una carta por primera vez, y tocar la baraja lo corta. Con una sola partida no hay ayuda; con movimiento reducido o teclado, solo el texto.
- **Se recorre deslizando**, igual con dedo, ratón o trackpad: hacia la izquierda pasa a la partida más antigua, hacia la derecha vuelve. Solo se agarra la carta del frente; las de atrás se tocan para traerlas. La carta sigue el puntero 1:1, la que viene ya se lee debajo, y al soltar pasa (más de 90px o un gesto rápido) o regresa. También con las flechas o tocando una carta de atrás. Es circular.
- **Cada vista enseña solo sus partidas:** desde Terminados, las terminadas; desde Abandonados, solo la partida pulsada (ahí no hay baraja). Nunca se mezclan. La baraja, el contador y la etiqueta `Última partida` cuentan solo esas, y cada carta conserva su número. `Rejugar` se oculta mientras haya una partida activa. Desde Jugando, solo la que está en curso, y si se termina o abandona ahí mismo se sigue viendo esa. **La baraja es solo de Terminados.**
- Con una sola partida no hay abanico y la composición se centra.
- La luz del fondo es la propia portada desenfocada, como en las tarjetas.
- **Fluidez:** lo que se mueve no lleva `box-shadow`, `text-shadow` ni `filter`, porque girarlos obliga a desenfocar en cada fotograma. Sombra y halo son imágenes (`img/`), la luz de la nota es un degradado y la del fondo se calcula una vez en un lienzo. Mientras una carta se mueve, la portada deja de flotar; con la ficha abierta, la lista de debajo no se pinta.

### Campo de fecha
Botón con icono de calendario y la fecha (`Hoy, 24 dic`). Abre un calendario propio (`js/ui/day.js`): junto al campo en escritorio, hoja desde abajo en móvil. La semana empieza en lunes, el día elegido es una pieza coral y tocar el mes permite saltar a otro mes, y otra vez, a otro año (de doce en doce). Sin fecha dice `Elegir día`. Los días anteriores al inicio de la partida y los futuros se ven apagados y no se pueden elegir; al pie se explica el límite (`Empezaste el 25 oct 2026`) y hay un atajo a `Hoy`. Teclado: flechas, Inicio/Fin, Re Pág/Av Pág para el mes y con Mayús para el año.

### Cerrar un modal
En todos los modales, pulsar fuera cierra y no guarda nada; Escape y «atrás» hacen lo mismo. El clic tiene que empezar y terminar fuera: seleccionar texto o arrastrar una carta y soltar fuera no cierra. Ese clic nunca activa lo que hay debajo. La ficha ocupa toda la pantalla en móvil, así que ahí se cierra con su botón o el gesto del teléfono. Código común en `js/ui/outside.js`.

### Evaluar: la carta en blanco
La carta `berry` de la baraja, para rellenarla: lo que se escribe aquí es lo que después se ve en la ficha. Portada inclinada y título a un lado; en móvil la carta sube desde abajo y tapa el borde de la portada. Detrás, la vista casi a oscuras (`night` pleno si se abre desde la ficha).
- **Aros:** los tres anillos reservados con un tirador `moon`. Se giran, se toca un punto del aro o se escribe el número del centro (coma o punto). Tienen tope en 0.1 y en 10: pasarse no vuelve a empezar. Al cruzar un entero el número da un golpecito.
- **Nota final** en ámbar solo con las tres notas; sin ninguna dice `Sin nota`, y con una o dos, cuántas faltan. Al poner la tercera, aparece con un rebote corto.
- **Teclado:** flechas ±0.1, Re Pág y Av Pág ±1, Intro pasa a la siguiente nota y luego a la reseña, Ctrl+Intro guarda, Escape cierra.
- **Guardar** en `moon` con texto `night`: sobre `berry` el coral se confunde con el fondo. Vale para toda acción principal dentro de una carta `berry`. Con una o dos notas no guarda: los aros vacíos se sacuden y se explica por qué.
- **Notas y reseña son opcionales:** se puede guardar la carta vacía. El juego queda en Terminados y en Por reseñar, y el aviso lo dice.
- **Cancelar** cierra sin guardar, igual que pulsar fuera.
- El día se elige con el campo de fecha, igual que en Abandonar. Al editar una partida ya terminada hay dos, `Empezado` y `Terminado`: una sobre otra con la nota al lado; en el teléfono, en una fila con la nota debajo. Cada una limita a la otra.

### Motion
- **Evaluar:** la portada viaja del panel a la carta (460ms) y, al guardar, salta desde ahí al icono de Terminados. Si se cancela, vuelve a su panel (300ms). Los aros siguen al dedo sin retraso; solo se deslizan (260ms) al tocar un punto lejano.
- **Abrir la ficha:** la portada viaja desde su tarjeta (460ms) y las cartas se abren desde el mazo (440ms, con un rebote corto). Al cerrar vuelve a la tarjeta en 300ms. Los anillos se llenan cuando su carta llega al frente.
- **Una partida que cambia de vista:** su portada se alza hacia ti, se va haciendo pequeña y viaja en arco hasta el icono de Terminados, Abandonados o Jugando (700ms). El icono rebota al recibirla, suelta una onda coral (480ms) y en ese momento sube su contador. El panel se apaga (170ms) y los demás ocupan el hueco.
- Curva general: `cubic-bezier(0.23, 1, 0.32, 1)`, también al reordenar, para que la respuesta se note desde el primer instante. Hojas: `cubic-bezier(0.32, 0.72, 0, 1)`.
- Pulsar 140ms, filtros 180ms, navegación 240ms, reordenar 280ms, hoja móvil 320ms. Escribir en la búsqueda filtra sin animación. La salida es más corta que la entrada.
- **En reposo** solo se mueven tres cosas: la portada del panel destacado flota mientras su halo respira (3.6s), el contador de Por reseñar emite una onda cada 4.5s si hay pendientes, y el punto de la marca late cada 7s. Una vista nueva no agrega más de una: en la ficha flota la portada y en Jugando flotan las de los paneles, a destiempo y solo las que están en pantalla: si flotan todas, al desplazarse algunas tardan en pintarse.
- Lo que se inicia con el teclado no se anima. Con movimiento reducido quedan solo fundidos y el glow, quietos.

## Do's and Don'ts

### Do:
- **Do** dejar que la portada ponga el color y la interfaz el orden.
- **Do** mostrar el título completo, aunque ocupe tres líneas.
- **Do** usar un solo campo `berry` por pantalla.
- **Do** diseñar cada pantalla a 390px y comprobarla después a 1440px.

### Don't:
- **Don't** poner degradados morados en tarjetas, botones ni fondos.
- **Don't** usar Inter, Rubik, Poppins ni otra sans geométrica por defecto, ni sumar una cuarta familia.
- **Don't** poner glow a superficies neutras, a texto común ni de un color distinto al de la pieza.
- **Don't** animar en bucle nada que haya que leer.
- **Don't** usar vidrio esmerilado ni desenfoque como decoración.
- **Don't** poner rótulos pequeños encima de los títulos.
- **Don't** usar emojis como iconos.
- **Don't** traer nada de la interfaz anterior: tickets, polaroids, letra manuscrita, texturas o cinta adhesiva.
- **Don't** copiar la distribución ni las formas inclinadas de la referencia de Figma.
