/**
 * The shape a harness adapter may return when asked to draft a change request.
 *
 * Local on purpose: this used to come from `features/source-control`, which
 * quireth does not ship. The registry keeps the capability hook so a future
 * surface can use it, but nothing here depends on a git UI existing.
 */
export type PrContent = {
  title: string;
  body: string;
};
