// @vitest-environment node
// traceLine() with a fake Langfuse: no keys and no network needed.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TracedLine } from "@/lib/live/report";

const calls = vi.hoisted(() => ({
  observations: [] as {
    name: string;
    attributes: Record<string, unknown>;
    options: Record<string, unknown>;
    trace: Record<string, unknown>;
    endedAt?: Date;
  }[],
  trace: {} as Record<string, unknown>,
}));

vi.mock("@langfuse/tracing", async (original) => ({
  ...(await original<typeof import("@langfuse/tracing")>()),
  propagateAttributes: <T>(params: Record<string, unknown>, fn: () => T) => {
    calls.trace = params;
    try {
      return fn();
    } finally {
      calls.trace = {};
    }
  },
  startObservation: (
    name: string,
    attributes: Record<string, unknown>,
    options: Record<string, unknown>,
  ) => {
    const record = { name, attributes, options, trace: { ...calls.trace } };
    calls.observations.push(record);
    return {
      end: (at: Date) => {
        (record as { endedAt?: Date }).endedAt = at;
      },
    };
  },
}));

const { traceLine } = await import("@/lib/cast/trace");

function line(broadcastId = "b-1", n = 2): TracedLine {
  return {
    broadcastId,
    gameId: "g1",
    line: n,
    kind: "play",
    energy: "HUGE",
    update: "[HUGE MOMENT, go wild] Ada swings it.",
    transcript: "What a swing!",
    usage: {},
    sentAt: "2026-12-01T10:00:00.000Z",
    firstAudioAt: "2026-12-01T10:00:00.800Z",
    endedAt: "2026-12-01T10:00:05.000Z",
    latencyMs: 800,
    audioSeconds: 4,
    model: "gemini-3.8-live",
    voice: "Puck",
    persona: "Dash",
    tokens: {
      input: 500,
      output: 150,
      total: 650,
      input_text: 300,
      input_audio: 200,
      output_text: 0,
      output_audio: 150,
      thoughts: 0,
    },
    cost: { input: 0.001, output: 0.002, total: 0.003 },
  };
}

beforeEach(() => {
  calls.observations.length = 0;
});
afterEach(() => vi.unstubAllEnvs());

describe("traceLine", () => {
  it("sends nothing without Langfuse keys", async () => {
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "");
    vi.stubEnv("LANGFUSE_SECRET_KEY", "");
    await traceLine(line());
    expect(calls.observations).toHaveLength(0);
  });

  it("sends one commentary-line generation with tokens, cost, times and metadata", async () => {
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "pk-lf-test");
    vi.stubEnv("LANGFUSE_SECRET_KEY", "sk-lf-test");
    await traceLine(line());
    expect(calls.observations).toHaveLength(1);
    const [obs] = calls.observations;
    expect(obs.name).toBe("commentary-line");
    expect(obs.options.asType).toBe("generation");
    expect(obs.trace).toEqual({ sessionId: "b-1", traceName: "broadcast" });
    expect(obs.attributes).toMatchObject({
      model: "gemini-3.8-live",
      input: line().update,
      output: "What a swing!",
      usageDetails: line().tokens,
      costDetails: line().cost,
      metadata: {
        gameId: "g1",
        line: 2,
        energy: "HUGE",
        persona: "Dash",
        voice: "Puck",
        latencyMs: 800,
        audioSeconds: 4,
      },
    });
    expect(obs.attributes.completionStartTime).toEqual(
      new Date("2026-12-01T10:00:00.800Z"),
    );
    expect(obs.options.startTime).toEqual(new Date(line().sentAt));
    expect(obs.endedAt).toEqual(new Date(line().endedAt));
  });

  it("puts lines of one broadcast in one trace, and a new broadcast in another", async () => {
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "pk-lf-test");
    vi.stubEnv("LANGFUSE_SECRET_KEY", "sk-lf-test");
    await traceLine(line("b-1", 2));
    await traceLine(line("b-1", 3));
    await traceLine(line("b-2", 2));
    const ids = calls.observations.map(
      (o) => (o.options.parentSpanContext as { traceId: string }).traceId,
    );
    expect(ids[0]).toBe(ids[1]);
    expect(ids[2]).not.toBe(ids[0]);
  });

  it("leaves out completionStartTime when no audio came", async () => {
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "pk-lf-test");
    vi.stubEnv("LANGFUSE_SECRET_KEY", "sk-lf-test");
    await traceLine({ ...line(), firstAudioAt: null, latencyMs: null });
    expect(calls.observations[0].attributes).not.toHaveProperty(
      "completionStartTime",
    );
  });
});
