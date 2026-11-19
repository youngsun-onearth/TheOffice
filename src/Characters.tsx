import { useEffect, useState } from "react";
import type { WorkFacing } from "../electron/layout";
import type { Appearance } from "./api";
import { appearanceFor, castNames } from "../electron/appearance";
import { castCharacter } from "../electron/cast";
import atlas1 from "../assets/characters/office-cast-1.png";
import atlas2 from "../assets/characters/office-cast-2.png";
import atlas3 from "../assets/characters/office-cast-3.png";
import atlas4 from "../assets/characters/office-cast-4.png";
import atlas5 from "../assets/characters/office-cast-5.png";
import atlas0 from "../assets/characters/office-cast-atlas.png";
import working0 from "../assets/characters/office-working-0.png";
import working1 from "../assets/characters/office-working-1.png";
import working2 from "../assets/characters/office-working-2.png";
import working3 from "../assets/characters/office-working-3.png";
import working4 from "../assets/characters/office-working-4.png";
import working5 from "../assets/characters/office-working-5.png";
import working6 from "../assets/characters/office-working-6.png";
import workingBounds from "../assets/characters/working-bounds.json";
import standingBounds from "../assets/characters/standing-bounds.json";
const workingAtlases = [working0, working1, working2, working3, working4, working5, working6];
const atlases = [atlas0, atlas1, atlas2, atlas3, atlas4, atlas5];
export const PERSON_WIDTH = 74,
  PERSON_HEIGHT = 94;
export function PixelPerson({
  color = 0,
  appearance,
  working = false,
  walking = false,
  waving = false,
  packing = false,
  carrying = false,
  direction = 1,
  seated = false,
  facing = "back",
  waiting = false,
}: {
  color?: number;
  appearance?: Appearance;
  working?: boolean;
  walking?: boolean;
  waving?: boolean;
  packing?: boolean;
  carrying?: boolean;
  direction?: number;
  seated?: boolean;
  facing?: WorkFacing;
  waiting?: boolean;
}) {
  const a = appearance || appearanceFor(color),
    character = castCharacter(a),
    column = character.column,
    atlas = atlases[character.sheet];
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (!walking && !waving && !packing) {
      setBeat(0);
      return;
    }
    const timer = setInterval(() => setBeat((b) => b + 1), 120);
    return () => clearInterval(timer);
  }, [walking, waving, packing]);
  const row = waving
    ? beat % 6 < 4
      ? 3
      : 0
    : walking
      ? [1, 0, 2, 0][beat % 4]
      : 0;
  if (seated)
    return <SeatedPerson appearance={a} working={working} waiting={waiting} facing={facing} />;
  const meta = standingBounds[character.sheet];
  const frames = meta.columns[column];
  const box = frames[row];
  // Use one scale and foot baseline for all motions, with each actual sprite isolated.
  const scale = Math.min(PERSON_WIDTH / Math.max(...frames.map(b=>b[2])), 88 / Math.max(...frames.map(b=>b[3])));
  const width = box[2]*scale, height = box[3]*scale;
  return (
    <g
      className={`cast-person ${working ? "is-working" : ""} ${walking ? "cast-walking" : ""} ${waving ? "cast-waving" : ""} ${packing ? "cast-packing" : ""}`}
      data-frame={row}
      data-character={castNames[a.gender][a.style]}
    >
      <g
        transform={
          direction < 0 ? `translate(${PERSON_WIDTH} 0) scale(-1 1)` : undefined
        }
      >
        <g className="cast-body">
          <svg
            x={(PERSON_WIDTH-width)/2}
            y={3+PERSON_HEIGHT-height}
            width={width}
            height={height}
            viewBox={box.join(" ")}
            overflow="hidden"
          >
            <image
              href={atlas}
              width={meta.width}
              height={meta.height}
              preserveAspectRatio="none"
              style={{ imageRendering: "pixelated" }}
            />
          </svg>
        </g>
      </g>
      {carrying && (
        <g
          className={`moving-box ${packing ? "packing-box" : "carried-box"}`}
          transform="translate(15 57)"
        >
          {packing && (
            <g className="packing-items">
              <g className="packing-book">
                <rect x="4" y="-26" width="11" height="16" fill="#536d78" />
                <path
                  d="M6-24h7v12H6"
                  stroke="#e5d6b7"
                  fill="none"
                  strokeWidth="2"
                />
              </g>
              <g className="packing-mug">
                <rect x="23" y="-19" width="10" height="10" fill="#f0e6ce" />
                <path
                  d="M33-17h3v6h-3"
                  fill="none"
                  stroke="#eee0c5"
                  strokeWidth="2"
                />
              </g>
            </g>
          )}
          <path d="M0 0h44v25H0Z" fill="#b58550" />
          <path d="M0 0h44v6H0Z" fill="#694e34" />
          <path
            d="M0 0l-6-7h22l6 7M44 0l6-7H29l-7 7"
            fill="#dbb47b"
            stroke="#a77743"
            strokeWidth="1"
          />
          <rect y="8" width="44" height="17" fill="#c59760" />
          <rect x="19" y="6" width="7" height="19" fill="#e2c18e" />
          <path d="M2 23h40" stroke="#956b3e" strokeWidth="2" />
          <rect x="4" y="11" width="10" height="7" fill="#f1dec0" />
          <path d="M6 13h6m-6 2h4" stroke="#af9872" strokeWidth="1" />
          <rect
            x="-3"
            y="7"
            width="5"
            height="8"
            fill={
              a.gender === "male" && a.style === 3
                ? "#946441"
                : a.gender === "female" && a.style === 3
                  ? "#bd865b"
                  : "#dca884"
            }
          />
          <rect
            x="42"
            y="7"
            width="5"
            height="8"
            fill={
              a.gender === "male" && a.style === 3
                ? "#946441"
                : a.gender === "female" && a.style === 3
                  ? "#bd865b"
                  : "#dca884"
            }
          />
        </g>
      )}
    </g>
  );
}
export function Avatar({
  color = 0,
  appearance,
  size = 46,
}: {
  color?: number;
  appearance?: Appearance;
  size?: number;
}) {
  const a = appearance || appearanceFor(color),
    character = castCharacter(a),
    column = character.column,
    atlas = atlases[character.sheet];
  return (
    <div
      className="avatar detailed-avatar"
      style={{ width: size, height: size }}
      data-gender={a.gender}
      data-style={a.style}
      title={castNames[a.gender][a.style]}
    >
      <svg viewBox={`${column * 256 + 52} 0 152 152`}>
        <image
          href={atlas}
          width="2048"
          height="1024"
          preserveAspectRatio="none"
          style={{ imageRendering: "pixelated" }}
        />
      </svg>
    </div>
  );
}
export function CharacterPreview({ appearance }: { appearance: Appearance }) {
  return (
    <svg
      className="character-preview"
      viewBox="0 0 80 112"
      aria-label={`${castNames[appearance.gender][appearance.style]} 3–4등신 픽셀 캐릭터 미리보기`}
    >
      <ellipse cx="40" cy="103" rx="25" ry="6" fill="#20313e1a" />
      <g transform="translate(3 8)">
        <PixelPerson appearance={appearance} />
      </g>
    </svg>
  );
}

