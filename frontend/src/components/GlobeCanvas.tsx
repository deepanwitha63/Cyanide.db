"use client";

import React, { useEffect, useRef } from "react";

interface SpherePoint {
  lat: number;
  lon: number;
  size: number;
  isBright: boolean;
}

interface Satellite {
  inclination: number;
  phase: number;
  speed: number;
  altitude: number;
  ascNode: number;
}

interface ThreatPing {
  lat: number;
  lon: number;
  phase: number;
  speed: number;
  critical: boolean;
}

export function GlobeCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;

    // Generate Fibonacci sphere dotted lattice (lightweight & evenly distributed)
    const points: SpherePoint[] = [];
    const totalPoints = 680;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < totalPoints; i++) {
      const y = 1 - (i / (totalPoints - 1)) * 2;
      const lat = Math.asin(Math.max(-1, Math.min(1, y)));
      const lon = goldenAngle * i;
      const hash = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      points.push({
        lat,
        lon,
        size: hash > 0.85 ? 1.8 : 1.15,
        isBright: hash > 0.72,
      });
    }

    const satellites: Satellite[] = [
      { inclination: 0.42, phase: 0.2, speed: 0.32, altitude: 1.14, ascNode: 0.4 },
      { inclination: -0.58, phase: 2.1, speed: 0.26, altitude: 1.21, ascNode: 1.8 },
      { inclination: 0.22, phase: 4.0, speed: 0.39, altitude: 1.11, ascNode: 3.1 },
      { inclination: -0.35, phase: 1.0, speed: 0.22, altitude: 1.27, ascNode: 5.0 },
      { inclination: 0.65, phase: 5.2, speed: 0.29, altitude: 1.18, ascNode: 2.4 },
    ];

    const threatPings: ThreatPing[] = [
      { lat: 0.65, lon: 0.2, phase: 0.0, speed: 0.85, critical: true },
      { lat: 0.31, lon: 1.45, phase: 1.7, speed: 0.72, critical: false },
      { lat: 0.92, lon: -1.3, phase: 2.9, speed: 0.92, critical: false },
      { lat: 0.78, lon: 2.1, phase: 4.1, speed: 0.8, critical: true },
      { lat: -0.25, lon: -0.8, phase: 5.2, speed: 0.65, critical: false },
    ];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const project = (
      x: number,
      y: number,
      z: number,
      cx: number,
      cy: number,
      radius: number
    ) => {
      const tilt = 0.26;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      const ry = y * cosT - z * sinT;
      const rz = y * sinT + z * cosT;
      return {
        sx: cx + x * radius,
        sy: cy + ry * radius,
        depth: rz,
      };
    };

    let last = performance.now();
    let rotation = 0;

    const render = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      rotation += dt * 0.14;
      const t = now * 0.001;

      ctx.clearRect(0, 0, width, height);

      // Subtle atmospheric emerald radial glow behind globe horizon
      const radius = Math.min(width, height) * 0.56;
      const cx = width * 0.5;
      const cy = height * 0.86;

      const glow = ctx.createRadialGradient(
        cx,
        cy,
        radius * 0.65,
        cx,
        cy,
        radius * 1.48
      );
      glow.addColorStop(0, "rgba(16, 185, 129, 0.16)");
      glow.addColorStop(0.35, "rgba(15, 61, 62, 0.14)");
      glow.addColorStop(0.7, "rgba(5, 10, 12, 0.04)");
      glow.addColorStop(1, "rgba(3, 7, 8, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // Core dark sphere silhouette
      const sphereGrad = ctx.createRadialGradient(
        cx,
        cy - radius * 0.35,
        radius * 0.1,
        cx,
        cy,
        radius
      );
      sphereGrad.addColorStop(0, "#092620");
      sphereGrad.addColorStop(0.55, "#051415");
      sphereGrad.addColorStop(1, "#030708");
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = sphereGrad;
      ctx.fill();

      // Horizon rim arc
      ctx.beginPath();
      ctx.arc(cx, cy, radius, Math.PI, Math.PI * 2);
      ctx.strokeStyle = "rgba(45, 212, 191, 0.28)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Latitude wireframe rings
      for (let latDeg = -60; latDeg <= 75; latDeg += 22.5) {
        const lat = (latDeg * Math.PI) / 180;
        const cosLat = Math.cos(lat);
        const sinLat = Math.sin(lat);
        ctx.beginPath();
        let started = false;
        for (let step = 0; step <= 96; step++) {
          const lon = (step / 96) * Math.PI * 2 + rotation;
          const x = cosLat * Math.cos(lon);
          const y = -sinLat;
          const z = cosLat * Math.sin(lon);
          const p = project(x, y, z, cx, cy, radius);
          if (p.depth > -0.1) {
            if (!started) {
              ctx.moveTo(p.sx, p.sy);
              started = true;
            } else {
              ctx.lineTo(p.sx, p.sy);
            }
          } else {
            started = false;
          }
        }
        ctx.strokeStyle = "rgba(16, 185, 129, 0.11)";
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }

      // Longitude wireframe meridians
      for (let lonIdx = 0; lonIdx < 12; lonIdx++) {
        const lon = (lonIdx / 12) * Math.PI * 2 + rotation;
        ctx.beginPath();
        let started = false;
        for (let step = 0; step <= 64; step++) {
          const lat = -Math.PI / 2 + (step / 64) * Math.PI;
          const x = Math.cos(lat) * Math.cos(lon);
          const y = -Math.sin(lat);
          const z = Math.cos(lat) * Math.sin(lon);
          const p = project(x, y, z, cx, cy, radius);
          if (p.depth > -0.1) {
            if (!started) {
              ctx.moveTo(p.sx, p.sy);
              started = true;
            } else {
              ctx.lineTo(p.sx, p.sy);
            }
          } else {
            started = false;
          }
        }
        ctx.strokeStyle = "rgba(15, 61, 62, 0.35)";
        ctx.lineWidth = 0.65;
        ctx.stroke();
      }

      // Rotating dotted Earth lattice
      for (let i = 0; i < points.length; i++) {
        const pt = points[i];
        const lon = pt.lon + rotation;
        const x = Math.cos(pt.lat) * Math.cos(lon);
        const y = -Math.sin(pt.lat);
        const z = Math.cos(pt.lat) * Math.sin(lon);
        const p = project(x, y, z, cx, cy, radius);
        if (p.depth <= 0) continue;

        const alpha = 0.15 + p.depth * (pt.isBright ? 0.68 : 0.32);
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, pt.size, 0, Math.PI * 2);
        ctx.fillStyle = pt.isBright
          ? `rgba(45, 212, 191, ${alpha.toFixed(3)})`
          : `rgba(16, 185, 129, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      // Pulsing threat pings on the surface
      for (let i = 0; i < threatPings.length; i++) {
        const ping = threatPings[i];
        const lon = ping.lon + rotation;
        const x = Math.cos(ping.lat) * Math.cos(lon);
        const y = -Math.sin(ping.lat);
        const z = Math.cos(ping.lat) * Math.sin(lon);
        const p = project(x, y, z, cx, cy, radius);
        if (p.depth <= 0.15) continue;

        const cycle = (t * ping.speed + ping.phase) % 1;
        const ringR = 3 + cycle * 24;
        const ringAlpha = (1 - cycle) * 0.72 * p.depth;
        const color = ping.critical ? "239, 68, 68" : "45, 212, 191";

        ctx.beginPath();
        ctx.arc(p.sx, p.sy, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${color}, ${ringAlpha.toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(p.sx, p.sy, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${color}, 0.95)`;
        ctx.fill();
      }

      // Faint orbital arcs & glowing emerald satellite particles
      for (let i = 0; i < satellites.length; i++) {
        const sat = satellites[i];
        const altR = radius * sat.altitude;
        const cosInc = Math.cos(sat.inclination);
        const sinInc = Math.sin(sat.inclination);
        const cosAsc = Math.cos(sat.ascNode + rotation * 0.25);
        const sinAsc = Math.sin(sat.ascNode + rotation * 0.25);

        const toOrbit = (angle: number) => {
          const ox = Math.cos(angle);
          const oz = Math.sin(angle);
          const y1 = -oz * sinInc;
          const z1 = oz * cosInc;
          const x2 = ox * cosAsc - z1 * sinAsc;
          const z2 = ox * sinAsc + z1 * cosAsc;
          return project(x2, y1, z2, cx, cy, altR);
        };

        // Faint orbital arc
        ctx.beginPath();
        let started = false;
        for (let s = 0; s <= 96; s++) {
          const a = (s / 96) * Math.PI * 2;
          const p = toOrbit(a);
          if (p.depth > -0.2) {
            if (!started) {
              ctx.moveTo(p.sx, p.sy);
              started = true;
            } else {
              ctx.lineTo(p.sx, p.sy);
            }
          } else {
            started = false;
          }
        }
        ctx.strokeStyle = "rgba(16, 185, 129, 0.14)";
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // Moving satellite + short trail
        const headAngle = sat.phase + t * sat.speed;
        const head = toOrbit(headAngle);
        if (head.depth > -0.15) {
          const tail = toOrbit(headAngle - 0.16);
          const trailGrad = ctx.createLinearGradient(
            tail.sx,
            tail.sy,
            head.sx,
            head.sy
          );
          trailGrad.addColorStop(0, "rgba(45, 212, 191, 0)");
          trailGrad.addColorStop(1, "rgba(45, 212, 191, 0.7)");
          ctx.beginPath();
          ctx.moveTo(tail.sx, tail.sy);
          ctx.lineTo(head.sx, head.sy);
          ctx.strokeStyle = trailGrad;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(head.sx, head.sy, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(16, 185, 129, 0.22)";
          ctx.fill();

          ctx.beginPath();
          ctx.arc(head.sx, head.sy, 2, 0, Math.PI * 2);
          ctx.fillStyle = "#2dd4bf";
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
}
