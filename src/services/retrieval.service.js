import "dotenv/config"
import {AppError} from "../utils/AppError.js"
import {embedText} from "./embedding.service.js"
import VideoChunk from "../models/VideoChunk.js"
import { Types } from "mongoose"

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/


export async function retrieveRelevantChunks({queryText,videoId,topK = 5}){
if( typeof queryText !=="string" || !queryText.trim()){
    throw new AppError("Pergunta vazia",400);
}

if(!Number.isInteger(topK) || topK <= 0){
    throw new AppError("topK inválido",400);
}

if(videoId !== undefined && videoId !==null && videoId !== ""){
if(typeof videoId !== "string"|| !OBJECT_ID_REGEX.test(videoId)){
    throw new AppError("videoId inválido",400);
}
}


const indexName = process.env.VECTOR_INDEX_NAME?.trim();
if(!indexName){
throw new AppError("Índice vetorial não configurado",500);
}

const {vector} = await embedText(queryText.trim()); 
if(!Array.isArray(vector) || vector.length !==1536){
    throw new AppError("Vetor de consulta com dimensão inválida",500)
}
const startedAt = Date.now()

const pipeline = [
    {
        $vectorSearch:{
            index:indexName,
            path:"embedding",
            queryVector:vector,
            numCandidates:topK * 10,
            limit:topK,
            ...(videoId && {
                filter:{
                    videoId:new Types.ObjectId(videoId)
                }
            })
        }
    },
    {
        $project:{
        _id:0,
        videoId:1,
        chunkIndex:1,
        text:1,
        startTime:1,
        endTime:1,
        score:{$meta:"vectorSearchScore"}
    }
    }
]
try{
    const resultado = await VideoChunk.aggregate(pipeline);
    const MIN_SCORE = Number(process.env.RAG_MIN_SCORE ?? 0.65); 
    const relevantes = resultado.filter((doc)=>(doc.score ?? 0)>=MIN_SCORE); 

    console.log(JSON.stringify({
        event:"vector_search",
        videoId:videoId ?? null,
        topK,
        resultsCount:resultado.length,
        topScore:resultado[0]?.score ?? null,
        latencyMs:Date.now() - startedAt,
        success:true
    }));
    return relevantes;
}catch(error){
    if(error instanceof AppError) throw error;
    console.error("Erro ao realizar busca vetorial:",error);
    throw new AppError("Busca vetorial indisponível no momento",503);
}
}