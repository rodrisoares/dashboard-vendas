import { execFile } from "node:child_process";
import { createServer } from "node:net";
import { promisify } from "node:util";
import { describe, it, expect } from "vitest";
import mongoose from "mongoose";
import Meta from "../models/Meta.js";
import VendaMensal from "../models/VendaMensal.js";

// Scripts que rodam na importação: só dá para testá-los em outro processo.
// DOTENV_CONFIG_PATH aponta para um arquivo que não existe, para o .env real
// (e o banco dele) nunca entrar aqui.
const rodar = (args, env = {}) =>
  promisify(execFile)(process.execPath, args, {
    timeout: 15_000,
    env: {
      ...process.env,
      DOTENV_CONFIG_PATH: "inexistente.env",
      NODE_ENV: "production",
      CORS_ORIGIN: "https://app.com",
      API_KEY: "chave-de-teste-com-mais-de-16",
      MONGO_URI: `mongodb://${mongoose.connection.host}:${mongoose.connection.port}/${mongoose.connection.name}`,
      ...env,
    },
  });

describe("Subida do servidor", () => {
  it("encerra com erro quando a porta está ocupada", async () => {
    const ocupante = createServer();
    await new Promise((resolve) => ocupante.listen(0, resolve));
    const PORT = String(ocupante.address().port);
    try {
      const erro = await rodar(["src/server.js"], { PORT }).catch((e) => e);
      expect(erro.code).toBe(1);
      expect(erro.stdout).toContain(`A porta ${PORT} já está em uso`);
      expect(erro.stdout).not.toContain("Servidor rodando");
    } finally {
      ocupante.close();
    }
  }, 20_000);

  const lerChave = (env) =>
    rodar(
      [
        "--input-type=module",
        "-e",
        'const { env } = await import("./src/config/env.js"); console.log("chave:", env.API_KEY);',
      ],
      { API_KEY: "", ...env }
    );

  it("aceita API_KEY vazia em desenvolvimento, e a exige em produção", async () => {
    const { stdout } = await lerChave({ NODE_ENV: "development" });
    expect(stdout).toContain("chave: undefined");

    const erro = await lerChave({ NODE_ENV: "production" }).catch((e) => e);
    expect(erro.code).toBe(1);
    expect(erro.stderr).toContain("API_KEY é obrigatória em produção");
  }, 20_000);
});

describe("Seed", () => {
  it("com --clear, não deixa metas de anos que não gera", async () => {
    await Meta.create({ ano: 2005, valor: 10 });
    await VendaMensal.create({ ano: 2005, mes: 1, valorVendido: 10 });

    await rodar(["src/seed.js", "--clear", "--anos=1", "--sem-metas"]);
    expect(await VendaMensal.countDocuments({ ano: 2005 })).toBe(0);
    expect(await Meta.countDocuments({ ano: 2005 })).toBe(1);

    await rodar(["src/seed.js", "--clear", "--anos=1"]);
    expect(await Meta.countDocuments({ ano: 2005 })).toBe(0);
    expect(await Meta.countDocuments()).toBe(13);
  }, 30_000);
});
