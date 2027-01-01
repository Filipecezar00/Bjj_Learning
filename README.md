# BJJ Learning

![CI](https://github.com/Filipecezar00/bjj_learning/actions/workflows/ci.yml/badge.svg)
![Status](https://img.shields.io/badge/status-MVP-green)
![Node.js](https://img.shields.io/badge/Node.js-20.x-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Express](https://img.shields.io/badge/Express-5.x-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-Vector_Search-47A248?logo=mongodb&logoColor=white)
![RAG](https://img.shields.io/badge/AI-RAG_+_LLM-purple)

> Plataforma de estudos de Jiu-Jitsu com vitrine de vídeos por categoria, histórico de treinos e um Treinador IA que responde com base na transcrição real de cada vídeo.

O **BJJ Learning** é uma aplicação full-stack para praticantes de Jiu-Jitsu organizarem seus estudos técnicos e tirarem dúvidas com um assistente de IA contextualizado. Diferente de um chatbot genérico, o treinador utiliza **RAG (Retrieval-Augmented Generation)** sobre as transcrições dos vídeos cadastrados, citando trechos e timestamps reais — e admitindo quando um vídeo ainda não possui transcrição indexada, em vez de alucinar.

**Problema resolvido:** alunos de Jiu-Jitsu frequentemente assistem a vídeos técnicos e ficam com dúvidas específicas sobre passagens, raspagens ou finalizações. O BJJ Learning centraliza o acervo por categoria, registra o progresso do aluno (histórico e favoritos) e oferece um treinador que responde com fundamento no conteúdo do vídeo em estudo.

### Diferenciais técnicos:
* **Pipeline RAG completo:** extração de transcrição do YouTube → chunking com overlap e timestamps → embeddings (Gemini 1536d) → MongoDB Atlas Vector Search → injeção controlada no prompt.
* **Ingestão em lote idempotente:** script CLI com flags (`--dry-run`, `--force`, `--only`, `--delay`) e rastreamento de status por vídeo (`transcriptStatus`).
* **Observabilidade de LLM:** registro estruturado de cada chamada (`LlmLog`) com latência, tokens, sucesso/falha, `ragEnabled`, `retrievedChunksCount` e `topScore`.
* **Graceful degradation:** se o índice vetorial falhar, o chat continua respondendo sem RAG (com aviso em log), sem derrubar a experiência.
* **Context & Prompt Engineering:** persona anti-alucinação, proteção contra prompt injection nos trechos recuperados, histórico filtrado por vídeo e limite por caracteres.
* **Segurança em profundidade:** JWT (access + refresh), bcrypt, Helmet, CORS restrito, rate limit, validação Zod em todas as rotas, rotas admin protegidas no backend.

---

## Funcionalidades (Core Loop Completo)

O ciclo de estudo e mentoria foi implementado e validado ponta a ponta:

1. **Autenticar** — Cadastro, login com JWT + refresh token, recuperação de senha por e-mail (Nodemailer) e redefinição com token expirável.
2. **Descobrir** — Vitrine de vídeos por categoria, player embutido do YouTube e seção "Continuar Treinando..." com os últimos vídeos acessados.
3. **Favoritar** — Marcação/desmarcação de vídeos favoritos sincronizada com o backend.
4. **Estudar com o Treinador IA** — Chat contextualizado no vídeo aberto, com respostas baseadas na transcrição (RAG), citação de trechos `[1]`, `[2]` e timestamps reais.
5. **Gerenciar Vídeos (Admin)** — Painel administrativo para cadastrar e excluir vídeos, com validação de permissão no backend.

**Funcionalidades Complementares:**
* Memória conversacional por usuário e filtrada por vídeo.
* Histórico de estudos limitado aos 20 vídeos mais recentes (atualização atômica).
* Formatação de respostas em Markdown no frontend (`react-markdown` + `remark-gfm`).
* Degradação graciosa: vídeos sem transcrição recebem orientação geral com transparência.
* Ingestão em lote de transcrições com classificação de status (`pending`, `ready`, `unavailable`, `failed`).

---

## Decisões de Arquitetura

* **Monorepo (`frontend/` + backend na raiz):** versionamento único facilita PRs que alteram contrato de API e consumo juntos, além de um único pipeline de CI.
* **Separação `app.js` (Express) vs `server.js` (bootstrap):** permite importar o `app` em testes de integração com Supertest sem subir servidor em porta fixa.
* **Express 5 nativo:** captura automática de erros em handlers `async`, eliminando a dependência `express-async-errors`.
* **Camadas no Backend (`routes → middlewares → controllers → services → models`):** middlewares especializados (`authMiddleware`, `verificarAdmin`, `validate(schema)`), controllers finos e serviços isolados (`groq`, `embedding`, `transcript`, `retrieval`, `prompt`, `llmLogger`).
* **Tratamento centralizado de erros (`AppError` + `errorMiddleware`):** distingue erros operacionais (400/401/403/404/422) de falhas internas (500) e indisponibilidade de dependências externas (503), além de silenciar stack trace em erros esperados.
* **Feature flag `RAG_ENABLED`:** permite ligar/desligar o RAG em runtime sem deploy de código, com fallback seguro.
* **Ingestão como scripts CLI (não endpoints HTTP):** evita timeout de proxy em vídeos longos, controla custo de API e viabiliza execução em lote/agendada.
* **Idempotência em duas camadas:** índice único composto `(videoId, chunkIndex)` no MongoDB + estratégia `deleteMany` seguida de `insertMany` no `ingestTranscript`.

### Diagrama Arquitetural do Fluxo RAG
<img width="1672" height="941" alt="Arquitetura Neon do BJJ Learning" src="https://github.com/user-attachments/assets/1a3238b9-31e1-49ef-a2b9-998ad612773b" />



## Principais Desafios Técnicos e Como Foram Superados

### 1. Falha de Autorização no `DELETE /api/videos/:id`
**Desafio:** durante a auditoria de segurança, um teste de integração com usuário comum retornou `200` ao tentar deletar um vídeo — o middleware `verificarAdmin` usava `if (!user && user.role !== "admin")`, e o `&&` fazia a condição ser sempre `false` para usuários existentes.
**Solução:** troca para `if (!user || user.role !== "admin")`, padronização com `throw new AppError(..., 403)` e cobertura por teste automatizado (`video.security.test.js`) cobrindo os cenários 401 (sem token), 403 (usuário comum) e 200 (admin).
**Lição aprendida:** proteção no frontend (esconder botão) não é segurança; autorização real precisa ser validada no backend e coberta por testes que simulam ataques diretos via HTTP.

### 2. Jest + ESM + `MongoMemoryServer` e o Crash por Memória
**Desafio:** o projeto usa `"type": "module"`, exigindo `--experimental-vm-modules` no Jest; além disso, múltiplas instâncias do `MongoMemoryServer` em paralelo causavam `Instance failed to start within 10000ms` e o OOM killer do Linux derrubava o VS Code.
**Solução:** `globalSetup`/`globalTeardown` com uma única instância do Mongo em memória, conexão explícita do Mongoose em cada worker (`beforeAll`/`afterAll`), `maxWorkers: 1`, `workerIdleMemoryLimit: "512MB"`, `--max-old-space-size=1024`, além de swap no sistema operacional para desenvolvimento.
**Lição aprendida:** no Jest, `globalSetup` roda em processo separado; a URI do banco pode ser compartilhada via `process.env`, mas a conexão do Mongoose precisa ser refeita em cada arquivo de teste. A suíte caiu de ~193s (com timeouts) para ~3s.

### 3. Migração de Embeddings (OpenAI → Gemini) e Dimensão do Vetor
**Desafio:** sem créditos na OpenAI, o pipeline de ingestão retornava `429`. A migração para `gemini-embedding-001` exigia compatibilidade com o índice do Atlas já criado em **1536 dimensões**, mas o modelo Gemini gera **3072** por padrão.
**Solução:** adapter em `embedding.service.js` com `outputDimensionality: 1536` na chamada `embedContent`, lazy init do client, validação de dimensão no `retrieval.service` (guarda 500 se ≠ 1536) e testes com mock do SDK do Google.
**Lição aprendida:** o modelo de embedding e o índice vetorial formam um contrato rígido de dimensão. Trocar o provedor exige conferir a dimensão de saída antes de tocar na ingestão.

### 4. Alucinação e Contaminação de Contexto no Chat RAG
**Desafio:** o treinador respondia sobre "passagem toureando" quando o aluno estava em um vídeo de armlock. Os logs mostraram `totalTokens: 4089` e histórico global da memória misturando vídeos da mesma categoria; além disso, sem transcrição indexada, o modelo inventava timestamps.
**Solução:**
* Campo `videoId` dentro de cada mensagem em `Memory.recentMessages` e filtro do histórico por vídeo.
* Limite de histórico por caracteres (`MAX_HISTORY_CHARS = 2000`) e mensagens (`maxHistoryMessages = 4`).
* `min_score` configurável (`RAG_MIN_SCORE`) no `retrieval.service` para descartar chunks de baixa similaridade.
* Aviso explícito no bloco de contexto quando o vídeo não tem transcrição (`hasTranscript: false`).
* Regras anti-alucinação na persona: proibido inventar timestamps; admitir ausência de transcrição.
**Lição aprendida:** RAG sem controle de contexto e sem threshold de score é pior que não ter RAG — o modelo pequeno prioriza o que está mais alto no prompt (histórico longo ou chunks irrelevantes). Filtrar por entidade (`videoId`) e medir `topScore` nos logs foi essencial.

### 5. Concorrência no Histórico (`VersionError`) e Índice com Typo
**Desafio:** o padrão read-modify-write (`findById` + `save`) no histórico gerava `VersionError` sob requisições duplicadas (StrictMode/duplo clique). Na ingestão, um typo `chunckIndex` no schema deixou um índice único antigo no Atlas, causando `E11000` apenas a partir do 2º chunk.
**Solução:** atualização atômica com `findByIdAndUpdate` usando `$pull` e `$push` com `$each`, `$position: 0` e `$slice: 20`; remoção do índice antigo no Atlas e padronização para `chunkIndex` com índice composto `(videoId, chunkIndex)`.
**Lição aprendida:** em MongoDB, `find + save` não é atômico para listas sob concorrência; e mudanças de schema que envolvem índices exigem ação manual no banco (o Mongoose não migra índices automaticamente).

### 6. Modelo Groq Descontinuado e Armadilha das Aspas no `.env`
**Desafio:** o modelo `llama-3.1-8b-instant` retornou `404 model_not_found` (descontinuado); ao trocar para `openai/gpt-oss-20b`, as aspas no `.env` fizeram o nome chegar literalmente como `"openai/gpt-oss-20b"`.
**Solução:** remoção das aspas no `.env` (`GROQ_MODEL=openai/gpt-oss-20b`), ajuste de `max_completion_tokens` para o modelo de raciocínio e formatação Markdown no frontend (`react-markdown` + `remark-gfm`) para renderizar tabelas e listas.
**Lição aprendida:** em arquivos `.env`, valores com `/` não precisam de aspas; aspas passam a fazer parte da string. Além disso, respostas de LLM vêm em Markdown por padrão — renderizar no frontend é mais robusto do que tentar proibir formato no prompt.

### 7. Cold Start e Inatividade no Deploy Gratuito
**Desafio:** o backend no plano gratuito hiberna após inatividade e o cluster do MongoDB Atlas também pode pausar.
**Solução:** monitoramento no **UptimeRobot** com requisições periódicas (a cada 5 minutos) mantendo o backend acordado, além de variáveis de ambiente configuradas separadamente por plataforma (`.env` local + painel do Render/Vercel).
**Lição aprendida:** em deploy gratuito, a "infraestrutura de ping" faz parte da operação. Documentar `.env.example` no repositório é obrigatório para onboarding.

## Workflow de Desenvolvimento Assistido por IA

Este projeto foi construído e evoluído com apoio de IA para acelerar implementação, testes e depuração, mantendo as decisões de engenharia sob responsabilidade do desenvolvedor.

**Como a IA foi utilizada:**
* **Auditoria de código e arquitetura:** revisão de controllers, middlewares e models, identificação de falhas de segurança e propostas de refatoração.
* **Geração e depuração de testes:** criação de suítes Jest + Supertest + `MongoMemoryServer`, mocks de ESM (`jest.unstable_mockModule`) e correção de problemas de concorrência/ESM.
* **Design do pipeline RAG:** chunker com overlap e timestamps, adapter de embeddings Gemini, pipeline `$vectorSearch` com filtro e `$project`, `min_score`, e logging estruturado (`LlmLog`).
* **Prompt & Context Engineering:** construção da persona, regras anti-injection, formatação do bloco RAG e fallback honesto para vídeos sem transcrição.
* **Debugging de produção:** análise dos logs `vector_search` e `llm_call` para diagnosticar contaminação de histórico, modelo descontinuado e aspas em env.

**Decisões e responsabilidades do desenvolvedor:**
* **Arquitetura e modelagem:** separação `app/server`, camadas do backend, schemas (`User`, `Video`, `VideoChunk`, `Memory`, `LlmLog`).
* **Segurança:** JWT + refresh, bcrypt, Helmet, CORS, rate limit, Zod, `verificarAdmin`, índice único e atualização atômica.
* **Estratégia de RAG:** escolha de chunking, dimensão 1536, threshold `min_score`, feature flag `RAG_ENABLED` e degradação graciosa.
* **Operação e CI:** configuração do Jest/ESM, pipeline GitHub Actions (backend + frontend), scripts de ingestão em lote e monitoramento com UptimeRobot.
* **Frontend e UX:** correção de interceptors, proteção de rotas, renderização de Markdown e fluxo de estudo.


## Stack Técnica

### Backend
* **Node.js 20 + Express 5** (ESM)
* **MongoDB + Mongoose** (com Atlas Vector Search)
* **JWT** (access + refresh token)
* **bcrypt** (hash de senha)
* **Zod** (validação de schemas e middleware `validate`)
* **Helmet, CORS, express-rate-limit** (segurança)
* **Groq SDK** (`openai/gpt-oss-20b` para o treinador)
* **Google Generative AI** (`gemini-embedding-001`, 1536 dimensões)
* **youtube-transcript-api-ts** (extração de transcrições)
* **Nodemailer** (recuperação de senha)
* **Jest + Supertest + mongodb-memory-server** (testes)
* **ESLint + Prettier** (qualidade de código)

### Frontend
* **React 19 + Vite (rolldown-vite)**
* **React Router 7**
* **Axios** (com interceptors de auth e refresh)
* **Lucide React** (ícones)
* **react-hot-toast** (notificações)
* **react-markdown + remark-gfm** (renderização das respostas da IA)
* **ESLint** (lint no CI)

### IA & RAG
* **Ingestão:** `npm run ingest -- <videoId>` e `npm run ingest:all` (lote com flags)
* **Chunker:** janela deslizante com `maxChars: 700`, `overlapChars: 140` e timestamps em segundos
* **Embeddings:** Gemini `gemini-embedding-001` (`outputDimensionality: 1536`)
* **Vector Search:** MongoDB Atlas (`videochunks_vector_index`, similaridade `cosine`, filtro por `videoId`)
* **Retrieval:** `topK = 5`, `numCandidates = topK * 10`, corte por `RAG_MIN_SCORE`
* **Geração:** Groq `openai/gpt-oss-20b`, persona com regras anti-alucinação e bloco RAG delimitado
* **Memória:** histórico por usuário filtrado por `videoId`, limite de 4 mensagens / 2000 chars no prompt, 40 mensagens persistidas
* **Observabilidade:** `LlmLog` + logs JSON (`vector_search`, `llm_call`, `rag_retrieval_failed`)

### DevOps & Infra
* **Vercel** (frontend)
* **Render / Railway** (backend — ajustar conforme o deploy ativo)
* **MongoDB Atlas** (banco + Vector Search)
* **GitHub Actions** (CI: backend lint/test + frontend lint/build)
* **UptimeRobot** (monitoramento contra inatividade)

## Segurança Implementada (Hardening)

* **Autenticação JWT:** access token de curta duração + refresh token salvo no usuário.
* **Hash de senha:** bcrypt com salt.
* **Autorização:** rotas administrativas protegidas por `authMiddleware + verificarAdmin` no backend.
* **Validação de entrada:** Zod em todas as rotas (body e params), rejeitando payloads malformados antes do controller.
* **Tratamento central de erros:** `AppError` + `errorMiddleware`, sem vazar stack trace em produção.
* **CORS restrito:** origens permitidas (Vercel + `FRONTEND_URL` local) e credenciais controladas.
* **Rate limiting:** proteção global contra abuso e força bruta.
* **Helmet:** headers HTTP de segurança.
* **Anti-prompt-injection:** trechos de transcrição delimitados e instrução explícita para ignorar comandos contidos neles; vídeo buscado no banco pelo `videoId` (não confiando em contexto do cliente).
* **Segredos:** credenciais apenas em variáveis de ambiente (`.env.example` versionado, `.env` no `.gitignore`).

---
## Imagens do Sistema

### Tela de Login

<img width="950" height="637" alt="Captura de tela de 2027-01-01 20-27-35" src="https://github.com/user-attachments/assets/62d84f3c-c811-4cfa-b82a-75c844a80223" />


### Tela Home / Vitrine de Vídeos

<img width="950" height="637" alt="image" src="https://github.com/user-attachments/assets/0fe6e45d-a717-4262-8206-fee46f60b3f0" />

### Tela de Vídeo + Chat com Treinador IA (RAG)

<img width="950" height="637" alt="image" src="https://github.com/user-attachments/assets/b1ff4ea2-f155-452c-8db9-4f0378e46094" />

### Tela de Favoritos

<img width="950" height="637" alt="Captura de tela de 2027-01-01 20-29-21" src="https://github.com/user-attachments/assets/5130605a-b4eb-462c-8bbd-84c522ff3bcc" />

### Painel Admin

****<img width="950" height="637" alt="image" src="https://github.com/user-attachments/assets/0f9966b8-64c7-4c8a-982a-732e6d998cfd" />



## Como Rodar Localmente

### Pré-requisitos

* **Node.js 20+**
* **MongoDB Atlas** com Vector Search habilitado (ou cluster M0)
* **Chave da API Groq** (`GROQ_API_KEY`)
* **Chave da API Google Gemini** (`GEMINI_API_KEY`) — usada para embeddings
* (Opcional) Conta SMTP/Gmail para recuperação de senha

### 1. Clone o repositório

```bash
git clone https://github.com/Filipecezar00/bjj_learning.git
cd bjj_learning
```

### 2. Backend

```bash
npm install

# Configure as variáveis de ambiente
cp .env.example .env
# Edite o .env com suas credenciais (MONGO_URL, ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET,
# GROQ_API_KEY, GEMINI_API_KEY, VECTOR_INDEX_NAME, RAG_ENABLED, RAG_MIN_SCORE, FRONTEND_URL...)

# Inicie o servidor em modo de desenvolvimento
npm run dev
```

O backend estará disponível em `http://localhost:3000` (ou `PORT` definida no `.env`).

#### Índice vetorial no Atlas (necessário para o RAG)

No painel do MongoDB Atlas, crie um **Search Index** na coleção `videochunks`:

```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 1536, "similarity": "cosine" },
    { "type": "filter", "path": "videoId" }
  ]
}
```

O nome do índice deve bater com `VECTOR_INDEX_NAME` no `.env` (ex.: `videochunks_vector_index`).

#### Populando o RAG (ingestão de transcrições)

```bash
# Ingerir um vídeo específico
npm run ingest -- <videoId>

# Ver o que seria processado sem chamar APIs
npm run ingest:all -- --dry-run

# Ingerir todos os vídeos pending/failed/sem status
npm run ingest:all

# Reprocessar todos (inclusive ready/unavailable)
npm run ingest:all -- --force

# Apenas um vídeo via lote / atraso entre chamadas
npm run ingest:all -- --only=<videoId> --delay=1000
```

### 3. Frontend

```bash
cd frontend
npm install

# Configure o .env apontando para o backend local
echo "VITE_API_URL=http://localhost:3000" > .env

npm run dev
```

O frontend estará disponível em `http://localhost:5173`.


## Deploy

| Serviço | Plataforma | URL |
| :--- | :--- | :--- |
| Frontend Web | Vercel | https://bjj-learning.vercel.app |
| Backend API | Render / Railway | `https://<url-do-seu-backend>` |
| Banco de Dados | MongoDB Atlas | Gerenciado (com Atlas Vector Search) |
| Monitoramento | UptimeRobot | Ping periódico para evitar hibernação |

> **Nota:** Substitua `https://<url-do-seu-backend>` pela URL pública ativa do backend no Render/Railway.

### Variáveis de Ambiente em Produção

**Frontend (Vercel):**

```env
VITE_API_URL=https://<url-do-seu-backend>
```

**Backend (Render / Railway):**

```env
PORT=3000
MONGO_URL=mongodb+srv://<usuario>:<senha>@<cluster>.mongodb.net/<banco>
ACCESS_TOKEN_SECRET=<secret-forte>
REFRESH_TOKEN_SECRET=<secret-forte>
GROQ_API_KEY=<sua-chave-groq>
GROQ_MODEL=openai/gpt-oss-20b
GEMINI_API_KEY=<sua-chave-gemini>
EMBEDDING_MODEL=gemini-embedding-001
EMBEDDING_DIMENSIONS=1536
VECTOR_INDEX_NAME=videochunks_vector_index
RAG_ENABLED=true
RAG_MIN_SCORE=0.65
FRONTEND_URL=https://bjj-learning.vercel.app
```

### Índice Vetorial e Ingestão em Produção

1. **Criar o índice no MongoDB Atlas** (uma vez por ambiente) na coleção `videochunks`:

```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 1536, "similarity": "cosine" },
    { "type": "filter", "path": "videoId" }
  ]
}
```

2. **Executar a ingestão de transcrições** apontando para o banco de produção (via terminal local com o `.env` de produção ou shell do Render/Railway):

```bash
# Conferir os vídeos que serão processados
npm run ingest:all -- --dry-run

# Ingerir os pendentes/falhos
npm run ingest:all

# Reprocessar todos, se necessário
npm run ingest:all -- --force
```

### Monitoramento e Disponibilidade (UptimeRobot)

* O plano gratuito do Render hiberna após inatividade e o cluster do MongoDB Atlas pode pausar.
* Configurar um monitor HTTP(S) no **UptimeRobot** com intervalo de **5 minutos** apontando para a URL pública do backend (ex.: `/` ou `/api/health`).
* Isso mantém a instância acordada e evita cold starts longos na primeira requisição do usuário.


## Roadmap / Próximos Passos

### IA & RAG

* **Tool Calling / Agentes:** permitir que o treinador consulte favoritos, histórico e busca por categoria via *function calling*, com escopo restrito (somente leitura) e limite de iterações.
* **Busca híbrida e re-ranking:** combinar `$vectorSearch` com filtros estruturados (`category`, `level`) e re-ranking para melhorar a precisão em perguntas ambíguas.
* **Fallback de idioma nas transcrições:** tentar `en` quando não houver legenda em `pt` e sinalizar no frontend quando o vídeo estiver em outro idioma.
* **Sumarização de memória:** preencher `memory.summary` periodicamente para conversas longas, reduzindo o tamanho do histórico enviado ao prompt.
* **Harness Engineering:** validação de saída com Zod, limite de passos do agente, fallback seguro e logs estruturados por etapa.

### Observabilidade & Qualidade

* **Evaluation (fase 2):** criar um *golden set* de perguntas de BJJ com respostas e trechos esperados, rodando avaliações offline a cada mudança de prompt ou modelo.
* **Métricas agregadas:** dashboards simples sobre `LlmLog` (p50/p95 de latência, taxa de erro, custo de tokens, distribuição de `topScore`).
* **TTL no `LlmLog`:** índice `expireAfterSeconds` para evitar crescimento indefinido da coleção.
* **Cota de chat por usuário:** rate limit por `userId` para controlar custo e uso indevido.

### Backend & Infra

* **Retry com backoff** nas chamadas a Groq/Gemini para absorver erros transitórios (`429`/`5xx`).
* **Endpoint `/api/health`** dedicado, retornando status do servidor e do MongoDB, para uso do UptimeRobot.
* **Migração de ingestão para fila (`BullMQ`/`Redis`)** quando o volume de vídeos crescer, permitindo retomada e concorrência controlada.
* **Swagger/OpenAPI** para documentação interativa e testável da API.

### Frontend & UX

* **Citações clicáveis:** transformar `[1]`/`[2]` e timestamps em links diretos para o momento exato do vídeo no YouTube.
* **Indicador de `transcriptStatus`:** avisar na interface quando o vídeo ainda não tem transcrição indexada (antes de o aluno perguntar).
* **Testes de componentes** com Vitest + Testing Library nos fluxos críticos (Login, Home, VideoPage, Chat).
* **Testes E2E** com Playwright cobrindo o core loop: login → vídeo → chat com RAG → favoritar.

---

> **Estado atual:** o MVP cobre autenticação, vitrine de vídeos, favoritos, histórico, painel admin e o treinador com RAG (ingestão em lote, busca vetorial, degradação graciosa e observabilidade). Os itens acima são evoluções planejadas, não bloqueios de uso.


## Autor

**Filipe Cezar**

* GitHub: [@Filipecezar00](https://github.com/Filipecezar00)
* LinkedIn: [Filipe Cezar](https://www.linkedin.com/in/filipe-fonseca-746954349/)
* Repositório do projeto: [Filipecezar00/bjj_learning](https://github.com/Filipecezar00/bjj_learning)

