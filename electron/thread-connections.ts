import { CodexRequestTimeout, CodexRpcError, type CodexTransport } from './codex';

export function waitForConnection<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, {once: true});
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

type Outcome = {result: any; error?: undefined} | {error: unknown; result?: undefined};
interface ConnectionTask {
  threadId?: string;
  controller: AbortController;
  closed: boolean;
  unloaded?: Promise<void>;
  resolveUnload?: () => void;
  phase: string;
  listeners: Set<(phase: string) => void>;
  promise: Promise<any>;
}
interface ConnectionTiming {
  slowMs: number;
  pollMs: number;
  probeMs: number;
}

// Recovery only unloads an idle thread on this connection. A running turn and
// another connection's subscription are left to the server's normal lifecycle.
export class ThreadConnections {
  private tasks = new Map<string, ConnectionTask>();
  constructor(private codex: CodexTransport, private timing: ConnectionTiming = {slowMs: 15000, pollMs: 5000, probeMs: 5000}) {
    codex.on('notification', message => {
      if (message.method !== 'thread/closed' && !(message.method === 'thread/status/changed' && message.params?.status?.type === 'notLoaded')) return;
      for (const task of this.tasks.values()) if (task.threadId === message.params?.threadId) {
        task.closed = true;
        task.resolveUnload?.();
      }
    });
  }
  reset() {
    for (const task of this.tasks.values()) task.controller.abort(new Error('세션 연결이 변경되었습니다.'));
    this.tasks.clear();
  }
  connect(
    key: string,
    threadId: string | undefined,
    config: Record<string, unknown>,
    connected: (result: any) => void,
    phase: (text: string) => void,
    signal?: AbortSignal,
  ): Promise<any> {
    let task = this.tasks.get(key);
    if (!task) {
      task = {threadId, controller: new AbortController(), closed: false, phase: '세션 연결 중', listeners: new Set(), promise: Promise.resolve()};
      const operation = task;
      operation.promise = Promise.resolve().then(async () => {
        while (true) {
          const result = await this.open(operation, config);
          if (operation.controller.signal.aborted) throw operation.controller.signal.reason;
          if (operation.closed) continue;
          connected(result);
          return result;
        }
      }).finally(() => { if (this.tasks.get(key) === operation) this.tasks.delete(key); });
      // The connection may finish after its requesting work has been cancelled.
      operation.promise.catch(() => {});
      this.tasks.set(key, operation);
    }
    task.listeners.add(phase);
    phase(task.phase);
    const waiting = signal ? waitForConnection(task.promise, signal) : task.promise;
    return waiting.finally(() => task.listeners.delete(phase));
  }
  private phase(task: ConnectionTask, text: string) {
    task.phase = text;
    for (const listener of task.listeners) listener(text);
  }
  private async pause<T>(promise: Promise<T>, ms: number, signal: AbortSignal): Promise<T | undefined> {
    let timer: NodeJS.Timeout | undefined;
    try {
      return await waitForConnection(Promise.race([promise, new Promise<undefined>(resolve => {timer = setTimeout(() => resolve(undefined), ms);})]), signal);
    } finally { clearTimeout(timer); }
  }
  private async open(task: ConnectionTask, config: Record<string, unknown>): Promise<any> {
    const signal = task.controller.signal;
    while (!signal.aborted) {
      task.closed = false;
      task.unloaded = new Promise<void>(resolve => {task.resolveUnload = resolve;});
      const attempt = new AbortController();
      const abort = () => attempt.abort(signal.reason);
      signal.addEventListener('abort', abort, {once: true});
      let outcome: Outcome | undefined;
      const method = task.threadId ? 'thread/resume' : 'thread/start';
      const params = task.threadId ? {...config, threadId: task.threadId, excludeTurns: true} : config;
      const response: Promise<Outcome> = this.codex.request(method, params, {timeoutMs: 0, signal: attempt.signal})
        .then(result => outcome = {result}, error => outcome = {error});
      try {
        let ready = await this.pause(Promise.race([response, task.unloaded.then(() => undefined)]), this.timing.slowMs, signal);
        if (!ready) {
          this.phase(task, '세션 연결 복구 중 · 지시 보관됨');
          ready = task.threadId ? await this.recover(task, response, () => outcome) : await waitForConnection(response, signal);
        }
        if (!ready || task.closed) continue;
        if (ready.error !== undefined) throw ready.error;
        return ready.result;
      } catch (error) {
        if (signal.aborted) throw signal.reason;
        const retryable = error instanceof CodexRequestTimeout || /thread\/(?:resume|start) 요청 시간이 초과|thread .*\bclosing\b/i.test((error as Error).message);
        if (!retryable) throw error;
        this.phase(task, '세션 다시 연결 중 · 지시 보관됨');
        await this.pause(new Promise<never>(() => {}), this.timing.pollMs, signal);
      } finally {
        signal.removeEventListener('abort', abort);
        attempt.abort(new Error('이전 연결 요청을 정리했습니다.'));
      }
    }
    throw signal.reason;
  }
  private async recover(task: ConnectionTask, response: Promise<Outcome>, outcome: () => Outcome | undefined): Promise<Outcome | undefined> {
    const signal = task.controller.signal;
    let releasing = false;
    let canUnload = true;
    while (!signal.aborted && !task.closed) {
      if (!releasing && outcome()) return outcome();
      try {
        const probe = this.codex.request('thread/read', {threadId: task.threadId, includeTurns: false}, {timeoutMs: this.timing.probeMs, signal});
        const inspected = releasing ? {read: await probe} : await Promise.race([probe.then(read => ({read})), response.then(reply => ({reply}))]);
        if ('reply' in inspected) return inspected.reply;
        const read = inspected.read;
        if (!releasing && outcome()) return outcome();
        const status = read?.thread?.status?.type;
        if (releasing && status === 'notLoaded') return undefined;
        if (!releasing && canUnload && status === 'idle') {
          // Once unsubscribe is sent, an old resume reply cannot authorize a turn.
          // Wait for unload, then establish a fresh subscription to the same id.
          releasing = true;
          const result = await this.codex.request('thread/unsubscribe', {threadId: task.threadId}, {timeoutMs: this.timing.probeMs, signal});
          if (result?.status === 'notLoaded') return undefined;
        }
      } catch (error) {
        if (signal.aborted) throw signal.reason;
        if (error instanceof CodexRpcError && error.code === -32601) { canUnload = false; releasing = false; }
        // A slow probe never drops the original request or starts a model turn.
      }
      if (releasing) await this.pause(task.unloaded!, this.timing.pollMs, signal);
      else {
        const ready = await this.pause(response, this.timing.pollMs, signal);
        if (ready) return ready;
      }
    }
    return undefined;
  }
}
