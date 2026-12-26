import { useState, useEffect } from "react";
import { X, Play, Pause, ChevronDown, ArrowUpRight, Orbit } from "lucide-react";
import { World } from "../components/World";
import { Brain } from "../components/Brain";
import type { Snapshot } from "../../../shared/types";
import { send, eid, formatTime } from "../store";
const modes = [
  "Ecosystem documentary",
  "Follow a life",
  "Inside the brain",
  "Predator encounter",
  "Evolution time-lapse",
  "Dual consciousness",
];
export function Spectator({
  s,
  onClose,
}: {
  s: Snapshot;
  onClose: () => void;
}) {
  const [mode, setMode] = useState(modes[0]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  useEffect(() => {
    if (mode !== "Evolution time-lapse") return;
    const speed = s.speed;
    send({ type: "speed", value: 4 });
    return () => send({ type: "speed", value: speed });
  }, [mode]);
  useEffect(() => {
    if (mode === "Predator encounter" && s.tick % 100 < 3) {
      const hunter = s.organisms.find(
        (o) =>
          o.role === "hunter" &&
          (o.behaviour === "Pursuing" || o.behaviour === "Hunting"),
      );
      if (hunter && hunter.id !== s.selected?.id)
        send({ type: "select", id: hunter.id });
    }
  }, [s.tick, mode]);
  return (
    <div className={`spectator ${mode === "Dual consciousness" ? "dual" : ""}`}>
      <div className="spectator-content">
        {mode !== "Inside the brain" && (
          <World
            snapshot={s}
            cinematic={
              mode === "Ecosystem documentary" ||
              mode === "Evolution time-lapse"
            }
            follow={
              mode === "Follow a life" ||
              mode === "Predator encounter" ||
              mode === "Dual consciousness"
            }
          />
        )}
        {(mode === "Inside the brain" || mode === "Dual consciousness") &&
          s.selected && <Brain organism={s.selected} signals={!s.paused} />}
      </div>
      <div className="spectator-top">
        <div className="spectator-brand">
          <Orbit size={22} />
          <span>
            ECHO <small>FIELD OBSERVATIONS</small>
          </span>
        </div>
        <label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            aria-label="Spectator viewing mode"
          >
            {modes.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <button onClick={onClose}>
          <X size={16} /> Exit spectator
        </button>
      </div>
      <div className="spectator-story">
        <div className="eyebrow">
          {s.config.scenario.toUpperCase()} / {formatTime(s.time)}
        </div>
        <h1>
          {mode === "Inside the brain"
            ? "The architecture of a decision."
            : mode === "Dual consciousness"
              ? "One life. Two perspectives."
              : mode === "Predator encounter"
                ? "An encounter changes everything."
                : mode === "Evolution time-lapse"
                  ? "Life writes its next chapter."
                  : "Somewhere, a new pattern emerges."}
        </h1>
        <p>
          {s.selected
            ? `${eid(s.selected.id)} · ${s.selected.role} · generation ${s.selected.generation} · ${s.selected.behaviour.toLowerCase()}`
            : "A continuous, evolving artificial ecosystem."}
        </p>
      </div>
      <div className="spectator-controls">
        <button onClick={() => send({ type: "pause", value: !s.paused })}>
          {s.paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
        <span>{s.organisms.length} living organisms</span>
        <span>{s.births} births</span>
        <span>{s.speed}× time</span>
        <span className="mint-text">
          {s.paused ? "PAUSED" : "LIVE OBSERVATION"}
        </span>
      </div>
    </div>
  );
}
