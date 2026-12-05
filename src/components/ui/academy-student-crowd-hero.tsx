"use client";

/* Academy hero: a crowd of students walks past. One picks up something new, a mentor's note is
   typed at the Cognicsa core, a lesson card flies along an arc to them and the result comes back.
   Adapted from the Reachable cold-email crowd hero (Open Peeps crowd, CC0, stored locally). */
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { animate } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import mark from "../../../public/brand/cognicsa-mark.png";

const PEEPS = ["hoodie", "long-hair", "pocket-tee", "afro", "shades", "v-neck", "hijab", "phone", "bob", "curls"].map(
  (n) => `/academy/peeps/${n}.svg`,
);

type Tone = "sky" | "cobalt" | "plain";

export type StudentMoment = {
  /** Tag on the bubble that appears over the student */
  tag: string;
  tc: Tone;
  /** What the student is working on */
  signal: string;
  /** Label of the note typed at the core */
  lab: string;
  line: string;
  /** Tag and text of the result that comes back */
  rtag: string;
  rc: Tone;
  reply: string;
};

const DEFAULT_MOMENTS: StudentMoment[] = [
  { tag: "Python", tc: "sky", signal: "Starting Python foundations", lab: "Mentor · Next step", line: "Write your first data script —", rtag: "Done", rc: "cobalt", reply: "Script runs — on to NumPy" },
  { tag: "AI", tc: "cobalt", signal: "Training a first ML model", lab: "Mentor · Feedback", line: "Hold out a validation set first —", rtag: "Improved", rc: "cobalt", reply: "Model evaluated properly" },
  { tag: "Project", tc: "sky", signal: "Team build · Operations dashboard", lab: "Code review", line: "Solid API — add auth tests —", rtag: "Merged", rc: "cobalt", reply: "Pull request approved" },
  { tag: "Workshop", tc: "plain", signal: "AI workshop · Day 2 lab", lab: "Hands-on lab", line: "Build a document Q&A assistant —", rtag: "Built", rc: "cobalt", reply: "Demo ready to present" },
  { tag: "Career", tc: "plain", signal: "Preparing a portfolio review", lab: "Career prep", line: "Lead with the project you shipped —", rtag: "Ready", rc: "cobalt", reply: "Portfolio ready to share" },
];

