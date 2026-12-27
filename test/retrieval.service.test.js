import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";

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

       await expecttopKInvalido(promise).rejects.toMatchObject({statusCode:400})
       expect(embedTextMock).not.toHaveBeenCalled();
       expect(aggregateSpy).not.toHaveBeenCalled();
    })
    it("lança AppErtopKInvalidoror 400 quando queryText é string vazia",async ()=>{
       const promistopKInvalidoe = retrieveRelevantChunks({queryText:""}); 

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