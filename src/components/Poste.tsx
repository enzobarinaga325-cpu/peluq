import { useId, type CSSProperties } from "react";
import { METAL, VIDRIO, espiral } from "@/lib/espiral";
import { cx } from "./ui";

/** El poste de barbería. Gira mientras el peluquero atiende, o mientras algo carga. */
export function Poste({ ancho: w, alto: h, gira, liso, color = "var(--franja)", className }: { ancho: number; alto: number; gira?: boolean; liso?: boolean; color?: string; className?: string }) {
  const id = useId(), e = espiral(w, h), t = liso ? 0 : w * 0.42;
  const n = (v: number) => Math.round(v * w * 100) / 100;
  return (
    <svg width={w * (liso ? 1 : 1.24)} height={h + t * 2} viewBox={`${liso ? 0 : n(-0.12)} ${-t} ${w * (liso ? 1 : 1.24)} ${h + t * 2}`} className={cx("block shrink-0", className)} aria-hidden="true">
      <defs>
        <clipPath id={`${id}c`}><rect width={w} height={h} rx={liso ? w / 2 : 0} /></clipPath>
        <linearGradient id={`${id}s`} x2="1" y2="0">{VIDRIO.map(([d, c]) => <stop key={d} offset={d} stopColor={c} />)}</linearGradient>
        <linearGradient id={`${id}m`} x2="1" y2="0">{METAL.map(([d, c]) => <stop key={d} offset={d} stopColor={c} />)}</linearGradient>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <rect width={w} height={h} fill="#fff" />
        <g className={gira ? "poste-gira" : undefined} style={{ "--paso": `${e.paso}px` } as CSSProperties}><path d={e.negras} fill="#0b0b0b" /><path d={e.color} style={{ fill: color }} /></g>
        <rect width={w} height={h} fill={`url(#${id}s)`} />
      </g>
      {!liso && (
        <g fill={`url(#${id}m)`}>
          <rect x={n(-0.1)} y={n(-0.12)} width={n(1.2)} height={n(0.22)} rx={n(0.07)} />
          <path d={`M${n(0.06)} ${n(-0.12)}C${n(0.1)} ${n(-0.42)} ${n(0.9)} ${n(-0.42)} ${n(0.94)} ${n(-0.12)}Z`} />
          <rect x={n(-0.1)} y={h - n(0.1)} width={n(1.2)} height={n(0.22)} rx={n(0.07)} />
          <path d={`M${n(0.06)} ${h + n(0.12)}C${n(0.1)} ${h + n(0.42)} ${n(0.9)} ${h + n(0.42)} ${n(0.94)} ${h + n(0.12)}Z`} />
        </g>
      )}
    </svg>
  );
}
