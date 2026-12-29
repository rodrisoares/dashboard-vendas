import { Router } from "express";
import * as metaController from "../controllers/metaController.js";
import { validar, validarId } from "../middlewares/validate.js";
import { exigirApiKey } from "../middlewares/apiKey.js";
import { escritaLimiter, loteLimiter } from "../config/rateLimit.js";
import {
  metaCreateSchema,
  metaUpdateSchema,
  metasLoteSchema,
  listarMetasQuerySchema,
} from "../schemas/metaSchema.js";

const router = Router();

router.get("/", validar(listarMetasQuerySchema, "query"), metaController.listar);
router.post(
  "/",
  exigirApiKey,
  escritaLimiter,
  validar(metaCreateSchema),
  metaController.criar
);
// /lote precisa vir antes de /:id, senão "lote" seria lido como um id.
// Usa o limitador de lote (balde próprio): uma requisição aqui vale por até
// 12 escritas, mas não deve consumir a cota das alterações unitárias.
router.put(
  "/lote",
  exigirApiKey,
  loteLimiter,
  validar(metasLoteSchema),
  metaController.salvarLote
);
router.get("/:id", validarId, metaController.buscarPorId);
router.put(
  "/:id",
  exigirApiKey,
  escritaLimiter,
  validarId,
  validar(metaUpdateSchema),
  metaController.atualizar
);
router.delete(
  "/:id",
  exigirApiKey,
  escritaLimiter,
  validarId,
  metaController.remover
);

export default router;
