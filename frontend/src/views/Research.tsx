import { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Dna,
  GitBranch,
  Heart,
  Route,
  Activity,
  Download,
  ChevronRight,
  History,
  FlaskConical,
  Target,
  Radio,
  Play,
  Pause,
} from "lucide-react";
import {
  INPUTS,
  OUTPUTS,
  LAYERS,
  type Snapshot,
  type SimEvent,
  type Metric,
} from "../../../shared/types";
import { World } from "../components/World";
import { Brain } from "../components/Brain";
import {
  Panel,
  Meter,
  Badge,
  MetricCard,
  Chart,
  EventFeed,
  OrganismGlyph,
  EmptySelection,
} from "../components/ui";
import { send, eid, formatTime, download } from "../store";
import { infer } from "../../../shared/neural";
export function Inspector({
  s,
  navigate,
}: {
  s: Snapshot;
  navigate: (v: string) => void;
}) {
  const o = s.selected;
  if (!o) return <EmptySelection />;
  const total = Object.values(o.signature).reduce((a, b) => a + b, 0);
  return (
    <div className="view inspector-view">
      <div className="profile-hero panel">
        <div className="profile-portrait">
          <OrganismGlyph organism={o} size={240} />
        </div>
        <div className="profile-title">
          <div className="eyebrow">ORGANISM PROFILE / {eid(o.id)}</div>
          <h2>
            {o.name}
            <Badge tone={o.alive ? "green" : "red"}>
              {o.alive ? "LIVING" : "DECEASED"}
            </Badge>
          </h2>
          <p>
            {o.role} · Generation {o.generation} · Born at {formatTime(o.birth)}
          </p>
          <div className="button-row">
            <button
              className="primary-button"
              onClick={() => navigate("Neural Lab")}
            >
              Explore neural network <ArrowUpRight size={14} />
            </button>
            <button onClick={() => navigate("Ecosystem")}>
              Follow life <ArrowRight size={14} />
            </button>
          </div>
          {o.edited && <Badge tone="amber">Experimental variant</Badge>}
        </div>
        <div className="profile-vitals">
          <Meter
            label="Energy"
            value={o.energy}
            max={180}
            detail={`${o.energy.toFixed(2)} / 180`}
          />
          <Meter
            label="Health"
            value={o.health}
            max={100}
            detail={`${o.health.toFixed(1)}%`}
            color="blue"
          />
          <Meter
            label="Lifespan progress"
            value={o.age}
            max={o.genes.lifespan}
            detail={`${o.age.toFixed(1)} / ${o.genes.lifespan.toFixed(0)}s`}
            color="purple"
          />
        </div>
      </div>
      <div className="research-grid three">
        <Panel title="Biology & inherited traits" eyebrow="PHYSICAL STATE">
          <div className="key-values">
            {Object.entries({
              Status: o.alive ? "Alive" : o.deathCause,
              Position: `${o.x.toFixed(1)}, ${o.y.toFixed(1)}`,
              Orientation: `${o.angle.toFixed(3)} rad`,
              Speed: `${o.speed.toFixed(3)} u/s`,
              Behaviour: o.behaviour,
              "Reproduction eligible":
                o.alive &&
                o.age > 12 &&
                o.energy >= s.config.reproductionThreshold &&
                s.time - o.lastBirth > 18 &&
                o.outputs[6] > 0.5
                  ? "Yes"
                  : "No",
              ...Object.fromEntries(
                Object.entries(o.genes).map(([k, v]) => [
                  `${k} trait`,
                  v.toFixed(4),
                ]),
              ),
            }).map(([k, v]) => (
              <span key={k}>
                {k}
                <b>{v}</b>
              </span>
            ))}
          </div>
        </Panel>
        <Panel title="A life, measured" eyebrow="PERFORMANCE">
          <div className="key-values">
            {Object.entries({
              "Resources / prey consumed": o.food,
              "Distance travelled": `${o.distance.toFixed(1)} units`,
              "Threat encounters": o.encounters,
              "Left threat range": o.escapes,
              "Successful hunts": o.kills,
              Offspring: o.children.length,
              "Energy acquired": o.gained.toFixed(2),
              "Energy expended": o.spent.toFixed(2),
              "Survival duration": `${o.age.toFixed(2)}s`,
              "Resource rate": `${((o.food / Math.max(o.age, 1)) * 60).toFixed(2)} / min`,
            }).map(([k, v]) => (
              <span key={k}>
                {k}
                <b>{v}</b>
              </span>
            ))}
          </div>
          <p className="fine-print">
            Leaving detection range is an observed separation, not proof of
            intentional escape.
          </p>
        </Panel>
        <Panel
          title="Behaviour signature"
          eyebrow="OBSERVED ACTION DISTRIBUTION"
        >
          {Object.entries(o.signature)
            .sort((a, b) => b[1] - a[1])
            .map(([label, value]) => (
              <Meter
                key={label}
                label={label}
                value={value}
                max={total}
                detail={`${((value / Math.max(1, total)) * 100).toFixed(1)}%`}
                color={label === "Evading" ? "purple" : "mint"}
              />
            ))}
          <div className="profile-neural">
            <Brain organism={o} mini />
          </div>
          <div className="neural-profile-meta">
            <span>103 neurons</span>
            <span>2,111 parameters</span>
            <span>tanh / sigmoid</span>
          </div>
        </Panel>
      </div>
      <div className="research-grid two">
        <Panel title="Life story" eyebrow="FROM RECORDED EVENTS">
          <p className="life-story">
            {o.name} was {o.parent ? "born" : "introduced"} in generation{" "}
            {o.generation}. Over {o.age.toFixed(1)} simulation seconds, it
            consumed {o.food} resources{o.role === "hunter" ? " / prey" : ""},
            encountered {o.encounters} threats, and produced {o.children.length}{" "}
            offspring.{" "}
            {o.alive
              ? "Its story is still unfolding."
              : `Its life ended through ${o.deathCause?.toLowerCase()}.`}
          </p>
          <EventFeed
            events={s.events.filter((e) => e.organism === o.id)}
            limit={6}
          />
        </Panel>
        <Panel title="Relationships" eyebrow="REAL ANCESTRY">
          <div className="lineage-family">
            {o.parent ? (
              <button onClick={() => send({ type: "select", id: o.parent })}>
                <GitBranch size={16} />
                <span>
                  Parent<b>{eid(o.parent)}</b>
                </span>
                <ChevronRight size={14} />
              </button>
            ) : (
              <p className="muted">Founder · no recorded parent</p>
            )}
            <div className="family-self">
              <Dna size={18} />
              {eid(o.id)} <Badge>GEN {o.generation}</Badge>
            </div>
            {o.children.map((id) => (
              <button key={id} onClick={() => send({ type: "select", id })}>
                <GitBranch size={15} />
                <span>
                  Offspring<b>{eid(id)}</b>
                </span>
                <ChevronRight size={14} />
              </button>
            ))}
            {!o.children.length && <p className="muted">No offspring yet.</p>}
          </div>
          <button
            className="text-button"
            onClick={() => navigate("Evolution Lab")}
          >
            Open lineage explorer <ArrowRight size={13} />
          </button>
        </Panel>
      </div>
      <Panel title="Compare this lifeform" eyebrow="PAIRED OBSERVATION">
        <div className="comparison-select">
          <select
            aria-label="Compare organism profiles"
            value={s.comparison?.id ?? ""}
            onChange={(e) =>
              send({ type: "compare", id: Number(e.target.value) })
            }
          >
            <option value="">Select another organism</option>
            {s.archived
              .filter((a) => a.id !== o.id)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {eid(a.id)} · gen {a.generation}
                </option>
              ))}
          </select>
          <button onClick={() => navigate("Neural Lab")}>
            Compare neural parameters <ArrowRight size={13} />
          </button>
        </div>
        {s.comparison && (
          <table>
            <thead>
              <tr>
                <th>Measurement</th>
                <th>{eid(o.id)}</th>
                <th>{eid(s.comparison.id)}</th>
                <th>Difference</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  "energy",
                  "health",
                  "age",
                  "food",
                  "distance",
                  "encounters",
                  "kills",
                ] as const
              ).map((k) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td>{o[k].toFixed(2)}</td>
                  <td>{s.comparison![k].toFixed(2)}</td>
                  <td>{(o[k] - s.comparison![k]).toFixed(2)}</td>
                </tr>
              ))}
              {Object.keys(o.genes).map((k) => (
                <tr key={k}>
                  <td>{k} trait</td>
                  <td>{o.genes[k as keyof typeof o.genes].toFixed(4)}</td>
                  <td>
                    {s.comparison!.genes[k as keyof typeof o.genes].toFixed(4)}
                  </td>
                  <td>
                    {(
                      o.genes[k as keyof typeof o.genes] -
                      s.comparison!.genes[k as keyof typeof o.genes]
                    ).toFixed(4)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
}
export function Behaviour({ s }: { s: Snapshot }) {
  const [chosen, setChosen] = useState<SimEvent | null>(null);
  const live = s.selected;
  if (!live) return <EmptySelection />;
  const event = chosen?.organism === live.id ? chosen : null;
  const o = event?.trace
    ? {
        ...live,
        sensors: event.trace.sensors,
        outputs: event.trace.outputs,
        activations: event.trace.activations,
        brain: event.trace.brain,
        x: event.trace.x,
        y: event.trace.y,
        energy: event.trace.energy,
        speed: event.trace.speed,
        angle: event.trace.angle,
      }
    : live;
  return (
    <div className="view">
      <div className="trace-header">
        <span className="eyebrow">THE OBSERVABLE DECISION CHAIN</span>
        <Badge tone={event ? "amber" : "green"}>
          {event
            ? `EVENT AT ${formatTime(event.time)}`
            : s.replay
              ? "RECORDED CHECKPOINT"
              : !live.alive
                ? "FINAL STATE"
                : "LIVE STATE"}
        </Badge>
        {event && (
          <button onClick={() => setChosen(null)}>Return to live inputs</button>
        )}
      </div>
      <div className="decision-chain">
        {[
          ["01", "Sense", `${o.sensors.length} environmental inputs`],
          ["02", "Infer", "4 dense computational layers"],
          ["03", "Act", `${o.outputs.length} motor intentions`],
          ["04", "Observe", event ? event.type : live.behaviour],
        ].map(([n, t, d], i) => (
          <div key={n}>
            <span>{n}</span>
            <div>
              <h3>{t}</h3>
              <p>{d}</p>
            </div>
            {i < 3 && <ArrowRight size={18} />}
          </div>
        ))}
      </div>
      <div className="research-grid three">
        <Panel title="Sensory state" eyebrow="EXACT NETWORK INPUTS">
          <div className="sensor-list">
            {INPUTS.map((label, i) => (
              <Meter
                key={i}
                label={label}
                value={o.sensors[i]}
                color={o.sensors[i] < 0 ? "purple" : "mint"}
              />
            ))}
          </div>
        </Panel>
        <Panel title="Inference → control" eyebrow="NUMERICAL ACTIVATIONS">
          <div className="behaviour-brain">
            <Brain organism={o} mini />
          </div>
          {OUTPUTS.map((label, i) => (
            <Meter
              key={label}
              label={label}
              value={o.outputs[i]}
              color={i === 1 ? "purple" : "mint"}
            />
          ))}
          <p className="fine-print">
            Turning ∈ [−1, 1]. Other outputs ∈ [0, 1]. Physical constraints gate
            consumption and reproduction.
          </p>
          <div className="key-values">
            <span>
              Executed speed<b>{o.speed.toFixed(3)} units/s</b>
            </span>
            <span>
              Orientation<b>{o.angle.toFixed(3)} rad</b>
            </span>
            <span>
              Energy reserves<b>{o.energy.toFixed(3)}</b>
            </span>
          </div>
        </Panel>
        <Panel title="Observable consequences" eyebrow={eid(live.id)}>
          <World snapshot={s} follow />
          <div className="interpretation">
            <Radio size={17} />
            <p>
              Food proximity is <b>{o.sensors[5].toFixed(3)}</b>; threat
              proximity is <b>{o.sensors[9].toFixed(3)}</b>. The network outputs{" "}
              <b>{o.outputs[0].toFixed(3)}</b> thrust and{" "}
              <b>{o.outputs[1].toFixed(3)}</b> turning.{" "}
              {event
                ? "The recorded event appears below."
                : `The observed action is classified as ${live.behaviour.toLowerCase()}.`}
            </p>
          </div>
          <p className="fine-print">
            A measurement-based description, not a claim about thoughts or
            motives. The world above remains {s.replay ? "recorded" : "live"}.
          </p>
          {event && (
            <div className="selected-event">
              <time>{formatTime(event.time)}</time>
              <h3>{event.message}</h3>
              <button
                onClick={() => download(event, `echo-event-${event.id}.json`)}
              >
                <Download size={13} /> Export exact trace
              </button>
            </div>
          )}
        </Panel>
      </div>
      <Panel
        title="Action history"
        eyebrow="SELECT AN EVENT TO RECONSTRUCT ITS INFERENCE"
      >
        <EventFeed
          events={s.events.filter((e) => e.organism === live.id && e.trace)}
          limit={20}
          onSelect={setChosen}
        />
        <p className="fine-print">
          Event traces capture the exact inference used for the action.
          Post-action energy and position are recorded separately. Bounded event
          window: latest 350 in the engine; latest 90 shown.
        </p>
      </Panel>
    </div>
  );
}
export function Evolution({
  s,
  navigate,
}: {
  s: Snapshot;
  navigate: (v: string) => void;
}) {
  const [founders, setFounders] = useState(false),
    [query, setQuery] = useState("");
  const o = s.selected;
  const family = o
    ? s.archived.filter(
        (a) =>
          a.id === o.id ||
          a.id === o.parent ||
          a.parent === o.id ||
          (a.parent === o.parent && o.parent !== null),
      )
    : [];
  const list = s.archived
    .filter(
      (a) =>
        (founders || a.parent !== null) &&
        eid(a.id).toLowerCase().includes(query.toLowerCase()),
    )
    .slice(-80)
    .reverse();
  return (
    <div className="view">
      <div className="metrics-grid">
        <MetricCard
          label="Maximum living generation"
          value={Math.max(0, ...s.organisms.map((o) => o.generation))}
          detail="Defined by parentage"
          color="purple"
        />
        <MetricCard
          label="Recorded births"
          value={s.births}
          detail={`${s.archived.filter((o) => o.children.length).length} reproductive organisms`}
        />
        <MetricCard
          label="Parameter mutations"
          value={s.archived.reduce((n, o) => n + o.mutations, 0)}
          detail="Actual inherited weight and bias changes"
          color="blue"
        />
        <MetricCard
          label="Trait variation"
          value={s.metrics.at(-1)!.diversity.toFixed(4)}
          detail="Standard deviation of speed trait"
          color="amber"
        />
      </div>
      <Panel
        title="The branches of a digital life"
        eyebrow="LINEAGE EXPLORER"
        action={
          <button onClick={() => setFounders(!founders)}>
            {founders ? "Hide founders" : "Include founders"}
          </button>
        }
      >
        <div className="lineage-tree">
          {family.length ? (
            family
              .sort((a, b) => a.generation - b.generation)
              .map((a) => (
                <button
                  key={a.id}
                  className={`lineage-node ${a.id === o?.id ? "selected" : ""} ${a.alive ? "" : "deceased"}`}
                  onClick={() => send({ type: "select", id: a.id })}
                >
                  <span>
                    {a.parent ? (
                      <>
                        <GitBranch size={14} /> {eid(a.parent)} →
                      </>
                    ) : (
                      "FOUNDER"
                    )}
                  </span>
                  <Dna size={22} />
                  <b>{eid(a.id)}</b>
                  <small>
                    Generation {a.generation} ·{" "}
                    {a.alive ? "living" : "deceased"}
                  </small>
                  <small>
                    {a.children.length} offspring · {a.mutations} mutations
                  </small>
                </button>
              ))
          ) : (
            <p className="muted">Select an organism to reveal its family.</p>
          )}
        </div>
        <div className="lineage-search">
          <input
            aria-label="Search lineage IDs"
            placeholder="Find a lineage by ID…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span>{s.archived.length} recorded organisms</span>
        </div>
        <div className="lineage-roster">
          {list.map((a) => (
            <button
              key={a.id}
              onClick={() => send({ type: "select", id: a.id })}
            >
              <span className={`status-dot ${a.alive ? "" : "dead"}`} />
              <b>{eid(a.id)}</b>
              <span>G{a.generation}</span>
              <small>{a.parent ? `← ${eid(a.parent)}` : "founder"}</small>
            </button>
          ))}
          {!list.length && (
            <div className="empty">
              <GitBranch />
              <h3>The next branch is yet to grow.</h3>
              <p>
                Offspring appear when neural intention, age, energy, and
                cooldown permit reproduction.
              </p>
            </div>
          )}
        </div>
      </Panel>
      <div className="research-grid two">
        <Panel
          title="Inherited differences"
          eyebrow={
            o
              ? `${eid(o.id)} / ${o.mutations.length} MUTATIONS`
              : "MUTATION INSPECTOR"
          }
          action={
            o?.parent && (
              <button
                onClick={() => {
                  send({ type: "compare", id: o.parent });
                  navigate("Neural Lab");
                }}
              >
                Compare with parent <ArrowUpRight size={13} />
              </button>
            )
          }
        >
          {o?.mutations.length ? (
            <div className="scroll-table">
              <table>
                <thead>
                  <tr>
                    <th>Parameter</th>
                    <th>Parent</th>
                    <th>Offspring</th>
                    <th>Δ</th>
                  </tr>
                </thead>
                <tbody>
                  {o.mutations.map((m, i) => (
                    <tr key={i}>
                      <td>
                        L{m.layer + 1} {m.kind} [{m.index}]
                      </td>
                      <td>{m.before.toFixed(4)}</td>
                      <td>{m.after.toFixed(4)}</td>
                      <td
                        className={
                          m.after > m.before ? "mint-text" : "purple-text"
                        }
                      >
                        {(m.after - m.before).toFixed(4)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty muted">
              This organism has no inherited mutations. Select an offspring to
              inspect its parameter changes.
            </p>
          )}
        </Panel>
        <Panel
          title="Generations, compared"
          eyebrow="OBSERVED SURVIVAL & REPRODUCTION"
        >
          <table>
            <thead>
              <tr>
                <th>Generation</th>
                <th>Recorded</th>
                <th>Living</th>
                <th>Avg age</th>
                <th>Offspring</th>
              </tr>
            </thead>
            <tbody>
              {Array.from(new Set(s.archived.map((o) => o.generation)))
                .sort((a, b) => a - b)
                .map((g) => {
                  const a = s.archived.filter((o) => o.generation === g);
                  return (
                    <tr key={g}>
                      <td>G{g}</td>
                      <td>{a.length}</td>
                      <td>{a.filter((o) => o.alive).length}</td>
                      <td>
                        {(a.reduce((n, o) => n + o.age, 0) / a.length).toFixed(
                          1,
                        )}
                        s
                      </td>
                      <td>{a.reduce((n, o) => n + o.children.length, 0)}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
          <p className="fine-print">
            Living and deceased individuals are included. Younger generations
            have had less time to survive and reproduce; these are not
            controlled fitness comparisons.
          </p>
          <Chart data={s.metrics} fields={["diversity"]} height={175} />
          <span className="chart-label">
            Inherited speed-trait standard deviation
          </span>
        </Panel>
      </div>
    </div>
  );
}
export function Analytics({ s }: { s: Snapshot }) {
  const [range, setRange] = useState(120);
  const data = s.metrics.filter((m) => m.time >= s.time - range),
    m = s.metrics.at(-1)!;
  const distribution = s.organisms.reduce<Record<string, number>>((a, o) => {
    a[o.behaviour] = (a[o.behaviour] ?? 0) + 1;
    return a;
  }, {});
  const exportCSV = () => {
    const keys = Object.keys(m) as (keyof Metric)[];
    download(
      [
        keys.join(","),
        ...s.metrics.map((row) => keys.map((k) => row[k]).join(",")),
      ].join("\n"),
      "echo-measurements.csv",
      "text/csv",
    );
  };
  return (
    <div className="view">
      <div className="section-toolbar">
        <div className="segmented">
          {[60, 120, 600, 1800].map((t) => (
            <button
              key={t}
              className={range === t ? "active" : ""}
              onClick={() => setRange(t)}
            >
              {t / 60} min
            </button>
          ))}
        </div>
        <button onClick={exportCSV}>
          <Download size={14} /> Export metrics CSV
        </button>
      </div>
      <div className="metrics-grid">
        <MetricCard
          label="Resources consumed"
          value={m.consumed}
          detail="Cumulative resource / prey count"
        />
        <MetricCard
          label="Mean living age"
          value={m.age.toFixed(1)}
          unit="s"
          detail="Cross-sectional population mean"
          color="blue"
        />
        <MetricCard
          label="Mean completed lifespan"
          value={s.deaths ? m.lifespan.toFixed(1) : "—"}
          unit={s.deaths ? "s" : undefined}
          detail={
            s.deaths ? "Deceased organisms only" : "No completed lifespans yet"
          }
          color="purple"
        />
        <MetricCard
          label="Acquisition rate"
          value={m.fitness.toFixed(2)}
          unit="/ min"
          detail="Mean per-organism resource rate"
          color="amber"
        />
      </div>
      <div className="research-grid two">
        {[
          { title: "Population through time", fields: ["foragers", "hunters"] },
          {
            title: "Energy & environmental resources",
            fields: ["energy", "food"],
          },
          { title: "Births & deaths", fields: ["births", "deaths"] },
          {
            title: "Generation & trait variation",
            fields: ["generation", "diversity"],
          },
        ].map((c) => (
          <Panel title={c.title} eyebrow="MEASURED TIME SERIES" key={c.title}>
            <div className="chart-legend">
              {c.fields.map((f, i) => (
                <span key={f}>
                  <i className={i ? "purple" : "mint"} />
                  {f}
                </span>
              ))}
            </div>
            <Chart
              data={data}
              fields={c.fields as (keyof Metric)[]}
              height={230}
            />
          </Panel>
        ))}
      </div>
      <div className="research-grid three">
        <Panel title="Current behaviour" eyebrow="POPULATION DISTRIBUTION">
          {Object.entries(distribution)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => (
              <Meter
                key={k}
                label={k}
                value={v}
                max={s.organisms.length}
                detail={`${v} organisms`}
              />
            ))}
        </Panel>
        <Panel
          title="Neural activation distribution"
          eyebrow={
            s.selected
              ? `${eid(s.selected.id)} · ACTUAL ACTIVATIONS`
              : "SELECT AN ORGANISM"
          }
        >
          {s.selected?.activations.map((a, l) => (
            <Meter
              key={l}
              label={
                l === 0
                  ? "Sensory input"
                  : l === 4
                    ? "Motor output"
                    : `Hidden layer ${l}`
              }
              value={a.reduce((n, v) => n + Math.abs(v), 0) / a.length}
              detail={(
                a.reduce((n, v) => n + Math.abs(v), 0) / a.length
              ).toFixed(4)}
            />
          ))}
          <p className="fine-print">
            Mean absolute activation by layer. This measurement does not
            establish intelligence or causal importance.
          </p>
        </Panel>
        <Panel title="Research notes" eyebrow="INTERPRETATION BOUNDARIES">
          <p className="muted">
            The simulation uses neural inference and mutation-based inheritance.
            There is no backpropagation, reinforcement learning, or
            within-lifetime training.
          </p>
          <p className="muted">
            Density and co-location alone do not establish cooperation.
            Behaviour labels describe measurable movement and interactions.
          </p>
          <Badge>SCIENTIFICALLY OBSERVABLE</Badge>
        </Panel>
      </div>
    </div>
  );
}
export function Replay({ s }: { s: Snapshot }) {
  const [index, setIndex] = useState(0),
    [playing, setPlaying] = useState(false);
  const playbackIndex = useRef(0);
  const chosen = s.replay
    ? s.history.findIndex((h) => h.tick === s.tick)
    : s.history.length - 1;
  // Replay traverses recorded one-second checkpoints, never re-simulates invented frames.
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const next = ++playbackIndex.current;
      if (next >= s.history.length) {
        setPlaying(false);
        return;
      }
      send({ type: "replay", index: next });
      setIndex(next);
    }, 650);
    return () => clearInterval(timer);
  }, [playing, s.history.length]);
  const play = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    playbackIndex.current =
      chosen >= s.history.length - 1 ? 0 : Math.max(0, chosen);
    send({ type: "replay", index: playbackIndex.current });
    setPlaying(true);
  };
  return (
    <div className="view">
      <div className="replay-banner">
        <History size={19} />
        <div>
          <h3>
            {s.replay
              ? "Inside a recorded moment"
              : "An archive of a living world"}
          </h3>
          <p>
            {s.replay
              ? `Recorded at ${formatTime(s.time)} · tick ${s.tick} · selected lifeform preserved as captured`
              : "The most recent 120 checkpoints are retained in memory, sampled once per simulation second."}
          </p>
        </div>
        <Badge tone={s.replay ? "amber" : "green"}>
          {s.replay ? "REPLAY" : "LIVE"}
        </Badge>
        <button
          onClick={() => {
            setPlaying(false);
            send({ type: "live" });
          }}
        >
          Return to live
        </button>
      </div>
      <div className="replay-world">
        <World snapshot={s} large />
      </div>
      <Panel
        title="Recorded time"
        eyebrow="EXACT WORLD & SELECTED NEURAL SNAPSHOTS"
      >
        <div className="timeline-controls">
          <button className="primary-button" onClick={play}>
            {playing ? <Pause size={15} /> : <Play size={15} />}{" "}
            {playing ? "Pause playback" : "Play archive"}
          </button>
          <button
            onClick={() => {
              const i = Math.max(0, chosen - 1);
              setIndex(i);
              send({ type: "replay", index: i });
            }}
          >
            Previous frame
          </button>
          <input
            type="range"
            aria-label="Recorded simulation time"
            min="0"
            max={Math.max(0, s.history.length - 1)}
            value={Math.max(0, chosen)}
            onChange={(e) => {
              const i = +e.target.value;
              setIndex(i);
              send({ type: "replay", index: i });
            }}
          />
          <button
            onClick={() => {
              const i = Math.min(s.history.length - 1, chosen + 1);
              setIndex(i);
              send({ type: "replay", index: i });
            }}
          >
            Next frame
          </button>
          <time>{formatTime(s.time)}</time>
        </div>
        <div className="timeline-marks">
          <span>{formatTime(s.history[0]?.time ?? 0)}</span>
          <span>{s.history.length} checkpoints · 1 second sampling</span>
          <span>{formatTime(s.history.at(-1)?.time ?? 0)}</span>
        </div>
      </Panel>
      <div className="research-grid two">
        <Panel
          title="Bookmarked moments"
          eyebrow="BIRTHS, ENCOUNTERS & ENVIRONMENTAL CHANGES"
        >
          <EventFeed
            events={s.events.filter((e) => e.type !== "feed")}
            limit={12}
            onSelect={(e) => {
              let best = 0;
              for (let i = 0; i < s.history.length; i++)
                if (s.history[i].time <= e.time) best = i;
              setIndex(best);
              send({ type: "replay", index: best });
            }}
          />
        </Panel>
        <Panel
          title={
            s.selected
              ? `${eid(s.selected.id)} · recorded neural state`
              : "Selected neural snapshot"
          }
          eyebrow={s.replay ? "HISTORICAL INFERENCE" : "LIVE INFERENCE"}
        >
          {s.selected ? (
            <>
              <div className="replay-brain">
                <Brain organism={s.selected} signals={!s.replay} />
              </div>
              <p className="fine-print">
                History preserves the lifeform selected at capture time. It does
                not fabricate historical brains for other organisms. Event
                traces provide exact action-time inputs and outputs; world
                checkpoints are sampled.
              </p>
            </>
          ) : (
            <EmptySelection />
          )}
        </Panel>
      </div>
    </div>
  );
}
