import type { Span } from "../model/schema";
import { Formula } from "./Formula";
import { GlossTerm } from "./GlossTerm";

/** Renders the span leaves of any block; the one place span kinds are known. */
export function SpanText({ spans }: { spans: readonly Span[] }) {
  return (
    <>
      {spans.map((span, index) => (
        <SpanNode key={index} span={span} />
      ))}
    </>
  );
}

function SpanNode({ span }: { span: Span }) {
  switch (span.kind) {
    case "text":
      return <>{span.text}</>;
    case "emphasis":
      return (
        <em className="italic text-content/90">
          <SpanText spans={span.spans} />
        </em>
      );
    case "math":
      return <Formula latex={span.latex} className="mx-0.5" />;
    case "term":
      return (
        <GlossTerm
          term={span.term}
          definition={span.definition}
          source={span.source}
        />
      );
  }
}