const CSS = `
.ach{--ac:11,47,176}
.ach .fx{position:absolute;z-index:3;inset:0;width:100%;height:100%;pointer-events:none}
.ach .ph{position:relative;display:inline-block}
.ach .ph::after{content:"";position:absolute;z-index:-1;left:-.04em;right:-.04em;bottom:.14em;height:.26em;border-radius:.06em;background:var(--color-royal-soft);transform:scaleX(0);transform-origin:0 50%;opacity:0}
.ach .ph.hit::after{animation:ach-mark 1.8s cubic-bezier(.5,0,.2,1)}
.ach .ph.lit::after{transform:none;opacity:1}
@keyframes ach-mark{0%{transform:scaleX(0);opacity:1}28%{transform:scaleX(1);opacity:1}76%{transform:scaleX(1);opacity:1}100%{transform:scaleX(1);opacity:0}}
.ach .cen{position:absolute;left:50%;top:0;transform:translateX(-50%);width:max-content}
.ach .cbox{display:flex;align-items:center;gap:8px;height:30px;padding:0 13px 0 5px;border-radius:999px;background:#fff;border:1px solid var(--color-line);box-shadow:0 10px 24px -14px rgb(16 27 53/.35);font-size:13px;color:var(--color-ink);white-space:nowrap;transform:scale(0);opacity:0;transform-origin:50% 0}
.ach .cbox .lab{height:20px;padding:0 8px;border-radius:999px;background:var(--color-royal-soft);color:var(--color-cobalt);font:500 11px/20px var(--font-mono)}
.ach .caret{width:1.5px;height:14px;margin-left:-6px;background:var(--color-cobalt);animation:ach-blink 1s steps(1) infinite}
@keyframes ach-blink{50%{opacity:0}}
.ach .pw{position:absolute;left:0}
.ach .pe{width:100%;height:100%;will-change:transform;transform-origin:50% 88%}
.ach .hp{position:relative;width:100%;height:100%}
.ach .pw img{display:block;width:100%;height:100%;transition:opacity .45s,filter .45s,transform .5s cubic-bezier(.3,1.6,.5,1)}
.ach .ok{position:absolute;left:64%;top:8%;width:24px;height:24px;border-radius:50%;background:var(--color-cobalt);box-shadow:0 0 0 2.5px #fff;display:grid;place-items:center;transform:scale(0);transition:transform .45s cubic-bezier(.3,1.7,.5,1)}
.ach .ok svg{width:13px;height:13px}
.ach .pw.done .ok{transform:scale(1)}
.ach .tip{position:absolute;z-index:4;left:0;top:0;pointer-events:none;will-change:transform}
.ach .tip .cen{top:auto;bottom:0}
.ach .tbox{position:relative;display:flex;align-items:center;gap:8px;height:36px;padding:0 13px 0 7px;border-radius:12px;background:#fff;border:1px solid var(--color-line);box-shadow:0 16px 36px -18px rgb(16 27 53/.4);font-size:13px;font-weight:600;color:var(--color-navy-900);white-space:nowrap;transform:scale(0);opacity:0;transform-origin:50% 100%}
.ach .tbox::after{content:"";position:absolute;left:50%;bottom:-5px;width:9px;height:9px;margin-left:-5px;background:#fff;border-right:1px solid var(--color-line);border-bottom:1px solid var(--color-line);transform:rotate(45deg)}
.ach .tbox.reply{font-weight:500}
.ach .tg{display:inline-flex;align-items:center;height:22px;padding:0 7px;border-radius:6px;font:500 11px/22px var(--font-mono)}
.ach .tg.sky{color:#0369a1;background:var(--color-sky-soft)}
.ach .tg.cobalt{color:var(--color-cobalt);background:var(--color-royal-soft)}
.ach .tg.plain{color:var(--color-ink);background:var(--color-mist)}
@media (max-width:640px){.ach .tbox,.ach .cbox{font-size:12px}}
@media (prefers-reduced-motion:reduce){.ach *{animation:none!important;transition:none!important}}
`;

type Peep = {
  el: HTMLDivElement;
  pe: HTMLElement;
  hp: HTMLElement;
  img: HTMLImageElement;
  t: number;
  depth: number;
  w: number;
  h: number;
  dir: number;
  speed: number;
  x: number;
  v: number;
  state: "walk" | "locked" | "read";
  reached: boolean;
  ph: number;
  f: number;
  bob: number;
  px: number;
};

type Slot = { tip: HTMLDivElement; box: HTMLElement; p: Peep | null; d: StudentMoment; t0: number; st: number; ly: number; hx: number; ty: number };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/* Each word rises into place in CSS, so the headline paints before JavaScript runs. */
function Words({ text, from }: { text: string; from: number }) {
  return text.split(" ").map((w, i, all) => (
    <span key={i} className="-mb-[0.14em] inline-block overflow-hidden pb-[0.14em] align-top">
      <span className="inline-block animate-[word-up_1s_var(--ease-out-expo)_both]" style={{ animationDelay: `${0.1 + (from + i) * 0.07}s` }}>
        {w}
        {i < all.length - 1 ? " " : ""}
      </span>
    </span>
  ));
}

export interface AcademyStudentCrowdHeroProps {
  moments?: StudentMoment[];
  className?: string;
}

