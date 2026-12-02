import { createRoot } from "react-dom/client";
import "../../../../styles/index.css";
import { CourseWorkspace } from "../CourseWorkspace";

/**
 * Dev-only visual harness for the first-run workspace. It opens the real store,
 * so an empty browser profile shows the empty state exactly as the app does.
 * The app build never imports this file.
 */
function Preview() {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background-base text-content">
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-11 shrink-0 items-center justify-end px-4">
          <span className="text-[12px] tracking-[0.02em] text-content/30">
            quireth
          </span>
        </header>
        <section className="chat-pane-background relative flex flex-1 flex-col overflow-hidden">
          <CourseWorkspace />
        </section>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root") as HTMLElement).render(<Preview />);
