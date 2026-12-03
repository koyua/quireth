import type { BlockOf } from "../../model/schema";
import { CitationBadge } from "../CitationBadge";
import { SpanText } from "../SpanText";

/** A list is still prose: same measure, same rhythm, quieter markers. */
export function ListBlock({ block }: { block: BlockOf<"list"> }) {
  const List = block.ordered ? "ol" : "ul";

  return (
    <div>
      <List
        className={`space-y-1.5 pl-5 text-[15px] leading-[1.7] text-content/85 ${
          block.ordered ? "list-decimal" : "list-disc"
        }`}
      >
        {block.items.map((item, index) => (
          <li key={index} className="pl-1 marker:text-content/25">
            <SpanText spans={item} />
          </li>
        ))}
      </List>
      <div className="mt-1 flex justify-end">
        <CitationBadge source={block.cite} />
      </div>
    </div>
  );
}
