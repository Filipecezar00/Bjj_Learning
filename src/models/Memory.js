import mongoose from "mongoose";

const MemorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref:"User",
      required: true,
      unique: true,
    },
    summary: {
      type: String,
      default: "",
    },
    recentMessages: [
      {
        role: String,
        content: String,
        category: String,
        videoId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Video",
        default:null,
       },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    
  },
  { timestamps: true },
);

export default mongoose.model("Memory", MemorySchema);
