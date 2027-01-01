import { GoogleGenerativeAI } from "@google/generative-ai";
import Groq from "groq-sdk";
import nodemailer from "nodemailer";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const STATE_PATH = resolve(process.env.AI_MONITOR_STATE_FILE || ".monitor-state/status.json");
const REQUEST_TIMEOUT_MS = 20_000;

async function readState(statePath) {
  try {
    return JSON.parse(await readFile(statePath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

async function writeState(statePath, state) {
  await mkdir(dirname(statePath), { recursive: true });
  const temporaryPath = `${statePath}.${process.pid}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(state, null, 2)}\n`);
  await rename(temporaryPath, statePath);
}

export async function runMonitor({ statePath, checks, sendNotification }) {
  const previousState = await readState(statePath);
  const results = await Promise.all(
    checks.map(async ({ name, probe }) => {
      try {
        await probe();
        return null;
      } catch {
        return name;
      }
    }),
  );
  const failedProviders = results.filter(Boolean);

  const status = failedProviders.length > 0 ? "down" : "up";
  let event = null;

  if (status === "down" && previousState?.status !== "down") {
    event = "outage";
  } else if (status === "up" && previousState?.status === "down") {
    event = "recovery";
  }

  if (event) {
    await sendNotification({
      event,
      failedProviders,
      previousFailedProviders: previousState?.failedProviders ?? [],
    });
  }

  await writeState(statePath, {
    status,
    failedProviders,
    checkedAt: new Date().toISOString(),
  });

  console.log(
    `AI provider check complete: ${status}${event ? ` (${event} notification sent)` : ""}`,
  );
}

function createChecks() {
  const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
    timeout: REQUEST_TIMEOUT_MS,
  });
  const gemini = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const geminiModel = gemini.getGenerativeModel({
    model: process.env.EMBEDDING_MODEL || "gemini-embedding-001",
  });

  return [
    {
      name: "Groq chatbot",
      probe: () =>
        groq.chat.completions.create({
          model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
          messages: [{ role: "user", content: "Reply OK." }],
          temperature: 0,
          max_completion_tokens: 8,
        }),
    },
    {
      name: "Gemini embeddings",
      probe: () =>
        geminiModel.embedContent(
          {
            content: { role: "user", parts: [{ text: "AI health check" }] },
            outputDimensionality: 1536,
          },
          { timeout: REQUEST_TIMEOUT_MS },
        ),
    },
  ];
}

function requireEnvironment(names) {
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
}

async function sendEmail({ event, failedProviders, previousFailedProviders }) {
  requireEnvironment([
    "AI_ALERT_TO",
    "AI_ALERT_SMTP_HOST",
    "AI_ALERT_SMTP_PORT",
    "AI_ALERT_SMTP_USER",
    "AI_ALERT_SMTP_PASS",
  ]);

  const port = Number(process.env.AI_ALERT_SMTP_PORT);
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error("AI_ALERT_SMTP_PORT must be a positive integer.");
  }

  const transporter = nodemailer.createTransport({
    host: process.env.AI_ALERT_SMTP_HOST,
    port,
    secure:
      process.env.AI_ALERT_SMTP_SECURE === undefined
        ? port === 465
        : process.env.AI_ALERT_SMTP_SECURE === "true",
    auth: {
      user: process.env.AI_ALERT_SMTP_USER,
      pass: process.env.AI_ALERT_SMTP_PASS,
    },
  });

  const isOutage = event === "outage";
  const services = isOutage ? failedProviders : previousFailedProviders;
  const subject = isOutage ? "[BJJ Learning] IA indisponível" : "[BJJ Learning] IA recuperada";
  const message = isOutage
    ? `Falha detectada em: ${services.join(", ")}.`
    : `Serviços recuperados: ${services.join(", ")}.`;

  await transporter.sendMail({
    from:
      process.env.AI_ALERT_FROM || `"BJJ Learning AI Monitor" <${process.env.AI_ALERT_SMTP_USER}>`,
    to: process.env.AI_ALERT_TO,
    subject,
    text: `${message}\nVerificado em: ${new Date().toISOString()}`,
  });
}

async function main() {
  requireEnvironment(["GROQ_API_KEY", "GEMINI_API_KEY"]);
  await runMonitor({
    statePath: STATE_PATH,
    checks: createChecks(),
    sendNotification: sendEmail,
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error("AI availability monitor failed:", error.message);
    process.exitCode = 1;
  });
}
