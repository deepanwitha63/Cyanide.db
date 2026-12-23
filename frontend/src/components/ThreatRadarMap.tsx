"use client";

import React, { useMemo, useRef, useState } from "react";
import { geoNaturalEarth1, geoPath, geoGraticule10 } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import worldAtlas from "world-atlas/countries-110m.json";
import { Minus, Plus, RotateCcw } from "lucide-react";
import type { HackerLog } from "@/lib/types";

interface ThreatRadarMapProps {
  logs: HackerLog[];
  selectedLog: HackerLog | null;
  onSelectLog: (log: HackerLog) => void;
}

const VIEW_WIDTH = 960;
const VIEW_HEIGHT = 480;
const MIN_ZOOM = 1;
const MAX_ZOOM = 6;

export function ThreatRadarMap({
  logs,
  selectedLog,
  onSelectLog,
}: ThreatRadarMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredCountry, setHoveredCountry] = useState<string | null>(null);
  const [hoveredLog, setHoveredLog] = useState<HackerLog | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  const { countries, pathGenerator, graticulePath, projection } = useMemo(() => {
    const topo = worldAtlas as unknown as Topology<{
      countries: GeometryCollection<{ name?: string }>;
    }>;
    const geoJson = feature(topo, topo.objects.countries);

    const proj = geoNaturalEarth1()
      .scale(172)
      .translate([VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 18]);

    const generator = geoPath(proj);
    const graticule = generator(geoGraticule10()) ?? "";

    return {
      countries: geoJson.features,
      pathGenerator: generator,
      graticulePath: graticule,
      projection: proj,
    };
  }, []);

  // Deduplicate/group pins slightly if identical IP+coords repeat, keeping latest event on top
  const plottedLogs = useMemo(() => {
    const mapped: Array<{ log: HackerLog; x: number; y: number; key: string }> = [];
    const seenCoords = new Map<string, number>();

    for (const log of logs) {
      const lat = Number(log.lat);
      const lon = Number(log.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      if (lat === 0 && lon === 0) continue;

      const coords = projection([lon, lat]);
      if (!coords) continue;

      const bucket = `${lat.toFixed(2)},${lon.toFixed(2)}`;
      const dupCount = seenCoords.get(bucket) ?? 0;
      if (dupCount >= 3) continue; // cap overlapping dots at same location
      seenCoords.set(bucket, dupCount + 1);

      // Tiny deterministic spiral jitter so nearby pins remain clickable
      const offsetAngle = dupCount * 2.1;
      const offsetRadius = dupCount * 3.5;

      mapped.push({
        log,
        x: coords[0] + Math.cos(offsetAngle) * offsetRadius,
        y: coords[1] + Math.sin(offsetAngle) * offsetRadius,
        key: `${log.id}-${bucket}-${dupCount}`,
      });
    }

    return mapped.reverse(); // newest drawn last so it sits on top
  }, [logs, projection]);

  const activeCardLog = hoveredLog ?? selectedLog;
  const activeCardPoint = useMemo(() => {
    if (!activeCardLog) return null;
    const found = plottedLogs.find((p) => p.log.id === activeCardLog.id);
    if (found) return found;
    const coords = projection([Number(activeCardLog.lon), Number(activeCardLog.lat)]);
    if (!coords) return null;
    return { log: activeCardLog, x: coords[0], y: coords[1], key: String(activeCardLog.id) };
  }, [activeCardLog, plottedLogs, projection]);

  const handleZoomIn = () => {
    setZoom((z) => Math.min(MAX_ZOOM, Number((z + 0.6).toFixed(2))));
  };

  const handleZoomOut = () => {
    setZoom((z) => {
      const next = Math.max(MIN_ZOOM, Number((z - 0.6).toFixed(2)));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (zoom <= 1) return;
    const target = e.target as Element;
    if (target.closest("[data-pin='true']")) return;
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      px: pan.x,
      py: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || !dragStartRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const scaleX = VIEW_WIDTH / Math.max(rect.width, 1);
    const scaleY = VIEW_HEIGHT / Math.max(rect.height, 1);
    const dx = (e.clientX - dragStartRef.current.x) * scaleX;
    const dy = (e.clientY - dragStartRef.current.y) * scaleY;
    setPan({
      x: dragStartRef.current.px + dx,
      y: dragStartRef.current.py + dy,
    });
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  // Compute tooltip position inside container percentage space
  const tooltipStyle = useMemo<React.CSSProperties | null>(() => {
    if (!activeCardPoint) return null;
    const tx =
      ((activeCardPoint.x - VIEW_WIDTH / 2) * zoom + VIEW_WIDTH / 2 + pan.x) /
      VIEW_WIDTH;
    const ty =
      ((activeCardPoint.y - VIEW_HEIGHT / 2) * zoom + VIEW_HEIGHT / 2 + pan.y) /
      VIEW_HEIGHT;

    const clampedX = Math.max(0.06, Math.min(0.94, tx));
    const clampedY = Math.max(0.1, Math.min(0.88, ty));
    const placeLeft = clampedX > 0.62;
    const placeBelow = clampedY < 0.34;

    return {
      left: `${(clampedX * 100).toFixed(2)}%`,
      top: `${(clampedY * 100).toFixed(2)}%`,
      transform: `translate(${placeLeft ? "calc(-100% - 14px)" : "14px"}, ${
        placeBelow ? "10px" : "calc(-100% - 10px)"
      })`,
    };
  }, [activeCardPoint, zoom, pan]);

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-[#050b0c] tactical-grid-tight select-none"
    >
      {/* Subtle radial vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(16,185,129,0.06) 0%, rgba(5,11,12,0) 62%, rgba(3,7,8,0.65) 100%)",
        }}
      />

      <svg
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        className={`h-full w-full ${
          zoom > 1 ? (dragging ? "cursor-grabbing" : "cursor-grab") : "cursor-default"
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        role="img"
        aria-label="Global Threat Radar world map"
      >
        <defs>
          <filter id="glow-emerald" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="glow-crimson" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g
          transform={`translate(${VIEW_WIDTH / 2 + pan.x}, ${
            VIEW_HEIGHT / 2 + pan.y
          }) scale(${zoom}) translate(${-VIEW_WIDTH / 2}, ${-VIEW_HEIGHT / 2})`}
        >
          {/* Subtle graticule lines */}
          <path
            d={graticulePath}
            fill="none"
            stroke="#0f3d3e"
            strokeWidth={0.45 / zoom}
            strokeOpacity={0.55}
          />

          {/* World land polygons — strictly green theme */}
          <g>
            {countries.map((country, idx) => {
              const id = String(country.id ?? idx);
              const d = pathGenerator(country);
              if (!d) return null;
              const isHovered = hoveredCountry === id;

              return (
                <path
                  key={id}
                  d={d}
                  fill={isHovered ? "#14532d" : "#092620"}
                  stroke="#10b981"
                  strokeWidth={(isHovered ? 0.95 : 0.6) / zoom}
                  strokeOpacity={isHovered ? 0.95 : 0.55}
                  className="transition-colors duration-150"
                  onMouseEnter={() => setHoveredCountry(id)}
                  onMouseLeave={() => setHoveredCountry(null)}
                />
              );
            })}
          </g>

          {/* Attacker pins & pulsing radar rings */}
          <g>
            {plottedLogs.map(({ log, x, y, key }) => {
              const isSelected = selectedLog?.id === log.id;
              const isHovered = hoveredLog?.id === log.id;
              const isCritical = Boolean(log.is_sqli);
              const pinColor = isCritical ? "#ef4444" : "#2dd4bf";
              const ringColor = isCritical ? "#ef4444" : "#10b981";
              const baseR = (isSelected || isHovered ? 5.2 : 3.8) / Math.sqrt(zoom);

              return (
                <g
                  key={key}
                  data-pin="true"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredLog(log)}
                  onMouseLeave={() => setHoveredLog(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectLog(log);
                  }}
                >
                  {/* Expanding pulse ring */}
                  <circle
                    cx={x}
                    cy={y}
                    r={6 / Math.sqrt(zoom)}
                    fill="none"
                    stroke={ringColor}
                    strokeWidth={1.2 / zoom}
                    className={
                      isCritical
                        ? "radar-ping-circle-fast"
                        : "radar-ping-circle"
                    }
                    style={{
                      transformOrigin: `${x}px ${y}px`,
                    }}
                  />

                  {/* Selection reticle */}
                  {(isSelected || isHovered) && (
                    <circle
                      cx={x}
                      cy={y}
                      r={10 / Math.sqrt(zoom)}
                      fill="none"
                      stroke={pinColor}
                      strokeWidth={1 / zoom}
                      strokeDasharray={`${3 / zoom} ${2 / zoom}`}
                    />
                  )}

                  {/* Glowing core dot */}
                  <circle
                    cx={x}
                    cy={y}
                    r={baseR}
                    fill={pinColor}
                    stroke="#050a0c"
                    strokeWidth={1 / zoom}
                    filter={isCritical ? "url(#glow-crimson)" : "url(#glow-emerald)"}
                  />

                  {/* Larger invisible hit area */}
                  <circle cx={x} cy={y} r={12 / Math.sqrt(zoom)} fill="transparent" />
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      {/* Cloudflare Radar-style stacked zoom controls on right edge */}
      <div className="absolute right-3 top-3 z-20 flex flex-col overflow-hidden rounded-sm border border-[#0f3d3e] bg-[#081014]/95">
        <button
          type="button"
          onClick={handleZoomIn}
          title="Zoom in"
          className="flex h-8 w-8 items-center justify-center border-b border-[#0f3d3e] text-[#2dd4bf] transition-colors hover:bg-[#092620] hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          title="Zoom out"
          className="flex h-8 w-8 items-center justify-center border-b border-[#0f3d3e] text-[#2dd4bf] transition-colors hover:bg-[#092620] hover:text-white"
        >
          <Minus className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={handleResetZoom}
          title="Reset view"
          className="flex h-8 w-8 items-center justify-center text-[#64748b] transition-colors hover:bg-[#092620] hover:text-[#2dd4bf]"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </div>

      {/* Bottom-left legend bar */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex items-center gap-3 rounded-sm border border-[#0f3d3e] bg-[#050a0c]/90 px-2.5 py-1.5 font-mono text-[10px] tracking-[0.1em] text-[#64748b]">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#2dd4bf] shadow-[0_0_6px_#2dd4bf]" />
          TRAP HIT
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#ef4444] shadow-[0_0_6px_#ef4444]" />
          SQLI BREACH
        </span>
        <span className="border-l border-[#0f3d3e] pl-2.5 text-[#2dd4bf]">
          {plottedLogs.length} ACTIVE NODES
        </span>
      </div>

      {/* Sharp floating telemetry card on hover/click */}
      {activeCardLog && tooltipStyle && (
        <div
          style={tooltipStyle}
          className={`pointer-events-none absolute z-30 w-64 rounded-sm border bg-[#050a0c]/95 p-3 font-mono ${
            activeCardLog.is_sqli
              ? "border-[#ef4444] shadow-[0_0_20px_rgba(239,68,68,0.28)]"
              : "border-[#10b981] shadow-[0_0_20px_rgba(16,185,129,0.25)]"
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#0f3d3e] pb-1.5">
            <span className="truncate text-xs font-semibold text-white">
              {activeCardLog.city || "Unknown"},{" "}
              {activeCardLog.country || "Unknown"}
            </span>
            <span
              className={`shrink-0 rounded-sm border px-1.5 py-0.5 text-[9px] tracking-[0.12em] ${
                activeCardLog.is_sqli
                  ? "border-[#ef4444] text-[#ef4444]"
                  : "border-[#10b981] text-[#2dd4bf]"
              }`}
            >
              {activeCardLog.is_sqli ? "SQLI" : "HIT"}
            </span>
          </div>
          <div className="mt-2 space-y-1 text-[10px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748b]">IP</span>
              <span className="text-[#2dd4bf]">{activeCardLog.ip_address}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748b]">ISP</span>
              <span className="truncate text-right text-white">
                {activeCardLog.isp || "Unknown"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748b]">TRAP</span>
              <span className="uppercase text-[#f59e0b]">
                {activeCardLog.trap_type}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748b]">COORDS</span>
              <span className="tabular-nums text-[#94a3b8]">
                {Number(activeCardLog.lat).toFixed(2)},{" "}
                {Number(activeCardLog.lon).toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Empty overlay hint */}
      {plottedLogs.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="rounded-sm border border-[#0f3d3e] bg-[#050a0c]/85 px-4 py-2 font-mono text-[11px] tracking-[0.16em] text-[#64748b]">
            NO GEO-TELEMETRY PINS — TRIGGER DEMO BREACH TO ACQUIRE TARGET
          </div>
        </div>
      )}
    </div>
  );
}
