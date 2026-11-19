import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  LogOut,
  UserRoundX,
  Plus,
  StickyNote,
  Crown,
  MousePointer2,
  Shirt,
  Navigation,
  Check,
  AlertTriangle,
} from "lucide-react";
import { workHealth, workElapsed } from "../electron/progress";
import { pendingWorkResult } from "../electron/work-results";
import { useWorkClock } from "./WorkProgress";
import { api, type Member, type Position, type Department } from "./api";
import { PixelPerson, PERSON_WIDTH, PERSON_HEIGHT } from "./Characters";
import {
  createJourney,
  entryPoint,
  journeyPose,
} from "../electron/choreography";
import {
  WORLD,
  workSeat,
  workstation,
  ownerHome,
  stations,
  desks,
  walls,
  findPath,
  isWalkable,
  type Point,
  type Rect,
} from "../electron/layout";
export { Avatar } from "./Characters";
export const officeSeats = stations
  .filter((s) => s.position === "developer")
  .map((s) => s.point);
export const statusLabels: Record<Member["status"], string> = {
  idle: "지시 대기",
  working: "업무 중",
  handoff: "인수인계 작성",
  onboarding: "인수인계 확인",
  approval: "승인 대기",
  question: "대표 답변 대기",
  retiring: "짐 정리 · 퇴사",
  error: "확인 필요",
};
function Label({
  x,
  y,
  children,
  sub,
}: {
  x: number;
  y: number;
  children: ReactNode;
  sub?: string;
}) {
  return (
    <g className="map-label">
      <text x={x} y={y} textAnchor="middle">
        {children}
      </text>
      {sub && (
        <text x={x} y={y + 15} textAnchor="middle" className="map-label-sub">
          {sub}
        </text>
      )}
    </g>
  );
}
function Window({ x, w = 150 }: { x: number; w?: number }) {
  return (
    <g transform={`translate(${x} 40)`}>
      <rect x="-4" y="-4" width={w + 8} height="46" fill="#687b83" />
      <rect width={w} height="40" fill="#bbd3d5" />
      <path
        d={`M0 12h${w}M0 28h${w}M${w / 2} 0v40`}
        stroke="#dae8e3"
        strokeWidth="3"
      />
      {Array.from({ length: 8 }, (_, i) => (
        <path
          key={i}
          d={`M2 ${i * 5 + 2}h${w - 4}`}
          stroke="#efebdd"
          strokeWidth="2"
        />
      ))}
      <rect x="-6" y="40" width={w + 12} height="5" fill="#fff9e8" />
    </g>
  );
}
function Plant({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cy="5" rx="20" ry="7" fill="#1e313126" />
      <path d="M-14-12h28L11 8h-22Z" fill="#8b6048" />
      <path
        d="M-11-10h7v16h-5M-11-13h22"
        fill="none"
        stroke="#bd926d"
        strokeWidth="3"
      />
      <path
        d="M0-14v-50M0-24l-16-15M0-33l16-16"
        fill="none"
        stroke="#3e5944"
        strokeWidth="4"
      />
      <path
        d="M-3-29h-13v-5h-9v-13h14v6h8M2-38h13v-7h8v-13H10v9H2M-5-52v-19H5v19Z"
        fill="#506b4b"
      />
      <path
        d="M-20-44h10v7M13-53h6v6M-2-65v10"
        stroke="#8ea371"
        fill="none"
        strokeWidth="3"
      />
      <path d="M-8-29h9v5M3-40h9" stroke="#aac183" strokeWidth="2" />
    </g>
  );
}
function Cabinet({
  x,
  y,
  w = 65,
  h = 48,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="4" y="8" width={w} height={h} fill="#2b3e3e26" />
      <rect width={w} height={h} fill="#727f7d" />
      <rect y="-8" width={w} height="8" fill="#c8c9b9" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect
            x="3"
            y={(i * h) / 3 + 2}
            width={w - 6}
            height={h / 3 - 3}
            fill="#9da99e"
          />
          <rect
            x={w / 2 - 9}
            y={(i * h) / 3 + 6}
            width="18"
            height="4"
            fill="#e2dfcc"
          />
          <path
            d={`M${w / 2 - 6} ${(i * h) / 3 + 11}h12`}
            stroke="#566b68"
            strokeWidth="2"
          />
        </g>
      ))}
    </g>
  );
}
function Sofa({
  x,
  y,
  w = 55,
  h = 125,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="4" y="8" width={w + 3} height={h} fill="#20333d22" />
      <rect width={w} height={h} fill="#4b6565" />
      <rect x="5" y="-10" width={w - 10} height={h} fill="#69827a" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect
            x="12"
            y={(i * h) / 3 + 3}
            width={w - 22}
            height={h / 3 - 5}
            fill="#8b9e88"
          />
          <path
            d={`M15 ${(i * h) / 3 + 7}h${w - 28}`}
            stroke="#adb59a"
            strokeWidth="2"
          />
        </g>
      ))}
      <rect x="-3" y="-7" width="12" height={h + 3} fill="#7f947e" />
      <rect x={w - 7} y="-7" width="12" height={h + 3} fill="#536e68" />
    </g>
  );
}
function Chair({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cy="8" rx="23" ry="8" fill="#23333a20" />
      <path
        d="M0-4v14m-18 0h36M-12 5l-5 10M12 5l5 10"
        stroke="#56646a"
        strokeWidth="3"
      />
      <rect x="-20" y="-18" width="40" height="19" fill="#344954" />
      <rect x="-17" y="-29" width="34" height="17" fill="#566d75" />
      <path d="M-14-27h28M-17-7h34" stroke="#7a8c8e" strokeWidth="2" />
    </g>
  );
}
function Desk({
  desk,
  occupied,
  id,
}: {
  desk: (typeof desks)[number];
  occupied: boolean;
  id: string;
}) {
  const { x, y, w, h, executive, vertical } = desk;
  const mx = vertical ? w / 2 - 19 : w / 2 - 26,
    my = vertical ? 25 : 6;
  const work = desk.seat === undefined ? { facing: "back", monitor: { x: x + mx + 21, y: y + my }, keyboard: { x: x + mx + 21, y: y + h - 3 } } : workstation(desk.seat);
  return (
    <g data-desk-seat={desk.seat} transform={`translate(${x} ${y})`}>
      <rect x="6" y="14" width={w + 3} height={h + 10} fill="#27343b25" />
      <rect x="7" y={h - 4} width="9" height="28" fill="#605f56" />
      <rect x={w - 17} y={h - 4} width="9" height="28" fill="#605f56" />
      <rect
        y="-8"
        width={w}
        height={h + 20}
        fill={executive ? "#785338" : "#99754c"}
      />
      <rect
        y="-14"
        width={w}
        height={h + 14}
        fill={`url(#${id}-${executive ? "walnut" : "wood"})`}
      />
      <path
        d={`M2-12h${w - 4}M2-10v${h + 8}`}
        stroke="#e2c696"
        strokeWidth="2"
        opacity=".7"
      />
      <path
        d={`M0 ${h}h${w}M0 ${h + 3}h${w}`}
        stroke="#745439"
        strokeWidth="1"
      />
      <g className="desk-equipment" data-facing={work.facing}>
      {(work.facing === "back" || work.facing === "front") ? (
      <g transform={`translate(${work.monitor.x - x - 21} ${work.monitor.y - y})`}>
        <rect x="-2" y="-23" width="48" height="31" fill="#293e49" />
        <rect
          x="1"
          y="-20"
          width="42"
          height="24"
          fill={occupied ? "#284b58" : "#647e83"}
        />
        {occupied && work.facing !== "front" && (
          <>
            <path
              d="M5-16h15M5-12h29M9-8h15M9-4h25M5 0h16"
              stroke="#9bbeb2"
              strokeWidth="2"
            />
            <rect x="33" y="-16" width="4" height="4" fill="#c4b276" />
          </>
        )}
        <rect x="17" y="8" width="8" height="7" fill="#51636b" />
        <rect x="8" y="14" width="28" height="3" fill="#6c8082" />
        <rect x="47" y="25" width="6" height="8" rx="2" fill="#d8d8c9" />
      </g>
      ) : <g transform={`translate(${work.monitor.x - x} ${work.monitor.y - y})`}>
        <path d="M-5-20h10v39H-5Z" fill="#2a404b" />
        <path d={work.facing === "right" ? "M-5-17h5v31h-5Z" : "M0-17h5v31H0Z"} fill={occupied ? "#427a84" : "#647e83"} />
        <path d="M0 19v8m-10 0h20" stroke="#536c75" strokeWidth="3" />
      </g>}
      <g className="desk-keyboard" transform={`translate(${work.keyboard.x - x} ${work.keyboard.y - y})`}>
        {(work.facing === "back" || work.facing === "front") ? <><rect x="-21" y="-5" width="42" height="10" fill="#d7d9cd" /><path d="M-18-2h35M-17 1h30" stroke="#8e9c98" /></>
          : <><rect x="-7" y="-15" width="14" height="30" fill="#d7d9cd" /><path d="M-4-12v24M0-12v24M4-12v24" stroke="#8e9c98" /></>}
      </g>
      </g>
      <g
        transform={`translate(${vertical ? 13 : 14} ${vertical ? h - 37 : h - 30})`}
      >
        <rect x="2" y="3" width="22" height="26" fill="#806e4e44" />
        <rect width="22" height="26" fill="#f6edcd" />
        <path
          d="M4 5h14M4 9h14M4 13h12M4 17h14"
          stroke="#b7b099"
          strokeWidth="1"
        />
        <rect x="18" y="3" width="2" height="18" fill="#3d6069" />
      </g>
      <g transform={`translate(${w - 19} ${h - 18})`}>
        <ellipse cy="5" rx="8" ry="3" fill="#654a3544" />
        <rect x="-6" y="-5" width="10" height="12" fill="#f4e8cd" />
        <path d="M4-3h4v7H4" stroke="#e5d5b4" fill="none" strokeWidth="2" />
        <rect x="-4" y="-4" width="6" height="3" fill="#795844" />
      </g>
    </g>
  );
}
function GlassWall({ r }: { r: Rect }) {
  const horizontal = r.w > r.h;
  return (
    <g>
      <rect
        x={r.x + 4}
        y={r.y + 5}
        width={r.w}
        height={r.h + 7}
        fill="#344c4022"
      />
      {horizontal ? (
        <>
          <rect x={r.x} y={r.y - 43} width={r.w} height="43" fill="#adc5ba22" />
          <path
            d={`M${r.x} ${r.y}v-46h${r.w}v46`}
            fill="none"
            stroke="#5d716f"
            strokeWidth="4"
          />
          {Array.from({ length: 7 }, (_, i) => (
            <path
              key={i}
              d={`M${r.x} ${r.y - 39 + i * 5}h${r.w}`}
              stroke="#e2e0c5"
              strokeWidth="2"
              opacity=".7"
            />
          ))}
          {Array.from({ length: Math.floor(r.w / 70) }, (_, i) => (
            <path
              key={i}
              d={`M${r.x + (i + 1) * 70} ${r.y - 44}v44`}
              stroke="#71817a"
              strokeWidth="3"
            />
          ))}
          <rect x={r.x} y={r.y} width={r.w} height="6" fill="#b7b5a0" />
        </>
      ) : (
        <>
          <rect
            x={r.x}
            y={r.y - 40}
            width={r.w}
            height={r.h + 40}
            fill="#b9bba9"
          />
          <rect
            x={r.x}
            y={r.y - 40}
            width="4"
            height={r.h + 40}
            fill="#e3dfc8"
          />
          <rect
            x={r.x + r.w - 3}
            y={r.y - 40}
            width="3"
            height={r.h + 40}
            fill="#78847d"
          />
        </>
      )}
    </g>
  );
}
export default function OfficeScene({
  members,
  selected,
  onSelect,
  onReadResults,
  onHire,
  onRetire,
  onDismiss,
  departmentName,
  department,
  onOwner,
  ownerQuestions = 0,
  onQuestions,
  onErinNote,
  onTodo,
  onJournal,
  onCustomize,
  zoom,
}: {
  members: Member[];
  selected?: string;
  onSelect: (id: string) => void;
  onReadResults: (id: string, resultIds: string[]) => void;
  onHire: (position?: Position, seat?: number) => void;
  onRetire: (id: string) => void;
  onDismiss: (id: string) => void;
  departmentName: string;
  department?: Department;
  onOwner: () => void;
  ownerQuestions?:number;
  onQuestions?:()=>void;
  onErinNote: () => void;
  onTodo: () => void;
  onJournal: () => void;
  onCustomize: () => void;
  zoom: number;
}) {
  const workNow = useWorkClock();
  const id = useId().replace(/:/g, ""),
    svgRef = useRef<SVGSVGElement>(null);
  const [player, setPlayer] = useState<Point>(() =>
    department ? entryPoint : ownerHome,
  );
  const playerRef = useRef(player),
    routeRef = useRef<Point[]>([]),
    frameRef = useRef(0),
    lastFrame = useRef(0);
  const [moving, setMoving] = useState(false),
    [target, setTarget] = useState<Point>(),
    [entering, setEntering] = useState(!!department),
    [notice, setNotice] = useState("빈 바닥을 클릭하면 대표가 이동합니다");
  const [journeyClock, setJourneyClock] = useState(Date.now);
  const [facing, setFacing] = useState(1);
  const [companionEntry] = useState(() =>
    createJourney("arrival", 9, Date.now() + 350),
  );
  const companionEntering = journeyClock < companionEntry.endsAt;
  const hasJourneys =
    members.some((m) => !!m.journey && journeyClock < m.journey.endsAt) ||
    (members.some((m) => m.companion || m.position === "accountant") && companionEntering);
  useEffect(() => {
    if (!hasJourneys) return;
    let frame = 0;
    const tick = () => {
      setJourneyClock(Date.now());
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [hasJourneys]);
  const poses = new Map(
    members
      .filter((m) => m.journey)
      .map((m) => [
        m.id,
        journeyPose(m.journey!, Math.max(journeyClock, m.journey!.startedAt)),
      ]),
  );
  for (const m of members) {
    if (
      (m.companion || m.position === "accountant") &&
      companionEntering &&
      !m.journey &&
      !["retiring", "onboarding"].includes(m.status)
    )
      poses.set(m.id, journeyPose(companionEntry, journeyClock));
  }
  const save = (p: Point) => {
    if (department)
      void api
        .setOwnerLocation(department.id, p)
        .catch((e) => setNotice(`위치 저장 실패: ${e.message}`));
  };
  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current);
      if (department && routeRef.current.length)
        void api
          .setOwnerLocation(department.id, playerRef.current)
          .catch(() => {});
    },
    [department?.id],
  );
  const advance = (now: number) => {
    const dt = Math.min((now - (lastFrame.current || now)) / 1000, 0.05);
    lastFrame.current = now;
    let distance = dt * 200,
      p = { ...playerRef.current };
    while (distance > 0 && routeRef.current.length) {
      const next = routeRef.current[0],
        dx = next.x - p.x,
        dy = next.y - p.y,
        d = Math.hypot(dx, dy);
      if (d <= distance) {
        p = next;
        routeRef.current.shift();
        distance -= d;
      } else {
        p = { x: p.x + (dx / d) * distance, y: p.y + (dy / d) * distance };
        distance = 0;
      }
    }
    if (Math.abs(p.x - playerRef.current.x) > 0.01)
      setFacing(p.x < playerRef.current.x ? -1 : 1);
    playerRef.current = p;
    setPlayer(p);
    if (routeRef.current.length)
      frameRef.current = requestAnimationFrame(advance);
    else {
      setMoving(false);
      setTarget(undefined);
      setNotice("빈 바닥을 클릭하면 대표가 이동합니다");
      save(p);
    }
  };
  const move = (point: Point) => {
    const route = findPath(playerRef.current, point);
    if (!route.length) {
      setNotice("책상이나 벽 대신 빈 바닥을 선택해 주세요");
      return;
    }
    cancelAnimationFrame(frameRef.current);
    routeRef.current = route;
    lastFrame.current = 0;
    setTarget(point);
    setMoving(true);
    setNotice("이동 중 · 다른 바닥을 클릭하면 목적지를 바꿉니다");
    frameRef.current = requestAnimationFrame(advance);
  };
  useEffect(() => {
    if (!department) return;
    const timer = setTimeout(() => {
      void api
        .enterDepartment(department.id)
        .catch((e) => setNotice(e.message));
      move(ownerHome);
      setEntering(false);
    }, 900);
    return () => clearTimeout(timer);
  }, [department?.id]);
  const clickFloor = (e: MouseEvent<SVGSVGElement>) => {
    if (!department || entering) return;
    const svg = svgRef.current,
      matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return;
    const screen = svg.createSVGPoint();
    screen.x = e.clientX;
    screen.y = e.clientY;
    const p = screen.matrixTransform(matrix.inverse());
    move({ x: Math.round(p.x), y: Math.round(p.y) });
  };
  const layers: { y: number; key: string; node: ReactNode }[] = [];
  desks.forEach((desk, i) =>
    layers.push({
      y: desk.y + desk.h,
      key: `desk${i}`,
      node: (
        <Desk
          desk={desk}
          occupied={
            desk.seat === undefined
              ? !!department
              : members.some((m) => m.seat === desk.seat)
          }
          id={id}
        />
      ),
    }),
  );
  walls.forEach((r, i) =>
    layers.push({ y: r.y + r.h, key: `wall${i}`, node: <GlassWall r={r} /> }),
  );
  layers.push({
    y: 545,
    key: "reception",
    node: (
      <g>
        <rect x="105" y="510" width="155" height="35" fill="#79583e" />
        <rect
          x="100"
          y="480"
          width="160"
          height="45"
          fill={`url(#${id}-wood)`}
        />
        <rect x="250" y="480" width="35" height="185" fill="#997750" />
        <rect
          x="250"
          y="478"
          width="35"
          height="170"
          fill={`url(#${id}-wood)`}
        />
        <path
          d="M103 483h177v163"
          stroke="#ead1a4"
          strokeWidth="3"
          fill="none"
        />
        <rect x="130" y="457" width="43" height="31" fill="#344d58" />
        <rect x="134" y="461" width="35" height="23" fill="#739598" />
        <rect x="150" y="488" width="7" height="12" fill="#5c7276" />
        <rect x="137" y="518" width="35" height="9" fill="#d2d6c3" />
        <rect x="205" y="490" width="25" height="18" fill="#e9dfbc" />
        <path
          d="M208 493h19m-19 5h17m-17 5h15"
          stroke="#b5ac87"
          strokeWidth="1"
        />
        <rect x="107" y="525" width="133" height="21" fill="#254452" />
        <text x="173" y="540" textAnchor="middle" className="reception-sign">
          DUNDER MIFFLIN
        </text>
      </g>
    ),
  });
  [
    { x: 65, y: 365, w: 34, h: 100 },
    { x: 970, y: 140, w: 65, h: 145 },
  ].forEach((p, i) =>
    layers.push({ y: p.y + p.h, key: `sofa${i}`, node: <Sofa {...p} /> }),
  );
  [
    { x: 250, y: 100, w: 38, h: 55 },
    { x: 480, y: 100, w: 45, h: 45 },
    { x: 600, y: 105, w: 90, h: 30 },
    { x: 660, y: 370, w: 240, h: 25 },
    { x: 1025, y: 430, w: 48, h: 120 },
    { x: 130, y: 1050, w: 220, h: 28 },
  ].forEach((p, i) =>
    layers.push({ y: p.y + p.h, key: `cab${i}`, node: <Cabinet {...p} /> }),
  );
  [
    { x: 115, y: 370 },
    { x: 1045, y: 125 },
    { x: 1045, y: 1050 },
    { x: 470, y: 785 },
  ].forEach((p, i) =>
    layers.push({ y: p.y, key: `plant${i}`, node: <Plant {...p} /> }),
  );
  layers.push({
    y: 191,
    key: "entry-door",
    node: (
      <g className={hasJourneys ? "entry-door open" : "entry-door"}>
        <rect x="36" y="105" width="24" height="99" fill="#d8d5bb" />
        <rect x="40" y="109" width="18" height="91" fill="#2c454b" />
        <path
          d="M58 111l29 13v78l-29-4Z"
          fill="#a6895b"
          stroke="#665e46"
          strokeWidth="2"
        />
        <path d="M63 123l17 7v31l-17-4Z" fill="#a8b9a9" />
        <rect x="77" y="172" width="4" height="7" fill="#e4cf96" />
        <text x="85" y="97" textAnchor="middle" className="map-label-sub">
          IN / OUT
        </text>
      </g>
    ),
  });
  stations.forEach(({ point: seatPoint, seat }) => {
    const m = members.find((m) => m.seat === seat);
    const seated = !!m && !poses.has(m.id) && ["working", "handoff", "onboarding"].includes(m.status);
    if (!seated) layers.push({
      y: seatPoint.y - 1,
      key: `chair${seat}`,
      node: <Chair x={seatPoint.x} y={seatPoint.y - 6} />,
    });
    if (!m) return;
    const pose = poses.get(m.id),
      point = pose?.point || (seated ? workSeat(seat) : seatPoint);
    const health = workHealth(m, workNow);
    layers.push({
      y: seated ? Math.max(point.y, (desks.find(d => d.seat === seat)?.y ?? 480) + (desks.find(d => d.seat === seat)?.h ?? 65) + 1) : point.y,
      key: m.id,
      node: (
        <g
          opacity={pose?.opacity ?? 1}
          data-member-id={m.id}
          data-phase={
            pose?.phase ||
            (health.level !== "normal" ? "waiting-progress" : undefined) ||
            (["working", "handoff", "onboarding"].includes(m.status)
              ? "working-seated"
              : "standing")
          }
          data-x={point.x.toFixed(1)}
          data-y={point.y.toFixed(1)}
        >
          <ellipse cx={point.x} cy={point.y} rx="25" ry="7" fill="#20333c38" />
          {selected === m.id && (
            <ellipse
              cx={point.x}
              cy={point.y}
              rx="29"
              ry="10"
              fill="none"
              stroke="#f3d18b"
              strokeWidth="2"
              className="selection-ring"
            />
          )}
          <g
            transform={`translate(${point.x - PERSON_WIDTH / 2} ${point.y - PERSON_HEIGHT})`}
          >
            <PixelPerson
              color={m.color}
              appearance={m.appearance}
              facing={workstation(seat).facing}
              seated={
                !pose && ["working", "handoff", "onboarding"].includes(m.status)
              }
              working={
                ["working", "handoff", "onboarding"].includes(m.status) &&
                !pose &&
                health.level === "normal"
              }
              waiting={!pose && health.level !== "normal"}
              walking={pose?.walking}
              waving={pose?.waving}
              packing={pose?.packing}
              carrying={pose?.carrying}
              direction={pose?.walking ? pose.direction : 1}
            />
          </g>
        </g>
      ),
    });
  });
  if (department)
    layers.push({
      y: player.y,
      key: "player",
      node: (
        <g
          data-testid="player-sprite"
          data-x={player.x.toFixed(1)}
          data-y={player.y.toFixed(1)}
          data-moving={moving}
        >
          <ellipse
            cx={player.x}
            cy={player.y}
            rx="25"
            ry="8"
            fill="#9a7d3e44"
          />
          <ellipse
            cx={player.x}
            cy={player.y}
            rx="27"
            ry="10"
            fill="none"
            stroke="#f0d08c"
            strokeWidth="2"
          />
          <g
            transform={`translate(${player.x - PERSON_WIDTH / 2} ${player.y - PERSON_HEIGHT})`}
          >
            <PixelPerson
              appearance={department.owner.appearance}
              color={department.owner.color}
              walking={moving}
              waving={entering}
              direction={facing}
            />
          </g>
        </g>
      ),
    });
  return (
    <div className="office-world">
      <div className="world-instructions">
        <span>
          <MousePointer2 size={12} />
          {moving ? "대표가 이동 중입니다" : notice}
        </span>
        {department && (
          <div>
            <button
              disabled={entering}
              onClick={() => move(ownerHome)}
              title="대표실로 걸어가기"
            >
              <Navigation size={12} />내 자리
            </button>
            <button onClick={onCustomize}>
              <Shirt size={12} />내 캐릭터
            </button>
          </div>
        )}
      </div>
      <div className="scene-scroll scranton-scroll">
        <div
          className="office-scene scranton-scene refined-scene"
          style={
            { "--scene-zoom": zoom / 100 } as CSSProperties
          }
        >
          <svg
            ref={svgRef}
            className="room-art"
            viewBox={`0 0 ${WORLD} ${WORLD}`}
            shapeRendering="crispEdges"
            aria-label={`${departmentName} The Office 사무실 배치도`}
            onClick={clickFloor}
          >
            <defs>
              <pattern
                id={`${id}-carpet`}
                width="12"
                height="12"
                patternUnits="userSpaceOnUse"
              >
                <rect width="12" height="12" fill="#91a096" />
                <path
                  d="M0 2h3m4 3h4M2 9h4m3 1h2"
                  stroke="#7d8e86"
                  strokeWidth="1"
                />
                <path d="M4 0v2m6 5v2M0 7h2" stroke="#a3aea0" strokeWidth="1" />
              </pattern>
              <pattern
                id={`${id}-wood`}
                width="32"
                height="16"
                patternUnits="userSpaceOnUse"
              >
                <rect width="32" height="16" fill="#c8a06b" />
                <path
                  d="M0 3h32m-27 4h19M0 12h32M2 15h17"
                  stroke="#b28a58"
                  strokeWidth="1"
                />
                <path d="M1 1h24M12 9h19" stroke="#ddba81" strokeWidth="1" />
              </pattern>
              <pattern
                id={`${id}-walnut`}
                width="32"
                height="16"
                patternUnits="userSpaceOnUse"
              >
                <rect width="32" height="16" fill="#99734f" />
                <path
                  d="M0 3h32M4 7h18M0 12h32"
                  stroke="#815c3e"
                  strokeWidth="1"
                />
                <path d="M0 1h23M10 9h19" stroke="#b18a60" strokeWidth="1" />
              </pattern>
              <pattern
                id={`${id}-tile`}
                width="28"
                height="28"
                patternUnits="userSpaceOnUse"
              >
                <rect width="28" height="28" fill="#cdc9b2" />
                <path
                  d="M0 0h28v28"
                  stroke="#b7b49e"
                  fill="none"
                  strokeWidth="2"
                />
                <path d="M2 2h24" stroke="#e0dbc3" strokeWidth="1" />
              </pattern>
              <pattern
                id={`${id}-rug`}
                width="10"
                height="10"
                patternUnits="userSpaceOnUse"
              >
                <rect width="10" height="10" fill="#6e837d" />
                <path d="M1 0v10M5 0v10" stroke="#788b80" strokeWidth="1" />
              </pattern>
            </defs>
            <path
              d="M40 92h1040v1004H80V710H40Z"
              fill="#324952"
              transform="translate(8 11)"
            />
            <path d="M40 85h1040v995H80V700H40Z" fill={`url(#${id}-carpet)`} />
            <rect
              x="42"
              y="85"
              width="178"
              height="215"
              fill={`url(#${id}-tile)`}
            />
            <rect
              x="234"
              y="90"
              width="312"
              height="237"
              fill={`url(#${id}-rug)`}
            />
            <rect
              x="566"
              y="90"
              width="510"
              height="237"
              fill={`url(#${id}-rug)`}
            />
            <rect x="650" y="140" width="290" height="168" fill="#49676155" />
            <rect
              x="656"
              y="146"
              width="278"
              height="156"
              fill="none"
              stroke="#a4ad8a"
              strokeWidth="2"
            />
            <rect
              x="814"
              y="827"
              width="260"
              height="245"
              fill={`url(#${id}-rug)`}
            />
            <path d="M40 90V27h1040v63" fill="#d9d5c0" />
            <path d="M40 27h1040v7H40" fill="#f4eed9" />
            <path d="M40 88h1040" stroke="#a5ab96" strokeWidth="6" />
            {[
              { x: 70, w: 110 },
              { x: 290, w: 185 },
              { x: 600, w: 180 },
              { x: 835, w: 190 },
            ].map((p) => (
              <Window key={p.x} {...p} />
            ))}
            <path
              d="M40 30v670h40v380h1000V30"
              fill="none"
              stroke="#dad6c0"
              strokeWidth="10"
            />
            <path
              d="M47 90v604m40 25v353h986V90"
              fill="none"
              stroke="#aeb6a3"
              strokeWidth="3"
            />
            <path
              d="M296 90l85 0 78 220h-85Z M600 90h80l78 220h-80Z M865 90h80l78 220h-80Z"
              fill="#f5e9b6"
              opacity=".075"
            />
            <Label x={132} y={205} sub="SCRANTON · 2F">
              입구
            </Label>
            <Label x={385} y={115} sub="MICHAEL’S OFFICE">
              팀장실
            </Label>
            <Label x={805} y={115} sub="FORMER CONFERENCE ROOM">
              대표실
            </Label>
            <Label x={165} y={440} sub="ERIN’S DESK">
              리셉션 · 경리
            </Label>
            <Label x={630} y={390} sub="SALES & DEVELOPMENT">
              THE BULLPEN
            </Label>
            <Label x={220} y={750} sub="ANGELA · KEVIN · OSCAR">
              ACCOUNTING
            </Label>
            <Label x={610} y={847} sub="MEREDITH · CREED">
              ANNEX
            </Label>
            <Label x={945} y={860} sub="DARRYL’S OFFICE">
              포커스 룸
            </Label>
            <g opacity=".6" stroke="#e3d6ae" fill="none" strokeWidth="2">
              <path d="M95 300v-80q85 0 85 80M450 330v-80q85 0 85 80M655 330v-80q-85 0-85 80M950 815v-80q90 0 90 80" />
            </g>
            <rect x="100" y="635" width="130" height="37" fill="#48666a" />
            <text x="165" y="659" textAnchor="middle" className="welcome-mat">
              WELCOME
            </text>
            {target && (
              <g className="walk-target">
                <ellipse
                  cx={target.x}
                  cy={target.y}
                  rx="13"
                  ry="5"
                  fill="#f3d99344"
                  stroke="#f7df9a"
                  strokeWidth="2"
                />
                <path
                  d={`M${target.x - 5} ${target.y}h10M${target.x} ${target.y - 4}v8`}
                  stroke="#f6e6ae"
                  strokeWidth="2"
                />
              </g>
            )}
            {layers
              .sort((a, b) => a.y - b.y)
              .map((l) => (
                <g key={l.key}>{l.node}</g>
              ))}
            <text
              x="580"
              y="1110"
              textAnchor="middle"
              className="scranton-caption"
            >
              THE OFFICE · YOUR TEAM, YOUR LITTLE WORLD
            </text>
          </svg>
          {stations.map(({ point: seatPoint, seat, position, label }) => {
            const m = members.find((m) => m.seat === seat);
            const pose = m ? poses.get(m.id) : undefined;
            const point = pose?.point || (m && ["working", "handoff", "onboarding"].includes(m.status) ? workSeat(seat) : seatPoint);
            const health = m ? workHealth(m, workNow) : null;
            const result = m && pendingWorkResult(m);
            return m ? (
              <div
                className={`seat-overlay refined-seat ${selected === m.id ? "is-selected" : ""} ${pose ? "journey-seat" : ""}`}
                key={m.id}
                style={{
                  opacity: pose?.opacity ?? 1,
                  left: `${(point.x / WORLD) * 100}%`,
                  top: `${(point.y / WORLD) * 100}%`,
                }}
              >
                {result && <button
                  className={`work-result-badge ${result}`}
                  aria-label={`${m.name} ${result === 'attention' ? '확인 필요' : '업무 완료'} 결과 확인`}
                  title={(m.workResults || []).map(result => result.summary).join('\n')}
                  onClick={() => onReadResults(m.id, (m.workResults || []).map(result => result.id))}
                >
                  {result === 'attention' ? <AlertTriangle size={17} /> : <Check size={18} />}
                </button>}
                <button
                  title={m.externalSession?.label || health?.detail || statusLabels[m.status]}
                  className={`status-bubble ${m.status} ${health?.level || "normal"}`}
                  onClick={() => onSelect(m.id)}
                >
                  <i />
                  {m.journey?.kind === 'user-visit' ? '대표에게 질문 · 답변 대기' : m.journey?.kind === 'user-return' ? '대표 답변 후 복귀' : m.journey?.kind === 'share' ? `${m.journey.recipientName}에게 완료 공유` : m.journey?.kind === 'share-return' ? '완료 공유 후 복귀' : m.journey?.kind === 'report' ? (m.journey.purpose === 'question' ? '팀장에게 질문' : '팀장에게 업무 보고') : m.journey?.kind === 'return' ? (m.journey.purpose === 'question' ? '질문 후 자리로 복귀' : '보고 후 자리로 복귀') : pose?.packing
                    ? "짐을 챙기는 중"
                    : pose?.waving
                      ? "안녕하세요! 👋"
                      : pose?.walking
                        ? m.journey?.kind === "departure"
                          ? "잘 지내세요!"
                          : "자리로 이동 중"
                        : m.externalSession?.label || health?.label || (statusLabels[m.status] + workElapsed(m, workNow))}
                </button>
                <button
                  className="person-hitbox"
                  aria-label={`${m.name} 대화 열기`}
                  onClick={() => onSelect(m.id)}
                />
                <button
                  className="retire-float"
                  title="인수인계 후 새 팀원으로 교체"
                  aria-label={`${m.name} 퇴사 처리`}
                  disabled={
                    !!m.externalSession || !!m.journey || !["idle", "error"].includes(m.status)
                  }
                  onClick={() => onRetire(m.id)}
                >
                  <LogOut size={10} />
                  <span>퇴사</span>
                </button>
                  <button
                    className="dismiss-float"
                    aria-label={`${m.name} 해고`}
                    title="인수인계 후 해고 · 후임 자동 채용 없음"
                    disabled={
                      !!m.externalSession || !!m.journey || !["idle", "error"].includes(m.status)
                    }
                    onClick={() => onDismiss(m.id)}
                  >
                    <UserRoundX size={10} />
                    <span>해고</span>
                  </button>
                <button
                  className="member-nametag"
                  onClick={() => onSelect(m.id)}
                >
                  <strong>{m.name}</strong>
                  <span title={m.role}>{m.role}</span>
                </button>
              </div>
            ) : (
              <button
                className={`empty-seat scranton-empty refined-empty ${position}`}
                key={seat}
                style={{
                  opacity: pose?.opacity ?? 1,
                  left: `${(point.x / WORLD) * 100}%`,
                  top: `${((point.y - 8) / WORLD) * 100}%`,
                }}
                onClick={() => onHire(position, seat)}
                aria-label={
                  position === "manager"
                    ? "팀장 영입"
                    : position === "accountant"
                      ? "경리 영입"
                      : `${seat + 1}번 자리에 팀원 추가`
                }
              >
                <Plus size={10} />
                <span>
                  {position === "manager"
                    ? "팀장 영입"
                    : position === "accountant"
                      ? "경리 영입"
                      : label}
                </span>
              </button>
            );
          })}
          {department && (
            <div
              className="owner-station refined-owner"
              style={{
                left: `${(player.x / WORLD) * 100}%`,
                top: `${(player.y / WORLD) * 100}%`,
              }}
            >
              <button
                className="owner-character-hit"
                onClick={ownerQuestions?onQuestions:onOwner}
                aria-label={ownerQuestions?"대표 질문 확인":"대표실 메모 열기"}
              />
              {ownerQuestions>0&&<button className="owner-question-bubble" onClick={onQuestions}>질문 {ownerQuestions}건</button>}
              <button className="owner-label" onClick={ownerQuestions?onQuestions:onOwner}>
                <Crown size={9} />
                <strong>{department.owner.name} · 대표</strong>
                <span>YOU</span>
              </button>
            </div>
          )}

          {department && <button className="executive-memo manager-todo" style={{left:`${285 / WORLD * 100}%`,top:`${285 / WORLD * 100}%`}} onClick={onTodo}><StickyNote size={12}/>To-Do</button>}
          {department && <button className="executive-memo erin-memo" style={{ left: `${(190 / WORLD) * 100}%`, top: `${(700 / WORLD) * 100}%` }} onClick={onErinNote}><StickyNote size={12} />에린 메모</button>}
          {department && <button className="journal-cabinet" style={{ left: `${1025/WORLD*100}%`, top: `${430/WORLD*100}%`, width: `${48/WORLD*100}%`, height: `${120/WORLD*100}%` }} onClick={onJournal} aria-label="캐비닛 업무일지 열기" title="팀원별 업무일지"><span>업무일지</span></button>}
          {department && <button className="executive-memo" style={{ left: "59%", top: "23%" }} onClick={onOwner}><StickyNote size={12} />대표실 메모</button>}
        </div>
      </div>
    </div>
  );
}
