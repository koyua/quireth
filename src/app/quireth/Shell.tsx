import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { CourseWorkspace } from "../../features/courses/ui/CourseWorkspace";
import { PracticeWorkspace } from "../../features/practice/ui/PracticeWorkspace";
import { SettingsNav } from "../../features/settings/ui/SettingsNav";
import { SettingsView } from "../../features/settings/ui/SettingsView";
import type { SettingsSectionId } from "../../features/settings/ui/sections";
import { restoreModelConnection } from "../../features/settings/ui/useModelConnection";
import { questionsFromLesson } from "../../features/practice/model/fromLesson";
import {
  hydrateLessons,
  lessonFor,
  subscribeLessons,
} from "../../features/lesson/model/library";
import { activeCourseId } from "../../features/courses/model/active";
import {
  askRetrieve,
  askTurn,
  generateLesson,
  gradeAnswer,
  modelConfigured,
  subscribeModel,
} from "./wiring";
import { AgentDock } from "./AgentDock";
import { CourseRail } from "./CourseRail";

type Mode = "study" | "practice";

/**
 * The quireth shell.
 *
 * Deliberately small. Everything that used to live here — sessions, tabs,
 * workspaces, the project rail — belonged to quireth's agent IDE. What is kept
 * from that shell is the part that was worth forking for: the theme engine, the
 * glass, and the background-effect layer, none of which live in this file.
 *
 * Both surfaces stay mounted and one is hidden, rather than swapping
 * components: the workspace holds the chosen document and the open lesson, and
 * a tab switch should not throw that away.
 */
export function Shell() {
  const [settings, setSettings] = useState<SettingsSectionId | null>(null);
  const [mode, setMode] = useState<Mode>("study");
  const connected = useSyncExternalStore(subscribeModel, modelConfigured);

  // Apply a previously chosen plan before the panel is ever opened, so a
  // returning learner is not made to reselect the same model every launch.
  useEffect(() => {
    void hydrateLessons();
    void restoreModelConnection();
  }, []);

  const courseId = activeCourseId() ?? null;
  const lesson = useSyncExternalStore(subscribeLessons, () => lessonFor(courseId));
  const questions = useMemo(
    () => (lesson ? questionsFromLesson(lesson) : []),
    [lesson],
  );

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background-base text-content">
      <aside className="flex w-[232px] shrink-0 flex-col border-r border-stroke/60">
        {/* Drag handle: the window uses an overlay title bar. */}
        <div data-tauri-drag-region="deep" className="h-11 shrink-0" />
        {settings ? (
          <SettingsNav
            section={settings}
            onSelect={setSettings}
            onClose={() => setSettings(null)}
          />
        ) : (
          <>
            <CourseRail />
            <AgentDock
              onOpenSettings={() => setSettings("general")}
              onOpenModel={() => setSettings("model")}
              connected={connected}
            />
          </>
        )}
      </aside>

      <main className="relative isolate flex min-w-0 flex-1 flex-col">
        <header
          data-tauri-drag-region="deep"
          className="flex h-11 shrink-0 items-center justify-between px-4"
        >
          <div className="flex items-center gap-0.5" role="tablist">
            {(["study", "practice"] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={mode === value}
                onClick={() => {
                  setMode(value);
                  setSettings(null);
                }}
                className={`rounded-md px-2.5 py-1 text-[11.5px] capitalize transition-colors ${
                  mode === value
                    ? "text-content/90"
                    : "text-content/35 hover:text-content/70"
                }`}
              >
                {value}
              </button>
            ))}
          </div>
          <span className="text-[12px] tracking-[0.02em] text-content/30">
            {settings ? "Settings" : "quireth"}
          </span>
        </header>

        {/* `chat-pane-background` is the inherited class that paints
            --chat-background-image plus whichever effect is active. */}
        <section className="chat-pane-background relative flex flex-1 flex-col overflow-hidden">
          <div
            className={
              settings
                ? "hidden"
                : mode === "study"
                  ? "flex min-h-0 flex-1 flex-col"
                  : "hidden"
            }
          >
            <CourseWorkspace
              runTurn={connected ? askTurn : undefined}
              retrieve={askRetrieve}
              generateLesson={connected ? generateLesson : undefined}
            />
          </div>

          <div
            className={
              settings
                ? "hidden"
                : mode === "practice"
                  ? "flex min-h-0 flex-1 flex-col"
                  : "hidden"
            }
          >
            {courseId ? (
              <PracticeWorkspace
                courseId={courseId}
                questions={questions}
                gradeAnswer={connected ? gradeAnswer : undefined}
              />
            ) : (
              <p className="m-auto max-w-[42ch] px-6 text-center text-[12.5px] leading-relaxed text-content/45">
                Practice draws on the questions in a lesson. Open a course and
                generate one first.
              </p>
            )}
          </div>

          {settings ? <SettingsView section={settings} /> : null}
        </section>
      </main>
    </div>
  );
}
