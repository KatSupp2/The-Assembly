import { defineConfig, type Plugin } from "vite";
import type { IncomingMessage } from "node:http";

function vercelApiDev(): Plugin {
  return {
    name: "vercel-api-dev",
    configureServer(server) {
      server.middlewares.use("/api", async (req, res) => {
        const name = (req.url ?? "/").split("?")[0].replace(/^\/+|\/+$/g, "");
        if (!/^[a-z0-9-]+$/i.test(name)) {
          res.statusCode = 404;
          res.end("Not found");
          return;
        }
        try {
          const mod = await server.ssrLoadModule(`/api/${name}.ts`);
          const handler = mod[req.method ?? "GET"];
          if (typeof handler !== "function") {
            res.statusCode = 405;
            res.end("Method not allowed");
            return;
          }
          const body = await readBody(req);
          const request = new Request(`http://localhost/api/${name}`, {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: body.length > 0 ? body.toString("utf8") : undefined,
          });
          const response: Response = await handler(request);
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(await response.text());
        } catch (err) {
          server.config.logger.error(String(err));
          res.statusCode = 500;
          res.end("Internal error");
        }
      });
    },
  };
}

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

export default defineConfig({
  plugins: [vercelApiDev()],
});
