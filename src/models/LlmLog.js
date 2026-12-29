import mongoose from "mongoose";

const LlmLogSchema = new mongoose.Schema({
    userId:{type:mongoose.Schema.Types.ObjectId,ref:"User",index:true},
    model:String,
    latencyMs:Number,
    promptTokens:Number,
    completionTokens:Number,
    totalTokens:Number,
    messageChars:Number,
    responseChars:Number,
    hasVideo:{type:Boolean,default:false},
    success:{type:Boolean,default:true},
    errorMessage:String,
    ragEnabled:{type:Boolean,default:false},
    retrievedChunksCount:{type:Number,default:0},
    topScore:{type:Number,default:null},
},
{timestamps:true},
)

export default mongoose.model("LlmLog",LlmLogSchema);