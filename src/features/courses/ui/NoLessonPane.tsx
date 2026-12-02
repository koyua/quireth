import { Sparkles } from "../../../shared/ui/icons";
import { SecondaryButton } from "../../../shared/ui/SecondaryButton";

/** The lesson tab before a first generation. Honest, with the one real action. */
export function NoLessonPane({
  canGenerate,
  generating,
  modelConnected,
  onGenerate,
}: {
  canGenerate: boolean;
  generating: boolean;
  modelConnected: boolean;
  onGenerate: () => void;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[68ch] px-6 pt-10 pb-16">
        <h2 className="text-[19px] leading-snug font-medium tracking-tight text-content/90">
          No lesson yet.
        </h2>
        <p className="mt-2 max-w-[48ch] text-[12.5px] leading-relaxed text-content/40">
          A lesson is built from the documents in this course and cites the
          pages it used.
        </p>
        <div className="mt-4">
          <SecondaryButton
            onClick={onGenerate}
            disabled={!canGenerate || generating}
          >
            <Sparkles className="size-3.5" />
            {generating ? "Generating…" : "Generate lesson"}
          </SecondaryButton>
        </div>
        {!modelConnected ? (
          <p className="mt-2 text-[11px] text-content/30">
            Lesson generation needs a connected model.
          </p>
        ) : null}
      </div>
    </div>
  );
}
