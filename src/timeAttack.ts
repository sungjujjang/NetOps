export const TIME_ATTACK_SIZE = 5;
const RECORD_KEY = 'netops-time-attack-records';
const RUN_KEY = 'netops-time-attack-run';

type Run = { ids: number[]; solved: number; startedAt: number };
export type TimeAttack = { active: Run | null; latest: number | null; best: number | null };

const emptyTimeAttack: TimeAttack = { active: null, latest: null, best: null };

function validDuration(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function readRecords(): Pick<TimeAttack, 'latest' | 'best'> {
  try {
    const saved = JSON.parse(localStorage.getItem(RECORD_KEY) ?? 'null') as TimeAttack | null;
    return {
      latest: validDuration(saved?.latest) ? saved.latest : null,
      best: validDuration(saved?.best) ? saved.best : null,
    };
  } catch {
    return { latest: null, best: null };
  }
}

export function readTimeAttack(missionIds: number[]): TimeAttack {
  const records = readRecords();
  try {
    const run = JSON.parse(sessionStorage.getItem(RUN_KEY) ?? 'null') as Run | null;
    const validRun = run && Array.isArray(run.ids) && run.ids.length === TIME_ATTACK_SIZE &&
      new Set(run.ids).size === TIME_ATTACK_SIZE && run.ids.every((id) => missionIds.includes(id)) &&
      Number.isInteger(run.solved) && run.solved >= 0 && run.solved < TIME_ATTACK_SIZE &&
      validDuration(run.startedAt);
    return { ...records, active: validRun ? run : null };
  } catch {
    return { ...records, active: null };
  }
}

export function saveTimeAttack(value: TimeAttack, finished: boolean): TimeAttack {
  try {
    if (value.active) sessionStorage.setItem(RUN_KEY, JSON.stringify(value.active));
    else sessionStorage.removeItem(RUN_KEY);
  } catch {
    // Keep the current session usable when browser storage is unavailable.
  }
  if (!finished) return value;
  const storedBest = readRecords().best;
  const best = value.best === null ? storedBest : Math.min(value.best, storedBest ?? value.best);
  const next = { ...value, best };
  try {
    localStorage.setItem(RECORD_KEY, JSON.stringify({ latest: next.latest, best }));
  } catch {
    // The result is still shown in the current tab.
  }
  return next;
}

export function startTimeAttack(value: TimeAttack, missionIds: number[], startedAt: number): TimeAttack {
  const pool = [...new Set(missionIds)];
  if (pool.length < TIME_ATTACK_SIZE) return value;
  const ids = Array.from({ length: TIME_ATTACK_SIZE }, () => {
    const index = Math.floor(Math.random() * pool.length);
    return pool.splice(index, 1)[0];
  });
  return { ...value, active: { ids, solved: 0, startedAt } };
}

export function solveTimeAttackProblem(value: TimeAttack, id: number, submittedAt: number): TimeAttack {
  const run = value.active;
  if (!run || run.ids[run.solved] !== id) return value;

  const solved = run.solved + 1;
  if (solved < TIME_ATTACK_SIZE) return { ...value, active: { ...run, solved } };

  const latest = Math.max(0, submittedAt - run.startedAt);
  return { active: null, latest, best: value.best === null ? latest : Math.min(latest, value.best) };
}

export function formatTime(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function formatRecord(milliseconds: number) {
  return `${formatTime(milliseconds)}.${String(Math.floor(milliseconds % 1000)).padStart(3, '0')}`;
}
