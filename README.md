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
