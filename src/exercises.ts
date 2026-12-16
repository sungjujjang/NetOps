export const exerciseLabels = {
  files: '파일 탐색',
  command: '리눅스 명령 작성',
  logs: '로그에 증거 표시',
  order: '작업 순서 정렬',
  match: '장애와 조치 연결',
  config: '설정 파일 편집',
  allocation: '리소스 배분',
  permissions: '파일 권한 실습',
} as const;

export const permissionGroups = { owner: '소유자', group: '그룹', others: '기타 사용자' };
export const permissionBits = { read: 4, write: 2, execute: 1 };

export type Exercise =
  | { kind: 'files'; files: Record<string, string>; answer: string }
  | { kind: 'command'; prompt: string; pattern: RegExp }
  | { kind: 'logs'; lines: string[]; marked: string[] }
  | { kind: 'order'; steps: Record<string, string>; order: string[] }
  | { kind: 'match'; cases: Record<string, string>; choices: string[]; pairs: Record<string, string> }
  | { kind: 'config'; initial: string; entries: Record<string, string> }
  | { kind: 'allocation'; pools: Record<string, { limit: number; cost: number }>; units: number; budget: number }
  | { kind: 'permissions'; mode: string };

export type ExerciseAnswer = {
  text?: string;
  selected?: string[];
  values?: Record<string, string>;
};

export function allocationTotals(
  pools: Extract<Exercise, { kind: 'allocation' }>['pools'],
  values: Record<string, string>,
) {
  return Object.entries(pools).reduce(({ units, cost }, [pool, { cost: rate }]) => {
    const count = Number(values[pool] || 0);
    return { units: units + count, cost: cost + count * rate };
  }, { units: 0, cost: 0 });
}

export function permissionMode(selected: string[]) {
  return Object.keys(permissionGroups).map((group) =>
    Object.entries(permissionBits).reduce((mode, [name, bit]) => (
      mode + (selected.includes(`${group}-${name}`) ? bit : 0)
    ), 0),
  ).join('');
}

export function checkExercise(exercise: Exercise, { text = '', selected = [], values = {} }: ExerciseAnswer): string | null {
  switch (exercise.kind) {
    case 'files':
      return text === exercise.answer ? null : '문제 조건에 맞는 파일을 열어 제출 대상으로 지정하세요.';
    case 'command':
      return exercise.pattern.test(text.trim()) ? null : '명령의 옵션, 검색 조건과 절대 경로를 확인하세요.';
    case 'logs':
      return selected.length === exercise.marked.length && exercise.marked.every((line) => selected.includes(line))
        ? null : '요청 ID나 워크로드 이름을 기준으로 직접 증거가 되는 줄만 표시하세요.';
    case 'order':
      return selected.length === exercise.order.length && exercise.order.every((step, index) => selected[index] === step)
        ? null : '모든 작업을 포함하고 각 작업 전에 필요한 선행 조건을 확인하세요.';
    case 'match':
      return Object.entries(exercise.pairs).every(([id, choice]) => values[id] === choice)
        ? null : '모든 증상에 대해 기록에서 확인한 원인을 직접 해결하는 조치를 연결하세요.';
    case 'config': {
      const entries = new Map<string, string>();
      for (const line of text.split(/\r?\n/).map((line) => line.trim())) {
        if (!line || line.startsWith('#')) continue;
        const assignment = /^([A-Z_][A-Z0-9_]*)\s*=\s*(\S+)$/.exec(line);
        if (!assignment || entries.has(assignment[1])) return '각 줄에 KEY=value를 하나씩 작성하고 키를 중복하지 마세요.';
        entries.set(assignment[1], assignment[2]);
      }
      if (entries.size !== Object.keys(exercise.entries).length) return '필요한 설정 키가 모두 있고 추가 키가 없는지 확인하세요.';
      const mismatch = Object.entries(exercise.entries).find(([key, value]) => entries.get(key) !== value);
      return mismatch ? `${mismatch[0]} 설정을 확인하세요.` : null;
    }
    case 'allocation': {
      for (const [pool, { limit }] of Object.entries(exercise.pools)) {
        const value = values[pool] || '0';
        if (!/^\d+$/.test(value) || Number(value) > limit) return `${pool}에는 0~${limit}개의 작업을 배치하세요.`;
      }
      const { units, cost } = allocationTotals(exercise.pools, values);
      if (units !== exercise.units) return `총 ${exercise.units}개의 작업을 배치하세요.`;
      return cost <= exercise.budget ? null : '현재 배치의 비용이 예산을 초과했습니다.';
    }
    case 'permissions':
      return permissionMode(selected) === exercise.mode ? null : '소유자·그룹·기타 사용자에 필요한 권한을 각각 확인하세요.';
  }
}
