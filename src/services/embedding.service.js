import "dotenv/config"; 
import { AppError } from "../utils/AppError.js";
import { GoogleGenerativeAI } from "@google/generative-ai";

const EMBEDDING_MODEL = "gemini-embedding-001"
const EMBEDDING_DIMENSIONS = 1536

let client = null;

function getClient(){
  if(!process.env.GEMINI_API_KEY){
        throw new AppError("Chave de API não localizada",500);
   }
   if(!client){
    client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
   }
   return client;
}

async function embedGemini(texts){
    const input = Array.isArray(texts) ? texts : [texts];
    const genAI = getClient(); 
    const model = genAI.getGenerativeModel({
    model:EMBEDDING_MODEL,
    });

    const vectors = []; 
    try{
        for(const text of texts){
        const res = await model.embedContent({
            content:{role:"user",parts:[{text}]},
            outputDimensionality:EMBEDDING_DIMENSIONS
        });
        vectors.push(res.embedding.values);
    }
    }catch(error){
        console.error("Erro ao gerar embedding",error.message);
        throw new AppError("Erro ao gerar embedding",503);
    }


    return {
        vectors,
        model:EMBEDDING_MODEL,
        usage:{promptTokens:0,totalTokens:0}
    };
}


export async function embedText(text){
if(typeof text !== "string" || !text.trim()){
throw new AppError("Texto inválido",400); 
}

const {vectors,model,usage} = await embedGemini([text.trim()]);

return {
    vector:vectors[0],
    model,
    usage,
}
}


export async function embedBatch(texts,{batchSize = 100}={}){
if(!Array.isArray(texts) || texts.length === 0){
    return {vectors:[],model:EMBEDDING_MODEL,
        usage:{
            promptTokens:0,
            totalTokens:0
        }
    }
}
for(const item of texts){
    if(typeof item!=="string" || !item.trim()){
        throw new AppError("Item incompativel",400);
    }
}

if(!Number.isInteger(batchSize) || batchSize <= 0){
    throw new AppError("Batch size inválido",400); 
}


const allVectors = [];
let totalPrompt = 0;
let totalTotal = 0; 

    for(let i = 0; i<texts.length; i+=batchSize){
        const batch = texts.slice(i,i+batchSize).map(text=>text.trim());
        const response = await embedGemini(batch);
        allVectors.push(...response.vectors); 
        totalPrompt += response.usage?.prompt_tokens ?? 0;
        totalTotal += response.usage?.total_tokens ?? 0;
    }

    return {
        vectors:allVectors,
        model:EMBEDDING_MODEL,
        usage:{
            promptTokens:totalPrompt,
            totalTokens:totalTotal
        }
    };
}