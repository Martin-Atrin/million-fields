import { Check, Cpu, FlaskConical, GraduationCap, Languages, MapPin, Sprout, Tags, X, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { City, Language, Level, Settings as SettingsT, Topic } from "../lib/profile";
import { STRINGS } from "../lib/i18n";

type Props = {
  open: boolean;
  /** First visit: the listener must confirm; Escape, backdrop and close do nothing. */
  forced: boolean;
  settings: SettingsT;
  onSave: (s: SettingsT) => void;
  onClose: () => void;
};

const TOPIC_ICONS: Record<Topic, LucideIcon> = { ai: Cpu, agriculture: Sprout, science: FlaskConical };

function Choice<T extends string>(props: {
  icon: LucideIcon;
  label: string;
  name: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const Icon = props.icon;
  return (
    <fieldset className="field">
      <legend className="field-label">
        <Icon className="field-icon" aria-hidden="true" />
        {props.label}
      </legend>
      <div className="segmented">
        {props.options.map((o) => (
          <label key={o.value} className="segment">
            <input
              type="radio"
              className="visually-hidden"
              name={props.name}
              value={o.value}
              checked={props.value === o.value}
              onChange={() => props.onChange(o.value)}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function SettingsModal({ open, forced, settings, onSave, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<SettingsT>(settings);
  const id = useId();
  const t = STRINGS[draft.language];

  // Start each opening from the live settings.
  useEffect(() => {
    if (open) setDraft(settings);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const dismiss = () => {
    if (!forced) onClose();
  };

  const toggleTopic = (topic: Topic) => {
    const has = draft.topics.includes(topic);
    if (has && draft.topics.length === 1) return; // keep at least one topic
    setDraft({ ...draft, topics: has ? draft.topics.filter((x) => x !== topic) : [...draft.topics, topic] });
  };

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={`${id}-title`}
      aria-describedby={forced ? `${id}-lede` : undefined}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClose={() => {
        // Some browsers close on a second Escape even when cancel is prevented.
        if (!open) return;
        if (forced) ref.current?.showModal();
        else onClose();
      }}
      onClick={(e) => e.target === ref.current && dismiss()}
    >
      <form
        className="modal-panel"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(draft);
        }}
      >
        <header className="modal-head">
          <div className="modal-titles">
            <h2 id={`${id}-title`} className="modal-title">
              {forced ? t.setupTitle : t.settings}
            </h2>
            {forced && (
              <p id={`${id}-lede`} className="modal-lede">
                {t.setupBody}
              </p>
            )}
          </div>
          {!forced && (
            <button type="button" className="icon-button" onClick={onClose} aria-label={t.close}>
              <X className="icon" aria-hidden="true" />
            </button>
          )}
        </header>

        <div className="modal-body">
          <Choice<Language>
            icon={Languages}
            label={t.language}
            name={`${id}-language`}
            value={draft.language}
            options={[
              { value: "th", label: "ไทย" },
              { value: "en", label: "English" },
            ]}
            onChange={(language) => setDraft({ ...draft, language })}
          />
          <Choice<City>
            icon={MapPin}
            label={t.city}
            name={`${id}-city`}
            value={draft.city}
            options={(["chiang-mai", "bangkok"] as City[]).map((c) => ({ value: c, label: t.cities[c] }))}
            onChange={(city) => setDraft({ ...draft, city })}
          />
          <Choice<Level>
            icon={GraduationCap}
            label={t.level}
            name={`${id}-level`}
            value={draft.level}
            options={(["beginner", "intermediate", "advanced"] as Level[]).map((l) => ({ value: l, label: t.levels[l] }))}
            onChange={(level) => setDraft({ ...draft, level })}
          />
          <fieldset className="field" aria-describedby={`${id}-topics-hint`}>
            <legend className="field-label">
              <Tags className="field-icon" aria-hidden="true" />
              {t.topics}
            </legend>
            <div className="chips">
              {(["ai", "agriculture", "science"] as Topic[]).map((topic) => {
                const on = draft.topics.includes(topic);
                const Icon = on ? Check : TOPIC_ICONS[topic];
                return (
                  <label key={topic} className="chip">
                    <input type="checkbox" className="visually-hidden" checked={on} onChange={() => toggleTopic(topic)} />
                    <Icon className="chip-icon" aria-hidden="true" />
                    <span>{t.topicNames[topic]}</span>
                  </label>
                );
              })}
            </div>
            <p id={`${id}-topics-hint`} className="field-hint">
              {t.topicsHint}
            </p>
          </fieldset>
        </div>

        <footer className="modal-foot">
          <button type="submit" className="button-primary">
            {forced ? t.start : t.save}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
