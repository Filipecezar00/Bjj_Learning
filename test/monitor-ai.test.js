import { jest } from "@jest/globals";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runMonitor } from "../scripts/monitor-ai.js";

let directory;
let statePath;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "bjj-ai-monitor-"));
  statePath = join(directory, "status.json");
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

describe("runMonitor", () => {
  it("notifies and records the first outage", async () => {
    const sendNotification = jest.fn();

    await runMonitor({
      statePath,
      checks: [
        {
          name: "Groq chatbot",
          probe: async () => {
            throw new Error();
          },
        },
      ],
      sendNotification,
    });

    expect(sendNotification).toHaveBeenCalledWith({
      event: "outage",
      failedProviders: ["Groq chatbot"],
      previousFailedProviders: [],
    });
    expect(JSON.parse(await readFile(statePath, "utf8"))).toMatchObject({
      status: "down",
      failedProviders: ["Groq chatbot"],
    });
  });

  it("does not send duplicate outage notifications", async () => {
    await runMonitor({
      statePath,
      checks: [
        {
          name: "Groq chatbot",
          probe: async () => {
            throw new Error();
          },
        },
      ],
      sendNotification: async () => {},
    });
    const sendNotification = jest.fn();

    await runMonitor({
      statePath,
      checks: [
        {
          name: "Groq chatbot",
          probe: async () => {
            throw new Error();
          },
        },
      ],
      sendNotification,
    });

    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("notifies on recovery with the providers from the incident", async () => {
    await runMonitor({
      statePath,
      checks: [
        {
          name: "Gemini embeddings",
          probe: async () => {
            throw new Error();
          },
        },
      ],
      sendNotification: async () => {},
    });
    const sendNotification = jest.fn();

    await runMonitor({
      statePath,
      checks: [{ name: "Gemini embeddings", probe: async () => {} }],
      sendNotification,
    });

    expect(sendNotification).toHaveBeenCalledWith({
      event: "recovery",
      failedProviders: [],
      previousFailedProviders: ["Gemini embeddings"],
    });
    expect(JSON.parse(await readFile(statePath, "utf8"))).toMatchObject({
      status: "up",
      failedProviders: [],
    });
  });

  it("keeps the previous state if sending an alert fails", async () => {
    await runMonitor({
      statePath,
      checks: [{ name: "Groq chatbot", probe: async () => {} }],
      sendNotification: async () => {},
    });

    await expect(
      runMonitor({
        statePath,
        checks: [
          {
            name: "Groq chatbot",
            probe: async () => {
              throw new Error();
            },
          },
        ],
        sendNotification: async () => {
          throw new Error("SMTP unavailable");
        },
      }),
    ).rejects.toThrow("SMTP unavailable");

    expect(JSON.parse(await readFile(statePath, "utf8"))).toMatchObject({
      status: "up",
    });
  });
});
