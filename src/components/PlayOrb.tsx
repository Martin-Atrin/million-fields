import { LoaderCircle, Pause, Play } from "lucide-react";
import type { Status } from "../lib/useRadio";
import Orb, { type OrbProps } from "./ui/orb";

// Orb colours come from tokens: the orb resolves var() through getComputedStyle.
const COLORS = ["var(--orb-1)", "var(--orb-2)", "var(--orb-3)"];

/** How the orb moves in each player state. Idle drifts, busy churns, playing swells, paused freezes. */
const LOOK: Record<"idle" | "busy" | "playing" | "paused", OrbProps> = {
  idle: { duration: 16, flow: 0.5, turbulence: 0.35, glow: 0.12, wobble: 0, shading: 0.1 },
  busy: { duration: 3.5, flow: 1, turbulence: 0.8, glow: 0.25, wobble: 0.35, shading: 0.05 },
  playing: { duration: 6, flow: 0.85, turbulence: 0.55, glow: 0.45, wobble: 0.7, chroma: 1.3, shading: 0.05 },
  paused: { duration: 16, flow: 0.5, turbulence: 0.35, glow: 0, wobble: 0, shading: 0.35, paused: true },
};

type Props = {
  status: Status;
  playing: boolean;
  busy: boolean;
  label: string;
  onToggle: () => void;
};

export default function PlayOrb({ status, playing, busy, label, onToggle }: Props) {
  const look = busy ? "busy" : playing ? "playing" : status === "paused" ? "paused" : "idle";
  const Icon = busy ? LoaderCircle : playing ? Pause : Play;

  return (
    <button type="button" className="orb-button" data-look={look} aria-label={label} aria-busy={busy} onClick={onToggle}>
      <span className="orb-waves" aria-hidden="true">
        <span />
        <span />
      </span>
      <span className="orb-ring" aria-hidden="true" />
      <span className="orb-body" aria-hidden="true">
        <Orb className="orb-canvas" size="100%" colors={COLORS} grain={0.5} rim={0.7} inner={0.22} contrast={1.15} specular={0.35} {...LOOK[look]} />
      </span>
      <span className="orb-icon" aria-hidden="true">
        <Icon className="orb-glyph" strokeWidth={busy ? 2.25 : 0} fill={busy ? "none" : "currentColor"} />
      </span>
    </button>
  );
}
