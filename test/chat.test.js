import { expect, jest } from "@jest/globals";
import { AppError } from "../src/utils/AppError.js";

const askGroqMock = jest.fn().mockResolvedValue({
  content:"Resposta mockada da IA",
  model:process.env.GROQ_MODEL || "openai/gpt-oss-20b",
  usage:{promptTokens:10,completionTokens:20,totalTokens:30},
})

const retrieveRelevantChunksMock = jest.fn().mockResolvedValue([]);

await jest.unstable_mockModule("../src/services/groq.service.js", () => ({
  askGroq: askGroqMock,
}));

await jest.unstable_mockModule("../src/services/retrieval.service.js",()=>({
retrieveRelevantChunks:retrieveRelevantChunksMock
}));


const request = (await import("supertest")).default;
const mongoose = (await import("mongoose")).default;
const jwt = (await import("jsonwebtoken")).default;
const app = (await import("../src/app.js")).default;
const User = (await import("../src/models/User.js")).default;
const Memory = (await import("../src/models/Memory.js")).default;
const LlmLog = (await import("../src/models/LlmLog.js")).default;
const Video = (await import("../src/models/Videos.js")).default;

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI_TEST);
});

afterAll(async () => {
  await mongoose.disconnect();
});

afterEach(async () => {
  await User.deleteMany({});
  await Memory.deleteMany({});
  await LlmLog.deleteMany({});
  await Video.deleteMany({});

  delete process.env.RAG_ENABLED;
  retrieveRelevantChunksMock.mockReset();
  retrieveRelevantChunksMock.mockResolvedValue([]);

  askGroqMock.mockReset(); 
  askGroqMock.mockResolvedValue({
    content:"Resposta mockada da IA",
    model:process.env.GROQ_MODEL || "openai/gpt-oss-20b",
    usage:{promptTokens:10,completionTokens:20,totalTokens:30}
  })
});

