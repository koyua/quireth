import type { BlockOf } from "../../model/schema";
import { CitationBadge } from "../CitationBadge";

/** A compact table: rules only, no zebra, no card. */
export function TableBlock({ block }: { block: BlockOf<"table"> }) {
  return (
    <figure className="my-1">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-content/15">
              {block.headers.map((header, index) => (
                <th
                  key={index}
                  scope="col"
                  className="py-2 pr-6 text-[10.5px] font-medium uppercase tracking-[0.08em] text-content/40 last:pr-0"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className="border-b border-stroke/60 align-top last:border-b-0"
              >
                {row.map((cell, cellIndex) => (
                  <td
                    key={cellIndex}
                    className="py-2 pr-6 text-[13.5px] leading-[1.55] text-content/80 tabular-nums last:pr-0"
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {block.caption ? (
        <figcaption className="mt-2 flex items-baseline justify-between gap-4">
          <span className="text-[11.5px] leading-relaxed text-content/40">
            {block.caption}
          </span>
          <CitationBadge source={block.cite} />
        </figcaption>
      ) : (
        <div className="mt-2 flex justify-end">
          <CitationBadge source={block.cite} />
        </div>
      )}
    </figure>
  );
}
