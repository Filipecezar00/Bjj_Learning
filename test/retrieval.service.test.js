import { afterEach, beforeEach, expect, it, jest,describe } from "@jest/globals";
import { Types } from "mongoose";

const embedTextMock = jest.fn();

await jest.unstable_mockModule("../src/services/embedding.service.js", () => ({
  embedText: embedTextMock,
}));

const { default: VideoChunk } = await import("../src/models/VideoChunk.js");
const { retrieveRelevantChunks } = await import(
  "../src/services/retrieval.service.js"
);

const fakeVector = Array.from({ length: 1536 }, () => 0.01);

let aggregateSpy;

beforeEach(() => {
  embedTextMock.mockReset();
  embedTextMock.mockResolvedValue({ vector: fakeVector });

  aggregateSpy = jest.spyOn(VideoChunk, "aggregate").mockResolvedValue([]);

  process.env.VECTOR_INDEX_NAME = "videochunks_vector_index";
});

afterEach(() => {
  aggregateSpy.mockRestore();
});


describe("retrieveRelevantChunks - validação do queryText",()=>{
   it("lança AppError 400 quando queryText está vazio", async ()=>{
       const promise = retrieveRelevantChunks({queryText:" "}); 

       await expect(promise).rejects.toMatchObject({statusCode:400})
       expect(embedTextMock).not.toHaveBeenCalled();
       expect(aggregateSpy).not.toHaveBeenCalled();
    })
    it("lança AppErtopKInvalidoror 400 quando queryText é string vazia",async ()=>{
       const promise = retrieveRelevantChunks({queryText:""}); 

       await expect(promise).rejects.toMatchObject({statusCode:400});
       expect(embedTextMock).not.toHaveBeenCalled();
       expect(aggregateSpy).not.toHaveBeenCalled();
    });
    it.each([
        ["null",null],
        ["undefined",undefined],
        ["número",123],
        ["objeto",{}],
        ["array",[]],
    ])("lança AppError 400 quando queryText é %s",async(_label,input)=>{
        const promise = retrieveRelevantChunks({queryText:input}); 
        await expect(promise).rejects.toMatchObject({statusCode:400});

        expect(embedTextMock).not.toHaveBeenCalled();
        expect(aggregateSpy).not.toHaveBeenCalled(); 
    })
});
   describe("retrieveRelevantChunks - validação do topK",()=>{
        it.each([
            ["zero",0],
            ["negativo",-1],
            ["decimal",1.5],
            ["NaN",NaN],
            ["Infinity",Infinity],
            ["string numérica","5"],
            ["string comum","abc"],
            ["null",null],
            ["boolean",true],
            ["objeto",{}],
            ["array",[]]
        ])("lança AppError 400 quando topK é %s",async(_label,topKInvalido)=>{
            const promise = retrieveRelevantChunks({
                queryText:"como escapar da guarda fechada?",
                topK:topKInvalido,
            });
            await expect(promise).rejects.toMatchObject({
                statusCode:400,
                message:"topK inválido"
            });
            expect(embedTextMock).not.toHaveBeenCalled();
            expect(aggregateSpy).not.toHaveBeenCalled();
        });
    });

    describe("retrieveRelevantChunks - validação do videoId",()=>{
        it.each([
            ["String curta","abc123"],
            ["String longa","69c3e0ed50420d9534dc8abfa"],
            ["string com chars não-hex","zzzzzzzzzzzzzzzzzzzzzzzz"],
            ["string só com espaços"," "],
            ["número",123],
            ["boolean",true],
            ["objeto",{}],
            ["array",[]]
        ])("lança AppError 400 quando videoId é %s",async(_label,videoIdInvalido)=>{
            const promise = retrieveRelevantChunks({
                queryText:"como escapar da guarda fechada?",
                topK:5,
                videoId:videoIdInvalido
            });
            await expect(promise).rejects.toMatchObject({
                statusCode:400,
                message:"videoId inválido"
            });
            expect(embedTextMock).not.toHaveBeenCalled();
            expect(aggregateSpy).not.toHaveBeenCalled();
        });
    })

    describe("retrieveRelevantChunks - validação do VECTOR_INDEX_NAME",()=>{

        it("lança AppError 500 quando VECTOR_INDEX_NAME não está definido",async()=>{
            delete process.env.VECTOR_INDEX_NAME
            const promise = retrieveRelevantChunks({queryText:"guarda fechada",topK:5})
            await expect(promise).rejects.toMatchObject({
                statusCode:500,
                message:"Índice vetorial não configurado",
            })
            expect(embedTextMock).not.toHaveBeenCalled();
            expect(aggregateSpy).not.toHaveBeenCalled();
        })

        it.each([
            ["string vazia",""],
            ["Apenas espaços"," "]
        ])
        ("lança AppError 500 quando VECTOR_INDEX_NAME é %s",async(_label,envValue)=>{
        process.env.VECTOR_INDEX_NAME = envValue;
        const promise = retrieveRelevantChunks({queryText:"guarda fechada",topK:5});
        await expect(promise).rejects.toMatchObject({
            statusCode:500,
            message:"Índice vetorial não configurado"
        });
        expect(embedTextMock).not.toHaveBeenCalled();
        expect(aggregateSpy).not.toHaveBeenCalled();
        });
    })


    describe("retrieveRelevantChunks - validação das dimensões do vetor",()=>{
        it.each([
            ["vetor curto",Array(10).fill(0.01)],
            ["vetor longo",Array(3072).fill(0.01)],
            ["vetor vazio",[]],
            ["não-array null",null],
            ["não-array string","abc"],
        ])("lança AppError 500 quando o vetor é %s",async(_label,vetorInvalido)=>{
            embedTextMock.mockResolvedValueOnce({vector:vetorInvalido})

            const promise = retrieveRelevantChunks({queryText:"guarda fechada",topK:5})

            await expect(promise).rejects.toMatchObject({
                statusCode:500,
                message:"Vetor de consulta com dimensão inválida",
            });
            expect(embedTextMock).toHaveBeenCalledTimes(1);
            expect(aggregateSpy).not.toHaveBeenCalled();
        })
    })
