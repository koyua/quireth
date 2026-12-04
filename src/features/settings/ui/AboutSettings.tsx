import pkg from "../../../../package.json";

const GITHUB = "https://github.com/koyua/quireth";

async function openUrl(url: string) {
  try {
    const { openUrl: open } = await import("@tauri-apps/plugin-opener");
    await open(url);
  } catch {
    void window.open(url, "_blank", "noreferrer");
  }
}

/** Version and the three links a learner actually needs. */
export function AboutSettings() {
  return (
    <div className="space-y-7">
      <section className="rounded-lg border border-stroke/60 px-4 py-4">
        <div className="text-[10.5px] tracking-[0.12em] text-content/30 uppercase">
          quireth
        </div>
        <div className="mt-1 text-[20px] leading-tight font-medium tracking-tight text-content/90">
          {pkg.version}
        </div>
        <p className="mt-2 max-w-[56ch] text-[11.5px] leading-relaxed text-content/40">
          A study app for the material you already own. Lessons, practice and
          revision live on this machine; the model is one you brought.
        </p>
      </section>

      <section className="space-y-2">
        <Link label="Source" value="github.com/koyua/quireth" url={GITHUB} />
        <Link
          label="Releases"
          value="Windows, Linux, macOS from source"
          url={`${GITHUB}/releases`}
        />
        <Link
          label="Working notes"
          value=".agents — schema, stack, decisions, handoff"
          url={`${GITHUB}/tree/main/.agents`}
        />
        <Link
          label="Security"
          value="Report privately through GitHub advisories"
          url={`${GITHUB}/security/advisories/new`}
        />
        <Link
          label="License"
          value="MIT"
          url={`${GITHUB}/blob/main/LICENSE`}
        />
      </section>

      <p className="border-t border-stroke/50 pt-3 text-[10px] leading-relaxed text-content/25">
        Built with Tauri, React and Rust. No account, no sync, no telemetry.
        Third-party notices are in NOTICE at the repository root.
      </p>
    </div>
  );
}

function Link({
  label,
  value,
  url,
}: {
  label: string;
  value: string;
  url: string;
}) {
  return (
    <button
      type="button"
      onClick={() => void openUrl(url)}
      className="flex w-full items-baseline justify-between gap-4 rounded-md px-1 py-1.5 text-left transition-colors hover:bg-content/4"
    >
      <span className="shrink-0 text-[11px] text-content/55">{label}</span>
      <span className="min-w-0 truncate text-[10.5px] text-content/30">
        {value}
      </span>
    </button>
  );
}
