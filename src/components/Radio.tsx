import { ConvexProvider, ConvexReactClient } from "convex/react";
import { Settings2 } from "lucide-react";
import { useState } from "react";
import { useRadio } from "../lib/useRadio";
import DemoQr from "./DemoQr";
import PlayOrb from "./PlayOrb";
import SettingsModal from "./Settings";
import Ticker from "./Ticker";

const convex = new ConvexReactClient(import.meta.env.PUBLIC_CONVEX_URL as string);

export default function RadioApp() {
  return (
    <ConvexProvider client={convex}>
      <Radio />
    </ConvexProvider>
  );
}

function Radio() {
  const r = useRadio();
  const [open, setOpen] = useState(false);
  const { settings, strings: t, status, playing, busy, ticker, line, firstVisit } = r;

  return (
    <div className="stage" data-playing={playing}>
      <div className="wash" aria-hidden="true" />
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" role="img" aria-label={t.brand} />
          <div className="brand-text">
            <span className="brand-name">{t.brand}</span>
            <span className="brand-tag">{t.tagline(t.cities[settings.city])}</span>
          </div>
        </div>
        <button type="button" className="icon-button" onClick={() => setOpen(true)} aria-label={t.settings}>
          <Settings2 className="icon" aria-hidden="true" />
        </button>
      </header>

      <main className="center">
        <PlayOrb
          status={status}
          playing={playing}
          busy={busy}
          label={playing || busy ? t.pause : t.play}
          onToggle={r.toggle}
        />
        <div className="readout">
          <Ticker text={ticker} fallback={t.tickerIdle} live={playing} />
          <p className="status-line" data-tone={line?.tone ?? "info"} role="status">
            {line?.text ?? " "}
          </p>
        </div>
      </main>

      <DemoQr heading={t.demoQr} />

      <audio {...r.audioProps} />

      <SettingsModal
        open={firstVisit || open}
        forced={firstVisit}
        settings={settings}
        onSave={(s) => {
          if (firstVisit) r.confirmSettings(s);
          else r.setSettings(s);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}
