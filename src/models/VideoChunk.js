import mongoose from "mongoose";

const VideoChunkSchema = new mongoose.Schema(
    {
        videoId:{
            type:mongoose.Schema.Types.ObjectId,
            ref:"Video",
            required:true,
            index:true,
        },
        chunkIndex:{
            type:Number,
            required:true,
        },
        text:{
            type:String,
            required:true,
        },
        startTime:{
            type:Number,
            default:null,
        },
        endTime:{
            type:Number,
            default:null,
        },
        embedding:{
            type:[Number],
            required:true,
        },
        source:{
            type:String,
            default:"youtube_transcript"
        },
    },
    {timestaps:true}
);
VideoChunkSchema.index({videoId:1,chunkIndex:1},{unique:true});
export default mongoose.model("VideoChunk",VideoChunkSchema);