export function AcademyStudentCrowdHero({ moments = DEFAULT_MOMENTS, className }: AcademyStudentCrowdHeroProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector(s) as T;
    const frozen = !!navigator.webdriver || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const A = frozen ? null : animate;
    let seed = frozen ? 11 : (Math.random() * 1e9) | 0;
    const rnd = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

    const fx = $<HTMLCanvasElement>(".fx");
    const ctx = fx.getContext("2d");
    if (!ctx) return;
    const g: CanvasRenderingContext2D = ctx;
    const beacon = $(".beacon"), crowd = $(".crowd");
    const dpr = Math.min(devicePixelRatio || 1, 2);

    /* Positions come from the layout, so the scene follows the text however it wraps. */
    let W = 0, H = 0, BY = 0, TOP = 0, BH = 0, scale = 1;
    const size = () => {
      W = root.clientWidth;
      H = root.clientHeight;
      fx.width = W * dpr;
      fx.height = H * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const r = root.getBoundingClientRect(), b = beacon.getBoundingClientRect(), c = crowd.getBoundingClientRect();
      BY = b.top - r.top + b.height / 2;
      TOP = c.top - r.top;
      BH = c.height;
      scale = Math.min(1, Math.max(0.55, W / 1240));
    };
    size();
    /* Resizing clears the canvas: the held frame (reduced motion) is drawn again. */
    let still = -1;
    const ro = new ResizeObserver(() => {
      size();
      if (still >= 0) tick(still, 0, true);
    });
    ro.observe(root);

    const AC = getComputedStyle(root).getPropertyValue("--ac").trim() || "11,47,176";
    const COL = `rgb(${AC})`, al = (o: number) => `rgba(${AC},${o})`;

    /* Fewer students and one moment at a time on small screens. */
    const small = W < 768;
    const COUNT = W < 640 ? 14 : W < 1024 ? 24 : 32;

    /* Students nobody is helping right now stay faded; farther away = lighter. */
    const P: Peep[] = [];
    crowd.innerHTML = "";
    const rest = (p: Peep) => (0.14 + 0.34 * p.depth).toFixed(2);
    function place(p: Peep, anywhere: boolean) {
      p.t = 31 + rnd() * 54;
      p.depth = (p.t - 31) / 54;
      p.w = (146 + (p.t - 31.8) * 2.62) * scale;
      p.h = p.w * 1.35;
      p.dir = rnd() < 0.5 ? 1 : -1;
      p.speed = 108 / (14 + rnd() * 26);
      p.x = anywhere ? -4 + rnd() * 108 : p.dir > 0 ? -10 : 110;
      p.v = 1;
      p.state = "walk";
      p.reached = false;
      p.ph = rnd() * 6.283;
      p.f = 1.5 + p.speed * 0.22;
      p.bob = 0;
      p.px = (p.x / 100) * W;
      p.el.className = "pw";
      p.el.style.cssText = `top:${p.t.toFixed(2)}%;width:${p.w.toFixed(1)}px;height:${p.h.toFixed(1)}px;z-index:${p.t | 0}`;
      p.img.src = PEEPS[(rnd() * PEEPS.length) | 0];
      p.img.style.opacity = rest(p);
      p.img.style.filter = "";
      p.img.style.transform = `scaleX(${p.dir})`;
    }
    for (let i = 0; i < COUNT; i++) {
      const el = document.createElement("div");
      el.innerHTML =
        '<div class="pe"><div class="hp"><img alt="" draggable="false" decoding="async"><i class="ok"><svg viewBox="0 0 24 24"><path fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg></i></div></div>';
      crowd.appendChild(el);
      const pe = el.firstChild as HTMLElement;
      const p = { el, pe, hp: pe.firstChild as HTMLElement, img: el.querySelector("img")! } as Peep;
      place(p, true);
      P.push(p);
    }
    const head = (p: Peep) => [p.px, TOP + (BH * p.t) / 100 - p.h / 2 + p.h * 0.3 + p.bob];

    const S: Slot[] = Array.from({ length: small ? 1 : 3 }, () => {
      const tip = document.createElement("div");
      tip.className = "tip";
      tip.setAttribute("aria-hidden", "true");
      tip.innerHTML = '<div class="cen"><div class="tbox"></div></div>';
      root.appendChild(tip);
      return { tip, box: tip.querySelector(".tbox") as HTMLElement, p: null, d: moments[0], t0: 0, st: 0, ly: 0, hx: 0, ty: 0 };
    });
    const btile = $(".btile"), cbox = $(".cbox"), clab = $(".cbox .lab"), ctxt = $(".cbox .txt");
    let comp: { d: StudentMoment; t0: number; n: number } | null = null;
    const pop = (el: HTMLElement, on: boolean) => {
      if (A) A(el, { scale: on ? [0, 1] : [1, 0], opacity: on ? [0, 1] : [1, 0] }, on ? { type: "spring", stiffness: 420, damping: 24 } : { duration: 0.2 });
      else {
        el.style.transform = `scale(${on ? 1 : 0})`;
        el.style.opacity = on ? "1" : "0";
      }
    };
    const flip = (s: Slot) => {
      const d = s.d;
      const set = () => {
        s.box.className = "tbox reply";
        s.box.innerHTML = `<span class="tg ${d.rc}">${esc(d.rtag)}</span>${esc(d.reply)}`;
      };
      if (A)
        A(s.box, { rotateX: [0, 90] }, { duration: 0.14, ease: "easeIn" }).then(() => {
          set();
          A(s.box, { rotateX: [-90, 0] }, { type: "spring", stiffness: 480, damping: 22 });
        });
      else set();
    };
    const hop = (p: Peep) => A?.(p.hp, { y: [0, -22, 0] }, { duration: 0.6, ease: [0.3, 0, 0.3, 1] });
    const bump = (k: number) => A?.(btile, { scale: [1, k, 1] }, { duration: 0.45, ease: [0.3, 0, 0.2, 1] });
    const hit = (c: string) => {
      if (frozen) return;
      const e = $("." + c);
      e.classList.remove("hit");
      void e.offsetWidth;
      e.classList.add("hit");
    };

    let side = 1, di = 0, nextAt = 0.8;
    function pick() {
      const act = S.filter((s) => s.p).map((s) => s.p!.px), cx = W / 2;
      const gap = Math.min(120, W * 0.12), apart = Math.min(400, W * 0.5);
      const ok = (p: Peep) => {
        if (p.state !== "walk" || p.reached || p.t < 47) return false;
        const f = p.px + ((p.dir * p.speed) / 100) * W * 2.4;
        return p.px > W * 0.13 && p.px < W * 0.87 && f > W * 0.1 && f < W * 0.9 && Math.abs(p.px - cx) > gap && act.every((a) => Math.abs(a - p.px) > apart);
      };
      let c = P.filter(ok);
      const pref = c.filter((p) => (p.px - cx) * side > 0);
      if (pref.length) c = pref;
      if (!c.length) return null;
      side = -side;
      return c[(rnd() * c.length) | 0];
    }
    function start(now: number) {
      const s = S.find((s) => !s.p);
      if (!s) return void (nextAt = now + 0.2);
      const p = pick();
      if (!p) return void (nextAt = now + 0.3);
      s.p = p;
      s.d = moments[di++ % moments.length];
      s.t0 = now;
      s.st = 0;
      s.ly = 0;
      nextAt = now + (small ? 7.4 : 2.4);
      p.state = "locked";
      p.el.style.zIndex = "200";
      p.img.style.opacity = "1";
      p.img.style.transform = `scaleX(${p.dir}) scale(1.07)`;
    }
    /* The lesson card that flies to the student. */
    const card = (x: number, y: number, rot: number, sc: number) => {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.scale(sc, sc);
      g.globalAlpha = 1;
      g.setLineDash([]);
      g.shadowColor = al(0.3);
      g.shadowBlur = 10;
      g.fillStyle = "#fff";
      g.strokeStyle = COL;
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(-17, -11.5, 34, 23, 5);
      g.fill();
      g.shadowBlur = 0;
      g.stroke();
      g.fillStyle = COL;
      g.font = "600 10px ui-monospace, monospace";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("</>", 0, 0.5);
      g.restore();
    };

    function drawReach(s: Slot, a: number, now: number, hx: number, hy: number) {
      const p = s.p!, P0 = [W / 2, BY], P1 = [(P0[0] + hx) / 2, Math.min(BY, hy) - (26 + Math.abs(hx - P0[0]) * 0.07)];
      const B = (u: number) => {
        const v = 1 - u;
        return [v * v * P0[0] + 2 * v * u * P1[0] + u * u * hx, v * v * P0[1] + 2 * v * u * P1[1] + u * u * hy];
      };
      const seg = (u0: number, u1: number, n: number) => {
        g.beginPath();
        for (let i = 0; i <= n; i++) {
          const q = B(u0 + ((u1 - u0) * i) / n);
          if (i) g.lineTo(q[0], q[1]);
          else g.moveTo(q[0], q[1]);
        }
        g.stroke();
      };
      g.strokeStyle = COL;
      g.lineCap = "round";
      if (a < 3.75) {
        /* focus ring settles on the student */
        const R = p.w * 0.27, k = Math.min(1, a / 0.5), e = 1 - Math.pow(1 - k, 3);
        g.save();
        g.translate(hx, hy);
        g.rotate(now * 1.2);
        g.globalAlpha = 0.8 * k;
        g.lineWidth = 1.75;
        g.setLineDash([R * 0.5, R * 0.285]);
        g.beginPath();
        g.arc(0, 0, R * (2.2 - 1.2 * e), 0, 6.2832);
        g.stroke();
        g.restore();
      }
      if (a < 6.2) {
        /* the path: dashed while the note is written, solid while the result comes back */
        g.save();
        g.lineWidth = 1.2;
        if (a < 3.75) {
          g.globalAlpha = 0.5;
          g.setLineDash([3, 6]);
          g.lineDashOffset = -now * 24;
          seg(0, Math.min(1, a / 0.6), 28);
        } else {
          g.globalAlpha = 0.3 * Math.min(1, (6.2 - a) / 0.4);
          seg(0, 1, 28);
        }
        g.restore();
      }
      if (a >= 2.9 && a < 3.75) {
        /* the lesson card travels along the arc */
        const u = ease((a - 2.9) / 0.85);
        g.save();
        for (let i = 0; i < 12; i++) {
          const u1 = u - (0.4 * i) / 12, u0 = u - (0.4 * (i + 1)) / 12;
          if (u1 <= 0) break;
          const f = 1 - i / 12;
          g.globalAlpha = f * 0.7;
          g.lineWidth = 4 * f + 1;
          seg(Math.max(0, u0), u1, 3);
        }
        g.restore();
        const q = B(u), q2 = B(Math.min(1, u + 0.02)), dx = q2[0] - q[0];
        card(q[0], q[1], Math.atan2(q2[1] - q[1], Math.abs(dx) || 1e-6) * (dx >= 0 ? 1 : -1) * 0.6, Math.min(1, (a - 2.9) / 0.15));
      }
      if (a >= 3.75 && a < 4.4) {
        /* it lands */
        const k = (a - 3.75) / 0.65, e = 1 - Math.pow(1 - k, 3);
        g.save();
        g.globalAlpha = 1 - k;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(hx, hy, p.w * 0.2 + e * p.w * 0.32, 0, 6.2832);
        g.stroke();
        for (let i = 0; i < 10; i++) {
          const an = (i / 10) * 6.2832 + s.t0, r0 = p.w * 0.3 + e * p.w * 0.22, r1 = r0 + 10 * (1 - k);
          g.beginPath();
          g.moveTo(hx + Math.cos(an) * r0, hy + Math.sin(an) * r0);
          g.lineTo(hx + Math.cos(an) * r1, hy + Math.sin(an) * r1);
          g.stroke();
        }
        g.restore();
      }
      if (a >= 5.3 && a < 6) {
        /* the result travels back to the core */
        const u = 1 - ease((a - 5.3) / 0.7);
        g.save();
        for (let i = 0; i < 8; i++) {
          const u0 = u + (0.22 * i) / 8, u1 = u + (0.22 * (i + 1)) / 8;
          if (u0 >= 1) break;
          g.globalAlpha = (1 - i / 8) * 0.6;
          g.lineWidth = 3 * (1 - i / 10);
          seg(u0, Math.min(1, u1), 3);
        }
        const q = B(u);
        g.globalAlpha = 1;
        g.fillStyle = COL;
        g.beginPath();
        g.arc(q[0], q[1], 5.5, 0, 6.2832);
        g.fill();
        g.fillStyle = "#fff";
        g.beginPath();
        g.arc(q[0], q[1], 2.2, 0, 6.2832);
        g.fill();
        g.restore();
      }
    }

    let mx = 0, tmx = 0;
    const onMove = (e: PointerEvent) => {
      tmx = (e.clientX - root.getBoundingClientRect().left) / W - 0.5;
    };
    addEventListener("pointermove", onMove, { passive: true });

    function tick(now: number, dt: number, draw: boolean) {
      mx += (tmx - mx) * Math.min(1, dt * 4);
      for (const p of P) {
        const tv = p.state === "walk" ? 1 : p.state === "locked" ? 0.45 : 0;
        p.v += (tv - p.v) * Math.min(1, dt * 5);
        p.x += p.dir * p.speed * p.v * dt;
        if ((p.x > 111 || p.x < -11) && p.state === "walk") place(p, false);
        const s = Math.sin(now * Math.PI * p.f + p.ph);
        p.bob = -Math.abs(s) * (1.5 + 2.5 * p.depth) * p.v;
        p.px = (p.x / 100) * W - mx * p.depth * W * 0.02;
        if (draw) p.pe.style.transform = `translate3d(${(p.px - p.w / 2).toFixed(1)}px,${(-p.h / 2 + p.bob).toFixed(1)}px,0) rotate(${(s * 0.7 * p.v).toFixed(2)}deg)`;
      }
      if (now >= nextAt) start(now);
      if (draw) g.clearRect(0, 0, W, H);
      for (const s of S) {
        if (!s.p) continue;
        const a = now - s.t0, p = s.p, d = s.d;
        if (s.st < 1 && a >= 0.9) {
          s.st = 1;
          s.box.className = "tbox";
          s.box.innerHTML = `<span class="tg ${d.tc}">${esc(d.tag)}</span>${esc(d.signal)}`;
          pop(s.box, true);
        }
        if (s.st < 2 && a >= 1.8) {
          s.st = 2;
          comp = { d, t0: now, n: -1 };
          clab.textContent = d.lab;
          ctxt.textContent = "";
          pop(cbox, true);
        }
        if (s.st < 3 && a >= 2.9) {
          s.st = 3;
          if (comp && comp.d === d) {
            pop(cbox, false);
            comp = null;
          }
          bump(1.14);
          hit("p1"); /* "Build Skills." lights up as the lesson goes out */
        }
        if (s.st < 4 && a >= 3.75) {
          s.st = 4;
          p.state = "read";
          p.reached = true;
          p.img.style.filter = `drop-shadow(0 0 10px ${al(0.35)})`;
          hop(p);
        }
        if (s.st < 5 && a >= 4.45) {
          s.st = 5;
          flip(s);
          hit("p2"); /* "Create What's Next." lights up as the result arrives */
        }
        if (s.st < 6 && a >= 6) {
          s.st = 6;
          bump(1.08);
          p.el.classList.add("done");
        }
        if (s.st < 7 && a >= 6.7) {
          s.st = 7;
          pop(s.box, false);
          p.state = "walk";
          p.el.style.zIndex = String(p.t | 0);
          p.img.style.transform = `scaleX(${p.dir})`;
          p.img.style.filter = "";
        }
        if (a >= 7.1) {
          s.p = null;
          continue;
        }
        if (draw) {
          const [hx, hy] = head(p);
          s.hx = hx;
          s.ty = hy - p.h * 0.21 - 14;
          let lift = 0; /* two bubbles never sit on each other */
          for (const o of S) if (o !== s && o.p && o.t0 < s.t0 && Math.abs(o.hx - hx) < 350 && Math.abs(o.ty - s.ty) < 46) lift = -46;
          s.ly += (lift - s.ly) * Math.min(1, dt * 8);
          const half = s.box.offsetWidth / 2 + 8; /* keep the bubble on screen */
          const tx = half * 2 < W ? Math.min(W - half, Math.max(half, hx)) : W / 2;
          s.tip.style.transform = `translate(${tx.toFixed(1)}px,${(s.ty + s.ly).toFixed(1)}px)`;
          drawReach(s, a, now, hx, hy);
        }
      }
      if (comp) {
        const L = comp.d.line, n = Math.ceil(Math.min(1, (now - comp.t0) / 0.8) * L.length);
        if (n !== comp.n) {
          comp.n = n;
          ctxt.textContent = L.slice(0, n);
        }
      }
    }

    let raf = 0;
    let io: IntersectionObserver | null = null;
    if (frozen) {
      /* Reduced motion and screenshots: run until a lesson is in the air, then hold that frame. */
      let i = 0;
      for (; i < 1500; i++) {
        tick(i / 60, 1 / 60, false);
        if (i > 420 && S.some((s) => s.p && i / 60 - s.t0 > 3.32 && i / 60 - s.t0 < 3.4)) break;
      }
      still = i / 60;
      tick(still, 0, true);
      $(".p1").classList.add("lit");
    } else {
      /* Slow frames in a busy tab: let the clock catch up so the loop stays in real time. Off screen, stop. */
      let last = 0, now = 0;
      const loop = (ms: number) => {
        const dt = Math.min(0.25, Math.max(0, (ms - last) / 1000));
        last = ms;
        now += dt;
        tick(now, dt, true);
        raf = requestAnimationFrame(loop);
      };
      io = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && !raf) {
          last = performance.now();
          raf = requestAnimationFrame(loop);
        } else if (!entry.isIntersecting && raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      });
      io.observe(root);
    }

    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
      ro.disconnect();
      removeEventListener("pointermove", onMove);
      S.forEach((s) => s.tip.remove());
      crowd.innerHTML = "";
    };
  }, [moments]);

  return (
    <section ref={ref} className={cn("ach relative overflow-hidden bg-white", className)}>
      <style>{CSS}</style>
      <canvas className="fx" aria-hidden="true" />

      <div className="container-x relative z-[6] pt-10 text-center lg:pt-14">
        <p className="eyebrow animate-fade-up">Cognicsa Academy · Learn · Build · Grow</p>
        <h1 className="mt-5 font-display text-[2.375rem] leading-[1.06] font-semibold tracking-[-0.035em] text-navy-900 sm:text-6xl lg:text-[4.25rem]">
          <span className="ph p1">
            <Words text="Build Skills." from={0} />
          </span>
          <br />
          <span className="ph p2 text-cobalt">
            <Words text="Create What's Next." from={2} />
          </span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl animate-fade-up text-lg leading-relaxed text-muted" style={{ animationDelay: "0.35s" }}>
          Learn artificial intelligence, software engineering and modern technology through practical training, real-world projects and
          industry-oriented learning.
        </p>
        <div className="mt-8 flex animate-fade-up flex-wrap justify-center gap-3" style={{ animationDelay: "0.45s" }}>
          <Button asChild size="lg">
            <Link href="/academy/programmes">
              Explore Programmes <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href="#counselling">Book a Counselling Session</Link>
          </Button>
        </div>
      </div>

      <div className="beacon relative z-[5] mx-auto mt-10 size-14 animate-fade-up" style={{ animationDelay: "0.6s" }} aria-hidden="true">
        <div className="btile flex size-full items-center justify-center rounded-[16px] bg-white shadow-soft ring-1 ring-cobalt/30">
          <Image src={mark} alt="" width={30} height={30} className="size-[30px]" />
        </div>
      </div>
      <div className="compose relative z-[5] mt-3 h-8 pointer-events-none" aria-hidden="true">
        <div className="cen">
          <div className="cbox">
            <span className="lab" />
            <span className="txt" />
            <i className="caret" />
          </div>
        </div>
      </div>
      <div className="crowd pointer-events-none relative z-[2] mt-1 h-[230px] animate-[fade-in_0.9s_both] sm:h-[300px] lg:h-[340px]" aria-hidden="true" />
    </section>
  );
}

export default AcademyStudentCrowdHero;
