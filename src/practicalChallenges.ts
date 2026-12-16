import type { Exercise } from './exercises';

type Challenge = {
  id: number;
  title: string;
  description: string;
  goals: string[];
  category: '리눅스 실습' | 'DevOps 실습';
  level: '쉬움' | '보통' | '어려움';
  exercise: Exercise;
};

export const practicalChallenges: Challenge[] = [
  {
    id: 79, title: '리눅스 파일 탐색: 실제 배포 설정 찾기', category: '리눅스 실습', level: '쉬움',
    description: '릴리스 직후 배치 작업이 잘못된 리전으로 향했습니다. 파일 시스템 스냅샷에서 실제 배포에 쓰인 설정 파일을 찾으세요.',
    goals: ['systemd 서비스 정의에서 EnvironmentFile 경로를 찾으세요.', '경로에 있는 파일을 열고 제출할 파일로 지정하세요.'],
    exercise: { kind: 'files', answer: '/etc/dispatch/prod.env', files: {
      '/etc/systemd/system/dispatch.service': '[Service]\nUser=dispatch\nEnvironmentFile=/etc/dispatch/prod.env\nExecStart=/opt/dispatch/worker',
      '/etc/dispatch/prod.env': 'ENV=production\nREGION=eu-west-1',
      '/opt/dispatch/examples/prod.env': 'ENV=example\nREGION=ap-northeast-2',
      '/var/log/dispatch.log': '10:40 starting dispatch.service\n10:41 active region=eu-west-1',
    } },
  },
  {
    id: 80, title: '리눅스 파일 탐색: 실패한 백업의 보고서', category: '리눅스 실습', level: '보통',
    description: '백업 작업 731번이 실패했습니다. 기록에서 같은 실행의 원인을 확인할 수 있는 보고서를 찾으세요.',
    goals: ['작업 731의 상태와 결과 경로를 확인하세요.', '상세 실패 원인이 들어 있는 보고서를 제출하세요.'],
    exercise: { kind: 'files', answer: '/var/lib/backup/jobs/731/report.txt', files: {
      '/var/log/backup/summary.log': 'job=730 status=OK report=/var/lib/backup/jobs/730/report.txt\njob=731 status=FAILED report=/var/lib/backup/jobs/731/report.txt',
      '/var/lib/backup/jobs/730/report.txt': 'job=730\nresult=success',
      '/var/lib/backup/jobs/731/report.txt': 'job=731\nresult=failed\nreason=destination filesystem full',
      '/var/lib/backup/jobs/731/manifest.txt': 'job=731\narchive=/mnt/backups/orders-731.tar.gz',
      '/var/lib/backup/jobs/732/report.txt': 'job=732\nresult=failed\nreason=source file missing',
    } },
  },
  {
    id: 81, title: '리눅스 find: 릴리스 아카이브 찾아내기', category: '리눅스 실습', level: '보통',
    description: '/srv/releases 하위에서 이름이 .tar.gz로 끝나는 일반 파일의 경로를 모두 출력하세요.',
    goals: ['find 한 줄을 작성하세요. 절대 경로와 -type, -name을 사용하세요.', '셸이 패턴을 미리 확장하지 않도록 이름 패턴을 작은따옴표나 큰따옴표로 묶으세요.'],
    exercise: { kind: 'command', prompt: 'find 명령',
      pattern: /^find[ \t]+\/srv\/releases\/?[ \t]+(?:-type[ \t]+f[ \t]+-name[ \t]+(['"])\*\.tar\.gz\1|-name[ \t]+(['"])\*\.tar\.gz\2[ \t]+-type[ \t]+f)(?:[ \t]+-print)?$/ },
  },
  {
    id: 82, title: '리눅스 grep: 타임아웃 발생 줄 찾기', category: '리눅스 실습', level: '쉬움',
    description: '/var/log/checkout/proxy.log에서 upstream timed out이라는 문구를 찾고, 운영팀에 전달할 수 있게 줄 번호도 출력하세요.',
    goals: ['grep 한 줄을 작성하세요. 줄 번호 출력과 고정 문자열 검색에 해당하는 단축 옵션을 사용하세요.', '공백을 포함한 문구를 따옴표로 묶으세요. 옵션은 묶거나 따로 써도 됩니다.'],
    exercise: { kind: 'command', prompt: 'grep 명령',
      pattern: /^grep[ \t]+(?:-nF|-Fn|-n[ \t]+-F|-F[ \t]+-n)[ \t]+(?:--[ \t]+)?(['"])upstream timed out\1[ \t]+\/var\/log\/checkout\/proxy\.log$/ },
  },
  {
    id: 83, title: '로그 수사: 주문 504의 요청 추적', category: 'DevOps 실습', level: '보통',
    description: '고객이 요청 ID req-b17의 504 오류를 신고했습니다. 프록시와 API에서 이 요청의 실패를 직접 보여주는 줄을 찾아 표시하세요.',
    goals: ['req-b17에 해당하는 프록시의 HTTP 실패와 API의 타임아웃 로그를 표시하세요.'],
    exercise: { kind: 'logs', marked: ['1', '4'], lines: [
      '09:31:01 api INFO req-a41 accepted order',
      '09:31:02 proxy WARN req-b17 status=504 route=/orders',
      '09:31:02 api WARN req-c20 retrying payment',
      '09:31:03 proxy INFO req-a41 status=200 route=/orders',
      '09:31:03 api ERROR req-b17 inventory request deadline exceeded',
    ] },
  },
  {
    id: 84, title: '로그 수사: 재시작 원인과 현재 상태', category: 'DevOps 실습', level: '보통',
    description: '워커가 재시작되었다는 경보를 받았습니다. worker-2 컨테이너가 메모리 한도 때문에 종료되었고 이후 다시 준비됐다는 증거를 표시하세요.',
    goals: ['worker-2의 종료 원인과 재시작 후 준비 상태를 보여주는 줄을 표시하세요.'],
    exercise: { kind: 'logs', marked: ['0', '3'], lines: [
      '14:10:11 worker-2 lastState=Terminated reason=OOMKilled',
      '14:10:12 worker-1 ready=true restartCount=0',
      '14:10:16 worker-2 reason=Pulled image=worker:v17',
      '14:10:20 worker-2 ready=true restartCount=1',
      '14:10:21 worker-3 lastState=Terminated reason=Error',
    ] },
  },
  {
    id: 85, title: '작업 순서: 검증된 이미지 운영 승격', category: 'DevOps 실습', level: '쉬움',
    description: '릴리스 정책에 맞춰 컨테이너 배포 순서를 구성하세요.',
    goals: ['빌드가 발행한 digest를 스테이징에 적용하세요. 스테이징 검증 성공 후 운영 승인을 받고, 승인된 digest를 운영에 적용하세요.'],
    exercise: { kind: 'order', order: ['build', 'stage', 'verify', 'approve', 'deploy'], steps: {
      approve: '운영 배포 승인 받기', verify: '스테이징 스모크 테스트', deploy: '운영에 같은 digest 배포',
      build: '이미지 빌드 및 digest 발행', stage: '스테이징에 digest 배포',
    } },
  },
  {
    id: 86, title: '작업 순서: 백업을 격리 환경에서 복원', category: 'DevOps 실습', level: '보통',
    description: '월간 복구 훈련의 실행 계획을 정리하세요. 훈련용 도구는 검증 완료된 백업만 격리 DB에 불러올 수 있습니다.',
    goals: ['체크섬 검사 후 격리 DB에 복원하고, 복원한 데이터의 무결성을 검사한 뒤 훈련 서비스를 연결하세요.'],
    exercise: { kind: 'order', order: ['checksum', 'restore', 'verify', 'connect'], steps: {
      connect: '훈련용 애플리케이션 연결', verify: '복원 DB의 레코드 수와 제약 검사',
      checksum: '백업 파일의 체크섬 검증', restore: '격리 DB에 백업 복원',
    } },
  },
  {
    id: 87, title: '장애와 조치 연결: 쿠버네티스 초기 점검', category: 'DevOps 실습', level: '보통',
    description: '설치 후 들어온 쿠버네티스 장애 세 건에 원인을 직접 해결하는 조치를 연결하세요.',
    goals: ['각 로그에서 실패한 구성 요소를 확인하세요.'],
    exercise: { kind: 'match', cases: {
      network: 'Node NotReady · CNI plugin not initialized · CNI 미설치',
      port: 'Service targetPort=80 · 앱 수신 포트=8080',
      image: 'ImagePullBackOff · image tag not found',
    }, choices: ['Service targetPort를 8080으로 변경', '레지스트리에 존재하는 이미지 태그로 변경', '승인된 CNI 애드온 설치', 'Deployment 복제본 수만 증가'],
    pairs: { network: '승인된 CNI 애드온 설치', port: 'Service targetPort를 8080으로 변경', image: '레지스트리에 존재하는 이미지 태그로 변경' } },
  },
  {
    id: 88, title: '장애와 조치 연결: CI 러너의 실패 원인', category: 'DevOps 실습', level: '보통',
    description: '러너 콘솔에 기록된 원인별로 후속 조치를 연결하세요.',
    goals: ['디스크 공간, 파일 접근 권한, 캐시의 버전 불일치를 구분하세요.'],
    exercise: { kind: 'match', cases: {
      disk: '빌드 중 No space left on device · 디스크 블록 사용률 100%',
      input: '아티팩트 읽기 실패 · 실행 계정에 읽기 권한 없음',
      cache: 'lockfile 변경 뒤에도 같은 캐시 키가 사용됨 · 이전 의존성 복원',
    }, choices: ['캐시 키에 lockfile 해시 포함', '오래된 빌드 캐시를 정리해 디스크 공간 확보', '지정한 파일에 러너 계정 읽기 권한 부여', '빌드 시간 제한만 상향'],
    pairs: { disk: '오래된 빌드 캐시를 정리해 디스크 공간 확보', input: '지정한 파일에 러너 계정 읽기 권한 부여', cache: '캐시 키에 lockfile 해시 포함' } },
  },
  {
    id: 89, title: '설정 파일 편집: 스테이징 주문 API', category: 'DevOps 실습', level: '쉬움',
    description: '잘못 복사된 .env를 스테이징 설정으로 고치세요. 앱은 현재 파일에 있는 세 개 키를 읽습니다.',
    goals: ['수신 포트를 8081, 로그 레벨을 debug로 설정하세요.', 'DATABASE_HOST가 스테이징 전용 호스트 orders-stage-db를 가리키게 하세요.'],
    exercise: { kind: 'config', initial: '# Staging checkout\nPORT=8080\nLOG_LEVEL=info\nDATABASE_HOST=orders-prod-db',
      entries: { PORT: '8081', LOG_LEVEL: 'debug', DATABASE_HOST: 'orders-stage-db' } },
  },
  {
    id: 90, title: '설정 파일 편집: 배치 워커 재시도 조정', category: 'DevOps 실습', level: '보통',
    description: '결제 요청이 몰릴 때 재시도가 부하를 키웁니다. 운영 정책대로 배치 워커의 .env를 수정하세요.',
    goals: ['첫 요청 이후 추가 재시도는 2번, 각 요청 시간 제한은 1500ms로 설정하세요.', '동시에 처리할 작업은 워커당 4개로 제한하세요. 기존 세 키를 사용하세요.'],
    exercise: { kind: 'config', initial: '# Payment worker\nRETRIES=5\nTIMEOUT_MS=5000\nCONCURRENCY=12',
      entries: { RETRIES: '2', TIMEOUT_MS: '1500', CONCURRENCY: '4' } },
  },
  {
    id: 91, title: '리소스 배분: CI 작업 큐 비우기', category: 'DevOps 실습', level: '보통',
    description: '세 러너 풀에 같은 크기의 작업 9개를 배치하세요. 작업은 풀 하나에 배정되며 풀별 용량을 넘으면 안 됩니다.',
    goals: ['9개 작업을 모두 배치하고 총 비용을 24크레딧 이하로 유지하세요.'],
    exercise: { kind: 'allocation', units: 9, budget: 24, pools: {
      '사내 러너': { limit: 4, cost: 1 }, '공용 러너': { limit: 4, cost: 3 }, '긴급 러너': { limit: 3, cost: 5 },
    } },
  },
  {
    id: 92, title: '리소스 배분: 한 구역이 중단된 배치 작업', category: 'DevOps 실습', level: '어려움',
    description: 'A 구역이 중단됐습니다. B·C 구역과 임시 러너의 남은 슬롯을 사용해 작업 12개를 재배치하세요.',
    goals: ['남은 슬롯을 초과하지 않고 전체 12개 작업을 배치하세요. 예산은 42크레딧입니다.'],
    exercise: { kind: 'allocation', units: 12, budget: 42, pools: {
      'B 구역': { limit: 6, cost: 2 }, 'C 구역': { limit: 4, cost: 4 }, '임시 러너': { limit: 4, cost: 6 },
    } },
  },
  {
    id: 93, title: '리눅스 파일 권한: 팀 설정 읽기', category: '리눅스 실습', level: '쉬움',
    description: '런타임 설정 파일을 작성자와 운영 그룹만 볼 수 있게 하세요.',
    goals: ['소유자는 읽고 쓸 수 있으며 그룹은 읽기만 가능합니다.', '기타 사용자에게는 권한을 주지 않습니다. 누구도 파일을 실행하지 않습니다.'],
    exercise: { kind: 'permissions', mode: '640' },
  },
  {
    id: 94, title: '리눅스 파일 권한: 운영 스크립트 실행', category: '리눅스 실습', level: '보통',
    description: '배포 담당자가 관리하는 점검 스크립트를 운영 그룹에서도 직접 실행할 수 있게 하세요.',
    goals: ['소유자는 읽기·쓰기·실행이 가능해야 합니다.', '그룹은 읽고 실행할 수 있고, 기타 사용자는 아무 권한도 갖지 않습니다.'],
    exercise: { kind: 'permissions', mode: '750' },
  },
];
