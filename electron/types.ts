export type Status =
  | "idle"
  | "working"
  | "handoff"
  | "onboarding"
  | "question"
  | "approval"
  | "retiring"
  | "error";
export type AccessLevel = "read-only" | "project" | "full";
export type Gender = "male" | "female";
export interface Appearance {
  gender: Gender;
  style: number;
}
export type Position = "developer" | "manager" | "accountant";
export type MessagePhase = "commentary" | "partial_answer" | "final_answer";
export interface Attachment {
  id: string;
  memberId: string;
  projectPath: string;
  name: string;
  path: string;
  size: number;
  kind: 'image' | 'file';
  preview?: string;
}
export interface AttachmentUpload { name: string; data: Uint8Array; }
export interface Message {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  text: string;
  at: number;
  kind?: string;
  running?: boolean;
  phase?: MessagePhase;
  attachments?: Attachment[];
}
export interface Handoff {
  managed?: boolean;
  projectPath?: string;
  text: string;
  path: string;
  at: number;
  instructionCount: number;
  source: "codex" | "transcript" | "document";
}
export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface WorkspaceLayout {
  office?: WindowBounds;
  side?: WindowBounds;
}
export interface ChatSize {
  width: number;
  height: number;
}
export interface WorkLog {
  id: string;
  request: string;
  startedAt: number;
  finishedAt?: number;
  readAt?: number;
  status: "running" | "completed" | "failed" | "interrupted";
  items: string[];
}
export interface RoleProfile { id: string; name: string; path: string; text: string; }
export interface ExternalSession {
  state: 'working' | 'idle' | 'unknown';
  label: string;
  checkedAt: number;
}
export interface WorkResult {
  id: string;
  at: number;
  kind: 'completed' | 'attention';
  summary: string;
}
export interface Member {
  workResults?: WorkResult[];
  externalSession?: ExternalSession;
  roleProfile?: RoleProfile;
  teamRunId?: string;
  workLogs?: WorkLog[];
  progress?: import("./progress").WorkProgress;
  queuedMessage?: string; // Legacy saves, migrated on load.
  queuedMessages?: { id: string; text: string; attachments?: Attachment[] }[];
  chatSize?: ChatSize;
  companion?: boolean;
  dismissed?: boolean;
  journey?: import("./choreography").Journey;
  id: string;
  departmentId: string;
  seat: number;
  name: string;
  role: string;
  color: number;
  appearance?: Appearance;
  model: string;
  reasoningEffort?: string;
  access: AccessLevel;
  position: Position;
  generation: number;
  status: Status;
  threadId?: string;
  instructionCount: number;
  messages: Message[];
  handoff?: Handoff;
  previousHandoff?: Handoff;
  createdAt: number;
  archivedAt?: number;
  error?: string;
  hasOnboarded?: boolean;
}
export interface Department {
  id: string;
  name: string;
  projectPath: string;
  color: string;
  createdAt: number;
  owner: {
    name: string;
    color: number;
    appearance?: Appearance;
    location?: { x: number; y: number };
  };
  note: { text: string; updatedAt: number | null };
}
export interface Activity {
  id: string;
  text: string;
  at: number;
  type: "hire" | "work" | "handoff" | "system";
  departmentId?: string;
}
export interface OfficeState {
  workspaceLayout?: WorkspaceLayout;
  attachments?: Attachment[];
  teamRuns?: TeamRun[];
  version: 1;
  departments: Department[];
  members: Member[];
  archives: Member[];
  activities: Activity[];
  codexPath?: string;
  ownerAppearance?: Appearance;
  erinId?: string;
  erinNote?: { text: string; updatedAt: number | null };
  officeProject?: string;
}
export interface ModelInfo {
  id: string;
  model: string;
  displayName: string;
  isDefault: boolean;
  supportedReasoningEfforts?: { reasoningEffort: string; description: string }[];
  defaultReasoningEffort?: string;
}
export interface Approval {
  id: string;
  memberId: string;
  method: string;
  command?: string;
  reason?: string;
  cwd?: string;
}
export interface Connection {
  status: "connecting" | "connected" | "error";
  binary?: string;
  account?: string;
  error?: string;
  models: ModelInfo[];
}
export interface UserQuestionItem { id:string;header?:string;question:string;options?:{label:string;description?:string}[]; }
export interface UserQuestion {
  id:string;memberId:string;departmentId:string;questions:UserQuestionItem[];
  kind:'input'|'approval';approvalId?:string;status:'queued'|'visiting'|'waiting'|'returning';createdAt:number;
}
export interface Snapshot {
  questions?: UserQuestion[];
  state: OfficeState;
  connection: Connection;
  approvals: Approval[];
  usage: UsageSnapshot;
}
export interface UsageWindow {
  usedPercent: number;
  remainingPercent: number;
  durationMinutes: number | null;
  resetsAt: number | null;
}
export interface UsageBucket {
  id: string;
  name: string;
  primary: UsageWindow | null;
  secondary: UsageWindow | null;
}
export interface UsageSnapshot {
  status: "loading" | "available" | "unavailable" | "stale";
  buckets: UsageBucket[];
  updatedAt?: number;
  refreshing: boolean;
  ordinaryUsageAllowed: boolean | null;
  error?: string;
}

export interface TodoItem {
  id: string;
  title: string;
  line: number;
  endLine?: number;
  format?: 'heading' | 'list';
  heading?: string;
  body?: string;
  goal?: string;
  completionCriteria?: string;
  declaredDependencies?: string[];
  sourceStatus?: string;
  completed?: boolean;
  verification?: string;
}
export interface TeamTask extends TodoItem {
  memberId: string;
  instruction: string;
  dependsOn: string[];
  files: string[];
  status: 'pending' | 'sharing' | 'running' | 'reporting' | 'questioning' | 'completed' | 'blocked' | 'waiting' | 'failed' | 'interrupted';
  reason?: string;
  sharedDependencies?: string[];
  attempts: number;
  report?: string;
}
export interface TeamEvent { at: number; taskId?: string; memberId?: string; kind: string; text: string; }
export interface TeamRun {
  id: string;
  departmentId: string;
  managerId: string;
  managerName: string;
  members: {id:string;name:string;role:string;persona?:string;access?:AccessLevel}[];
  request: string;
  stopRemaining?: number;
  orchestration?: 'manager';
  managerReport?: string;
  managerDone?: boolean;
  managerOutcome?: 'completed' | 'partial';
  notice?: string;
  status: 'planning' | 'running' | 'stopping' | 'stopped' | 'completed' | 'partial' | 'failed';
  startedAt: number;
  finishedAt?: number;
  reason?: string;
  reportPath?: string;
  todoText: string;
  tasks: TeamTask[];
  events: TeamEvent[];
}
