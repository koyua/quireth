import type { Block } from "../../model/schema";
import { FigureBlock } from "../figures/FigureBlock";
import { CalloutBlock } from "./CalloutBlock";
import { CheckBlock } from "./CheckBlock";
import { FormulaBlock } from "./FormulaBlock";
import { ListBlock } from "./ListBlock";
import { ProseBlock } from "./ProseBlock";
import { TableBlock } from "./TableBlock";

/**
 * The one dispatch from block kind to component. Figure blocks own their own
 * frame and citation, so they receive the whole block — `figure` and `caption`
 * are read together there.
 */
export function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "prose":
      return <ProseBlock block={block} />;
    case "list":
      return <ListBlock block={block} />;
    case "formula":
      return <FormulaBlock block={block} />;
    case "table":
      return <TableBlock block={block} />;
    case "figure":
      return <FigureBlock spec={block.figure} />;
    case "callout":
      return <CalloutBlock block={block} />;
    case "check":
      return <CheckBlock block={block} />;
  }
}
