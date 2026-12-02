/**
 * The workspace has two button weights and one field. They are strings rather
 * than a component so the same rhythm can be used on a form, a toolbar and a
 * dialog without a wrapper that only forwards className.
 */
export const BUTTON_PRIMARY =
  "inline-flex items-center gap-1.5 rounded-md bg-content px-2.5 py-1 text-[11.5px] font-medium text-background-base transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40 disabled:cursor-default disabled:opacity-30";

export const BUTTON_QUIET =
  "inline-flex items-center gap-1.5 rounded-md border border-stroke/80 px-2.5 py-1 text-[11.5px] text-content/65 transition-colors hover:bg-content/5 hover:text-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40 disabled:cursor-default disabled:opacity-35";

export const BUTTON_ICON =
  "grid size-6 place-items-center rounded-md text-content/40 transition-colors hover:bg-content/8 hover:text-content/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40 disabled:cursor-default disabled:opacity-30";

export const FIELD =
  "w-full rounded-md border border-stroke/80 bg-transparent px-2.5 py-1.5 text-[12.5px] text-content placeholder:text-content/25 focus:border-content/20 focus:outline-none";
