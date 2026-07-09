import express from "express" 
import type { Request, Response, NextFunction } from "express";
import { randomBytes } from "crypto";

// ------------------------------------------------------------
// Configuración
// ------------------------------------------------------------
const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
const BASE_URL = process.env.BASE_URL ?? `http://localhost:${PORT}`;
const CODE_LENGTH = 6;

app.use(express.json());

// ------------------------------------------------------------
// "Base de datos" en memoria
// Cambiar por Redis / Postgres / Mongo en producción
// ------------------------------------------------------------
interface LinkRecord {
  code: string;
  originalUrl: string;
  createdAt: Date;
  clicks: number;
}

const links = new Map<string, LinkRecord>();

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------
function generateCode(length = CODE_LENGTH): string {
  // Base62 aleatorio a partir de bytes aleatorios
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

// ------------------------------------------------------------
// Rutas
// ------------------------------------------------------------

// Crear un link corto
app.post("/api/shorten", (req: Request, res: Response) => {
  const { url, customCode } = req.body ?? {};

  if (typeof url !== "string" || !isValidUrl(url)) {
    return res.status(400).json({ error: "URL inválida o faltante" });
  }

  let code = customCode as string | undefined;

  if (code) {
    if (!/^[a-zA-Z0-9_-]{3,30}$/.test(code)) {
      return res.status(400).json({
        error: "El código personalizado solo admite letras, números, - y _",
      });
    }
    if (links.has(code)) {
      return res.status(409).json({ error: "Ese código ya está en uso" });
    }
  } else {
    do {
      code = generateCode();
    } while (links.has(code));
  }

  const record: LinkRecord = {
    code,
    originalUrl: url,
    createdAt: new Date(),
    clicks: 0,
  };

  links.set(code, record);

  return res.status(201).json({
    code,
    shortUrl: `${BASE_URL}/${code}`,
    originalUrl: url,
  });
});

// Obtener info de un link (sin redirigir)
app.get("/api/links/:code", (req: Request, res: Response) => {
  const record = links.get(req.params.code);
  if (!record) {
    return res.status(404).json({ error: "No encontrado" });
  }
  return res.json(record);
});

// Listar todos los links (útil para debug/admin)
app.get("/api/links", (_req: Request, res: Response) => {
  return res.json(Array.from(links.values()));
});

// Eliminar un link
app.delete("/api/links/:code", (req: Request, res: Response) => {
  const deleted = links.delete(req.params.code);
  if (!deleted) {
    return res.status(404).json({ error: "No encontrado" });
  }
  return res.status(204).send();
});

// Redirección: debe ir de última para no chocar con /api/*
app.get("/:code", (req: Request, res: Response) => {
  const record = links.get(req.params.code);
  if (!record) {
    return res.status(404).json({ error: "Link no encontrado" });
  }
  record.clicks += 1;
  return res.redirect(302, record.originalUrl);
});

// Manejo de errores genérico
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Error interno del servidor" });
});

app.listen(PORT, () => {
  console.log(`🔗 Servidor corriendo en ${BASE_URL}`);
});