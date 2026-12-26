import { useEffect, useRef, useState } from "react";
import {
  Crosshair,
  Maximize2,
  Minus,
  Plus,
  Scan,
  Route,
  LocateFixed,
  Layers,
  Wind,
  Eye,
  RotateCcw,
} from "lucide-react";
import type { Snapshot, OrganismView } from "../../../shared/types";
import { send, eid } from "../store";
export type Overlay = "species" | "energy" | "age" | "density" | "resources";
export function World({
  snapshot,
  large = false,
  follow = false,
  cinematic = false,
  onExpand,
}: {
  snapshot: Snapshot;
  large?: boolean;
  follow?: boolean;
  cinematic?: boolean;
  onExpand?: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    data = useRef(snapshot),
    camera = useRef({
      x: snapshot.config.worldSize / 2,
      y: snapshot.config.worldSize / 2,
      zoom: follow ? 1.8 : 1,
      targetZoom: follow ? 1.8 : 1,
    });
  data.current = snapshot;
  const [tracking, setTracking] = useState(follow),
    [trails, setTrails] = useState(true),
    [senses, setSenses] = useState(false),
    [vectors, setVectors] = useState(false),
    [overlay, setOverlay] = useState<Overlay>("species"),
    [hover, setHover] = useState<OrganismView | null>(null);
  const options = useRef({
    tracking,
    trails,
    senses,
    vectors,
    overlay,
    cinematic,
  });
  options.current = {
    tracking: tracking || follow,
    trails,
    senses,
    vectors,
    overlay,
    cinematic,
  };
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    let frame = 0,
      w = 1,
      h = 1,
      drag = false,
      moved = false,
      lastX = 0,
      lastY = 0;
    const smoothed = new Map<number, { x: number; y: number; angle: number }>();
    const resize = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      w = r.width;
      h = r.height;
      const dpr = Math.min(window.devicePixelRatio, 2);
      el.width = w * dpr;
      el.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    resize.observe(el);
    const project = (x: number, y: number) => {
      const s = data.current.config.worldSize,
        scale = Math.min(w / s, h / s) * camera.current.zoom * 0.93;
      return {
        x: (x - camera.current.x) * scale + w / 2,
        y: (y - camera.current.y) * scale + h / 2,
        scale,
      };
    };
    const hit = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect(),
        x = e.clientX - rect.left,
        y = e.clientY - rect.top;
      let best: OrganismView | null = null,
        dist = 18;
      for (const o of data.current.organisms) {
        const p = project(o.x, o.y),
          d = Math.hypot(p.x - x, p.y - y);
        if (d < dist) {
          dist = d;
          best = o;
        }
      }
      return best;
    };
    const down = (e: PointerEvent) => {
      drag = true;
      moved = false;
      lastX = e.clientX;
      lastY = e.clientY;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (drag) {
        const dx = e.clientX - lastX,
          dy = e.clientY - lastY;
        if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
        const scale = project(0, 0).scale;
        camera.current.x -= dx / scale;
        camera.current.y -= dy / scale;
        lastX = e.clientX;
        lastY = e.clientY;
        if (moved) setTracking(false);
      } else setHover(hit(e));
    };
    const up = (e: PointerEvent) => {
      drag = false;
      if (!moved) {
        const o = hit(e);
        if (o) send({ type: "select", id: o.id });
      }
    };
    const dbl = (e: MouseEvent) => {
      const o = hit(e as PointerEvent);
      if (o) {
        send({ type: "select", id: o.id });
        setTracking(true);
        camera.current.targetZoom = 2.2;
      }
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      camera.current.targetZoom = Math.max(
        0.6,
        Math.min(8, camera.current.targetZoom * Math.exp(-e.deltaY * 0.001)),
      );
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("dblclick", dbl);
    el.addEventListener("wheel", wheel, { passive: false });
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const s = data.current,
        opt = options.current,
        cam = camera.current;
      cam.zoom += (cam.targetZoom - cam.zoom) * 0.07;
      const selected = s.selected;
      if (opt.tracking && selected) {
        cam.x += (selected.x - cam.x) * 0.035;
        cam.y += (selected.y - cam.y) * 0.035;
      } else if (opt.cinematic && !drag) {
        const last = s.events
          .slice()
          .reverse()
          .find((e) => e.organism);
        const focus =
          s.organisms.find((o) => o.id === last?.organism) ?? s.organisms[0];
        if (focus) {
          cam.x += (focus.x - cam.x) * 0.003;
          cam.y += (focus.y - cam.y) * 0.003;
        }
      }
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#0b1113";
      ctx.fillRect(0, 0, w, h);
      const center = project(
        s.config.worldSize * 0.5,
        s.config.worldSize * 0.5,
      );
      const glow = ctx.createRadialGradient(
        center.x,
        center.y,
        0,
        center.x,
        center.y,
        Math.max(w, h) * 0.6,
      );
      glow.addColorStop(0, "#142222");
      glow.addColorStop(1, "#0c1315");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      const scale = project(0, 0).scale,
        origin = project(0, 0),
        end = project(s.config.worldSize, s.config.worldSize);
      ctx.strokeStyle = "#21362f";
      ctx.lineWidth = 0.5;
      ctx.strokeRect(origin.x, origin.y, end.x - origin.x, end.y - origin.y);
      ctx.strokeStyle = "#2a403c";
      ctx.globalAlpha = 0.3;
      for (let i = 0; i <= s.config.worldSize; i += 100) {
        const a = project(i, 0),
          b = project(i, s.config.worldSize),
          c = project(0, i),
          d = project(s.config.worldSize, i);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Environmental contour lines are terrain decoration, not measured telemetry.
      for (const z of s.obstacles) {
        const p = project(z.x, z.y);
        for (let ring = 0; ring < 7; ring++) {
          ctx.beginPath();
          for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.08) {
            const r =
              (z.radius + ring * 19) * (1 + 0.1 * Math.sin(a * 3 + z.x));
            const x = p.x + Math.cos(a) * r * scale,
              y = p.y + Math.sin(a) * r * scale;
            if (a === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = `rgba(81,119,103,${0.19 - ring * 0.018})`;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, z.radius * scale, 0, Math.PI * 2);
        ctx.fillStyle = "#17241f";
        ctx.fill();
        ctx.strokeStyle = "#395347";
        ctx.stroke();
      }
      for (const z of s.hazards) {
        const p = project(z.x, z.y),
          r = z.radius * scale;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 1.8);
        g.addColorStop(0, "#b15b3f20");
        g.addColorStop(1, "#b15b3f00");
        ctx.fillStyle = g;
        ctx.fillRect(p.x - r * 2, p.y - r * 2, r * 4, r * 4);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.setLineDash([3, 5]);
        ctx.strokeStyle = "#9b674c55";
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (opt.overlay === "density" || opt.overlay === "resources") {
        const entities = opt.overlay === "density" ? s.organisms : s.food;
        const bins = new Map<string, number>();
        for (const p of entities) {
          const key = `${Math.floor(p.x / 160)},${Math.floor(p.y / 160)}`;
          bins.set(key, (bins.get(key) ?? 0) + 1);
        }
        for (const [key, count] of bins) {
          const [x, y] = key.split(",").map(Number),
            p = project(x * 160, y * 160);
          ctx.fillStyle = `rgba(88,192,168,${Math.min(0.4, count * 0.018)})`;
          ctx.fillRect(p.x, p.y, 160 * scale, 160 * scale);
        }
      }
      for (const f of s.food) {
        const p = project(f.x, f.y);
        ctx.fillStyle = "#8ac5a0";
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.8, 1.6 * scale), 0, Math.PI * 2);
        ctx.fill();
        if (scale > 0.6) {
          ctx.globalAlpha = 0.06;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 7 * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      if (opt.senses && selected) {
        const p = project(selected.x, selected.y),
          r = s.config.sensingRadius * selected.genes.sensing * scale;
        ctx.fillStyle = "#a7c4b808";
        ctx.strokeStyle = "#a7c4b840";
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.setLineDash([3, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        for (const f of s.food
          .filter(
            (f) => Math.hypot(f.x - selected.x, f.y - selected.y) < r / scale,
          )
          .slice(0, 30)) {
          const q = project(f.x, f.y);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = "#a7c4b818";
          ctx.stroke();
        }
      }
      for (const o of s.organisms) {
        let pos = smoothed.get(o.id);
        if (!pos) {
          pos = { x: o.x, y: o.y, angle: o.angle };
          smoothed.set(o.id, pos);
        }
        const jump = s.replay || s.paused;
        pos.x += (o.x - pos.x) * (jump ? 1 : 0.22);
        pos.y += (o.y - pos.y) * (jump ? 1 : 0.22);
        pos.angle +=
          Math.atan2(
            Math.sin(o.angle - pos.angle),
            Math.cos(o.angle - pos.angle),
          ) * 0.3;
        const p = project(pos.x, pos.y),
          isSelected = selected?.id === o.id;
        let color = o.role === "hunter" ? "#a5b7c0" : "#a2c3b2";
        if (opt.overlay === "energy")
          color = `hsl(${(Math.max(0, o.energy) / 180) * 150},65%,67%)`;
        if (opt.overlay === "age")
          color = `hsl(${240 - (o.age / o.genes.lifespan) * 210},65%,70%)`;
        if (opt.trails) {
          ctx.beginPath();
          o.trail.forEach(([x, y], i) => {
            const q = project(x, y);
            if (!i) ctx.moveTo(q.x, q.y);
            else ctx.lineTo(q.x, q.y);
          });
          ctx.strokeStyle = color;
          ctx.globalAlpha = isSelected ? 0.5 : 0.13;
          ctx.lineWidth = isSelected ? 1.4 : 0.7;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(pos.angle);
        const radius =
          Math.max(2.7, (o.role === "hunter" ? 10 : 7) * scale) * o.genes.size;
        ctx.shadowColor = color;
        ctx.shadowBlur = isSelected ? 15 : 7;
        ctx.strokeStyle = color;
        ctx.fillStyle = color + "28";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(radius * 1.8, 0);
        ctx.quadraticCurveTo(-radius, -radius * 1.3, -radius, 0);
        ctx.quadraticCurveTo(-radius, radius * 1.3, radius * 1.8, 0);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1, radius * 0.3), 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.globalAlpha = 0.4;
        ctx.beginPath();
        ctx.moveTo(-radius, 0);
        ctx.lineTo(-radius * 2.7, -radius * 0.5);
        ctx.moveTo(-radius, 0);
        ctx.lineTo(-radius * 2.1, radius * 0.6);
        ctx.stroke();
        ctx.globalAlpha = 1;
        if (opt.vectors) {
          ctx.beginPath();
          ctx.moveTo(radius, 0);
          ctx.lineTo(radius + o.speed * scale, 0);
          ctx.stroke();
        }
        ctx.restore();
        if (isSelected) {
          ctx.strokeStyle = "#c1d8c8";
          ctx.lineWidth = 0.8;
          ctx.setLineDash([7, 4]);
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(13, radius * 2.7), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = "10px monospace";
          ctx.fillStyle = "#d2e0d4";
          ctx.fillText(eid(o.id), p.x + 18, p.y - 18);
          ctx.fillStyle = "#95b09e";
          ctx.font = "8px monospace";
          ctx.fillText(o.behaviour.toUpperCase(), p.x + 18, p.y - 5);
        }
      }
      const alive = new Set(s.organisms.map((o) => o.id));
      for (const id of smoothed.keys()) if (!alive.has(id)) smoothed.delete(id);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("dblclick", dbl);
      el.removeEventListener("wheel", wheel);
    };
  }, []);
  return (
    <div className={`world ${large ? "large" : ""}`}>
      <canvas
        ref={canvas}
        aria-label="Interactive ecosystem. Click a lifeform to select, drag to pan, scroll to zoom."
      />
      <div className="world-top">
        <span className="world-label">
          <span className="live-dot" /> BIOSPHERE 01 <i>/</i>{" "}
          {snapshot.replay ? "RECORDED" : snapshot.paused ? "PAUSED" : "LIVE"}
        </span>
        <div>
          {onExpand && (
            <button
              className="icon-button"
              title="Expand ecosystem"
              onClick={onExpand}
            >
              <Maximize2 size={15} />
            </button>
          )}
        </div>
      </div>
      <div className="world-coordinates">
        {snapshot.config.worldSize} × {snapshot.config.worldSize} UNITS
        <br />
        SEED {snapshot.config.seed}
      </div>
      <div className="world-tools">
        <button
          title="Zoom in"
          onClick={() =>
            (camera.current.targetZoom = Math.min(
              8,
              camera.current.targetZoom * 1.3,
            ))
          }
        >
          <Plus size={15} />
        </button>
        <button
          title="Zoom out"
          onClick={() =>
            (camera.current.targetZoom = Math.max(
              0.6,
              camera.current.targetZoom / 1.3,
            ))
          }
        >
          <Minus size={15} />
        </button>
        <span />
        <button
          title="Reset camera"
          onClick={() => {
            camera.current = {
              x: snapshot.config.worldSize / 2,
              y: snapshot.config.worldSize / 2,
              zoom: camera.current.zoom,
              targetZoom: 1,
            };
            setTracking(false);
          }}
        >
          <RotateCcw size={14} />
        </button>
        <button
          className={tracking ? "active" : ""}
          title="Follow selected lifeform"
          onClick={() => {
            setTracking(!tracking);
            camera.current.targetZoom = tracking ? 1 : 2;
          }}
        >
          <LocateFixed size={15} />
        </button>
        <button
          className={trails ? "active" : ""}
          title="Movement trails"
          onClick={() => setTrails(!trails)}
        >
          <Route size={15} />
        </button>
        <button
          className={senses ? "active" : ""}
          title="Sensory vision"
          onClick={() => setSenses(!senses)}
        >
          <Scan size={15} />
        </button>
        <button
          className={vectors ? "active" : ""}
          title="Velocity vectors"
          onClick={() => setVectors(!vectors)}
        >
          <Wind size={15} />
        </button>
      </div>
      <div className="world-bottom">
        <div className="legend">
          <span>
            <i className="mint" />
            Foragers
          </span>
          <span>
            <i className="purple" />
            Hunters
          </span>
          <span>
            <i className="food" />
            Resources
          </span>
          <span>
            <i className="amber" />
            Hazards
          </span>
        </div>
        <label className="overlay-select">
          <Layers size={13} />
          <select
            aria-label="World overlay"
            value={overlay}
            onChange={(e) => setOverlay(e.target.value as Overlay)}
          >
            <option value="species">Species</option>
            <option value="energy">Energy levels</option>
            <option value="age">Age distribution</option>
            <option value="density">Population density</option>
            <option value="resources">Resource density</option>
          </select>
        </label>
      </div>
      {hover && (
        <div className="world-tooltip">
          <b>
            {eid(hover.id)} · {hover.name}
          </b>
          <span>
            {hover.role} · {hover.energy.toFixed(0)} energy · {hover.behaviour}
          </span>
        </div>
      )}
    </div>
  );
}
