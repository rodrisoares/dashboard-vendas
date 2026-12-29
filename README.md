# Dashboard de Vendas

![Dashboard de Vendas Cover](./frontend/src/assets/dashboard-vendas.png)

## 📖 Sobre

O **Dashboard de Vendas** é uma aplicação full-stack para acompanhamento das vendas mensais em tempo real. A partir dos valores lançados mês a mês, a aplicação calcula indicadores (total, média, melhor/pior mês, variação, projeção anual e % da meta) e apresenta tudo em cards e gráficos interativos, com filtros por ano e período, comparação entre anos e metas anuais/mensais.

O projeto é dividido em dois pacotes independentes: uma **API REST** em Node.js/Express com persistência em MongoDB (validação, rate limiting, sanitização e documentação Swagger) e um **frontend** em React + Vite, que consome a API via React Query, com tema claro/escuro, personalização de cards e uma tela dedicada para gerenciar (CRUD) as vendas.

---

## ✨ Funcionalidades

O **Dashboard de Vendas** oferece uma experiência completa para acompanhar e gerenciar o desempenho de vendas:

- 📊 **Indicadores em Cards**
  - Total vendido, média mensal, melhor e pior mês, variação em relação ao último mês, % da meta e projeção anual.
  - O card de **Total Vendido** é o destaque: ocupa o dobro do espaço e traz um sparkline da tendência dos meses em tela.
  - Cada card compara o período com o ano anterior quando há dados.
  - A **% da Meta** tem o mesmo destaque, e melhor e pior mês dividem um card.
  - A **meta anual é editada no próprio card** de % da Meta, onde o resultado dela aparece. Com um recorte de meses, o card compara com a parte da meta que cabe ao período.
  - A **projeção anual** não muda com o filtro: parte dos meses encerrados e estima os restantes pela sazonalidade do ano anterior (ou pela média, quando não há base). Só aparece para o ano em andamento.

- 📈 **Visualizações Interativas**
  - Alterne entre gráfico de **Barra**, **Linha**, **Rosca** (por trimestre) e o modo **Lista** (tabela detalhada) sem sair da tela.
  - As barras mudam de cor conforme a meta do mês foi atingida ou não.
  - Linhas de referência para média e para as metas (a anual dividida por 12, na escala dos meses, e a mensal).
  - Meses sem venda aparecem como lacuna no gráfico, em vez de sumirem do eixo.
  - Drill-down: clicar no mês do gráfico abre os registros daquele mês já filtrados na tela de gerenciamento.

- 🎚️ **Filtros na URL**
  - Filtre por ano e por período (mês inicial e final); os filtros ficam na URL, tornando a view compartilhável e preservada no F5.
  - Atalhos de período: este ano, últimos 3 meses, 1º e 2º semestre.
  - Chips acima do gráfico resumem o recorte em vigor e desfazem cada parte dele com um clique.
  - A última seleção é restaurada via `localStorage` quando a URL vem "limpa".

- 🆚 **Comparativo entre Anos**
  - Sobreponha vários anos no mesmo gráfico, com agregação e variação ano a ano (YoY) calculadas no servidor. O ano corrente é comparado só até o último mês lançado, contra os mesmos meses do ano anterior.

- 🎯 **Metas Anuais e Mensais**
  - Defina a meta anual e edite metas mês a mês; o progresso aparece nos cards e como linha de alvo no gráfico.
  - Ações rápidas no editor mensal: dividir a meta anual pelos 12 meses, copiar as metas do ano anterior ou partir do realizado anterior com o percentual de crescimento que você escolher.
  - Aviso quando a soma das metas mensais difere da anual.

- ⚙️ **Personalização do Dashboard**
  - Reordene e oculte cards e escolha o gráfico padrão; as preferências são persistidas no navegador.

- 🗂️ **Gerenciamento de Vendas (CRUD)**
  - Crie, edite e remova lançamentos mensais com validação, paginação e ordenação — tudo na URL, então a tela sobrevive ao F5 e o link pode ser compartilhado.
  - Filtros por ano, mês e faixa de valor, escolha de itens por página e total de tudo que foi filtrado, além do total da página.
  - Lista separada por ano, com subtotal, e colunas com o percentual da meta do mês (colorido conforme a meta) e a data da última alteração.
  - Filtros em chips removíveis, com total, média e quantidade do que foi filtrado.
  - **Grade anual**: anos nas linhas e meses nas colunas; mostra os meses sem lançamento, e um clique abre o cadastro daquele mês.
  - **Salvar e adicionar outro** mantém o formulário aberto e avança para o mês seguinte, para digitar um histórico em sequência.
  - Campos de valor com máscara pt-BR: digite `45000` ou `45.000,50`, o campo formata sozinho.
  - Ao lançar num mês que já tem registro, o formulário avisa e oferece editar o existente, em vez de você descobrir a duplicidade depois.
  - Exclusão com **Desfazer** por 5 segundos: nada é enviado ao servidor durante a janela de arrependimento.
  - Seleção múltipla com exclusão em lote — uma requisição só, independente de quantos registros forem.
  - Tabela com cabeçalho fixo, linhas zebradas e linha de totais; no celular cada registro vira um cartão, com ordenação, seleção e totais.

