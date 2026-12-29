/**
 * Popula o banco com vendas e metas de exemplo (facilita testar o dashboard
 * sem inserir dados à mão).
 *
 * Uso:
 *   node src/seed.js                → 3 anos de vendas + metas
 *   node src/seed.js --clear        → apaga vendas e metas antes de inserir
 *                                     (com --sem-metas, só as vendas)
 *   node src/seed.js --anos=5       → gera 5 anos (padrão: 3)
 *   node src/seed.js --sem-metas    → só as vendas
 *   npm run seed -- --clear --anos=5
 */
import mongoose from "mongoose";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import VendaMensal from "./models/VendaMensal.js";
import Meta from "./models/Meta.js";

const ANOS_PADRAO = 3;
const MAX_ANOS = 20; // acima disso o gráfico e o comparativo perdem sentido

/** Lê --chave=valor dos argumentos (ex.: --anos=5 → "5"). */
const lerOpcao = (chave) => {
  const prefixo = `--${chave}=`;
  const arg = process.argv.find((a) => a.startsWith(prefixo));
  return arg ? arg.slice(prefixo.length) : undefined;
};

/** Quantos anos gerar, validado: inteiro entre 1 e MAX_ANOS. */
const lerQuantidadeAnos = () => {
  const bruto = lerOpcao("anos");
  if (bruto === undefined) return ANOS_PADRAO;

  const numero = Number(bruto);
  if (!Number.isInteger(numero) || numero < 1 || numero > MAX_ANOS) {
    logger.error(`--anos deve ser um inteiro entre 1 e ${MAX_ANOS} (recebido: "${bruto}").`);
    process.exit(1);
  }
  return numero;
};

// Gera 12 meses por ano com valores variados (crescendo levemente por ano)
const gerarVendas = (anos) => {
  const vendas = [];
  anos.forEach((ano, indiceAno) => {
    for (let mes = 1; mes <= 12; mes++) {
      const base = 5000 + indiceAno * 1500; // anos mais recentes vendem mais
      const sazonalidade = Math.round(Math.sin((mes / 12) * Math.PI * 2) * 2000);
      const ruido = Math.round(Math.random() * 1500);
      vendas.push({
        ano,
        mes,
        valorVendido: base + sazonalidade + ruido,
      });
    }
  });
  return vendas;
};

/**
 * Gera as metas a partir das vendas do próprio seed: a meta anual fica ~10%
 * acima do realizado do ano e cada meta mensal ~5% acima do mês. Assim o
 * dashboard abre com um cenário plausível — algumas metas batidas, outras não
 * —, em vez de barras de progresso todas em 0% ou todas estouradas.
 */
const gerarMetas = (vendas) => {
  const totalPorAno = new Map();
  const metas = [];

  for (const venda of vendas) {
    totalPorAno.set(
      venda.ano,
      (totalPorAno.get(venda.ano) ?? 0) + venda.valorVendido
    );
    metas.push({
      ano: venda.ano,
      mes: venda.mes,
      valor: Math.round(venda.valorVendido * 1.05),
    });
  }

  for (const [ano, total] of totalPorAno) {
    // mes: null = meta anual
    metas.push({ ano, mes: null, valor: Math.round(total * 1.1) });
  }

  return metas;
};

const executar = async () => {
  const limpar = process.argv.includes("--clear");
  const semMetas = process.argv.includes("--sem-metas");
  const quantidadeAnos = lerQuantidadeAnos();

  const anoAtual = new Date().getFullYear();
  const anos = Array.from(
    { length: quantidadeAnos },
    (_, i) => anoAtual - (quantidadeAnos - 1 - i)
  );

  try {
    await mongoose.connect(env.MONGO_URI);
    logger.info("Conectado ao MongoDB");

    // As metas têm índice único { ano, mes }: sem limpar, reexecutar o seed
    // colidiria com as metas já existentes. Por isso elas são sempre
    // substituídas nos anos gerados; --clear apaga as vendas e metas de todos.
    if (limpar) {
      const { deletedCount } = await VendaMensal.deleteMany({});
      logger.info(`Removidas ${deletedCount} venda(s) existente(s).`);
      if (!semMetas) {
        const { deletedCount: metas } = await Meta.deleteMany({});
        logger.info(`Removidas ${metas} meta(s) existente(s).`);
      }
    }

    const vendas = gerarVendas(anos);
    const inseridas = await VendaMensal.insertMany(vendas);
    logger.info(
      `Inseridas ${inseridas.length} venda(s) de exemplo (${anos.join(", ")}). ✅`
    );

    if (semMetas) {
      logger.info("Metas puladas (--sem-metas).");
      return;
    }

    const metas = gerarMetas(vendas);
    const { deletedCount } = await Meta.deleteMany({ ano: { $in: anos } });
    if (deletedCount > 0) {
      logger.info(`Substituindo ${deletedCount} meta(s) dos anos gerados.`);
    }
    const metasInseridas = await Meta.insertMany(metas);
    logger.info(
      `Inseridas ${metasInseridas.length} meta(s) de exemplo (anual + mensais). ✅`
    );
  } catch (error) {
    logger.error({ err: error }, "Erro no seed");
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    logger.info("Conexão encerrada.");
  }
};

executar();
