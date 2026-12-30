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
        createdAt: { type: Date, default: Date.now },
      },
    ],
    videoId:{
      type:mongoose.Schema.Types.ObjectId,
      ref:"Video",
      required:true,
      index:true,
    }
  },
  { timestamps: true },
);

export default mongoose.model("Memory", MemorySchema);
