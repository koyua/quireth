import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BarFigure } from "./BarFigure";
import { FigureBlock } from "./FigureBlock";
import { LineFigure } from "./LineFigure";
import { CASES, single, type FigureCase } from "./figures.testCases";

function render(entry: FigureCase, data: unknown, ariaLabel: string): string {
  return renderToStaticMarkup(createElement(entry.Figure, { data, ariaLabel }));
}

describe("figure primitives", () => {
  for (const entry of CASES) {
    it(`${entry.name} renders a labelled svg`, () => {
      const ariaLabel = `${entry.name} test figure`;
      const html = render(entry, entry.data, ariaLabel);
      expect(html).toContain("<svg");
      expect(html).toContain('role="img"');
      expect(html).toContain(`aria-label="${ariaLabel}"`);
      expect(html).toContain("<title>");
    });

    it(`${entry.name} renders empty data without throwing`, () => {
      const ariaLabel = `${entry.name} empty`;
      expect(() => render(entry, entry.empty, ariaLabel)).not.toThrow();
      expect(render(entry, entry.empty, ariaLabel)).toContain("<svg");
    });

    it(`${entry.name} renders a single item without throwing`, () => {
      expect(() =>
        renderToStaticMarkup(
          createElement(entry.Figure, { data: single(entry.data), ariaLabel: "single" }),
        ),
      ).not.toThrow();
    });
  }

  it("LineFigure draws one point without a polyline", () => {
    const html = renderToStaticMarkup(
      createElement(LineFigure, {
        ariaLabel: "One observation",
        data: {
          series: [{ name: "Only", points: [{ label: "2024", value: 5 }] }],
        },
      }),
    );
    expect(html).toContain("<circle");
    expect(html).toContain("2024");
  });

  it("BarFigure prints a currency unit against the number", () => {
    const html = renderToStaticMarkup(
      createElement(BarFigure, {
        ariaLabel: "Revenue",
        data: { unit: "₹ crore", groups: [{ label: "Q1", values: [12] }] },
      }),
    );
    expect(html).toContain("₹12 crore");
  });
});

describe("FigureBlock", () => {
  it("dispatches a known kind and renders the caption", () => {
    const html = renderToStaticMarkup(
      createElement(FigureBlock, {
        spec: {
          kind: "bar",
          ariaLabel: "Revenue by quarter",
          caption: "Figure 1.1 — Revenue by quarter",
          data: { groups: [{ label: "Q1", values: [12] }] },
        },
      }),
    );
    expect(html).toContain("<svg");
    expect(html).toContain('aria-label="Revenue by quarter"');
    expect(html).toContain("<figcaption");
    expect(html).toContain("Figure 1.1 — Revenue by quarter");
  });

  it("names an unsupported kind instead of throwing", () => {
    const html = renderToStaticMarkup(
      createElement(FigureBlock, { spec: { kind: "sankey", data: {} } }),
    );
    expect(html).toContain("sankey");
    expect(html).not.toContain("<svg");
  });

  it("notes a known kind whose data is malformed", () => {
    const html = renderToStaticMarkup(
      createElement(FigureBlock, { spec: { kind: "bar", data: {} } }),
    );
    expect(html).toContain("bar");
    expect(html).not.toContain("<svg");
  });

  it("does not throw for null or a bare string", () => {
    expect(() =>
      renderToStaticMarkup(createElement(FigureBlock, { spec: null })),
    ).not.toThrow();
    expect(() =>
      renderToStaticMarkup(createElement(FigureBlock, { spec: "bar" })),
    ).not.toThrow();
  });
});
