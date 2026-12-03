export type IdentifierKind =
  | "section"
  | "rule"
  | "as"
  | "ind-as"
  | "ifrs"
  | "schedule"
  | "clause"
  | "order";

/** `number` keeps the source's statutory casing (`194C`, `III`) for display. */
export type Identifier = {
  kind: IdentifierKind;
  number: string;
};

export type IdentifierExtraction = {
  identifiers: string[];
  parsed: Map<string, Identifier>;
};

type Pattern = {
  kind: IdentifierKind;
  regex: RegExp;
  build: (
    match: RegExpExecArray,
  ) => { canonical: string; number: string } | null;
};

function collapsed(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function simple(canonical: string, number: string) {
  return {
    canonical: `${canonical} ${number.toLowerCase()}`,
    number: collapsed(number),
  };
}

// Order matters: a match consumes its span, so `Order 12 Rule 6` beats `Rule 6`
// and `Ind AS 116` beats `AS 116`.
const PATTERNS: Pattern[] = [
  {
    kind: "order",
    regex: /\bOrder\s+(\d+[A-Za-z]?)\s+Rule\s+(\d+[A-Za-z]?)\b/gi,
    build: (match) => ({
      canonical: `order ${match[1].toLowerCase()} rule ${match[2].toLowerCase()}`,
      number: `${match[1]} Rule ${match[2]}`,
    }),
  },
  {
    kind: "ind-as",
    regex: /\bInd\s+AS\s+(\d{1,3}[A-Za-z]?)\b/gi,
    build: (match) => simple("ind as", match[1]),
  },
  {
    kind: "ifrs",
    regex: /\bIFRS\s+(\d{1,3}[A-Za-z]?)\b/gi,
    build: (match) => simple("ifrs", match[1]),
  },
  {
    kind: "as",
    // Uppercase only: "As 19 students passed" is prose, "AS 19" is a standard.
    regex: /\bAS\s+(\d{1,3}[A-Z]?)\b/g,
    build: (match) => simple("as", match[1]),
  },
  {
    kind: "rule",
    regex: /\bRule\s+(\d+[A-Za-z]?(?:\([0-9A-Za-z]+\))*)\b/gi,
    build: (match) => simple("rule", match[1]),
  },
  {
    kind: "section",
    // `(?!\.\d)` keeps a decimal clause number from matching as a bare section.
    regex:
      /\b(?:section|sec|s)\.?\s*(\d+[A-Za-z]{0,3}(?:\([0-9A-Za-z]+\))*)(?!\.\d)/gi,
    build: (match) => simple("section", match[1]),
  },
  {
    kind: "clause",
    regex: /\bClause\s+(\d+(?:\.\d+)*[A-Za-z]?)\b/gi,
    build: (match) => simple("clause", match[1]),
  },
  {
    kind: "schedule",
    regex: /\bSchedule\s+([IVXLC]+|\d+[A-Za-z]?)\b/gi,
    build: (match) => simple("schedule", match[1]),
  },
];

/**
 * Extract every legal/exam identifier in `text`, canonicalised so `s.194C`,
 * `Sec. 194C` and `Section 194C` become one key.
 *
 * Matches are collected span-by-span: once a higher-priority pattern claims a
 * range, lower-priority patterns cannot re-match inside it.
 */
export function extractIdentifiers(text: string): IdentifierExtraction {
  const claimed: Array<[number, number]> = [];
  const found = new Map<string, { identifier: Identifier; at: number }>();

  for (const pattern of PATTERNS) {
    pattern.regex.lastIndex = 0;
    let match: RegExpExecArray | null = pattern.regex.exec(text);
    while (match !== null) {
      const start = match.index;
      const end = start + match[0].length;
      const overlaps = claimed.some(([from, to]) => start < to && end > from);
      if (!overlaps) {
        const built = pattern.build(match);
        if (built) {
          claimed.push([start, end]);
          if (!found.has(built.canonical)) {
            found.set(built.canonical, {
              identifier: { kind: pattern.kind, number: built.number },
              at: start,
            });
          }
        }
      }
      match = pattern.regex.exec(text);
    }
  }

  const ordered = [...found.entries()].sort(
    (a, b) => a[1].at - b[1].at || a[0].localeCompare(b[0]),
  );
  const parsed = new Map<string, Identifier>();
  for (const [canonical, value] of ordered)
    parsed.set(canonical, value.identifier);
  return { identifiers: [...parsed.keys()], parsed };
}

/** True when `text` names at least one identifier the corpus can pin. */
export function hasIdentifier(text: string): boolean {
  return extractIdentifiers(text).identifiers.length > 0;
}