- 🔄 **Auto-atualização**
  - Modo opcional que recarrega os dados automaticamente a cada 15 segundos, pausando sozinho quando a aba sai do foco. O horário da última atualização fica sempre visível.

- 🌗 **Tema Claro/Escuro**
  - Alternância de tema com preferência persistida.

- 🔔 **Feedback e Estados**
  - Toasts de sucesso/erro, skeletons de carregamento, estados vazios e de erro com opção de tentar novamente.
  - Tela de falha amigável no lugar da página em branco quando algo quebra na renderização.

- ♿ **Acessibilidade**
  - Diálogos nomeados pelo título visível, indicação de foco consistente, respeito a `prefers-reduced-motion` e alternativa em tabela para os gráficos, que são canvas e não seriam lidos por leitor de tela.

- 🛡️ **API Robusta**
  - API versionada (`/api/v1`), validação de entrada com Zod (mensagens em português), sanitização contra NoSQL injection, cabeçalhos de segurança (Helmet), rate limiting por tipo de operação (a cada 15 minutos: 1.000 leituras, 300 escritas e 20 lotes, sem contar o `/health`), erros com código e campo, valores em `Decimal128` (somas sem erro de arredondamento), agregações sempre revalidadas via ETag/304 e id de correlação em logs e respostas.
  - Documentação Swagger **gerada a partir dos próprios schemas de validação** — não há um segundo contrato escrito à mão para divergir.
  - Em produção: CORS restrito às origens configuradas e chave `x-api-key` obrigatória nas rotas de escrita.

---

## 🗂️ Estrutura do Projeto

```
dashboard-vendas/
├── backend/
│   └── src/
│       ├── config/        # env, banco, logger, CORS, rate limit, prefixo da API, Swagger
│       ├── controllers/   # camada HTTP: lê a requisição, chama o service, responde
│       ├── errors/        # AppError e derivados (NotFound, Conflict)
│       ├── middlewares/   # validação, sanitização, API key, cache, id de correlação, erros
│       ├── models/        # schemas do Mongoose (VendaMensal, Meta)
│       ├── routes/        # mapeamento das rotas e seus middlewares
│       ├── schemas/       # schemas Zod — validam a entrada E geram a documentação
│       ├── services/      # regra de negócio e acesso ao banco
│       └── test/          # testes de integração (Supertest + MongoDB em memória)
│
└── frontend/
    └── src/
        ├── components/    # componentes genéricos, sem domínio (Modal, Tabela, Icone…)
        ├── config/        # constantes da aplicação
        ├── context/       # provedores globais (tema, toasts, preferências)
        ├── features/      # código organizado por domínio
        │   ├── metas/     #   api/ · components/ · hooks/
        │   └── vendas/    #   api/ · components/ · hooks/ · pages/ · utils/
        ├── lib/           # cliente HTTP, contas em reais e configuração do React Query
        ├── styles/        # CSS por assunto, importado em ordem pelo index.css
        └── test/          # utilitários de teste (render com provedores)
```

O backend segue a separação **rota → controller → service → model**: o controller não conhece o Mongoose e o service não conhece o HTTP. Os schemas Zod são a única definição do contrato — validam o que entra e geram a especificação OpenAPI.

O frontend é organizado **por funcionalidade**, não por tipo de arquivo: tudo que diz respeito a vendas vive em `features/vendas`. Em `components/` fica só o que não conhece o domínio e poderia ser reaproveitado em qualquer tela.

---

## 🚀 Tecnologias Utilizadas

