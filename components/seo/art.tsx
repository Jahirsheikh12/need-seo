import { vars } from "@/components/seo/score";
import { cn } from "@/lib/utils";
import type { ToolSlug } from "@/lib/tools";

/* Decorative vector scenes. Colours come from theme tokens, so they follow light and dark. */

const LINE = "fill-foreground/15";
const PAPER = "fill-card stroke-foreground/20";
const d = (seconds: number) => vars({ "--d": `${seconds}s` });

function Bar({ x, y, w, h = 4, delay = 0, className = LINE }: { x: number; y: number; w: number; h?: number; delay?: number; className?: string }) {
  return <rect x={x} y={y} width={w} height={h} rx={h / 2} className={cn("m-grow-x", className)} style={d(delay)} />;
}

function Column({ x, h, delay, className = LINE }: { x: number; h: number; delay: number; className?: string }) {
  return <rect x={x} y={76 - h} width="9" height={h} rx="2.5" className={cn("m-grow-y", className)} style={d(delay)} />;
}

function Tick({ x, y, delay = 0, className = "stroke-primary" }: { x: number; y: number; delay?: number; className?: string }) {
  return <path d={`M${x} ${y}l3 3 5.5-6`} pathLength="1" strokeWidth="2.4" className={cn("m-draw", className)} style={d(delay)} />;
}

function Label({ x, y, size = 9, children, className }: { x: number; y: number; size?: number; children: React.ReactNode; className?: string }) {
  return <text x={x} y={y} fontSize={size} stroke="none" className={cn("fill-foreground font-mono font-medium", className)}>{children}</text>;
}

