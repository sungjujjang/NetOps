import { choose, number, type OperationalChallenge } from './advancedChallenges';

const challenges: Omit<OperationalChallenge, 'category' | 'aws' | 'topology'>[] = [
  {
    id: 69,
    title: 'CI 파이프라인: 실패한 PR 머지 차단',
    description: 'GitHub Actions로 PR 검증을 구축하세요. PR을 열거나 새 커밋을 올릴 때마다 검사하고, 검사 실패 시 main에 머지할 수 없어야 합니다.',
    evidence: [
      '저장소의 검사 잡은 lint와 unit-test입니다. 두 잡은 한쪽이 실패해도 각각의 결과를 보고해야 합니다.',
      '팀은 모든 main 변경을 PR로 검토하며, 저장소에는 아직 필수 상태 검사가 지정되어 있지 않습니다.',
    ],
    settings: [
      choose('검사 워크플로 시작 이벤트', ['main 브랜치의 push만', 'main을 대상으로 하는 pull_request', '매일 자정 schedule'], 1, '머지 전에 최신 PR 커밋을 검사할 이벤트를 고르세요.'),
      choose('main 브랜치 필수 상태 검사', ['lint와 unit-test 모두', 'unit-test만', '머지 후 실행되는 배포 잡만'], 0, '두 검사 중 어느 하나라도 실패하면 머지를 막아야 합니다.'),
      choose('두 검사의 잡 의존성', ['unit-test가 lint 성공을 기다림', 'lint가 unit-test 성공을 기다림', 'lint와 unit-test를 서로 독립적으로 실행'], 2, '한 검사가 실패해도 다른 검사의 결과가 남아야 합니다.'),
    ],
  },
  {
    id: 70,
    title: 'CD 파이프라인: 검증한 이미지 그대로 승격',
    description: '스테이징에 배포해 검증한 컨테이너 이미지를 운영으로 승격하세요. 운영에서 재빌드할 수 없으며, 배포 시 어떤 이미지가 실행되는지 추적할 수 있어야 합니다.',
    evidence: [
      '스테이징은 digest A로 스모크 테스트를 통과했습니다. 승인 대기 중 다른 빌드가 latest 태그를 digest B로 변경했습니다.',
      '스테이징과 운영은 같은 레지스트리 저장소를 읽을 수 있습니다.',
    ],
    settings: [
      choose('운영 이미지 참조', ['저장소의 :latest', '스테이징에서 검증한 digest A', '현재 최신 이미지인 digest B'], 1, '태그 변경과 관계없이 스테이징에서 검증한 이미지 자체를 지정하세요.'),
      choose('운영 배포 잡의 시작 조건', ['이미지 업로드 완료만 확인', '운영에서 이미지를 다시 빌드한 뒤 시작', '해당 digest의 스테이징 스모크 테스트 성공 후 시작'], 2, '운영 배포는 같은 산출물에 대한 검증 결과를 기다려야 합니다.'),
    ],
  },
  {
    id: 71,
    title: 'CD 배포 승인과 동시 실행 제어',
    description: 'GitHub Actions 운영 배포에 승인과 동시 실행 제어를 적용하세요. 운영 배포는 한 번에 하나씩 수행하고, 새 요청으로 인해 진행 중인 운영 배포가 끊기면 안 됩니다.',
    evidence: [
      '이 저장소는 환경의 필수 검토자를 지원하고 운영 배포 잡은 여러 워크플로에 있습니다.',
      '스테이징은 운영과 같은 잠금을 공유할 필요가 없습니다.',
    ],
    settings: [
      choose('승인을 강제할 위치', ['production 환경의 필수 검토자', '워크플로 이름에 승인 필요 표시', '배포가 끝난 뒤 PR 댓글 확인'], 0, '운영 잡 자체가 승인 전에는 실행되지 않아야 합니다.'),
      choose('운영 배포에 사용할 concurrency 그룹', ['실행마다 다른 run ID', '모든 운영 배포 잡에서 공유하는 production 키', '스테이징과 운영이 공유하는 deploy 키'], 1, '서로 다른 운영 워크플로도 같은 그룹으로 묶고 스테이징과는 분리하세요.'),
      choose('cancel-in-progress 설정', ['true', 'false'], 1, '후속 요청이 들어와도 이미 진행 중인 배포는 마쳐야 합니다.'),
    ],
  },
  {
    id: 72,
    title: '카나리 배포: 오류율 초과 시 복구',
    description: '카나리 배포의 트래픽 확대 여부를 판단하고, 기준을 위반하면 고객 트래픽을 안정 버전으로 복구하세요.',
    evidence: [
      '팀 정책은 5분 창에서 카나리 요청이 1,000건 이상이고 HTTP 5xx 오류율이 1% 이하여야 트래픽을 확대할 수 있다고 정합니다.',
      '현재 카나리에는 전체 트래픽의 10%가 들어오며, 최근 5분에 2,000건 중 36건이 5xx였습니다. 안정 버전은 전체 트래픽을 감당할 수 있습니다.',
    ],
    settings: [
      number('현재 표본에서 허용되는 최대 5xx 건수', 20, '전체 요청 2,000건에 허용 오류율 1%를 적용하세요.'),
      choose('다음 배포 단계', ['카나리를 50%로 확대', '카나리 트래픽을 0%로 낮추고 안정 버전을 100%로 복구', '안정 버전을 제거하고 카나리를 100%로 확대'], 1, '표본 수 기준을 충족했더라도 5xx 비율이 허용 범위를 넘으면 확대할 수 없습니다.'),
    ],
  },
  {
    id: 73,
    title: 'Argo CD: GitOps 배포와 변경 복구',
    description: 'Git으로 관리하는 운영 환경에서 콘솔 변경이 발생했습니다. Git을 기준으로 변경을 자동 복구하고, 이후 정식 이미지 변경도 검토 이력이 남는 경로로 반영하세요.',
    evidence: [
      '운영 Git 매니페스트는 image digest A를 가리키고 Argo CD 자동 동기화가 활성화되어 있습니다.',
      '운영 콘솔에서만 digest B로 변경했습니다. Git에는 새 커밋이 없으며 Application은 단일 저장소를 소스로 사용합니다.',
    ],
    settings: [
      choose('클러스터에서만 발생한 변경을 복구할 옵션', ['자동 prune만 켜기', 'selfHeal 켜기', '동기화 재시도 횟수만 늘리기'], 1, 'Git에 새 커밋이 없어도 관리 대상 리소스의 설정 차이를 복구해야 합니다.'),
      choose('검증한 새 이미지를 정식 반영할 위치', ['운영 Git 매니페스트를 PR로 변경', '클러스터 Deployment만 직접 수정', '기존 이미지 태그가 새 내용을 가리키도록 덮어쓰기'], 0, '이미지 변경이 검토를 거쳐 Argo CD가 읽는 소스에 기록되어야 합니다.'),
    ],
  },
  {
    id: 74,
    title: '쿠버네티스 구축: kubeadm 고가용성 구성',
    description: '컨트롤 플레인 노드 하나가 중단되어도 Kubernetes API와 etcd가 동작하는 클러스터를 구축하세요.',
    evidence: [
      '컨트롤 플레인용 서버 3대에 stacked etcd를 구성합니다. TCP 로드 밸런서 k8s-api.lab.example:6443은 정상 API 서버로 전달합니다.',
      '별도 etcd 노드는 없으며, 운영 도구와 워커가 항상 같은 API 주소를 사용해야 합니다.',
    ],
    settings: [
      choose('kubeadm controlPlaneEndpoint', ['첫 번째 컨트롤 플레인의 IP:6443', '클러스터 내부의 애플리케이션 Service 주소', 'k8s-api.lab.example:6443'], 2, '개별 노드 장애에도 바뀌지 않는 API 주소를 사용하세요.'),
      choose('추가 서버 2대의 가입 방식', ['둘 다 워커로 가입', '둘 다 kubeadm join --control-plane으로 가입', '각 서버에서 독립적으로 kubeadm init 실행'], 1, '추가 서버는 기존 클러스터에서 API 서버와 stacked etcd를 함께 실행해야 합니다.'),
      number('노드 하나가 멈춘 뒤 etcd 정족수를 채우는 최소 멤버 수', 2, 'etcd 멤버 3대의 과반을 계산하세요.'),
    ],
  },
  {
    id: 75,
    title: '쿠버네티스 구축: CNI와 Pod 네트워크 복구',
    description: 'kubeadm 초기화 후 워커가 NotReady이고 CoreDNS가 Pending입니다. 기존 API 엔드포인트를 유지하면서 Pod 간 통신과 DNS를 활성화하세요.',
    evidence: [
      '워커에서 NetworkPluginNotReady: cni plugin not initialized가 표시됩니다. API 서버와 컨테이너 런타임은 동작하며 CNI는 아직 설치하지 않았습니다.',
      'kubeadm의 Pod CIDR은 10.244.0.0/16, Service CIDR은 10.96.0.0/12입니다. 승인된 CNI는 Pod CIDR과 일치하는 주소 풀을 설정해야 합니다.',
    ],
    settings: [
      choose('먼저 배포할 구성요소', ['Metrics Server', '승인된 CNI 네트워크 애드온', 'Ingress 컨트롤러'], 1, '노드 로그에서 아직 초기화되지 않은 네트워크 구성요소를 확인하세요.'),
      choose('CNI 주소 풀', ['10.96.0.0/12', '노드 관리망과 같은 CIDR', '10.244.0.0/16'], 2, 'CNI가 할당하는 주소는 kubeadm에 지정한 Pod CIDR과 일치해야 합니다.'),
      choose('설치 완료 확인', ['노드 Ready, CoreDNS Ready, 다른 노드의 Pod 통신과 Service DNS 조회 성공', 'API 서버 TCP 연결만 성공', 'kubeadm init 종료 코드만 확인'], 0, '노드 상태뿐 아니라 클러스터 내부 통신과 이름 해석을 확인하세요.'),
    ],
  },
  {
    id: 76,
    title: '쿠버네티스 Service: 주문 API 연결',
    description: '클러스터 내부 클라이언트가 주문 API를 Service 이름과 포트 80으로 호출할 수 있게 구성하세요. 같은 네임스페이스의 주문 워커에는 요청을 전달하면 안 됩니다.',
    evidence: [
      'API Pod에는 app=orders, component=api 라벨이 있고 컨테이너는 8080에서 수신합니다.',
      '워커 Pod에는 app=orders, component=worker 라벨이 있습니다. 회사 정책상 Service를 외부에 노출할 수 없습니다.',
    ],
    settings: [
      choose('Service 타입', ['NodePort', 'LoadBalancer', 'ClusterIP'], 2, '클러스터 내부에서 사용할 가상 IP만 필요합니다.'),
      choose('Service selector', ['app=orders', 'app=orders, component=api', 'app=orders, component=worker'], 1, '같은 app 라벨을 공유하므로 component로 API와 워커를 구분하세요.'),
      number('Service port', 80, '내부 클라이언트가 접속하는 포트를 지정하세요.'),
      number('Service targetPort', 8080, 'Service가 전달할 Pod의 수신 포트를 지정하세요.'),
    ],
  },
  {
    id: 77,
    title: '쿠버네티스 Deployment: 4개 가용 파드 유지',
    description: '정상 파드가 4개인 API를 롤링 업데이트하세요. 배포 중에도 최소 4개의 가용 파드를 유지하고, 새 버전이 준비되기 전에는 요청을 보내면 안 됩니다.',
    evidence: [
      '스케줄러가 업데이트용으로 추가 배치할 수 있는 파드는 최대 1개입니다. 기존 파드의 종료는 지연되지 않는다고 가정합니다.',
      '애플리케이션의 /readyz는 초기 데이터 로딩과 종속 서비스 확인이 끝나야 성공합니다.',
    ],
    settings: [
      number('maxUnavailable (파드 개수)', 0, '목표 복제본 4개 중 업데이트 중에 비가용으로 허용할 수 있는 수를 계산하세요.'),
      number('maxSurge (파드 개수)', 1, '기존 파드를 유지한 채 새 파드를 먼저 추가할 여유 공간을 사용하세요.'),
      choose('트래픽 수신 준비 상태에 사용할 검사', ['livenessProbe → /readyz', 'readinessProbe → /readyz', 'startupProbe만 사용'], 1, 'Service 트래픽 수신 여부를 결정하는 검사 유형을 사용하세요.'),
    ],
  },
  {
    id: 78,
    title: '쿠버네티스 HPA: CPU 기반 자동 확장',
    description: 'CPU 사용률 기반 HPA가 <unknown>을 표시합니다. 배포 설정을 고친 뒤 같은 부하가 관측되었을 때 목표 복제본 수를 계산하세요.',
    evidence: [
      '리소스 메트릭 API는 정상이며 대상은 컨테이너가 하나인 Pod 3개입니다. 각 Pod는 평균 300m CPU를 사용하고 CPU limit만 지정되어 있습니다.',
      '목표 CPU 사용률은 60%입니다. 컨테이너당 CPU 요청량을 400m로 설정한 뒤 계산합니다. 최소 2개, 최대 8개이며 모든 Pod가 Ready이고 관측값이 유효하다고 가정합니다.',
    ],
    settings: [
      choose('CPU 사용률 계산을 위해 추가할 설정', ['resources.requests.cpu: 400m', 'resources.limits.cpu: 400m만 유지', 'resources.requests.memory: 400Mi'], 0, 'HPA의 CPU 사용률은 CPU 요청량에 대한 비율입니다.'),
      number('평균 CPU 사용률 (%)', 75, '300m를 400m로 나눈 뒤 퍼센트로 바꾸세요.'),
      number('HPA 목표 복제본 수', 4, '현재 복제본 수에 현재 사용률 / 목표 사용률을 곱한 뒤 올림하세요.'),
    ],
  },
];

export const devopsChallenges: OperationalChallenge[] = challenges.map((challenge) => ({
  ...challenge,
  category: 'DevOps',
  aws: false,
}));
