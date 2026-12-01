import type { BlockOf } from "../../model/schema";
import { CitationBadge } from "../CitationBadge";
import { SpanText } from "../SpanText";

/** Body copy, signed at the end with the page it came from. */
export function ProseBlock({ block }: { block: BlockOf<"prose"> }) {
  return (
    <p className="text-[15px] leading-[1.75] text-content/85">
      <SpanText spans={block.spans} />
      <CitationBadge source={block.cite} className="ml-2 align-[1px]" />
    </p>
  );
}
