import { Flower2, Leaf } from "lucide-react";
import { GardenCenterpiece, GardenPlantGlyph } from "../src/features/garden/GardenGlyphs";
import { examples } from "./replay";

function Cypress({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <ellipse cy="2" rx="28" ry="9" fill="#142e27" opacity=".4" />
      <path d="M-4 0l3-64h3L5 0z" fill="#6a4934" />
      <path d="M0-168C-11-164-33-77-28-43Q-23-16 0-16Q35-17 27-76C21-124 9-166 0-168" fill="url(#pine)" />
      <path d="M0-168Q-13-123-10-58L0-16C-48-24-12-163 0-168" fill="#e5f990" opacity=".35" />
      <path d="M2-132Q22-52 1-16Q39-20 22-99Z" fill="#123e36" opacity=".45" />
    </g>
  );
}

function Flowers({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[-23, -13, -6, 6, 14, 24].map((dx, i) => {
        const dy = -11 - (i * 17) % 25;
        return <g key={dx}>
          <path d={`M${dx / 2} 4Q${dx} -5 ${dx} ${dy}`} stroke="#395e36" strokeWidth="3" fill="none" />
          <circle cx={dx} cy={dy} r={i % 2 ? 4 : 6} fill={["#f78d69", "#ffda6a", "#fff0b1"][i % 3]} />
        </g>;
      })}
    </g>
  );
}

