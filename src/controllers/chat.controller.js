import { askGroq } from "../services/groq.service.js";
import Memory from "../models/Memory.js";
import Video from "../models/Videos.js";
import { AppError } from "../utils/AppError.js";
import { buildChatPrompt } from "../services/prompt.service.js";
import { logLlmCall } from "../services/llmLogger.service.js";
import { retrieveRelevantChunks } from "../services/retrieval.service.js";

const MAX_MEMORY_MESSAGES = 40;


async function getOrCreateMemory(userId) {
  let memory = await Memory.findOne({ userId });

  if (!memory) {
    memory = await Memory.create({ userId });
  }
  return memory;
}

export async function getHistory(req, res) {
  const userId = req.user?.id || req.user?._id;
  const memory = await Memory.findOne({ userId });
  if (!memory) {
    return res.json([]);
  }
  return res.json(memory.recentMessages);
}

export async function chat(req, res) {
    const { message,category,videoId } = req.body;

    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      throw new AppError("Usuário não identificado",401);
    }

    let video = null;
    if(videoId){
     video = await Video.findById(videoId).lean();
     if(!video){
      throw new AppError("Video não encontrado",404);
     }
    }

  const ragEnabled = process.env.RAG_ENABLED === "true"; 
  let retrievedDocs = []; 

  if(ragEnabled){
    try{
    retrievedDocs = await retrieveRelevantChunks({
      queryText:message,
      videoId:videoId || undefined,
      topK:5,
    });
    }catch(error){
    console.warn(
      JSON.stringify({
        event:"rag_retrieval_failed",
        message:"Falha no retrieval; seguindo sem trechos",
        error:error.message,
      }),
    );
    retrievedDocs = [];
  }
}

    const categoriaFinal = category || video?.category || "Geral";
    let memory = await getOrCreateMemory(userId);
    const priorHistory = memory.recentMessages.filter((msg)=>{
    if(videoId){
      if(msg.videoId) return String(msg.videoId) === String(videoId);
      return msg.category === categoriaFinal
     }
    return msg.category === categoriaFinal
    })
    .map(({role,content})=>({
      role,
      content,
    }));    


    console.log(JSON.stringify({
      event:"prompt_debug",
      categoriaFinal,
      historyTotal:memory.recentMessages.length,
      historyFiltered:priorHistory.length,
      historyChars: priorHistory.reduce((sum,m)=>sum+m.content.length,0),
    }))

    const {messages} = buildChatPrompt({
      userMessage:message,
      video,
      memorySummary:memory.summary,
      recentHistory:priorHistory,
      retrievedDocs,
    });

    const startedAt = Date.now();
    let result;

    const retrievedChunksCount = retrievedDocs.length;
    const topScore = retrievedChunksCount > 0 ? (retrievedDocs[0]?.score ?? null) : null


    try{
      result = await askGroq(messages);
    }catch(err){
      await logLlmCall({
        userId,
        model:process.env.GROQ_MODEL || "llama-3.1-8b-instant",
        latencyMs:Date.now()-startedAt,
        messageChars:message.length,
        hasVideo:Boolean(video),
        success:false,
        errorMessage:err.message,
        ragEnabled,
        retrievedChunksCount,
        topScore,
      });
      throw err
    }

    await logLlmCall({
      userId,
      model:result.model,
      latencyMs:Date.now() - startedAt,
      usage:result.usage,
      messageChars:message.length,
      responseChars:result.content.length,
      hasVideo:Boolean(video),
      success:true,
      ragEnabled,
      retrievedChunksCount,
      topScore
    });

    memory.recentMessages.push({
      role:"user",
      content:message,
      category:categoriaFinal,
      videoId: videoId || null
    });

    memory.recentMessages.push({
      role:"assistant",
      content:result.content,
      category:categoriaFinal,
      videoId: videoId || null
    })

    if(memory.recentMessages.length > MAX_MEMORY_MESSAGES){
      memory.recentMessages = memory.recentMessages.slice(-MAX_MEMORY_MESSAGES);
    }

    memory.markModified("recentMessages");
    await memory.save();

    return res.json({answer:result.content})

}
