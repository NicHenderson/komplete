import { el, isHttpUrl } from "../lib/dom.js";

const empty = (title) => el("span", { class: "cover__title", "aria-hidden": "true" }, title);

// Una palabra larga también baja el tamaño, para no partirse en dos líneas
export function titleSize(title) {
  const word = Math.max(...title.split(/\s+/).map((w) => w.length));
  return title.length > 24 || word > 13 ? "s" : title.length > 12 || word > 8 ? "m" : "l";
}

export function coverArt(url, title, { sizes, eager = false } = {}) {
  const art = el("span", { class: "cover__art" });
  if (!url || !isHttpUrl(url)) {
    art.append(empty(title));
    return art;
  }
  const large = url.replace("/t_cover_big/", "/t_cover_big_2x/");
  const img = el("img", {
    alt: "", width: 264, height: 352, decoding: "async", class: "is-loading",
    loading: eager ? "eager" : "lazy",
    sizes, srcset: large === url ? null : `${url} 264w, ${large} 528w`,
  });
  const ready = () => {
    img.classList.remove("is-loading");
    // Ya está en caché: la luz de la tarjeta la reutiliza sin otra descarga
    art.parentElement?.style.setProperty("--art", `url("${img.currentSrc}")`);
  };
  img.addEventListener("load", ready, { once: true });
  img.addEventListener("error", () => art.replaceChildren(empty(title)), { once: true });
  img.src = url;
  art.append(img);
  return art;
}