const SCENES: Record<ToolSlug, React.ReactNode> = {
  // Many URLs, one run: each row fills, then gets its tick.
  bulk: [0, 1, 2].map((i) => (
    <g key={i}>
      <rect x="28" y={16 + i * 22} width="104" height="17" rx="5" className={PAPER} />
      <circle cx="38" cy={24.5 + i * 22} r="3" className="fill-foreground/25" />
      <rect x="47" y={22.5 + i * 22} width="58" height="4" rx="2" className={LINE} />
      <Bar x={47} y={22.5 + i * 22} w={58} delay={0.15 + i * 0.3} className="fill-primary" />
      <Tick x={115} y={24.5 + i * 22} delay={0.7 + i * 0.3} />
    </g>
  )),
  // Two pages on one baseline: the taller wins the flag.
  compare: (
    <>
      <path d="M30 76h100" className="stroke-foreground/20" />
      <Column x={42} h={24} delay={0} /><Column x={54} h={34} delay={0.08} /><Column x={66} h={20} delay={0.16} />
      <Column x={88} h={36} delay={0.24} className="fill-primary/45" /><Column x={100} h={48} delay={0.32} className="fill-primary" /><Column x={112} h={40} delay={0.4} className="fill-primary/45" />
      <path d="M104.5 26V13" className="stroke-foreground/50" />
      <path d="M104.5 13h13l-3.5 4 3.5 4h-13z" className="m-pop fill-warn" stroke="none" style={d(0.75)} />
    </>
  ),
  // An entity branching into typed properties, held in braces.
  schema: (
    <>
      <path d="M40 18c-7 0-8 3-8 9v9c0 5-2 9-7 9 5 0 7 4 7 9v9c0 6 1 9 8 9" pathLength="1" strokeWidth="2.6" className="m-draw stroke-foreground/45" />
      <path d="M120 18c7 0 8 3 8 9v9c0 5 2 9 7 9-5 0-7 4-7 9v9c0 6-1 9-8 9" pathLength="1" strokeWidth="2.6" className="m-draw stroke-foreground/45" />
      <path d="M62 45h12M74 45V26h10M74 45h10M74 45v19h10" pathLength="1" className="m-draw stroke-primary" style={d(0.35)} />
      <circle cx="56" cy="45" r="6.5" className="m-pop fill-primary" stroke="none" style={d(0.25)} />
      {[26, 45, 64].map((y, i) => <rect key={y} x="84" y={y - 5} width={[28, 22, 26][i]} height="10" rx="5" className={cn("m-pop", PAPER)} style={d(0.7 + i * 0.1)} />)}
    </>
  ),
  // A listing measured against the truncation line.
  serp: (
    <>
      <rect x="22" y="16" width="116" height="58" rx="7" className={PAPER} />
      <circle cx="33" cy="28" r="4" className="fill-primary/30" stroke="none" />
      <Bar x={41} y={26} w={38} />
      <Bar x={30} y={38} w={74} h={7} delay={0.15} className="fill-primary" />
      <Bar x={30} y={52} w={92} delay={0.3} /><Bar x={30} y={60} w={64} delay={0.4} />
      <g className="m-slide" style={vars({ "--dx": "-76px", "--d": "0.5s" })}>
        <path d="M112 10v66" strokeDasharray="3 3" className="stroke-bad" />
        <path d="M108.5 8h7l-3.5 5z" className="fill-bad" stroke="none" />
      </g>
    </>
  ),
  // A dial swinging into the good zone.
  vitals: (
    <>
      <path d="M46 68a36 36 0 0 1 14-28.5" strokeWidth="8" className="stroke-bad" />
      <path d="M65 36.5a36 36 0 0 1 30 0" strokeWidth="8" className="stroke-warn" />
      <path d="M100 39.5a36 36 0 0 1 14 28.5" strokeWidth="8" className="stroke-good" />
      <g className="m-swing" style={vars({ transformOrigin: "80px 68px", "--from": "-118deg", "--d": "0.15s" })}>
        <path d="M80 68l19-17" strokeWidth="3" className="stroke-foreground" />
      </g>
      <circle cx="80" cy="68" r="5" className="fill-foreground" stroke="none" />
    </>
  ),
  // The crawler reads which paths are open and which are closed.
  "robots-txt": (
    <>
      <path d="M47 27v-8" className="stroke-foreground/50" />
      <circle cx="47" cy="17" r="3" className="m-pulse fill-primary" stroke="none" />
      <rect x="29" y="27" width="36" height="29" rx="9" className={PAPER} />
      <g className="m-look"><circle cx="40" cy="40" r="3.2" className="fill-foreground" stroke="none" /><circle cx="54" cy="40" r="3.2" className="fill-foreground" stroke="none" /></g>
      <path d="M42 49h10" className="stroke-foreground/40" />
      <path d="M37 56v8M57 56v8" className="stroke-foreground/30" strokeWidth="4" />
      <path d="M72 32h22" className="m-flow stroke-primary" />
      <path d="M72 58h22" strokeDasharray="6 6" className="stroke-foreground/25" />
      <rect x="98" y="22" width="36" height="20" rx="6" className={cn("m-pop", PAPER)} style={d(0.2)} /><Tick x={111} y={32} delay={0.5} />
      <rect x="98" y="48" width="36" height="20" rx="6" className={cn("m-pop", PAPER)} style={d(0.3)} />
      <path d="M112 54l8 8M120 54l-8 8" pathLength="1" strokeWidth="2.4" className="m-draw stroke-bad" style={d(0.65)} />
    </>
  ),
  // One link unfurling into a picture card.
  "open-graph": (
    <>
      <rect x="44" y="10" width="72" height="68" rx="8" className={PAPER} />
      <path d="M44 48V18a8 8 0 0 1 8-8h56a8 8 0 0 1 8 8v30z" className="fill-primary/18" stroke="none" />
      <circle cx="101" cy="22" r="5" className="m-slide fill-warn" stroke="none" style={vars({ "--dy": "22px", "--d": "0.2s" })} />
      <path d="M44 48l18-19 12 12 9-8 15 15z" className="m-rise fill-primary" stroke="none" />
      <Bar x={52} y={55} w={46} h={5} delay={0.3} className="fill-foreground/60" /><Bar x={52} y={65} w={32} delay={0.4} />
      <path d="M116 60l14-10M116 60l14 10" pathLength="1" className="m-draw stroke-foreground/35" style={d(0.5)} />
      <circle cx="132" cy="49" r="4" className="m-pop fill-foreground/60" stroke="none" style={d(0.75)} /><circle cx="132" cy="71" r="4" className="m-pop fill-foreground/60" stroke="none" style={d(0.85)} />
    </>
  ),
  // Tags slotting into <head>.
  "meta-tags": (
    <>
      <Label x={26} y={22} className="fill-muted-foreground">&lt;head&gt;</Label>
      {["title", "description", "canonical"].map((tag, i) => (
        <g key={tag} className="m-slide" style={vars({ "--dx": `${60 + i * 14}px`, "--d": `${i * 0.12}s` })}>
          <rect x="36" y={28 + i * 15} width={tag.length * 5 + 22} height="12" rx="4" className={i === 0 ? "fill-primary" : PAPER} stroke={i === 0 ? "none" : undefined} />
          <Label x={42} y={36.5 + i * 15} size={7.5} className={i === 0 ? "fill-primary-foreground" : ""}>{tag}</Label>
        </g>
      ))}
      <Label x={26} y={82} className="fill-muted-foreground">&lt;/head&gt;</Label>
    </>
  ),
  // One globe, several locales.
  hreflang: (
    <>
      <circle cx="80" cy="45" r="27" className="fill-primary/12 stroke-primary" />
      <path d="M53 45h54M80 18c-16 16-16 38 0 54M80 18c16 16 16 38 0 54M58 30c13 6 31 6 44 0M58 60c13-6 31-6 44 0" pathLength="1" className="m-draw stroke-primary/60" />
      {([["en", 34, 16], ["fr", 108, 22], ["ja", 102, 60]] as const).map(([code, x, y], i) => (
        <g key={code} className="m-pop" style={d(0.35 + i * 0.12)}>
          <rect x={x} y={y} width="24" height="15" rx="7.5" className={PAPER} />
          <Label x={x + 6.5} y={y + 10.5}>{code}</Label>
        </g>
      ))}
    </>
  ),
  // The same term lighting up through the copy.
  "keyword-density": (
    <>
      <Bar x={26} y={20} w={30} h={6} /><Bar x={60} y={20} w={22} h={6} delay={0.2} className="fill-primary" /><Bar x={86} y={20} w={46} h={6} />
      <Bar x={26} y={34} w={52} h={6} /><Bar x={82} y={34} w={22} h={6} delay={0.4} className="fill-primary" /><Bar x={108} y={34} w={18} h={6} />
      <Bar x={26} y={48} w={22} h={6} delay={0.6} className="fill-primary" /><Bar x={52} y={48} w={72} h={6} />
      <rect x="26" y="66" width="108" height="8" rx="4" className={LINE} stroke="none" />
      <Bar x={26} y={66} w={30} h={8} delay={0.8} className="fill-primary" />
    </>
  ),
  // Traffic leaving the old address for the new one.
  redirects: (
    <>
      <rect x="20" y="20" width="42" height="20" rx="6" strokeDasharray="3 3" className="fill-none stroke-foreground/35" />
      <Label x={29} y={33} className="fill-muted-foreground">/old</Label>
      <path d="M41 40v10a10 10 0 0 0 10 10h36" className="m-flow stroke-primary" strokeWidth="2.4" />
      <path d="M84 54l7 6-7 6" className="stroke-primary" strokeWidth="2.4" />
      <g className="m-pop" style={d(0.3)}><rect x="96" y="49" width="42" height="22" rx="6" className="fill-primary" stroke="none" /><Label x={105} y={63} className="fill-primary-foreground">/new</Label></g>
      <Label x={58} y={55} size={8} className="fill-warn">301</Label>
    </>
  ),
  // Pages hanging from the root.
  "sitemap-generator": (
    <>
      <path d="M80 28v14M80 42H42v10M80 42v10M80 42h38v10" pathLength="1" className="m-draw stroke-foreground/35" style={d(0.15)} />
      <rect x="64" y="12" width="32" height="17" rx="5" className="m-pop fill-primary" stroke="none" />
      {[28, 66, 104].map((x, i) => (
        <g key={x} className="m-pop" style={d(0.5 + i * 0.1)}>
          <rect x={x} y="52" width="28" height="24" rx="5" className={PAPER} />
          <rect x={x + 6} y="59" width="16" height="3.5" rx="1.7" className="fill-primary/60" stroke="none" /><rect x={x + 6} y="66" width="10" height="3.5" rx="1.7" className={LINE} stroke="none" />
        </g>
      ))}
    </>
  ),
  // The chain coming apart at the toxic link.
  "disavow-generator": (
    <>
      <g className="m-slide" style={vars({ "--dx": "13px" })}><rect x="25" y="34" width="44" height="22" rx="11" strokeWidth="6" className="fill-none stroke-foreground/35" /></g>
      <g className="m-slide" style={vars({ "--dx": "-13px" })}><rect x="91" y="34" width="44" height="22" rx="11" strokeWidth="6" className="fill-none stroke-bad" /></g>
      <path d="M80 30V18M71 32l-7-9M89 32l7-9M80 60v12M71 58l-7 9M89 58l7 9" pathLength="1" className="m-draw stroke-warn" strokeWidth="2.4" style={d(0.3)} />
    </>
  ),
  // Copy being typed and tallied.
  "word-counter": (
    <>
      <rect x="28" y="12" width="78" height="66" rx="7" className={PAPER} />
      {[52, 44, 56, 36].map((w, i) => <Bar key={i} x={38} y={24 + i * 11} w={w} delay={i * 0.18} />)}
      <Bar x={38} y={68} w={20} delay={0.75} className="fill-primary" />
      <path d="M62 65v10" className="m-blink stroke-primary" />
      <g className="m-pop" style={d(0.6)}><rect x="92" y="42" width="44" height="24" rx="12" className="fill-foreground" stroke="none" /><Label x={102} y={58} size={12} className="fill-background">248</Label></g>
    </>
  ),
  // Parameters clipping onto a plain URL.
  "utm-builder": (
    <>
      <rect x="20" y="18" width="120" height="18" rx="9" className={PAPER} />
      <circle cx="31" cy="27" r="3.5" className="fill-primary" stroke="none" /><Bar x={39} y={25} w={64} />
      <path d="M40 36v12M80 36v12M120 36v12" pathLength="1" className="m-draw stroke-foreground/30" style={d(0.2)} />
      {["source", "medium", "name"].map((tag, i) => (
        <g key={tag} className="m-slide" style={vars({ "--dy": "26px", "--d": `${0.25 + i * 0.12}s` })}>
          <rect x={22 + i * 40} y="48" width="36" height="17" rx="5" className={i === 1 ? "fill-primary" : "fill-primary/18"} stroke="none" />
          <Label x={(i === 2 ? 31 : 26.5) + i * 40} y={59} size={7.5} className={i === 1 ? "fill-primary-foreground" : ""}>{tag}</Label>
        </g>
      ))}
    </>
  ),
  // Work getting ticked off.
  "seo-checklist": (
    <>
      <rect x="44" y="12" width="72" height="66" rx="8" className={PAPER} />
      <rect x="66" y="7" width="28" height="11" rx="4" className="fill-foreground/60" stroke="none" />
      {[0, 1, 2].map((i) => (
        <g key={i}><rect x="53" y={26 + i * 16} width="11" height="11" rx="3.5" className="fill-primary/18" stroke="none" /><Tick x={54.5} y={31.5 + i * 16} delay={0.25 + i * 0.3} /><Bar x={71} y={29.5 + i * 16} w={[34, 26, 31][i]} delay={i * 0.1} /></g>
      ))}
    </>
  ),
  // An AI answer that cites your page.
  "ai-suite": (
    <>
      <path d="M34 14h74a9 9 0 0 1 9 9v27a9 9 0 0 1-9 9H54L40 71V59h-6a9 9 0 0 1-9-9V23a9 9 0 0 1 9-9z" className={PAPER} />
      <Bar x={36} y={25} w={66} /><Bar x={36} y={35} w={42} delay={0.15} />
      <g className="m-pop" style={d(0.45)}><circle cx="87" cy="37" r="6" className="fill-primary" stroke="none" /><Label x={84.5} y={40.2} className="fill-primary-foreground">1</Label></g>
      <Bar x={36} y={45} w={56} delay={0.3} />
      <path d="M93 38c22 4 27 10 27 18" pathLength="1" className="m-draw stroke-primary" style={d(0.65)} />
      <g className="m-rise" style={d(0.8)}><rect x="98" y="56" width="42" height="24" rx="6" className="fill-primary" stroke="none" /><rect x="105" y="63" width="26" height="4" rx="2" className="fill-primary-foreground" stroke="none" /><rect x="105" y="70" width="17" height="3.5" rx="1.7" className="fill-primary-foreground/60" stroke="none" /></g>
    </>
  ),
};

