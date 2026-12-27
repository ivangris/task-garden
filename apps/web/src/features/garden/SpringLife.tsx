import type { Stage } from "./renderer-model";

// Positions follow the lip and impact points of the falls in each 2:1 painting.
const streams = {
  desert: [],
  recovering: [],
  healthy: [{ x: 492, y: 191, d: "M505 106 Q493 110 492 191" }],
  lush: [
    { x: 443, y: 193, d: "M457 133 Q443 133 443 193" },
    { x: 509, y: 187, d: "M524 103 Q508 104 509 187" },
    { x: 543, y: 184, d: "M550 100 Q542 102 543 184" },
  ],
};

function Ripples({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="spring-ripples">
      <ellipse rx="36" ry="10" />
      <ellipse rx="36" ry="10" />
    </g>
  );
}

function Butterfly({ blue = false }: { blue?: boolean }) {
  return (
    <g className={blue ? "butterfly butterfly--blue" : "butterfly"}>
      <g className="butterfly-flight">
        {[-1, 1].map(side => (
          <g key={side} transform={`scale(${side} 1)`}>
            <g className="butterfly-wing" fill={blue ? "#4ce2ff" : "#ffae27"} stroke="#482338" strokeWidth="1.2">
              <path d="M0 1C-11 0-11 8-6 8Q-1 8 0 1Z" />
              <path d="M0 2C-2-8-13-13-12-6Q-10 3 0 2Z" />
              <path d="M-10-7L-8-5M-8-3L-7-2M-6 6L-5 5" stroke="#fff5d5" />
            </g>
          </g>
        ))}
        <path d="M0 -2V5" stroke="#382034" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    </g>
  );
}

export function SpringLife({ stage, restored }: { stage: Stage; restored: boolean }) {
  return (
    <svg className="spring-life" viewBox="0 0 1000 500" aria-hidden="true">
      {stage !== "desert" && (
        <g className="spring-water" fill="none" stroke="#e3fffd" strokeLinecap="round">
          {streams[stage].map(({ x, y, d }) => (
            <g key={x}>
              <path className="spring-flow" d={d} />
              <Ripples x={x} y={y} />
            </g>
          ))}
          {stage === "recovering" && <Ripples x={497} y={243} />}
          {restored && <Ripples x={470} y={259} />}
          {[[431,238], [506,223], [466,251], [549,248], [519,267], [489,232]].map(([x,y], i) => (
            <path key={x} className="spring-glint" d={`M${x-4} ${y}h8m-4-2v4`} style={{ animationDelay: `${-i * 0.81}s` }} />
          ))}
        </g>
      )}
      <path className="spring-shadow" d="M-60 -9Q-31 -11-6 1L0 -5L6 1Q31 -11 60 -9L39 -1L42 2L19 3L5 9L8 18H-8L-5 9L-19 3L-42 2L-39 -1Z" />
      {stage !== "desert" && <Butterfly />}
      {(stage === "healthy" || stage === "lush") && <Butterfly blue />}
    </svg>
  );
}
