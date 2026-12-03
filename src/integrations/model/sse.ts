import { ModelError } from "./protocol";

export type SseFrame = {
  event: string | undefined;
  data: string;
};

/**
 * Server-sent events, as the three providers actually send them.
 *
 * The parser is incremental and string-in/string-out: a chunk boundary can
 * fall in the middle of a JSON payload, and in practice does. Keeping it
 * independent of `ReadableStream` is what lets the tests push one byte at a
 * time and prove that, rather than trusting the network to chunk politely.
 */
export type SseParser = {
  push(chunk: string): SseFrame[];
  /** The last frame when a server closes without its closing blank line. */
  flush(): SseFrame[];
};

export function createSseParser(): SseParser {
  let buffer = "";
  let event: string | undefined;
  let data: string[] = [];

  const take = (line: string): SseFrame | null => {
    if (line === "") {
      if (data.length === 0) {
        event = undefined;
        return null;
      }
      const frame = { event, data: data.join("\n") };
      event = undefined;
      data = [];
      return frame;
    }

    if (line.startsWith(":")) return null; // comment / keep-alive

    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);

    if (field === "data") data.push(value);
    else if (field === "event") event = value;
    return null;
  };

  return {
    push(chunk: string): SseFrame[] {
      buffer += chunk;
      const frames: SseFrame[] = [];
      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        let line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        if (line.endsWith("\r")) line = line.slice(0, -1);
        const frame = take(line);
        if (frame) frames.push(frame);
        newline = buffer.indexOf("\n");
      }
      return frames;
    },

    flush(): SseFrame[] {
      const frames: SseFrame[] = [];
      if (buffer.length > 0) {
        const line = buffer.endsWith("\r") ? buffer.slice(0, -1) : buffer;
        buffer = "";
        const frame = take(line);
        if (frame) frames.push(frame);
      }
      const last = take("");
      if (last) frames.push(last);
      return frames;
    },
  };
}

/**
 * Decode an HTTP body as SSE. The decoder is kept in streaming mode so a
 * multi-byte character split across chunks is not turned into a replacement
 * character — which, in a Hindi lesson, would be most of the lesson.
 */
export async function* sseFrames(response: Response): AsyncGenerator<SseFrame> {
  const body = response.body;
  if (!body) {
    throw new ModelError("The provider returned an empty stream.", response.status);
  }

  const parser = createSseParser();
  const reader = body.getReader();
  const decoder = new TextDecoder();

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const frame of parser.push(decoder.decode(value, { stream: true }))) {
        yield frame;
      }
    }
    const tail = decoder.decode();
    for (const frame of parser.push(tail)) yield frame;
    for (const frame of parser.flush()) yield frame;
  } finally {
    reader.releaseLock();
  }
}