### Frontend
- **[React 19](https://react.dev/)**: Biblioteca para construção da interface.
- **[Vite 7](https://vite.dev/)**: Build e servidor de desenvolvimento.
- **[React Router 7](https://reactrouter.com/)**: Roteamento por rotas.
- **[TanStack React Query 5](https://tanstack.com/query)**: Cache e sincronização de dados da API.
- **[Chart.js](https://www.chartjs.org/)** + **[react-chartjs-2](https://react-chartjs-2.js.org/)**: Gráficos (carregados sob demanda).
- **[lucide-react](https://lucide.dev/)**: Conjunto de ícones SVG.
- **[Vitest](https://vitest.dev/)** + **[Testing Library](https://testing-library.com/)**: Testes.

### Backend
- **[Node.js](https://nodejs.org/)** + **[Express 5](https://expressjs.com/)**: Servidor e API REST.
- **[MongoDB](https://www.mongodb.com/)** + **[Mongoose 8](https://mongoosejs.com/)**: Persistência de dados.
- **[Zod](https://zod.dev/)**: Validação de schemas.
- **[zod-openapi](https://github.com/samchungy/zod-openapi)**: Gera a especificação OpenAPI a partir dos schemas Zod.
- **[Helmet](https://helmetjs.github.io/)**, **[express-rate-limit](https://express-rate-limit.mintlify.app/)** e **CORS**: Segurança.
- **[Pino](https://getpino.io/)**: Logs estruturados.
- **[Swagger UI](https://swagger.io/tools/swagger-ui/)**: Documentação interativa da API.
- **[Vitest](https://vitest.dev/)** + **[Supertest](https://github.com/ladjs/supertest)** + **[mongodb-memory-server](https://github.com/typegoose/mongodb-memory-server)**: Testes.

---

## ⚙️ Como Executar o Projeto

O projeto tem duas partes (`backend` e `frontend`) que rodam em paralelo. Inicie sempre a **API** antes do **frontend**.

### Pré-requisitos

- **[Node.js](https://nodejs.org/en) 22.14 ou superior** — é o piso das dependências: o Vite 7 pede `^20.19 || >=22.12`, o Vitest 4 pede `^20 || ^22 || >=24` e o `zod-openapi` pede `>=22.14`.
- [npm](https://www.npmjs.com/)
- **[MongoDB](https://www.mongodb.com/) 5.2 ou superior** (local ou [MongoDB Atlas](https://www.mongodb.com/atlas)) — a agregação de `/vendas/periodos` usa `$sortArray`, disponível a partir dessa versão.

### 1. Clone o repositório

```bash
git clone https://github.com/rodrisoares/dashboard-vendas.git
cd dashboard-vendas
```

### 2. Backend (API)

```bash
cd backend
npm install
```

Crie um arquivo `.env` na pasta `backend` com as variáveis:

```env
PORT=3000
MONGO_URI=mongodb://localhost:27017/dashboard-vendas
NODE_ENV=development
```

Em desenvolvimento isso basta. Para **produção** há três variáveis adicionais (descritas em `backend/.env.example`):

| Variável      |     Obrigatória em produção     | O que faz                                                                   |
| ------------- | :-----------------------------: | --------------------------------------------------------------------------- |
| `CORS_ORIGIN` |               sim               | Origens autorizadas, separadas por vírgula (ex.: `https://meuapp.com`)       |
| `API_KEY`     |               sim               | Chave exigida no cabeçalho `x-api-key` nas escritas (mínimo 16 caracteres)   |
| `TRUST_PROXY` |       quando houver proxy       | Nº de proxies na frente da API (`1` em Render/Railway/Nginx)                 |

> ⚠️ A API **não sobe** com `NODE_ENV=production` sem `CORS_ORIGIN` e `API_KEY` — sem as duas, qualquer site aberto no navegador do usuário poderia excluir os dados. Gere uma chave com:
>
> ```bash
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```
>
> `TRUST_PROXY` importa para o rate limiting: atrás de um proxy sem essa variável, o Express enxerga sempre o IP do proxy e aplica um único limite compartilhado por todos os usuários. Não habilite sem proxy na frente — aí o IP passa a ser forjável pelo cabeçalho `X-Forwarded-For`.

(Opcional) Popule o banco com dados de exemplo — 3 anos de vendas mensais, mais a meta anual e as metas mês a mês de cada ano:

```bash
npm run seed
```

O seed aceita algumas opções (combináveis):

```bash
npm run seed -- --clear        # apaga TODAS as vendas e metas antes de inserir
npm run seed -- --anos=5       # gera 5 anos em vez de 3 (máximo: 20)
npm run seed -- --sem-metas    # só as vendas (as metas ficam como estão)
```

Inicie a API:

```bash
npm run dev
```

A API ficará disponível em `http://localhost:3000` e a documentação em `http://localhost:3000/docs`.

### 3. Frontend

Em outro terminal:

```bash
cd frontend
npm install
npm run dev
```

O frontend usa `http://localhost:3000` como URL padrão da API. Aponte para a **raiz** do servidor, sem o `/api/v1` — o prefixo é acrescentado pelo cliente HTTP (`src/lib/apiClient.js`). Para usar outro endereço, crie um arquivo `.env` na pasta `frontend`:

```env
VITE_API_URL=http://localhost:3000
```

Quando a API estiver com `API_KEY` configurada (obrigatório em produção), o frontend precisa enviar a mesma chave:

```env
VITE_API_KEY=a-mesma-chave-do-backend
```

> Variáveis `VITE_` são embutidas no bundle em tempo de **build** e ficam visíveis para quem abrir o app — não guarde ali nada que seja segredo de verdade. O papel dessa chave é impedir escritas vindas de fora do dashboard.

A aplicação estará disponível em `http://localhost:5173` (ou em outra porta, caso a 5173 esteja em uso).

---

## 🔌 Endpoints da API

Documentação interativa completa em `http://localhost:3000/docs` — **gerada a partir dos schemas Zod** que as rotas usam para validar, então ela não diverge da implementação. A especificação em JSON puro fica em `http://localhost:3000/docs.json`, pronta para importar no Postman ou no Insomnia.

Os recursos ficam sob o prefixo versionado **`/api/v1`**. `/health` e `/docs` ficam na raiz, por não serem recursos de negócio.

| Método   | Rota                        | Descrição                                        |
| -------- | --------------------------- | ------------------------------------------------ |
| `GET`    | `/health`                   | Healthcheck da API (503 se o banco estiver fora) |
| `GET`    | `/api/v1/vendas`            | Lista as vendas (filtros por ano, mês e faixa de valor + paginação, 50/página) |
| `GET`    | `/api/v1/vendas/resumo`     | Resumo agregado por mês (`?ano=&de=&ate=`)       |
| `GET`    | `/api/v1/vendas/periodos`   | Anos com vendas e os meses de cada um            |
| `GET`    | `/api/v1/vendas/comparativo`| Comparativo entre anos (variação YoY)            |
| `POST`   | `/api/v1/vendas`            | Cria uma venda                                   |
| `GET`    | `/api/v1/vendas/:id`        | Busca uma venda por id                           |
| `PUT`    | `/api/v1/vendas/:id`        | Atualiza uma venda                               |
| `DELETE` | `/api/v1/vendas/lote`       | Remove vários registros de uma vez               |
| `DELETE` | `/api/v1/vendas/:id`        | Remove uma venda                                 |
| `GET`    | `/api/v1/metas`             | Lista as metas (anuais e mensais)                |
| `POST`   | `/api/v1/metas`             | Cria uma meta                                    |
| `PUT`    | `/api/v1/metas/lote`        | Salva várias metas mensais de um ano de uma vez  |
| `GET`    | `/api/v1/metas/:id`         | Busca uma meta por id                            |
| `PUT`    | `/api/v1/metas/:id`         | Atualiza uma meta                                |
| `DELETE` | `/api/v1/metas/:id`         | Remove uma meta                                  |

Todo erro segue o mesmo formato. `codigo` é estável, para o cliente decidir sem ler o texto; `campos` aparece quando há campos recusados (em listas, com a posição: `metas.0.valor`):

```json
{
  "error": "valorVendido: O valor vendido não pode ser negativo.",
  "codigo": "VALIDACAO",
  "campos": [
    { "campo": "valorVendido", "mensagem": "O valor vendido não pode ser negativo." }
  ]
}
```

Os valores em reais aceitam até duas casas decimais. No banco são `Decimal128`; na API, números. Bancos criados antes dessa mudança continuam funcionando, e `npm run migrar:valores` converte os registros antigos (use `-- --simular` para só contar quantos mudariam).

Toda resposta traz um cabeçalho `x-request-id`: é o mesmo identificador que aparece nas linhas de log daquela requisição, para ligar um erro relatado pelo usuário à trilha no servidor. Se o cliente já enviar um `x-request-id`, ele é reaproveitado.

---

## 📜 Scripts

### Backend

| Script            | O que faz                                    |
| ----------------- | -------------------------------------------- |
| `npm run dev`     | Servidor de desenvolvimento (nodemon)        |
| `npm run start`   | Inicia o servidor (Node, sem recarregar)     |
| `npm run seed`    | Popula o banco com vendas e metas de exemplo |
| `npm run migrar:valores` | Converte valores antigos para `Decimal128` |
| `npm run test`    | Executa os testes (Vitest)                   |
| `npm run test:watch` | Testes em modo watch                      |

### Frontend

| Script            | O que faz                                    |
| ----------------- | -------------------------------------------- |
| `npm run dev`     | Servidor de desenvolvimento (Vite)           |
| `npm run build`   | Build de produção                            |
| `npm run preview` | Serve o build de produção localmente         |
| `npm run lint`    | ESLint no código do frontend                 |
| `npm run test`    | Executa os testes (Vitest)                   |
| `npm run test:watch` | Testes em modo watch                      |
| `npm run test:coverage` | Testes com relatório de cobertura      |
</content>
</invoke>