function Svg({ viewBox, className, children }: { viewBox: string; className?: string; children: React.ReactNode }) {
  return (
    <svg viewBox={viewBox} fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cn("overflow-visible", className)}>
      {children}
    </svg>
  );
}

export function ToolArt({ slug, className }: { slug: ToolSlug; className?: string }) {
  return <Svg viewBox="0 0 160 90" className={className}>{SCENES[slug]}</Svg>;
}

/** Sign-in / sign-up: saved reports behind a lock that opens. */
export function VaultArt({ className }: { className?: string }) {
  return (
    <Svg viewBox="0 0 320 300" className={className}>
      <ellipse cx="160" cy="276" rx="104" ry="9" className="fill-foreground/8" />
      {([[-15, 0.1], [13, 0.2]] as const).map(([angle, delay]) => (
        <g key={angle} className="m-swing" style={vars({ transform: `rotate(${angle}deg)`, transformOrigin: "160px 250px", "--from": "0deg", "--d": `${delay}s` })}>
          <rect x="98" y="50" width="124" height="164" rx="12" className={PAPER} />
          <rect x="112" y="66" width="60" height="7" rx="3.5" className={LINE} /><rect x="112" y="82" width="90" height="5" rx="2.5" className={LINE} />
        </g>
      ))}
      <rect x="92" y="40" width="136" height="176" rx="14" className={PAPER} />
      <Bar x={108} y={58} w={64} h={8} delay={0.3} className="fill-foreground/60" />
      <Bar x={108} y={74} w={92} h={5} delay={0.38} />
      <circle cx="128" cy="116" r="20" strokeWidth="7" className="stroke-foreground/12" />
      <circle cx="128" cy="116" r="20" strokeWidth="7" pathLength="100" strokeDasharray="82 100" className="m-arc stroke-primary" style={vars({ rotate: "-90deg", transformOrigin: "128px 116px", "--d": "0.4s" })} />
      {[0, 1, 2].map((i) => <Bar key={i} x={162} y={102 + i * 13} w={[48, 36, 42][i]} h={5} delay={0.5 + i * 0.08} />)}
      <path d="M108 182l22-14 20 8 26-22 34 10" pathLength="1" strokeWidth="3" className="m-draw stroke-primary" style={d(0.6)} />
      <g className="m-slide" style={vars({ "--dy": "30px", "--d": "0.35s" })}>
        <g className="m-swing" style={vars({ transform: "rotate(24deg)", transformOrigin: "242px 206px", "--from": "0deg", "--d": "0.95s" })}><path d="M208 212v-20a17 17 0 0 1 34 0v14" strokeWidth="8" className="stroke-foreground" /></g>
        <rect x="194" y="208" width="62" height="52" rx="14" className="fill-primary" stroke="none" />
        <circle cx="225" cy="230" r="6" className="fill-primary-foreground" stroke="none" /><path d="M225 232v11" strokeWidth="5" className="stroke-primary-foreground" />
      </g>
    </Svg>
  );
}

