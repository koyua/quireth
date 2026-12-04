/**
 * The settings surface, in the order the rail shows it.
 *
 * A group is a heading, a section is a page. The list is deliberately short:
 * every entry here is a feature quireth actually has, not a slot kept from the
 * shell it was forked from.
 */

export type SettingsSectionId =
  | "general"
  | "appearance"
  | "tutor"
  | "model"
  | "about";

export type SettingsSection = {
  id: SettingsSectionId;
  label: string;
  description: string;
};

export type SettingsGroup = {
  id: string;
  label: string;
  sections: readonly SettingsSection[];
};

const SECTIONS: Record<SettingsSectionId, SettingsSection> = {
  general: {
    id: "general",
    label: "General",
    description: "Theme, interface scale and the defaults every turn starts from.",
  },
  appearance: {
    id: "appearance",
    label: "Appearance",
    description: "Palette, tint, glass and the background behind the shell.",
  },
  tutor: {
    id: "tutor",
    label: "Tutor",
    description: "How quireth teaches, how strictly it marks and what it calls you.",
  },
  model: {
    id: "model",
    label: "Model",
    description: "The provider, model and key every turn is sent through.",
  },
  about: {
    id: "about",
    label: "About",
    description: "Version, source, docs and the notices behind the build.",
  },
};

export const SETTINGS_GROUPS: readonly SettingsGroup[] = [
  {
    id: "app",
    label: "App",
    sections: [SECTIONS.general, SECTIONS.appearance],
  },
  {
    id: "learning",
    label: "Learning",
    sections: [SECTIONS.tutor, SECTIONS.model],
  },
  {
    id: "about",
    label: "About",
    sections: [SECTIONS.about],
  },
];

export const SETTINGS_SECTIONS: readonly SettingsSection[] =
  SETTINGS_GROUPS.flatMap((group) => group.sections);

export function settingsSection(id: SettingsSectionId): SettingsSection {
  return SECTIONS[id];
}