describe("retrieveRelevantChunks - construção do pipeline",()=>{
    it("monta pipeline sem filter quando videoId não é informado e usa topK padrão",async()=>{
        const fakeResult = [{text:"trecho",score:0.9,videoId:"69c3e0ed50420d9534dc8abf"}]
        aggregateSpy.mockResolvedValueOnce(fakeResult);

        const resultado = await retrieveRelevantChunks({
            queryText:" como escapar da guarda fechada? "
        })

        expect(resultado).toEqual(fakeResult);

        expect(embedTextMock).toHaveBeenCalledTimes(1)
        expect(embedTextMock).toHaveBeenCalledWith("como escapar da guarda fechada?")
        expect(aggregateSpy).toHaveBeenCalledTimes(1)

        const [pipeline] = aggregateSpy.mock.calls[0]
        const vectorSearch = pipeline[0].$vectorSearch

        expect(vectorSearch.index).toBe("videochunks_vector_index")
        expect(vectorSearch.path).toBe("embedding")
        expect(vectorSearch.queryVector).toEqual(fakeVector)
        expect(vectorSearch.limit).toBe(5)
        expect(vectorSearch.numCandidates).toBe(50)
        expect(vectorSearch.filter).toBeUndefined()

        expect(pipeline[1].$project).toMatchObject({
            _id:0,
            score:{$meta: "vectorSearchScore"},
        })
        expect(pipeline[1].$project).not.toHaveProperty("embedding")
    })

    it("monta filter com ObjectId quando videoId é informado e respeita topK custom",async()=>{
        const validVideoId = "69c3e0ed50420d9534dc8abf";

        await retrieveRelevantChunks({
            queryText:"guarda fechada",
            videoId: validVideoId,
            topK: 3
        })

        const [pipeline] = aggregateSpy.mock.calls[0]
        const vectorSearch = pipeline[0].$vectorSearch

        expect(vectorSearch.limit).toBe(3)
        expect(vectorSearch.numCandidates).toBe(30)
        expect(vectorSearch.filter).toBeDefined()
        expect(vectorSearch.filter.videoId).toBeInstanceOf(Types.ObjectId)
        expect(String(vectorSearch.filter.videoId)).toBe(validVideoId)

    })
})

describe("retrieveRelevantChunks - tratamento de erro na busca vetorial",()=>{
    it("converte erro do aggregate em AppError 503",async()=>{
        aggregateSpy.mockRejectedValueOnce(new Error("Atlas vector search failed"))

        const promise = retrieveRelevantChunks({queryText:"guarda fechada",topK:5});

        await expect(promise).rejects.toMatchObject({
            statusCode:503,
            message:"Busca vetorial indisponível no momento",
        })

        expect(embedTextMock).toHaveBeenCalledTimes(1)
        expect(aggregateSpy).toHaveBeenCalledTimes(1)
    });
})

describe("retrieveRelevantChunks - resultado vazio",()=>{
it("retorna array vazio sem lançar erro quando nenhum chunk é encontrado",async()=>{
    aggregateSpy.mockResolvedValueOnce([])

    const resultado = await retrieveRelevantChunks({
        queryText:"técnica que não existe no acervo",
        topK:5,
    })
    expect(Array.isArray(resultado)).toBe(true)
    expect(resultado).toEqual([])
    expect(embedTextMock).toHaveBeenCalledTimes(1)
    expect(aggregateSpy).toHaveBeenCalledTimes(1)
})
})