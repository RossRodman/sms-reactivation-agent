import { errorMessage } from '@desk/core';

export type Job = { name: string; everyMs: number; run: () => Promise<void> };

export type Loop = { stop(): Promise<void> };

export function startLoop(jobs: readonly Job[]): Loop {
  const running = new Map<string, Promise<void>>();
  let stopped = false;

  const fire = (job: Job): void => {
    if (stopped || running.has(job.name)) return;
    const task = job
      .run()
      .catch((error: unknown) => {
        console.error(`[worker] ${job.name} failed:`, errorMessage(error));
      })
      .finally(() => running.delete(job.name));
    running.set(job.name, task);
  };

  const timers = jobs.map((job) => {
    fire(job);
    return setInterval(() => {
      fire(job);
    }, job.everyMs);
  });

  return {
    async stop() {
      stopped = true;
      for (const timer of timers) clearInterval(timer);
      await Promise.all(running.values());
    },
  };
}
