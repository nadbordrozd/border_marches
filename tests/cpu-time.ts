import { isMainThread } from "node:worker_threads";

/**
 * The processor time this test file's process has used, in milliseconds: take
 * it before and after some work to limit how long the work may take. A clock
 * (performance.now, Date.now) also counts the time the computer sleeps or is
 * busy with something else, and fails healthy code (bead
 * border_marches-bzc.321.18).
 *
 * vitest runs each file in a process of its own (its default pool, "forks"),
 * so the process's time is the file's. In the "threads" pool files share a
 * process: there this throws, and process.threadCpuUsage is the one to use.
 */
export function cpuMs(): number {
  if (!isMainThread) throw new Error("cpuMs: this file shares its process");
  const { user, system } = process.cpuUsage();
  return (user + system) / 1000;
}
