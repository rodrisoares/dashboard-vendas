import { Router } from "express";
import * as vendaController from "../controllers/vendaController.js";
import { validar, validarId } from "../middlewares/validate.js";
import { exigirApiKey } from "../middlewares/apiKey.js";
import { cacheLeitura } from "../middlewares/cache.js";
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
// São agregações estáveis: recebem Cache-Control curto (ETag do Express habilita 304).
router.get(
  "/resumo",
  cacheLeitura(),
  validar(resumoQuerySchema, "query"),
  vendaController.resumo
);
router.get(
  "/comparativo",
  cacheLeitura(),
  validar(comparativoQuerySchema, "query"),
  vendaController.comparativo
);
// Anos/meses disponíveis: muda só quando entra ou sai um lançamento, então
// aguenta um cache mais longo que o das agregações.
router.get("/periodos", cacheLeitura(120), vendaController.periodos);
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
