import { useEffect, useRef } from "react";
import type { City, Language, Level, Settings as SettingsT, Topic } from "../lib/profile";
import { STRINGS } from "../lib/i18n";

type Props = {
  open: boolean;
  settings: SettingsT;
  onChange: (s: SettingsT) => void;
  onClose: () => void;
};

function Segmented<T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="field">
      <legend className="field-label">{props.label}</legend>
      <div className="segmented" role="radiogroup" aria-label={props.label}>
        {props.options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={props.value === o.value}
            className="segment"
            onClick={() => props.onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function Settings({ open, settings, onChange, onClose }: Props) {
  const t = STRINGS[settings.language];
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const toggleTopic = (topic: Topic) => {
    const has = settings.topics.includes(topic);
    if (has && settings.topics.length === 1) return; // keep at least one topic
    onChange({
      ...settings,
      topics: has ? settings.topics.filter((x) => x !== topic) : [...settings.topics, topic],
    });
  };

  return (
    <>
      <div className="scrim" data-open={open} onClick={onClose} aria-hidden="true" />
      <aside className="sheet" data-open={open} aria-hidden={!open} aria-label={t.settings} inert={!open}>
        <header className="sheet-head">
          <h2 className="sheet-title">{t.settings}</h2>
          <button ref={closeRef} type="button" className="icon-button" onClick={onClose} aria-label={t.close}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <Segmented<Language>
          label={t.language}
          value={settings.language}
          options={[
            { value: "th", label: "ไทย" },
            { value: "en", label: "English" },
          ]}
          onChange={(language) => onChange({ ...settings, language })}
        />
        <Segmented<City>
          label={t.city}
          value={settings.city}
          options={(["chiang-mai", "bangkok"] as City[]).map((c) => ({ value: c, label: t.cities[c] }))}
          onChange={(city) => onChange({ ...settings, city })}
        />
        <Segmented<Level>
          label={t.level}
          value={settings.level}
          options={(["beginner", "intermediate", "advanced"] as Level[]).map((l) => ({
            value: l,
            label: t.levels[l],
          }))}
          onChange={(level) => onChange({ ...settings, level })}
        />
        <fieldset className="field">
          <legend className="field-label">{t.topics}</legend>
          <div className="chips">
            {(["ai", "agriculture", "science"] as Topic[]).map((topic) => (
              <button
                key={topic}
                type="button"
                className="chip"
                aria-pressed={settings.topics.includes(topic)}
                onClick={() => toggleTopic(topic)}
              >
                {t.topicNames[topic]}
              </button>
            ))}
          </div>
        </fieldset>
      </aside>
    </>
  );
}
