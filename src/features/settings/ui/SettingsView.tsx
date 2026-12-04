import { AboutSettings } from "./AboutSettings";
import { AppearanceSettings } from "./AppearanceSettings";
import { GeneralSettings } from "./GeneralSettings";
import { ModelSettings } from "./ModelSettings";
import { settingsSection, type SettingsSectionId } from "./sections";
import { TutorSettings } from "./TutorSettings";

/**
 * The settings page. The rail owns navigation; this file owns only the page
 * that the chosen section renders, so a section can be read, changed and
 * dropped without touching the shell.
 */
export function SettingsView({ section }: { section: SettingsSectionId }) {
  const meta = settingsSection(section);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-none">
      <header className="mx-auto w-full max-w-[760px] shrink-0 px-8 pt-8 pb-6">
        <h1 className="text-[20px] leading-tight font-medium tracking-tight text-content/90">
          {meta.label}
        </h1>
        <p className="mt-1 max-w-[64ch] text-[11.5px] leading-relaxed text-content/40">
          {meta.description}
        </p>
      </header>

      <div className="mx-auto w-full max-w-[760px] px-8 pb-16">
        {section === "general" ? <GeneralSettings /> : null}
        {section === "appearance" ? <AppearanceSettings /> : null}
        {section === "tutor" ? <TutorSettings /> : null}
        {section === "model" ? <ModelSettings /> : null}
        {section === "about" ? <AboutSettings /> : null}
      </div>
    </div>
  );
}
