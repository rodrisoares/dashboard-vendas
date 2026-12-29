import { afterAll, afterEach, beforeAll } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

/**
 * Sobe um MongoDB em memória para a suíte inteira e conecta o Mongoose a ele.
 * Cada teste roda contra um banco limpo (limpeza no afterEach), evitando
 * que um teste enxergue dados criados por outro.
 */
let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterEach(async () => {
  const colecoes = mongoose.connection.collections;
  for (const chave of Object.keys(colecoes)) {
    await colecoes[chave].deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});
