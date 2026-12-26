import { jest } from "@jest/globals";
import { AppError } from "../src/utils/AppError.js";

const embedContentMock = jest.fn();

await jest.unstable_mockModule("@google/generative-ai", () => ({
  GoogleGenerativeAI: jest.fn(() => ({
    getGenerativeModel:() =>({
      embedContent: embedContentMock
    })
  })),
}));

const { embedText, embedBatch } = await import(
  "../src/services/embedding.service.js"
);

const fakeVector = Array.from({ length: 1536 }, () => 0.01);

beforeEach(() => {
  embedContentMock.mockReset();
  process.env.GEMINI_API_KEY = "test-key";
});

describe("embedText", () => {
  it("retorna vetor e metadados para um texto", async () => {
    embedContentMock.mockResolvedValue({
    embedding:{values:fakeVector}
    });

    const res = await embedText("guarda fechada");

    expect(embedContentMock).toHaveBeenCalledTimes(1);
    expect(res.vector).toHaveLength(1536);
    expect(res.model).toBe("gemini-embedding-001");
    expect(res.usage.promptTokens).toBe(0);
  });

  it("lança AppError 400 para texto vazio", async () => {
    await expect(embedText("   ")).rejects.toThrow(AppError);
    expect(embedContentMock).not.toHaveBeenCalled();
  });

  it("lança AppError 500 se GEMINI_API_KEY ausente", async () => {
    delete process.env.GEMINI_API_KEY
    await expect(embedText("qualquer")).rejects.toMatchObject({
      statusCode:500,
    });
  });
});

describe("embedBatch", () => {
  it("retorna array vazio sem chamar API quando input é vazio", async () => {
    const res = await embedBatch([]);
    expect(res.vectors).toEqual([]);
    expect(embedContentMock).not.toHaveBeenCalled();
  });

  it("envia todos os textos numa única chamada quando dentro do limite", async () => {
    embedContentMock.mockResolvedValue({
      embedding:{values:fakeVector}
    });

    const res = await embedBatch(["a", "b", "c"]);
    expect(embedContentMock).toHaveBeenCalledTimes(3);
    expect(res.vectors).toHaveLength(3);
    expect(res.usage.totalTokens).toBe(0);
  });

  it("divide em múltiplas chamadas quando passa do batchSize", async () => {
    embedContentMock.mockResolvedValue({
      embedding:{values:fakeVector},
    });
    const res = await embedBatch(["a", "b", "c", "d", "e"], { batchSize: 2 });

    expect(embedContentMock).toHaveBeenCalledTimes(5);
    expect(res.vectors).toHaveLength(5);
  });

  it("converte erro do SDK em AppError 503", async () => {
    embedContentMock.mockRejectedValue(new Error("429 rate limit"));
    await expect(embedBatch(["a"])).rejects.toMatchObject(
      {
        statusCode:503,
      }
    );
  });

  it("lança 400 se algum texto for vazio", async () => {
    await expect(embedBatch(["ok", "   ", "ok"])).rejects.toThrow(AppError);
    expect(embedContentMock).not.toHaveBeenCalled();
  });
});