function SeatedPerson({ appearance, working, waiting, facing }: {
  appearance: Appearance; working: boolean; waiting?: boolean; facing: WorkFacing;
}) {
  const c = castCharacter(appearance);
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    setFrame(0);
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setInterval> | undefined;
    const update = () => {
      clearInterval(timer);
      setFrame(0);
      if (working && !media.matches) timer = setInterval(() => setFrame(f => 1-f), 220);
    };
    update(); media.addEventListener("change", update);
    return () => { clearInterval(timer); media.removeEventListener("change", update); };
  }, [working]);
  // Group 1's left-facing pair has its own generated sheet to keep both frames complete.
  const sheet = c.sheet === 1 && facing === "left" ? 6 : c.sheet;
  const firstRow = sheet === 6 ? 0 : { front: 0, back: 2, right: 4, left: 6 }[facing];
  const meta = workingBounds[sheet];
  const pair = [meta.columns[c.column][firstRow], meta.columns[c.column][firstRow+1]];
  const box = pair[frame];
  // A seated body is shorter than a standing body; do not stretch it to full height.
  const scale = Math.min(52 / Math.max(pair[0][2], pair[1][2]), 66 / Math.max(pair[0][3], pair[1][3]));
  const width = box[2]*scale, height = box[3]*scale;
  const picture = () => (
    <svg x={(PERSON_WIDTH-width)/2} y={PERSON_HEIGHT-height} width={width} height={height} viewBox={box.join(" ")} overflow="hidden">
      <image href={workingAtlases[sheet]} width={meta.width} height={meta.height} preserveAspectRatio="none" style={{ imageRendering: "pixelated" }} />
    </svg>
  );
  return (
    <g className={`seated-person facing-${facing} ${working ? "focused-work" : ""} ${waiting ? "waiting-progress" : ""}`}
      data-facing={facing} data-character={c.name} data-frame={frame} data-sprite-sheet={sheet} role="img"
      aria-label={`${c.name} ${facing === "back" ? "뒷모습" : facing === "front" ? "앞쪽" : facing === "left" ? "왼쪽" : "오른쪽"}으로 앉아 ${working ? "업무 중" : "대기 중"}`}>
      <svg className="generated-seated-sprite" width={PERSON_WIDTH} height={PERSON_HEIGHT} viewBox={`0 0 ${PERSON_WIDTH} ${PERSON_HEIGHT}`} overflow="hidden">
        {facing === "front" ? <>
          {/* Keep shoulders, elbows and hands continuous above the desk. Crop only the lap. */}
          <svg className="seated-upper-body" height="70" width={PERSON_WIDTH} viewBox={`0 0 ${PERSON_WIDTH} 70`} overflow="hidden">{picture()}</svg>
        </> : picture()}
      </svg>
      {waiting && <g className="progress-clock" transform="translate(61 18)"><rect width="16" height="16" rx="3" fill="#f9dfaa" /><circle cx="8" cy="8" r="5" fill="none" stroke="#94673b" /><path d="M8 4v4l3 2" fill="none" stroke="#94673b" /></g>}
    </g>
  );
}