function Landscape({ growth }: { growth: number }) {
  return (
    <svg className="landscape" viewBox="0 0 600 440" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#275353" /><stop offset=".38" stopColor="#87a884" />
          <stop offset=".56" stopColor="#efbb75" /><stop offset="1" stopColor="#223b34" />
        </linearGradient>
        <radialGradient id="light">
          <stop stopColor="#fff6a4" stopOpacity=".87" /><stop offset="1" stopColor="#ffb761" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pine" x2=".9" y2=".45">
          <stop stopColor="#b9dc66" /><stop offset=".5" stopColor="#588e46" /><stop offset="1" stopColor="#205043" />
        </linearGradient>
        <linearGradient id="soil" x2=".7" y2="1">
          <stop stopColor="#eec282" /><stop offset=".45" stopColor="#916038" /><stop offset="1" stopColor="#563f30" />
        </linearGradient>
        <linearGradient id="meadow" x2=".95" y2=".5">
          <stop stopColor="#d5df7c" /><stop offset=".45" stopColor="#8eb855" /><stop offset="1" stopColor="#388054" />
        </linearGradient>
        <linearGradient id="pool" x2="0" y2="1">
          <stop stopColor="#136f6d" /><stop offset="1" stopColor="#64ddba" />
        </linearGradient>
        <path id="isle" d="M54 247Q34 233 65 217L261 122Q297 104 339 123L539 218Q569 232 542 246L337 348Q299 366 260 348Z" />
        <clipPath id="edge"><use href="#isle" /></clipPath>
      </defs>
      <rect width="600" height="440" fill="url(#sky)" />
      <circle cx="430" cy="124" r="200" fill="url(#light)" />
      <circle cx="430" cy="124" r="46" fill="#fff0ad" />
      <path d="M0 159L70 115 119 143 175 103 281 169 346 131 388 154 435 142 476 156 570 90 600 100V310H0" fill="#678876" />
      <path d="M0 124L80 167 152 136 306 201 474 157 508 171 600 120V357H0" fill="#456e61" />
      <path d="M0 156L100 206 212 185 398 221 530 189 600 157V440H0" fill="#284f47" />
      <path d="M0 202Q275 277 600 208V440H0" fill="#203e39" />
      <g fill="none" stroke="#ffe5a9" strokeWidth="1.6" strokeLinecap="round" opacity=".8">
        <path d="M327 81q6-2 9 4 3-7 11-7M361 63q5-1 7 3 3-5 9-5M348 93q4-2 8 2 2-4 7-4" />
      </g>
      <g fill="#ffeabe">
        {Array.from({ length: 26 }, (_, i) =>
          <circle key={i} cx={14 + i * 157 % 570} cy={15 + i * 53 % 190} r={i % 4 ? 1 : 1.8} opacity=".72" />)}
      </g>
      <ellipse cx="304" cy="340" rx="219" ry="52" opacity=".32" fill="#0c2421" />
      <path d="M47 233V267Q47 280 69 290L257 384Q296 405 342 384L533 289Q554 278 554 262V232Z" fill="url(#soil)" />
      <path d="M310 395Q326 393 342 384L533 289Q554 278 554 262V232L312 323Z" fill="#302c23" opacity=".45" />
      <use href="#isle" y="12" fill="#38603b" />
      <use href="#isle" fill="url(#meadow)" />
      <g clipPath="url(#edge)">
        <path d="M-10 276Q151 212 206 265T406 263L588 220V393H0" fill="#eab976" />
        <path d="M324 108Q324 172 432 191L560 246 600 95" fill="#f5c886" />
        {growth >= 1 && <ellipse className="grow" cx="139" cy="285" rx="107" ry="61" fill="url(#meadow)" />}
        {growth >= 2 && <ellipse className="grow" cx="492" cy="232" rx="113" ry="74" fill="url(#meadow)" />}
        {growth >= 3 && <ellipse className="grow" cx="334" cy="324" rx="125" ry="65" fill="url(#meadow)" />}
        {Array.from({ length: 185 }, (_, i) =>
          <ellipse key={i} cx={45 + (i * 139) % 510} cy={110 + (i * 61) % 250}
            rx={i % 5 + 1} ry="1.4" fill={i % 2 ? "#fffbaa" : "#4a4a2e"} opacity=".36" />)}
      </g>
      <Cypress x={258} y={166} size={0.57} />
      <Cypress x={212} y={187} size={0.94} />
      <Cypress x={170} y={198} size={0.61} />
      <Flowers x={233} y={192} />
      <g transform="translate(121 226) scale(.8)"><GardenPlantGlyph visualKey="sage_clump" x={0} y={0} /></g>
      <g transform="translate(370 175) scale(.7)"><GardenPlantGlyph visualKey="desert_sprout" x={0} y={0} /></g>
      <path d="M211 218Q254 175 313 189T402 222Q431 256 353 266T219 259Q180 249 211 218Z" fill="url(#pool)" stroke="#fae2a4" strokeWidth="7" />
      <path d="M221 234h26m89-14h40m-122 33h31m61-6h15" stroke="#c0f2ce" strokeWidth="3" strokeLinecap="round" />
      <GardenCenterpiece x={302} y={216} restored={growth > 0} />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${285 - 24 * Math.sin(i)} ${279 + i * 18})`}>
          <ellipse rx="19" ry="8" cy="4" fill="#947354" /><ellipse rx="19" ry="8" fill="#ffe1a0" />
        </g>
      ))}
      <Flowers x={407} y={257} />
      {growth >= 1 && <g className="grow">
        <GardenPlantGlyph visualKey="rare_bloom" x={167} y={276} />
        <Flowers x={210} y={291} />
      </g>}
      {growth >= 2 && <g className="grow">
        <Cypress x={445} y={210} size={0.74} /><Cypress x={478} y={225} size={0.51} />
        <Flowers x={458} y={240} />
      </g>}
      {growth >= 3 && <g className="grow">
        <GardenPlantGlyph visualKey="sage_clump" x={364} y={307} />
        <Flowers x={343} y={320} />
      </g>}
    </svg>
  );
}

export function Oasis({ weekly, done, total }: { weekly: boolean; done: number; total: number }) {
  const growth = weekly ? 3 : total ? Math.ceil((done / total) * 3) : 0;
  const stage = ["First light", "First bloom", "New growth", "In full bloom"][growth];
  return (
    <section className="oasis" aria-label="Garden preview">
      <Landscape growth={growth} />
      <div className="garden-label"><Leaf />{weekly ? "Sample week" : "Your garden"}</div>
      <div className="garden-progress" role="status">
        <div>
          <h2>{weekly ? "Healthy garden" : stage}</h2>
          <p>{weekly ? examples.week.garden_summary.stage_change_label :
            !total ? "Complete a task to see the first bloom." :
            `${done} of ${total} approved tasks completed`}</p>
        </div>
        <div className="growth" aria-hidden="true">
          {[1, 2, 3].map((n) => <Flower2 key={n} className={n <= growth ? "lit" : ""} />)}
        </div>
      </div>
    </section>
  );
}
