import { Router } from "express";
import * as vendaController from "../controllers/vendaController.js";
import { validar, validarId } from "../middlewares/validate.js";
import { exigirApiKey } from "../middlewares/apiKey.js";
import { cacheRevalidado } from "../middlewares/cache.js";
import { escritaLimiter, loteLimiter } from "../config/rateLimit.js";
import {
  excluirLoteSchema,
  vendaCreateSchema,
  vendaUpdateSchema,
  listarQuerySchema,
  resumoQuerySchema,
  comparativoQuerySchema,
} from "../schemas/vendaSchema.js";

const router = Router();

router.get("/", validar(listarQuerySchema, "query"), vendaController.listar);
// /resumo e /comparativo precisam vir antes de /:id para não virar id.
// Sempre revalidadas com o servidor; sem mudança, o ETag do Express devolve 304.
router.get(
  "/resumo",
  cacheRevalidado,
  validar(resumoQuerySchema, "query"),
  vendaController.resumo
);
router.get(
  "/comparativo",
  cacheRevalidado,
  validar(comparativoQuerySchema, "query"),
  vendaController.comparativo
);
// Anos/meses disponíveis, que alimentam os seletores de período.
router.get("/periodos", cacheRevalidado, vendaController.periodos);
router.post(
  "/",
  exigirApiKey,
  escritaLimiter,
  validar(vendaCreateSchema),
  vendaController.criar
);
// /lote antes de /:id, senão "lote" seria lido como um id (e barrado por
// validarId). Usa o limitador de lote: uma requisição vale por até 100
// exclusões, mas não deve consumir a cota das alterações unitárias.
router.delete(
  "/lote",
  exigirApiKey,
  loteLimiter,
  validar(excluirLoteSchema),
  vendaController.removerLote
);
router.get("/:id", validarId, vendaController.buscarPorId);
router.put(
  "/:id",
  exigirApiKey,
  escritaLimiter,
  validarId,
  validar(vendaUpdateSchema),
  vendaController.atualizar
);
router.delete(
  "/:id",
  exigirApiKey,
  escritaLimiter,
  validarId,
  vendaController.remover
);

export default router;