describe("Chat Controller", () => {
  let token, userId;

  beforeEach(async () => {
    const user = await User.create({
      name: "Chat User",
      email: "chat@teste.com",
      password: "senha_fake_123",
    });
    userId = user._id;
    token = jwt.sign(
      { id: user._id, tokenVersion: user.tokenVersion },
      process.env.ACCESS_TOKEN_SECRET,
    );

  });

  it("Deve responder a mensagem e salvar memória", async () => {
    const res = await request(app)
      .post("/api/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ message: "Como fazer a guarda fechada?", category: "Guarda" });

    expect(res.statusCode).toEqual(200);
    expect(res.body.answer).toBe("Resposta mockada da IA");

    const memory = await Memory.findOne({ userId });
    expect(memory).toBeTruthy();
    expect(memory.recentMessages.length).toBe(2);
    expect(memory.recentMessages[0].role).toBe("user");
    expect(memory.recentMessages[1].role).toBe("assistant");
  });

  it("Deve retornar 400 com mensagem vazia", async () => {
    const res = await request(app)
      .post("/api/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ message: "   " });

    expect(res.statusCode).toEqual(400);
  });

  it("Deve retornar histórico vazio para usuário sem memória", async () => {
    const res = await request(app)
      .get("/api/chat/history")
      .set("Authorization", `Bearer ${token}`);

    expect(res.statusCode).toEqual(200);
    expect(res.body).toEqual([]);
  });

  it("Deve retornar histórico com mensagens após enviar", async () => {
    await request(app)
      .post("/api/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ message: "Pergunta teste", category:"Geral" });

    const res = await request(app)
      .get("/api/chat/history")
      .set("Authorization", `Bearer ${token}`);

    expect(res.statusCode).toEqual(200);
    expect(res.body.length).toBe(2);
  });

  it("Deve montar prompt com system + user e não usar prompt do frontend",async()=>{
    askGroqMock.mockClear();
    await request(app)
    .post("/api/chat")
    .set("Authorization",`Bearer ${token}`)
    .send({message:"Como fazer a guarda fechada?",category:"Guarda"});

    expect(askGroqMock).toHaveBeenCalledTimes(1);
    const messages = askGroqMock.mock.calls[0][0];

    expect(messages[0].role).toBe("system");
    expect(messages[1].role).toBe("system");
    const last = messages[messages.length -1];
    expect(last.role).toBe("user");
    expect(last.content).toBe("Como fazer a guarda fechada?");
  });
  it("Deve registrar LlmLog após chamada bem-sucedida",async()=>{
    await request(app)
    .post("/api/chat")
    .set("Authorization",`Bearer ${token}`)
    .send({message:"Teste de log",category:"Guarda"})

    const logs = await LlmLog.find({userId});
    expect(logs.length).toBe(1);
    expect(logs[0].success).toBe(true);
    expect(logs[0].model).toBe("openai/gpt-oss-20b");
    expect(logs[0].latencyMs).toBeGreaterThanOrEqual(0);
  });
  it("Deve registrar falha no LlmLog quando a IA falhar",async()=>{
    askGroqMock.mockRejectedValueOnce(new Error("Groq timeout"));

    const res = await request(app)
    .post("/api/chat")
    .set("Authorization",`Bearer ${token}`)
    .send({message: "Vai falhar",category:"Guarda"});

    expect(res.statusCode).toBeGreaterThanOrEqual(500);

    const logs = await LlmLog.find({userId,success:false});
    expect(logs.length).toBe(1);
    expect(logs[0].errorMessage).toBe("Groq timeout");
  })

  it("Teste com RAG desligado",async()=>{
    retrieveRelevantChunksMock.mockClear();

    const res = await request(app)
    .post("/api/chat").set("Authorization",`Bearer ${token}`)
    .send({message:"Como fazer guarda?",category:"Guarda"})

    expect(res.statusCode).toBe(200)
    expect(retrieveRelevantChunksMock).not.toHaveBeenCalled();

    const messages = askGroqMock.mock.calls[0][0]
    const hasRagBlock = messages.some(m=>m.content?.includes("TRECHOS DE TRANSCRIÇÃO"))
    expect(hasRagBlock).toBe(false);

    const log = await LlmLog.findOne({userId}); 
    expect(log.ragEnabled).toBe(false)
    expect(log.retrievedChunksCount).toBe(0);
    expect(log.topScore).toBeNull();
  });

  it("Injeta bloco RAG no prompt quando retrieval devolve chunks",async()=>{
    process.env.RAG_ENABLED = "true"
    retrieveRelevantChunksMock.mockClear()
    retrieveRelevantChunksMock.mockResolvedValueOnce([{
      text:"passagem toureando",
      startTime:82.7,
      endTime:135.6,
      score:0.9
    }]);

    await Video.create({
      _id:"69c3e0ed50420d9534dc8abf",
      title:"Vídeo de Passagem",
      url:"https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      category:"Passagem"
    })

    const res = await request(app).post("/api/chat")
    .set("Authorization",`Bearer ${token}`)
    .send({message:"Como melhorar a passagem?",category:"Passagem",videoId:"69c3e0ed50420d9534dc8abf"})

    expect(res.statusCode).toBe(200)
    expect(retrieveRelevantChunksMock).toHaveBeenCalledTimes(1)

    const retrievalArgs = retrieveRelevantChunksMock.mock.calls[0][0]
    expect(retrievalArgs.queryText).toBe("Como melhorar a passagem?");
    expect(retrievalArgs.videoId).toBe("69c3e0ed50420d9534dc8abf");
    expect(retrievalArgs.topK).toBe(5)

    const messages = askGroqMock.mock.calls[0][0]
    const ragMessages = messages.find(m=>m.role==="system" && m.content?.includes("TRECHOS DE TRANSCRIÇÃO"))
  
    expect(ragMessages).toBeDefined();
    expect(ragMessages.content).toContain("passagem toureando");

    const log = await LlmLog.findOne({userId});
    expect(log.ragEnabled).toBe(true);
    expect(log.retrievedChunksCount).toBe(1);
    expect(log.topScore).toBe(0.9);
  })


  it("RAG ligado e retrieval retorna []",async()=>{
    process.env.RAG_ENABLED = "true"
    retrieveRelevantChunksMock.mockReset();
    retrieveRelevantChunksMock.mockResolvedValue([]); 

    const res = await request(app).post("/api/chat")
    .set("Authorization",`Bearer ${token}`)
    .send({message:"Pergunta qualquer",category:"Guarda"})

    expect(res.statusCode).toBe(200);
    expect(retrieveRelevantChunksMock).toHaveBeenCalledTimes(1)

    const messages = askGroqMock.mock.calls[0][0]
    const hasRagBlock = messages.some(m=>m.content?.includes("TRECHOS DE TRANSCRIÇÃO"))
    expect(hasRagBlock).toBe(false);

    const log = await LlmLog.findOne({userId});
    expect(log.ragEnabled).toBe(true); 
    expect(log.retrievedChunksCount).toBe(0)
    expect(log.topScore).toBeNull();

  })
  it("RAG ligado e retrieval rejeita",async()=>{
    process.env.RAG_ENABLED = "true"
    retrieveRelevantChunksMock.mockReset()
    retrieveRelevantChunksMock.mockRejectedValueOnce(new AppError("Atlas down",503))

    
    const res = await request(app).post("/api/chat")
    .set("Authorization",`Bearer ${token}`)
    .send({message:"Pergunta qualquer",category:"Guarda"}); 

    expect(res.statusCode).toBe(200)
    expect(res.body.answer).toBe("Resposta mockada da IA")
    expect(askGroqMock).toHaveBeenCalledTimes(1)

    const messages = askGroqMock.mock.calls[0][0]

    const hasRagBlock = messages.some(m=>m.content?.includes("TRECHOS DE TRANSCRIÇÃO"))

    expect(hasRagBlock).toBe(false)

    const log = await LlmLog.findOne({userId}); 
    expect(log.ragEnabled).toBe(true);
    expect(log.retrievedChunksCount).toBe(0); 
    expect(log.topScore).toBeNull();
  })
});