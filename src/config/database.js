import mongoose from "mongoose";

let connectionPromise;

export function connectToDatabase() {
  if (mongoose.connection.readyState === 1) {
    return Promise.resolve(mongoose.connection);
  }

  const mongoUrl = process.env.MONGO_URL;
  if (!mongoUrl) {
    return Promise.reject(new Error("MONGO_URL não configurada"));
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(mongoUrl).finally(() => {
      connectionPromise = undefined;
    });
  }

  return connectionPromise;
}
