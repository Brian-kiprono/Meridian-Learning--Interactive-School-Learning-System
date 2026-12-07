export interface SandboxRunResult {
  ok: boolean;
  stdout: string[];
  error?: string;
  durationMs: number;
  timedOut?: boolean;
}

const WORKER_TIMEOUT_MS = 1500;

/**
 * Executes user-written JavaScript inside an isolated Blob Web Worker with
 * shadowed network/storage globals and a strict 1.5s termination timeout.
 * Never executes arbitrary student code on the main server or main UI thread.
 */
export function runJavaScriptInSandbox(code: string): Promise<SandboxRunResult> {
  return new Promise((resolve) => {
    const startedAt = performance.now();
    const workerSource = `
      "use strict";
      const logs = [];
      const formatArg = (val) => {
        if (typeof val === 'string') return val;
        try { return JSON.stringify(val); } catch { return String(val); }
      };
      const console = {
        log: (...args) => logs.push(args.map(formatArg).join(' ')),
        warn: (...args) => logs.push('[warn] ' + args.map(formatArg).join(' ')),
        error: (...args) => logs.push('[error] ' + args.map(formatArg).join(' ')),
      };
      // Shadow network and worker import APIs
      const fetch = undefined;
      const XMLHttpRequest = undefined;
      const WebSocket = undefined;
      const importScripts = undefined;

      self.onmessage = (event) => {
        try {
          const fn = new Function('console', 'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', event.data);
          fn(console, fetch, XMLHttpRequest, WebSocket, importScripts);
          self.postMessage({ ok: true, stdout: logs });
        } catch (err) {
          self.postMessage({
            ok: false,
            stdout: logs,
            error: err && err.message ? err.message : String(err),
          });
        }
      };
    `;

    const blob = new Blob([workerSource], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    let settled = false;
    const finish = (result: SandboxRunResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve(result);
    };

    const timer = window.setTimeout(() => {
      finish({
        ok: false,
        stdout: [],
        error: `Execution terminated after ${WORKER_TIMEOUT_MS}ms (possible infinite loop).`,
        durationMs: WORKER_TIMEOUT_MS,
        timedOut: true,
      });
    }, WORKER_TIMEOUT_MS);

    worker.onmessage = (event) => {
      const payload = event.data as { ok: boolean; stdout: string[]; error?: string };
      finish({
        ok: payload.ok,
        stdout: payload.stdout,
        error: payload.error,
        durationMs: Math.round(performance.now() - startedAt),
      });
    };

    worker.onerror = (event) => {
      finish({
        ok: false,
        stdout: [],
        error: event.message || 'Worker syntax or runtime failure.',
        durationMs: Math.round(performance.now() - startedAt),
      });
    };

    worker.postMessage(code);
  });
}
