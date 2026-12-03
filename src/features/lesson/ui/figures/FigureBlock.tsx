import type { ReactNode } from "react";
import { BalanceSheetFigure } from "./BalanceSheetFigure";
import { BarFigure } from "./BarFigure";
import { FlowFigure } from "./FlowFigure";
import { GanttFigure } from "./GanttFigure";
import { LedgerFigure } from "./LedgerFigure";
import { LineFigure } from "./LineFigure";
import { MatrixFigure } from "./MatrixFigure";
import { PieFigure } from "./PieFigure";
import { QuadrantFigure } from "./QuadrantFigure";
import { ScatterFigure } from "./ScatterFigure";
import { StackedBarFigure } from "./StackedBarFigure";
import { TimelineFigure } from "./TimelineFigure";
import { TreeFigure } from "./TreeFigure";
import { WaterfallFigure } from "./WaterfallFigure";
import { isFigureKind, isFigureSpec, readKind } from "./model/guard";
import type { FigureSpec } from "./model/types";

function FigureNote({ children }: { children: ReactNode }) {
  return (
    <p role="note" className="my-2 text-[11.5px] leading-relaxed text-content/40">
      {children}
    </p>
  );
}

/** One place where a spec becomes a primitive; narrowing comes from the union. */
function FigureBody({ spec }: { spec: FigureSpec }): ReactNode {
  switch (spec.kind) {
    case "bar":
      return (
        <BarFigure
          data={spec.data}
          className={spec.className}
          ariaLabel={spec.ariaLabel}
        />
      );
    case "line":
      return (
        <LineFigure
          data={spec.data}
          className={spec.className}
          ariaLabel={spec.ariaLabel}
        />
      );
    case "waterfall":
      return (
        <WaterfallFigure
          data={spec.data}
          className={spec.className}
          ariaLabel={spec.ariaLabel}
        />
      );
    case "stacked-bar":
      return (
        <StackedBarFigure
          data={spec.data}
          className={spec.className}
          ariaLabel={spec.ariaLabel}
        />
      );
    case "pie":
      return (
        <PieFigure
          data={spec.data}
          className={spec.className}
          ariaLabel={spec.ariaLabel}
        />
      );
    case "scatter":
      return (
        <ScatterFigure
          data={spec.data}
          className={spec.className}
          ariaLabel={spec.ariaLabel}
        />
      );
    case "timeline":
      return (
        <TimelineFigure
          data={spec.data}
          className={spec.className}
          ariaLabel={spec.ariaLabel}
        />
      );
    case "tree":
      return (
        <TreeFigure
          data={spec.data}
          className={spec.className}
          ariaLabel={spec.ariaLabel}
        />
      );
    case "flow":
      return (
        <FlowFigure
          data={spec.data}
          className={spec.className}
          ariaLabel={spec.ariaLabel}
        />
      );
    case "matrix":
      return (
        <MatrixFigure
          data={spec.data}
          className={spec.className}
          ariaLabel={spec.ariaLabel}
        />
      );
    case "balance-sheet":
      return (
        <BalanceSheetFigure
          data={spec.data}
          className={spec.className}
          ariaLabel={spec.ariaLabel}
        />
      );
    case "ledger":
      return (
        <LedgerFigure
          data={spec.data}
          className={spec.className}
          ariaLabel={spec.ariaLabel}
        />
      );
    case "gantt":
      return (
        <GanttFigure
          data={spec.data}
          className={spec.className}
          ariaLabel={spec.ariaLabel}
        />
      );
    case "quadrant":
      return (
        <QuadrantFigure
          data={spec.data}
          className={spec.className}
          ariaLabel={spec.ariaLabel}
        />
      );
    default:
      return null;
  }
}

/**
 * Renders a figure spec from lessons. Unknown or malformed specs become a
 * quiet note naming the kind, never an exception that takes the lesson down.
 */
export function FigureBlock({ spec }: { spec: unknown }) {
  if (!isFigureSpec(spec)) {
    const kind = readKind(spec);
    if (kind !== undefined && !isFigureKind(kind)) {
      return (
        <FigureNote>
          Figure type “{kind}” is not supported by this version of quireth.
        </FigureNote>
      );
    }
    if (kind !== undefined) {
      return (
        <FigureNote>Figure “{kind}” is missing the data it needs to draw.</FigureNote>
      );
    }
    return <FigureNote>Figure data is missing or malformed.</FigureNote>;
  }

  const body = <FigureBody spec={spec} />;
  if (!spec.caption) return body;
  return (
    <figure className="m-0">
      {body}
      <figcaption className="mt-2 text-[11.5px] leading-[1.5] text-content/45">
        {spec.caption}
      </figcaption>
    </figure>
  );
}
