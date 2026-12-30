import dns from "node:dns";
import "dotenv/config";
import app from "./src/app.js";
import { connectToDatabase } from "./src/config/database.js";

dns.setServers(["8.8.8.8","8.8.4.4"]);

const PORT = process.env.PORT || 3000;

connectToDatabase()
  .then(() =>{
    console.log("DataBase connected")
    app.listen(PORT,"0.0.0.0",()=>{
      console.log(`Servidor rodando na porta ${PORT}`);
    })
  })
  .catch((err) => console.log(err));