/** Privacy: a shield passes usage data and keeps credentials out. */
export function ShieldArt({ className }: { className?: string }) {
  return (
    <Svg viewBox="0 0 240 200" className={className}>
      <path d="M12 74h58M12 100h50M12 126h58" className="m-flow stroke-foreground/30" />
      <path d="M170 74h58M178 100h50M170 126h58" className="m-flow stroke-primary" />
      <path d="M120 24l54 19v48c0 40-24 66-54 82-30-16-54-42-54-82V43z" className="fill-card stroke-foreground/25" strokeWidth="2.5" />
      <path d="M120 40l39 14v38c0 29-17 48-39 61z" className="m-fade fill-primary/18" stroke="none" />
      <path d="M97 99l16 17 31-35" pathLength="1" strokeWidth="9" className="m-draw stroke-primary" style={d(0.3)} />
    </Svg>
  );
}

/** Terms: an agreement being signed. */
export function AgreementArt({ className }: { className?: string }) {
  return (
    <Svg viewBox="0 0 240 200" className={className}>
      <rect x="58" y="18" width="124" height="164" rx="12" className={PAPER} strokeWidth="2.5" />
      <Bar x={76} y={38} w={62} h={8} className="fill-foreground/60" />
      {[86, 78, 88, 52].map((w, i) => <Bar key={i} x={76} y={60 + i * 15} w={w} h={5} delay={0.1 + i * 0.1} />)}
      <path d="M76 160h88" className="stroke-foreground/25" />
      <path d="M80 152c8-22 16-24 14-8s8 6 13-5 6 14 13 4 9-8 18-1" pathLength="1" strokeWidth="3.5" className="m-draw stroke-primary" style={vars({ "--d": "0.5s", animationDuration: "1.2s" })} />
      <g className="m-slide" style={vars({ "--dx": "-58px", "--d": "0.5s", animationDuration: "1.2s" })}>
        <path d="M140 141l40-52 13 10-40 52-16 7z" className="fill-foreground" stroke="none" /><path d="M180 89l5-7 13 10-5 7z" className="fill-primary" stroke="none" />
      </g>
    </Svg>
  );
}

