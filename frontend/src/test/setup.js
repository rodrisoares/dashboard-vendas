// Setup global dos testes: adiciona os matchers do jest-dom (toBeInTheDocument,
// toHaveTextContent, etc.) e limpa o DOM renderizado após cada teste.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});
