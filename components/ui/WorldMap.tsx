"use client";

import React, { useRef, useMemo } from "react";
import { motion } from "framer-motion";
import DottedMap from "dotted-map";

export interface MapPoint {
  lat: number;
  lng: number;
  label?: string;
}

export interface MapLine {
  start: MapPoint;
  end: MapPoint;
  lineColor?: string;
}

export interface WorldMapProps {
  dots?: MapLine[];
  lineColor?: string;
  className?: string;
  theme?: "dark" | "light";
}

export function WorldMap({
  dots = [],
  lineColor = "#00bba7",
  className = "",
  theme = "dark",
}: WorldMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  // Generate dotted background map SVG string matching Aceternity UI specs
  const svgMapDataUrl = useMemo(() => {
    try {
      const map = new DottedMap({ height: 100, grid: "diagonal" });
      const svg = map.getSVG({
        radius: 0.22,
        color: theme === "dark" ? "#FFFFFF45" : "#00000045",
        shape: "circle",
        backgroundColor: "transparent",
      });
      return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
    } catch {
      return "";
    }
  }, [theme]);

  // Standard Equirectangular projection mapping to 800x400 coordinates
  const projectPoint = (lat: number, lng: number) => {
    const x = (lng + 180) * (800 / 360);
    const y = (90 - lat) * (400 / 180);
    return { x, y };
  };

  // Curved quadratic bezier arc matching Aceternity UI reference
  const createCurvedPath = (
    start: { x: number; y: number },
    end: { x: number; y: number }
  ) => {
    const midX = (start.x + end.x) / 2;
    const midY = Math.min(start.y, end.y) - 40;
    return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  };

  // Collect unique endpoint points for pulsing dot markers
  const uniquePoints = useMemo(() => {
    const pointMap = new Map<string, MapPoint>();
    dots.forEach((dot) => {
      const startKey = `${dot.start.lat.toFixed(2)},${dot.start.lng.toFixed(2)}`;
      const endKey = `${dot.end.lat.toFixed(2)},${dot.end.lng.toFixed(2)}`;
      if (!pointMap.has(startKey)) pointMap.set(startKey, dot.start);
      if (!pointMap.has(endKey)) pointMap.set(endKey, dot.end);
    });
    return Array.from(pointMap.values());
  }, [dots]);

  return (
    <div
      className={`relative w-full aspect-[2/1] select-none ${className}`}
    >
      {/* Background Dotted Map Grid */}
      {svgMapDataUrl ? (
        <img
          src={svgMapDataUrl}
          alt="World Map"
          className="w-full h-full object-contain pointer-events-none select-none opacity-90"
          draggable={false}
        />
      ) : null}

      {/* SVG Layer for Animated Arcs & Pulse Dots */}
      <svg
        ref={svgRef}
        viewBox="0 0 800 400"
        preserveAspectRatio="xMidYMid meet"
        className="absolute inset-0 w-full h-full pointer-events-none select-none"
      >
        <defs>
          {dots.map((dot, index) => {
            const color = dot.lineColor || lineColor;
            return (
              <linearGradient
                key={`path-gradient-${index}`}
                id={`map-gradient-${index}`}
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor={color} stopOpacity="0" />
                <stop offset="8%" stopColor={color} stopOpacity="1" />
                <stop offset="92%" stopColor={color} stopOpacity="1" />
                <stop offset="100%" stopColor={color} stopOpacity="0" />
              </linearGradient>
            );
          })}
        </defs>

        {/* Animated Connecting Arcs */}
        {dots.map((dot, index) => {
          const start = projectPoint(dot.start.lat, dot.start.lng);
          const end = projectPoint(dot.end.lat, dot.end.lng);
          const pathD = createCurvedPath(start, end);

          return (
            <g key={`arc-group-${index}`}>
              {/* Subtle background trajectory track */}
              <path
                d={pathD}
                fill="none"
                stroke={dot.lineColor || lineColor}
                strokeWidth="1"
                strokeDasharray="2 3"
                className="opacity-20"
              />

              {/* Animated Glowing Motion Stroke */}
              <motion.path
                d={pathD}
                fill="none"
                stroke={`url(#map-gradient-${index})`}
                strokeWidth="1.2"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{
                  duration: 2.2,
                  delay: 0.3 * index,
                  repeat: Infinity,
                  repeatType: "loop",
                  repeatDelay: 1.2,
                  ease: "easeInOut",
                }}
              />
            </g>
          );
        })}

        {/* Pulsing Endpoint Marker Dots */}
        {uniquePoints.map((point, index) => {
          const { x, y } = projectPoint(point.lat, point.lng);

          return (
            <g key={`point-${index}`}>
              {/* Solid Core Dot */}
              <circle
                cx={x}
                cy={y}
                r="2"
                fill={lineColor}
              />

              {/* Outer Ripple Pulse Circle */}
              <circle
                cx={x}
                cy={y}
                r="2"
                fill={lineColor}
                opacity="0.6"
              >
                <animate
                  attributeName="r"
                  from="2"
                  to="7"
                  dur="2s"
                  begin={`${(index * 0.2) % 2}s`}
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="opacity"
                  from="0.6"
                  to="0"
                  dur="2s"
                  begin={`${(index * 0.2) % 2}s`}
                  repeatCount="indefinite"
                />
              </circle>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default WorldMap;
