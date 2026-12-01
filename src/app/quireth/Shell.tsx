import { useState } from "react";
import { AgentDock } from "./AgentDock";
import { AppearancePeek } from "./AppearancePeek";
import { CourseRail } from "./CourseRail";

/**
 * The quireth shell.
 *
 * Deliberately small. Everything that used to live here — sessions, tabs,
 * workspaces, the project rail — belonged to MonoCode's agent IDE. What is kept
 * from that shell is the part that was worth forking for: the theme engine, the
 * glass, and the background-effect layer, none of which live in this file.
 */
export function Shell() {
  const [peek, setPeek] = useState(false);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background-base text-content">
      <aside className="flex w-[232px] shrink-0 flex-col border-r border-stroke/60">
        {/* Drag handle: the window uses an overlay title bar. */}
        <div data-tauri-drag-region="deep" className="h-11 shrink-0" />
        <CourseRail />
        <AgentDock onOpenAppearance={() => setPeek(true)} />
      </aside>

      <main className="relative isolate flex min-w-0 flex-1 flex-col">
        <header
          data-tauri-drag-region="deep"
          className="flex h-11 shrink-0 items-center justify-end px-4"
        >
          <span className="text-[12px] tracking-[0.02em] text-content/30">
            quireth
          </span>
        </header>

        {/* `chat-pane-background` is the inherited class that paints
            --chat-background-image plus whichever effect is active. */}
        <section
          className="chat-pane-background relative flex flex-1 items-center justify-center px-10 pb-24"
          data-session-empty="true"
        >
          <div className="max-w-[420px] text-center">
            <h1 className="text-[22px] font-medium tracking-tight">
              Drop a chapter in.
            </h1>
            <p className="mt-3 text-[13.5px] leading-relaxed text-content/45">
              Your PDF, your notes, your syllabus. quireth turns them into short
              lessons with figures and graded practice, and never leaves your
              machine.
            </p>
          </div>
        </section>
      </main>

      {peek ? <AppearancePeek onClose={() => setPeek(false)} /> : null}
    </div>
  );
}
