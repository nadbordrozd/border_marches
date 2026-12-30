// The dev server of the browser checks (bead border_marches-bzc.321.2): Vite
// on a free port, without hot reload, so that a file saved while a check runs
// does not reload its page. The dev server and not a build: the checks build
// their saves in the page from the game's own modules (import("/src/...")).
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export async function startServer() {
  const vite = await createServer({
    root: ROOT,
    logLevel: "error",
    clearScreen: false,
    // A file that is not there is a 404, not the game's page.
    appType: "mpa",
    server: {
      host: "127.0.0.1",
      port: 0,
      strictPort: false,
      hmr: false,
      watch: null,
    },
  });
  await vite.listen();
  const { port } = vite.httpServer.address();
  return { url: `http://127.0.0.1:${port}/`, close: () => vite.close() };
}
