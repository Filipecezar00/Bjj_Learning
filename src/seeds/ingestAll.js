import "dotenv/config";
import mongoose from "mongoose";
import Video from "../models/Videos.js"; // mantenha o nome que existe no projeto
import { ingestTranscript } from "./ingestTranscript.js";

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const args = process.argv.slice(2);
const hasFlag = (name) => args.includes(`--${name}`);
const getFlagValue = (name) => {
  const prefix = `--${name}=`;
  const found = args.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : null;
};

const force = hasFlag("force");
const dryRun = hasFlag("dry-run");
const onlyId = getFlagValue("only");
const delayMs = Number(getFlagValue("delay") || 0);

if (onlyId && !OBJECT_ID_REGEX.test(onlyId)) {
  console.error("Formato de identificador inválido");
  process.exit(1);
}

async function run() {
  await mongoose.connect(process.env.MONGO_URL);
  try {
    let alvos;
    if (onlyId) {
      const v = await Video.findById(onlyId).select("_id title url transcriptStatus").lean();
      if (!v) { console.error("Vídeo não encontrado"); process.exitCode = 1; return; }
      alvos = [v];
    } else {
      const filtro = force
        ? {}
        : {
            $or: [
              { transcriptStatus: "pending" },
              { transcriptStatus: "failed" },
              { transcriptStatus: { $exists: false } },
            ],
          };
      alvos = await Video.find(filtro).select("_id title url transcriptStatus").lean();
    }

    if (dryRun) {
      console.log(JSON.stringify({
        event: "ingest_all_dry_run",
        total: alvos.length,
        alvos: alvos.map((v) => ({
          id: String(v._id),
          title: v.title,
          status: v.transcriptStatus ?? "sem_campo",
        })),
      }));
      return;
    }

    const contadores = { total: alvos.length, ready: 0, unavailable: 0, failed: 0, skipped: 0 };
    const startedAt = Date.now();

    for (const video of alvos) {
      if (!video.url) {
        contadores.skipped++;
        continue;
      }
      try {
        const resultado = await ingestTranscript(String(video._id));
        contadores.ready++;
        console.log(JSON.stringify({
          event: "ingest_ok",
          videoId: String(video._id),
          chunks: resultado.chunks,
        }));
      } catch (err) {
        if (err.statusCode === 422) {
          contadores.unavailable++;
          console.log(JSON.stringify({
            event: "ingest_unavailable",
            videoId: String(video._id),
            error: err.message,
          }));
        } else {
          contadores.failed++;
          console.log(JSON.stringify({
            event: "ingest_failed",
            videoId: String(video._id),
            error: err.message,
          }));
        }
      }
      if (delayMs > 0) await sleep(delayMs);
    }

    console.log(JSON.stringify({
      event: "ingest_all_summary",
      ...contadores,
      durationMs: Date.now() - startedAt,
    }));
    process.exitCode = contadores.failed > 0 ? 1 : 0;
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("Erro fatal no ingestAll:", err);
  process.exitCode = 1;
});