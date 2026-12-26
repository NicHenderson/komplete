"""Servidor local para desarrollo: igual que `python3 -m http.server`, pero sin caché.

Sin esto, el navegador puede mezclar módulos JS nuevos con otros viejos guardados
en caché y la app se queda en «Cargando…» tras un cambio.

Uso:  python3 serve.py          (http://localhost:8080)
      python3 serve.py 9000     (otro puerto)
"""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    root = Path(__file__).resolve().parent
    handler = partial(NoCacheHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", port), handler) as server:
        print(f"Komplete en http://localhost:{port} (Ctrl+C para detener)")
        server.serve_forever()