/** 404: the crawler followed a link that leads nowhere. */
export function LostCrawlerArt({ className }: { className?: string }) {
  return (
    <Svg viewBox="0 0 420 240" className={className}>
      <ellipse cx="130" cy="212" rx="60" ry="7" className="fill-foreground/8" />
      <path d="M182 92L330 40v144z" className="m-fade fill-warn/15" stroke="none" style={d(0.4)} />
      <g className="m-float">
        <path d="M130 62V42" strokeWidth="4" className="stroke-foreground/40" /><circle cx="130" cy="36" r="7" className="m-pulse fill-warn" stroke="none" />
        <rect x="82" y="62" width="96" height="74" rx="24" className={PAPER} strokeWidth="3" />
        <rect x="95" y="78" width="70" height="36" rx="18" className="fill-foreground" stroke="none" />
        <g className="m-look"><circle cx="116" cy="96" r="6" className="fill-warn" stroke="none" /><circle cx="145" cy="96" r="6" className="fill-warn" stroke="none" /></g>
        <rect x="98" y="142" width="64" height="42" rx="14" className={PAPER} strokeWidth="3" />
        <path d="M162 154l22-10M98 154l-18 14" strokeWidth="6" className="stroke-foreground/40" />
        <path d="M115 184v14M145 184v14" strokeWidth="8" className="stroke-foreground/40" />
      </g>
      <g className="m-slide" style={vars({ "--dx": "-22px", "--d": "0.2s" })}><rect x="238" y="92" width="62" height="34" rx="17" strokeWidth="9" className="stroke-foreground/45" /></g>
      <g className="m-slide" style={vars({ "--dx": "-52px", "--dy": "-34px", "--d": "0.35s" })}><rect x="330" y="140" width="62" height="34" rx="17" strokeWidth="9" className="stroke-bad" style={{ transform: "rotate(24deg)", transformBox: "fill-box", transformOrigin: "center" }} /></g>
      <path d="M314 96l10-10M320 112h15M310 132l6 12" pathLength="1" strokeWidth="4" className="m-draw stroke-warn" style={d(0.7)} />
    </Svg>
  );
}
