import "dotenv/config"
import mongoose from "mongoose"
import {retrieveRelevantChunks} from "../services/retrieval.service.js"


async function main(){
try{
await mongoose.connect(process.env.MONGO_URL);

const promise = await retrieveRelevantChunks({
    queryText:"como escapar da guarda fechada?",
    videoId:"69c3e0ed50420d9534dc8abf",
    topK:3
})

promise.forEach((chunk)=>{
    console.log(chunk.chunkIndex);
    console.log(chunk.text);
    console.log(chunk.startTime);
    console.log(chunk.endTime);
    console.log(chunk.score);
})

const promise_semvideoId = await retrieveRelevantChunks({
    queryText:"como escapar da guarda fechada?",
    topK:3
}) 

promise_semvideoId.forEach((chunk)=>{
    console.log(chunk.chunkIndex);
    console.log(chunk.text);
    console.log(chunk.startTime);
    console.log(chunk.endTime);
    console.log(chunk.score);
})


}catch(error){
console.error(`Erro ao executar retrieval:${error}`)
}finally{
await mongoose.disconnect()
console.log("Conexão com MongoDB encerrada.")
}
}
await main();