import "dotenv/config"; 
import { AppError } from "../utils/AppError.js";
import mongoose from "mongoose";
import Video from "../models/Videos.js";
import { fetchTranscript } from "../services/transcript.service.js";
import {chunkTranscript} from "../utils/chunker.js"
import { embedBatch } from "../services/embedding.service.js"
import VideoChunk from "../models/VideoChunk.js"
import {fileURLToPath} from "node:url"; 
import path from "node:path"; 

const regex = /^[0-9a-fA-F]{24}$/

export function validarVideoId(videoId){
if(typeof videoId !== "string" || !regex.test(videoId.trim())){
    throw new AppError("Video id não é válido",400)
}
return videoId.trim();
}

export async function ingestTranscript(rawVideoId){
const startedAt = Date.now(); 
const videoId = validarVideoId(rawVideoId);
const video = await Video.findById(videoId).lean()
if(!video){
    throw new AppError("Vídeo não encontrado",404);
}

try{
if(!video.url){
    throw new AppError("Vídeo não possui url",422);
}
const segments = await fetchTranscript(video.url) 

if(!Array.isArray(segments) || segments.length === 0){
    throw new AppError("Transcrição não realizada",422);
}

const chunks = chunkTranscript(segments,{maxChars:700,overlapChars:140});

if(chunks.length === 0 ){
    throw new AppError("Nenhum chunk gerado a partir da transcrição",422);
}

const texts = chunks.map(c=>c.text); 
const {vectors,usage} = await embedBatch(texts,{batchSize:100});

if(vectors.length !== chunks.length){
    throw new AppError("Erro ao gerar embeddings",500);
}

const docs = chunks.map((chunk,i)=>({
videoId,
chunkIndex:chunk.chunkIndex,
text:chunk.text,
startTime:chunk.startTime,
endTime:chunk.endTime,
embedding:vectors[i],
source:"youtube_transcript"
}));

await VideoChunk.deleteMany({videoId})
await VideoChunk.insertMany(docs)

await Video.findByIdAndUpdate(videoId,{transcriptStatus:"ready"}); 

return {
    "event":"ingest_transcript",
    "videoId":String(videoId),
    "chunks":docs.length,
    "totalTokens":usage.totalTokens,
    "durationMs":Date.now() - startedAt,
    "success":true
 }


}catch(error){
    if(error.statusCode === 422){
        await Video.findByIdAndUpdate(videoId,{transcriptStatus:"unavailable"});
    }else{
        await Video.findByIdAndUpdate(videoId,{transcriptStatus:"failed"});
    }
    throw error
}
}


const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if(isMain){
    const cliVideoId = process.argv[2];
    try{
        if(!process.env.MONGO_URL){
            throw new AppError("MONGO_URL não configurada",500);
        }
        validarVideoId(cliVideoId);
        await mongoose.connect(process.env.MONGO_URL);
        const summary = await ingestTranscript(cliVideoId);
        console.log(JSON.stringify({...summary}));
    }catch(err){
        console.error(
            JSON.stringify({
                event:"ingest_transcript",
                videoId:cliVideoId,
                success:false,
                error:err.message,
            }),
        );
        process.exitCode = 1;
    }finally{
        await mongoose.disconnect();
    }
   }
