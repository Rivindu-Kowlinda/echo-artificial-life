import {
  ArrowUpRight,
  ArrowRight,
  Maximize2,
  Activity,
  Dna,
  Globe,
  Heart,
  Pipette,
  ExternalLink,
} from "lucide-react";
import type { Snapshot } from "../../../shared/types";
import { World } from "../components/World";
import { Brain } from "../components/Brain";
import {
  Panel,
  MetricCard,
  Meter,
  Badge,
  Chart,
  EventFeed,
  OrganismGlyph,
  EmptySelection,
} from "../components/ui";
import { eid, fmt, send } from "../store";
export function Overview({
  s,
  navigate,
}: {
  s: Snapshot;
  navigate: (v: string) => void;
}) {
  const m = s.metrics.at(-1)!,
    o = s.selected;
  const generations = s.organisms.map((o) => o.generation);
  return (
    <div className="view overview-view">
      <div className="metrics-grid">
        <MetricCard
          label="Living organisms"
          value={s.organisms.length}
          detail={
            <>
              <i className="status-dot" />{" "}
              {s.organisms.filter((o) => o.role === "forager").length} foragers{" "}
              <span className="divider">/</span>{" "}
              {s.organisms.filter((o) => o.role === "hunter").length} hunters
            </>
          }
          series={s.metrics.slice(-50).map((m) => m.population)}
        />
        <MetricCard
          label="Average energy"
          value={m.energy.toFixed(1)}
          unit="EU"
          color="blue"
          detail="Measured across living organisms"
          series={s.metrics.slice(-50).map((m) => m.energy)}
        />
        <MetricCard
          label="Living generations"
          value={
            generations.length
              ? `${Math.min(...generations)} — ${Math.max(...generations)}`
              : "—"
          }
          color="purple"
          detail="Overlapping ancestral generations"
          series={s.metrics.slice(-50).map((m) => m.generation)}
        />
        <MetricCard
          label="Life, continued"
          value={s.births}
          unit="births"
          color="amber"
          detail={`${s.deaths} deaths · ${s.food.length} available resources`}
          series={s.metrics.slice(-50).map((m) => m.births)}
        />
      </div>
      <div className="observatory-grid">
        <Panel
          className="world-panel"
          title="The living world"
          eyebrow="ECOSYSTEM OBSERVATORY"
          action={
            <button
              className="text-button"
              onClick={() => navigate("Ecosystem")}
            >
              Explore ecosystem <ArrowUpRight size={14} />
            </button>
          }
        >
          <World snapshot={s} onExpand={() => navigate("Ecosystem")} />
          <div className="world-panel-footer">
            <span>
              <i className="status-dot" /> Neural control active
            </span>
            <span>
              Continuous 2D world <i>·</i> 20 simulation ticks / second
            </span>
            <span>{s.config.scenario}</span>
          </div>
        </Panel>
        <Panel
          className="selected-panel"
          eyebrow="UNDER OBSERVATION"
          title={o ? eid(o.id) : "No selection"}
          action={
            o && (
              <Badge tone={o.alive ? "green" : "red"}>
                {o.alive ? "ALIVE" : "DECEASED"}
              </Badge>
            )
          }
        >
          {o ? (
            <>
              <div className="organism-portrait">
                <OrganismGlyph organism={o} size={185} />
                <span className="cross-mark a">+</span>
                <span className="cross-mark b">+</span>
                <div>
                  <b>{o.name}</b>
                  <span>
                    {o.role} <i>·</i> generation {o.generation}
                  </span>
                </div>
              </div>
              <div className="selected-stats">
                <Meter
                  label="Energy reserves"
                  value={o.energy}
                  max={180}
                  detail={`${o.energy.toFixed(1)} / 180`}
                />
                <div className="inline-stats">
                  <span>
                    Age<b>{o.age.toFixed(1)}s</b>
                  </span>
                  <span>
                    Health<b>{o.health.toFixed(0)}%</b>
                  </span>
                  <span>
                    State<b className="mint-text">{o.behaviour}</b>
                  </span>
                </div>
              </div>
              <button
                className="neural-preview"
                onClick={() => navigate("Neural Lab")}
                aria-label="Open this organism's neural network"
              >
                <div className="neural-preview-label">
                  <span>
                    <Activity size={12} /> NEURAL ACTIVITY
                  </span>
                  <ArrowUpRight size={14} />
                </div>
                <Brain
                  organism={o}
                  mini
                  signals={o.alive && !s.paused && !s.replay}
                />
                <div className="neural-preview-footer">
                  <span>24 → 32 → 24 → 16 → 7</span>
                  <span>
                    {!o.alive
                      ? "FINAL INFERENCE"
                      : s.replay
                        ? "RECORDED"
                        : s.paused
                          ? "PAUSED"
                          : "LIVE INFERENCE"}
                  </span>
                </div>
              </button>
              <button
                className="inspect-button"
                onClick={() => navigate("Organism Inspector")}
              >
                Inspect lifeform <ArrowRight size={14} />
              </button>
            </>
          ) : (
            <EmptySelection />
          )}
        </Panel>
      </div>
      <div className="overview-bottom">
        <Panel
          title="Population pulse"
          eyebrow="A CHANGING EQUILIBRIUM"
          action={
            <button
              className="icon-button"
              title="Open population analytics"
              onClick={() => navigate("Intelligence Analytics")}
            >
              <ArrowUpRight size={15} />
            </button>
          }
        >
          <div className="chart-legend">
            <span>
              <i className="mint" />
              Foragers
            </span>
            <span>
              <i className="purple" />
              Hunters
            </span>
            <b>{s.organisms.length} living</b>
          </div>
          <Chart data={s.metrics.slice(-120)} height={158} />
        </Panel>
        <Panel
          title="Signals from the biosphere"
          eyebrow="LIVE EVENT STREAM"
          action={
            <button
              className="icon-button"
              title="View behaviour monitor"
              onClick={() => navigate("Behaviour Monitor")}
            >
              <ArrowUpRight size={15} />
            </button>
          }
        >
          <EventFeed
            events={s.events}
            limit={4}
            onSelect={(e) => {
              if (e.organism) send({ type: "select", id: e.organism });
              navigate("Behaviour Monitor");
            }}
          />
        </Panel>
        <Panel
          title="Evolution in motion"
          eyebrow="INHERITANCE & VARIATION"
          action={<Dna size={17} className="purple-text" />}
        >
          <div className="evolution-number">
            {s.archived
              .filter((o) => o.parent !== null)
              .reduce((n, o) => n + o.mutations, 0)
              .toLocaleString()}
            <span>inherited parameter mutations</span>
          </div>
          <div className="evolution-small">
            <span>
              Speed-trait deviation<b>{m.diversity.toFixed(4)}</b>
            </span>
            <span>
              Resources / organism / min<b>{m.fitness.toFixed(2)}</b>
            </span>
          </div>
          <p className="fine-print">
            Variation is measured. Adaptation is a possibility, not a promise.
          </p>
          <button
            className="text-button"
            onClick={() => navigate("Evolution Lab")}
          >
            Explore lineages <ArrowRight size={13} />
          </button>
        </Panel>
      </div>
      <div className="observatory-footnote">
        <span>
          <Globe size={12} /> A closed world. An open question.
        </span>
        <span>EU = arbitrary energy units. All values are simulated.</span>
      </div>
    </div>
  );
}
