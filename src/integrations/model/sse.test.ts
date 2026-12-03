import { describe, expect, it } from "vitest";
import { createSseParser, sseFrames } from "./sse";

describe("createSseParser", () => {
  it("reads one data payload per frame", () => {
    const parser = createSseParser();
    const frames = parser.push('data: {"a":1}\n\ndata: {"b":2}\n\n');
    expect(frames.map((frame) => frame.data)).toEqual(['{"a":1}', '{"b":2}']);
  });

  it("keeps an event name and joins multi-line data", () => {
    const parser = createSseParser();
    const frames = parser.push("event: delta\ndata: one\ndata: two\n\n");
    expect(frames).toEqual([{ event: "delta", data: "one\ntwo" }]);
  });

  it("survives a payload split across chunk boundaries", () => {
    const parser = createSseParser();
    expect(parser.push("da")).toEqual([]);
    expect(parser.push("ta: {\"te")).toEqual([]);
    expect(parser.push('xt":"ok"}\n')).toEqual([]);
    expect(parser.push("\n")).toEqual([{ event: undefined, data: '{"text":"ok"}' }]);
  });

  it("ignores comments and keep-alives", () => {
    const parser = createSseParser();
    expect(parser.push(": ping\n\n")).toEqual([]);
    expect(parser.push("data: x\n\n")).toEqual([
      { event: undefined, data: "x" },
    ]);
  });

  it("flushes a frame the server closed without a blank line", () => {
    const parser = createSseParser();
    expect(parser.push("data: last")).toEqual([]);
    expect(parser.flush()).toEqual([{ event: undefined, data: "last" }]);
  });

  it("accepts CRLF line endings", () => {
    const parser = createSseParser();
    expect(parser.push("data: a\r\n\r\n")).toEqual([
      { event: undefined, data: "a" },
    ]);
  });
});

function bodyOf(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(stream);
}

describe("sseFrames", () => {
  it("decodes a body chunk by chunk", async () => {
    const response = bodyOf(["data: {\"n\":", "1}\n\ndata: {\"n\":2}\n\n"]);
    const seen: string[] = [];
    for await (const frame of sseFrames(response)) seen.push(frame.data);
    expect(seen).toEqual(['{"n":1}', '{"n":2}']);
  });

  it("keeps a multi-byte character whole across chunks", async () => {
    const bytes = new TextEncoder().encode("data: अनु\n\n");
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, 7));
        controller.enqueue(bytes.slice(7));
        controller.close();
      },
    });
    const seen: string[] = [];
    for await (const frame of sseFrames(new Response(stream))) {
      seen.push(frame.data);
    }
    expect(seen).toEqual(["अनु"]);
  });

  it("refuses a body that is not there", async () => {
    await expect(async () => {
      for await (const frame of sseFrames(new Response(null))) {
        void frame;
      }
    }).rejects.toThrow("empty stream");
  });
});
