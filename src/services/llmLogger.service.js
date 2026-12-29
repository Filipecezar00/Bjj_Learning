import LlmLog from "../models/LlmLog.js";

export async function logLlmCall({
    userId,
    model,
    latencyMs,
    usage={},
    messageChars = 0,
    responseChars = 0,
    hasVideo = false,
    success = true,
    errorMessage = null,
    ragEnabled = false,
    retrievedChunksCount = 0,
    topScore = null,
}){
    const entry = {
        userId,
        model,
        latencyMs,
        promptTokens:usage.promptTokens ?? null,
        completionTokens: usage.completionTokens ?? null, 
        totalTokens: usage.totalTokens ?? null,
        messageChars,
        responseChars,
        hasVideo,
        success,
        errorMessage,
        ragEnabled,
        retrievedChunksCount,
        topScore
    }

    if(process.env.NODE_ENV !=="test"){
        console.log(JSON.stringify({event:"llm_call",...entry}));
    }
    try{
        await LlmLog.create(entry)
    }catch(err){
        console.error("Falha ao persistir LlmLog:",err.message)
    }

}