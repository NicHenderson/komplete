const WIDE = matchMedia("(width >= 900px)");
const BLUR = 18;

// La luz de un juego: su portada desenfocada. Se calcula una sola vez sobre un lienzo pequeño que CSS amplía.
// Con `filter` en CSS el navegador repite el desenfoque en cada fotograma en que algo se mueve encima.
export async function paintLight(canvas, url, { size, alpha = 0.42, saturate = 1.25, brightness = 1 } = {}) {
  const img = new Image();
  img.src = url;
  try { await img.decode(); } catch { return; } // sin portada no hay luz

  const [w, h] = size ?? (WIDE.matches ? [190, 230] : [120, 110]);
  // El desenfoque se sale del recuadro; con tamaño propio, se recorta para llenarlo entero
  const pad = size ? -BLUR : BLUR * 2;
  canvas.width = w + pad * 2;
  canvas.height = h + pad * 2;
  // La transparencia va ya en el dibujo: una opacidad de CSS sería otra capa que componer en cada fotograma.
  // El lienzo no puede ser opaco: con `filter`, Firefox acelerado deja negro lo que queda fuera del desenfoque
  const ctx = canvas.getContext("2d");
  ctx.globalAlpha = alpha;
  const filter = `blur(${BLUR}px) saturate(${saturate}) brightness(${brightness})`;
  if ("filter" in ctx) ctx.filter = filter;
  else canvas.style.filter = filter;

  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const [sw, sh] = [w / scale, h / scale];
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, pad, pad, w, h);
  canvas.classList.add("is-lit");
}
