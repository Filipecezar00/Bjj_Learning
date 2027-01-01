# Projeto Bjj_Learning

O bjj_learning surgiu com a proposta de prestar suporte a praticantes de jiu-jitsu, visando uma organização de estudo a partir de videos e um chatbot treinador pronto para tirar dúvidas especificas. 

<img width="663" height="561" alt="image" src="https://github.com/user-attachments/assets/f964a7d3-0038-47a7-b262-730229de4ab2" />

<img width="740" height="572" alt="image" src="https://github.com/user-attachments/assets/fddf6ff0-d392-4f5e-9dbd-404a8c282d71" />

<img width="845" height="363" alt="image" src="https://github.com/user-attachments/assets/0ebe37de-3bd8-45c2-9c15-426f7f9f76bc" />

<img width="778" height="583" alt="image" src="https://github.com/user-attachments/assets/1f41aced-e030-4b06-83c6-1ee2fc976994" />


# Ferramentas utilizadas para o desenvolvimento
Front-end: 
React,
Css

Back-end: 
Node.js,
MongoDb 

Ferramentas úteis: 
Git e Github, 
Vercel, 
Railway

Dentro desse Projeto o usuário com login comum pode acessar videos organizados por categorias do seu interesse, tirar dúvidas com o chatbot treinador e favoritar videos do seu interesse. O usuário admin pode adicionar videos por categorias especificas e deletar videos por categorias especificas. 

Link para acesso do Projeto: https://bjj-learning.vercel.app

## Desenvolvimento local

1. Configure o `.env` na raiz a partir de `.env.example`. Use um MongoDB local
   ou configure `MONGO_URL` com uma URI válida do MongoDB Atlas; preencha também
   as chaves necessárias para autenticação.
2. Em um terminal, inicie o backend na raiz do projeto:
   `npm run dev`
3. Em outro terminal, inicie o frontend:
   `npm --prefix frontend run dev`

No modo de desenvolvimento, o frontend envia as chamadas para `/api` e o proxy
do Vite as encaminha a `http://localhost:3000`. Assim, não é preciso liberar
`localhost` no CORS do backend hospedado.

## Monitor de disponibilidade da IA

O workflow `.github/workflows/ai-availability.yml` verifica Groq e Gemini a cada
hora. Ele envia um e-mail ao detectar uma indisponibilidade e outro quando os
provedores se recuperam; falhas contínuas não geram e-mails repetidos. O estado
do incidente é mantido pelo cache do GitHub Actions entre verificações.

Para habilitar o monitor, configure estes **Repository secrets** em
**Settings → Secrets and variables → Actions**:

- `GROQ_API_KEY` e `GEMINI_API_KEY`
- `AI_ALERT_TO` — endereço que receberá os alertas
- `AI_ALERT_SMTP_HOST`, `AI_ALERT_SMTP_PORT`, `AI_ALERT_SMTP_USER` e
  `AI_ALERT_SMTP_PASS` — credenciais de um SMTP de produção
- `AI_ALERT_SMTP_SECURE` — opcional; `true` ou `false`. Se omitido, a conexão
  segura é habilitada automaticamente para a porta 465
- `AI_ALERT_FROM` — opcional; endereço/nome do remetente

Opcionalmente, configure `GROQ_MODEL` e `EMBEDDING_MODEL` em **Repository
variables** para testar modelos diferentes dos padrões usados pelo monitor.
O Mailtrap sandbox configurado para desenvolvimento não entrega alertas reais.

## Deploy

- Frontend: https://bjj-learning.vercel.app
- Backend: https://bjj-learning-backend.vercel.app

O frontend usa `https://bjj-learning-backend.vercel.app` como URL padrão da API.
Se configurar a variável `VITE_API_URL` no projeto do frontend na Vercel, use
apenas a URL base do backend (sem `/api`), pois o frontend acrescenta esse
caminho automaticamente.

No projeto do backend na Vercel, configure `MONGO_URL` com a string de conexão
do MongoDB e confirme que as regras de acesso à rede do banco permitem conexões
da hospedagem. Cadastre a variável nos ambientes de produção e preview
necessários e faça um novo deploy após alterá-la.
