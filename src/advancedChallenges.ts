import type { AwsDeviceType } from './awsChallenges';

export type NetworkDeviceType = 'pc' | 'laptop' | 'switch' | 'hub' | 'router' | 'firewall' | 'server';
export type Setting = {
  label: string;
  answer: string | number;
  options?: string[];
  hint: string;
};

type Topology = {
  nodes: Record<string, NetworkDeviceType | AwsDeviceType>;
  links: [string, string][];
  starterLinks?: [string, string][];
  directed?: true;
};

type Challenge = {
  title: string;
  description: string;
  evidence: string[];
  settings: Setting[];
  topology?: Topology;
};

export type OperationalChallenge = Challenge & { id: number; category: string; aws: boolean };

export function choose(label: string, options: string[], correct: number, hint: string): Setting {
  return { label, options, answer: options[correct], hint };
}

export function number(label: string, answer: number, hint: string): Setting {
  return { label, answer, hint };
}

const networkChallenges: Challenge[] = [
  {
    title: '작은 파일만 올라가는 VPN',
    description: '병원 지점에서 작은 IPv4 요청은 성공하지만 큰 파일 전송은 VPN 경계에서 멈춥니다. 기존 터널과 단말 MTU를 유지하면서 TCP 전송과 경로 MTU 탐색을 복구하세요.',
    evidence: ['터널의 내부 IPv4 MTU는 1,400바이트입니다. IPv4와 TCP 기본 헤더는 각각 20바이트이고 옵션은 계산에서 제외합니다.', '실패 로그: 1,500바이트, DF 설정, 경계 라우터가 생성한 ICMP 오류가 정책에서 드롭됨.'],
    settings: [
      number('경계에서 설정할 최대 TCP MSS (바이트)', 1360, '터널의 내부 MTU에서 두 헤더 크기를 모두 빼세요.'),
      choose('경계에서 허용할 IPv4 ICMP 오류', ['Echo Request', 'Time Exceeded', 'Destination Unreachable · Fragmentation Needed'], 2, 'DF가 설정된 패킷이 다음 링크의 MTU를 넘었을 때 필요한 응답을 확인하세요.'),
    ],
  },
  {
    title: 'DHCP 임대 기록의 빈칸',
    description: '이전한 열람실만 DHCP 응답을 받지 못합니다. 공용 DHCP 서버를 그대로 쓰고, 예비 포트가 없는 스위치를 거쳐 열람실과 서버실 연결을 복구하세요.',
    evidence: ['열람실은 10.50.20.0/24이며 기본 게이트웨이는 10.50.20.1입니다.', 'DHCP-SRV는 다른 서브넷의 10.50.10.5입니다. 기존 서브넷에서 임대는 정상이고 열람실의 DISCOVER는 라우터에서 끝납니다.'],
    topology: {
      nodes: { '열람-PC': 'pc', '열람-SW': 'switch', '경계-RTR': 'router', 'DHCP-SRV': 'server' },
      links: [['열람-PC', '열람-SW'], ['열람-SW', '경계-RTR'], ['경계-RTR', 'DHCP-SRV']],
      starterLinks: [['열람-PC', '열람-SW'], ['경계-RTR', 'DHCP-SRV']],
    },
    settings: [
      choose('릴레이를 설정할 인터페이스', ['DHCP-SRV가 속한 서버실 인터페이스', '열람실의 게이트웨이 인터페이스', '열람-PC의 NIC'], 1, '클라이언트의 브로드캐스트를 처음 받는 L3 인터페이스를 확인하세요.'),
      choose('릴레이 대상과 임대 대역', ['10.50.10.5 → 10.50.20.0/24', '10.50.20.1 → 10.50.10.0/24', '10.50.10.5 → 10.50.10.0/24'], 0, '릴레이 대상은 DHCP 서버이며 임대 대역은 열람실의 대역입니다.'),
    ],
  },
  {
    title: 'STP와 축제장의 예비 케이블',
    description: '무대와 매표소 사이에 예비 링크를 설치합니다. 세 스위치를 삼각형으로 만들고, 평상시에는 중앙을 거치며 중앙–무대 링크가 끊어지면 예비 링크가 동작하도록 설계하세요.',
    evidence: ['스위치 간 링크 비용은 모두 10입니다. 중앙을 루트로 고정합니다.', '우선순위가 같으면 브리지 ID는 중앙 < 매표 < 무대 순서입니다.'],
    topology: {
      nodes: { '중앙': 'switch', '매표': 'switch', '무대': 'switch' },
      links: [['중앙', '매표'], ['중앙', '무대'], ['매표', '무대']],
      starterLinks: [['중앙', '매표'], ['중앙', '무대']],
    },
    settings: [
      choose('평상시 차단될 포트', ['매표에서 중앙으로 가는 포트', '매표에서 무대로 가는 포트', '무대에서 매표로 가는 포트'], 2, '루트까지 비용이 같을 때 매표–무대 구간의 지정 포트가 어느 쪽인지 따져보세요.'),
      choose('중앙–무대 장애 후 무대의 루트 방향', ['중앙 직결', '매표 방향', '루트 없음'], 1, '장애 링크를 제외하고 무대에서 중앙에 닿는 경로를 찾으세요.'),
    ],
  },
  {
    title: '라우팅 표 세 줄의 최장 일치',
    description: '관제망으로 가는 세 경로가 겹칩니다. 모든 경로가 같은 우선순위로 설치되어 있을 때 실제 출구와 특정 경로 철회 후의 출구를 지정하세요.',
    evidence: ['10.64.0.0/16 → 본사 / 10.64.32.0/20 → 지역 / 10.64.40.0/24 → 관제 직결.', '기본 경로는 인터넷입니다. 장애 시에는 /24 경로만 철회됩니다.'],
    settings: [
      choose('정상일 때 10.64.40.23의 출구', ['지역', '관제 직결', '본사', '인터넷'], 1, '목적지에 일치하는 가장 긴 프리픽스를 적용하세요.'),
      choose('장애 후 같은 IP의 출구', ['인터넷', '본사', '지역', '관제 직결'], 2, '/24를 제외한 뒤 /20의 주소 범위를 다시 계산하세요.'),
      choose('10.64.48.1의 출구', ['본사', '관제 직결', '지역', '인터넷'], 0, '/20이 포함하는 마지막 세 번째 옥텟을 확인하세요.'),
    ],
  },
  {
    title: 'DNS 이전과 아직 살아 있는 TTL',
    description: '업무 포털 IP를 변경합니다. 이전 캐시의 수명이 끝난 뒤에만 레코드를 전환하고, 남은 구 주소 캐시가 만료될 때까지 기존 서버를 운영하세요.',
    evidence: ['기존 TTL은 3,600초였습니다. 15분 전에 모든 권한 서버에서 120초로 낮췄고, IP는 아직 바꾸지 않았습니다.', '리졸버는 TTL을 준수하며 만료된 응답은 제공하지 않는다고 가정합니다.'],
    settings: [
      number('지금부터 레코드 전환까지 최소 대기 (분)', 45, 'TTL을 낮추기 직전에 저장된 캐시의 최악 경우를 계산하세요.'),
      number('전환 직후 구 서버의 최소 유지 시간 (초)', 120, '전환 직전에 받은 구 IP 응답의 TTL을 적용하세요.'),
    ],
  },
  {
    title: 'PAT 로그 1,800개의 동시 연결',
    description: '백업 작업이 같은 외부 목적지에 TCP 연결을 집중합니다. 예약 범위만 사용해 주소 풀을 산정하고 회계 로그에서 개인 연결을 구별할 항목을 고르세요.',
    evidence: ['공인 IP 하나당 사용할 포트는 40000–40999입니다. 이 목적지에 최대 1,800개의 동시 연결이 열리며 동일한 변환 포트의 재사용은 허용하지 않습니다.'],
    settings: [
      number('필요한 최소 공인 IP 주소 개수', 2, '시작과 끝 포트를 모두 포함해 주소 하나의 수용량을 계산하세요.'),
      choose('외부 기록을 내부 연결에 매칭할 NAT 로그', ['게이트웨이 IP와 장비 모델', '변환 공인 IP·포트와 시간, 원본 IP·포트', 'DNS 질의 이름과 VLAN 이름'], 1, '같은 공인 IP를 쓰는 연결은 변환 포트와 시간으로도 구분해야 합니다.'),
    ],
  },
  {
    title: 'VRRP가 장비 고장만 보는 함정',
    description: '주 라우터는 살아 있지만 상위 회선이 끊어졌습니다. LAN 클라이언트의 게이트웨이 변경 없이 예비 라우터가 회선을 이어받게 하세요.',
    evidence: ['R1은 10.57.0.2, R2는 10.57.0.3, 가상 주소는 10.57.0.1입니다.', 'R1 우선순위 150, R2 우선순위 110이며 선점은 활성화되어 있습니다.'],
    settings: [
      choose('단말에 배포할 기본 게이트웨이', ['10.57.0.2', '10.57.0.3', '10.57.0.1'], 2, '현재 활성 라우터가 바뀌어도 유지할 수 있는 주소를 고르세요.'),
      choose('R1 업링크 장애 시 우선순위 감소', ['30', '60', '10'], 1, 'R1의 장애 후 우선순위가 R2보다 낮아야 합니다.'),
    ],
  },
  {
    title: 'IPv6 단말에 사라진 기본 경로',
    description: '사내 단말은 IPv6 주소가 있지만 기본 경로가 보이지 않습니다. 라우터 광고를 복구하고, 사용자 포트에서 비인가 라우터 광고를 차단하세요.',
    evidence: ['관리형 라우터는 예약된 업링크에만 연결됩니다. 현 상태에서는 일반 단말 간 Neighbor Solicitation과 Advertisement가 정상입니다.'],
    settings: [
      choose('기본 라우터를 알릴 메시지', ['DHCPv6 Reply', 'Router Advertisement', 'Neighbor Advertisement'], 1, '주소 설정과 기본 라우터 발견은 서로 다른 기능입니다.'),
      choose('RA Guard를 적용할 위치', ['사용자 액세스 포트에서 들어오는 RA', '승인된 라우터 업링크의 모든 IPv6', '모든 포트의 Neighbor Solicitation'], 0, '승인된 라우터의 광고와 정상적인 이웃 발견을 유지하세요.'),
    ],
  },
  {
    title: 'QoS와 80Mbps 회선의 생방송',
    description: '1Gbps 포트 뒤에 실제 80Mbps 회선이 있습니다. 업로드 혼잡을 사무실 라우터에 잡아두고 방송 음성에 필요한 대역폭을 확보하세요.',
    evidence: ['사업자는 80Mbps를 넘는 발신 트래픽을 버립니다. 음성 피크는 8Mbps이며 별도로 4Mbps 여유를 요구합니다.', '백업 전송은 남은 대역만 사용하고 음성보다 먼저 대기해야 합니다.'],
    settings: [
      number('상위 송신 셰이핑 속도 (Mbps)', 80, '포트 속도가 아니라 실제 계약 회선 속도를 사용하세요.'),
      number('음성 우선 큐의 최소 예약량 (Mbps)', 12, '음성 피크와 요구된 여유량을 합산하세요.'),
      choose('백업 트래픽 배치', ['음성과 같은 우선 큐', '음성보다 낮은 우선순위 큐', '셰이핑 우회'], 1, '회선이 혼잡해도 음성이 먼저 전송되어야 합니다.'),
    ],
  },
  {
    title: 'OSPF에서 더 짧아 보이는 길',
    description: '본사 H와 지사 D를 연결하는 회선 세 곳을 비교합니다. 홉 수 대신 누적 비용으로 주 경로와 장애 후 경로를 계산하세요.',
    evidence: ['양방향 링크 비용: H–A 10, A–D 30, H–B 15, B–C 5, C–D 10, H–D 50.', '모든 경로의 유형은 같고, 장애 시험에서는 B–C 링크만 제거합니다.'],
    settings: [
      choose('정상 상태의 H 다음 홉', ['D', 'A', 'B'], 2, '각 경로의 링크 비용을 더해 비교하세요.'),
      choose('B–C 장애 후의 H 다음 홉', ['A', 'B', 'D'], 0, '끊어진 링크가 포함된 경로를 제외하세요.'),
      number('장애 후 H에서 D까지의 누적 비용', 40, '선택한 대체 경로에 포함된 링크 비용을 합산하세요.'),
    ],
  },
];

const awsChallenges: Challenge[] = [
  {
    title: 'S3는 열리는데 청구서는 안 열린다',
    description: '결제 앱에 청구서 한 장을 읽을 권한만 부여하세요. SSE-KMS로 암호화된 파일이며 앱에서 전체 버킷 목록이나 키 생성 권한을 요구하지 않습니다.',
    evidence: ['앱은 같은 계정의 billing/invoice.pdf를 GetObject로 요청합니다. 버킷에 명시적 거부가 없고 KMS 키 정책은 해당 IAM 권한 위임을 허용합니다.', '캔버스의 화살표는 앱의 객체 요청과 버킷의 데이터 키 사용 관계를 뜻합니다.'],
    topology: {
      nodes: { '결제 앱': 'aws-ec2', '청구 S3': 'aws-s3', '청구 KMS 키': 'aws-kms' },
      links: [['결제 앱', '청구 S3'], ['청구 S3', '청구 KMS 키']],
      directed: true,
    },
    settings: [
      choose('앱 역할의 S3 권한', ['s3:ListBucket · 버킷', 's3:GetObject · 지정 객체', 's3:* · 버킷 전체'], 1, '목록 조회가 아니라 지정된 객체 본문 읽기입니다.'),
      choose('앱 역할의 KMS 권한', ['kms:GenerateDataKey · 해당 키', 'kms:Decrypt · 모든 키', 'kms:Decrypt · 해당 키'], 2, '기존 데이터를 읽는 작업과 새 데이터를 암호화하는 작업을 구분하세요.'),
    ],
  },
  {
    title: '10분 안에 돌아와야 하는 리전',
    description: '다른 리전에 복구 환경을 준비합니다. 복구 시간은 10분 이하, 데이터 손실은 2분 이하이고 월 추가 비용은 800 이하여야 합니다.',
    evidence: ['훈련 측정값(복구 시간 / 데이터 손실 / 비용): 백업 복원 90분 / 30분 / 220, 파일럿 라이트 25분 / 1분 / 460, 웜 스탠바이 8분 / 1분 / 740, 액티브-액티브 1분 / 0분 / 1,400.'],
    settings: [
      choose('배치할 복구 전략', ['파일럿 라이트', '웜 스탠바이', '액티브-액티브', '백업 및 복원'], 1, '표의 세 가지 제약을 모두 만족하는 전략을 고르세요.'),
      choose('전환 전 확인할 완료 조건', ['DNS가 응답하면 완료', '복구 앱의 쓰기 테스트와 마지막 복제 시점 확인', '복구 인스턴스 실행 상태만 확인'], 1, '서비스의 실제 복구와 데이터 복제 상태를 모두 확인해야 합니다.'),
    ],
  },
  {
    title: '한 가맹점이 DynamoDB를 달군다',
    description: '한 가맹점의 이벤트 쓰기가 집중됩니다. 여러 파티션 키로 쓰기를 분산하면서 가맹점별 전체 시간순 조회를 유지하세요.',
    evidence: ['이벤트에는 storeId, timestamp, eventId가 있습니다. 같은 밀리초에도 여러 이벤트가 들어올 수 있으며 조회가 여러 Query를 병렬 실행하는 것은 허용됩니다.'],
    settings: [
      choose('파티션 키', ['storeId', 'storeId + 시간 버킷 + eventId에서 계산한 샤드 번호', 'timestamp의 날짜 부분'], 1, '같은 가맹점과 시간 버킷 안에서도 쓰기를 나눌 수 있어야 합니다.'),
      choose('정렬 키와 시간순 조회 방식', ['timestamp + eventId, 각 샤드 조회 결과를 병합', 'storeId, 샤드 하나만 조회', '임의 난수, 필터 없이 전체 테이블 스캔'], 0, '동일 시각의 이벤트도 보존하면서 각 샤드의 정렬을 활용하세요.'),
    ],
  },
  {
    title: '정상 주문까지 다시 도는 SQS 배치',
    description: '배치에서 주문 한 건이 실패할 때 다른 주문이 함께 재처리됩니다. 큐와 Lambda 연결을 복구하고 실패 항목만 반환하게 개선하세요.',
    evidence: ['표준 SQS 큐, 함수 타임아웃 20초, 최대 배치 대기 5초입니다.', '운영 기준은 가시성 제한을 함수 타임아웃의 6배에 최대 배치 대기를 더한 최소값으로 둡니다. 반복 실패는 별도 큐에서 조사합니다.'],
    topology: {
      nodes: { '주문 큐': 'aws-sqs', '주문 함수': 'aws-lambda', '실패 보관 큐': 'aws-dlq' },
      links: [['주문 큐', '주문 함수'], ['주문 큐', '실패 보관 큐']],
      directed: true,
    },
    settings: [
      number('최소 가시성 제한 (초)', 125, '함수 시간의 6배에 배치 대기를 더하세요.'),
      choose('이벤트 소스 매핑의 실패 응답', ['전체 배치를 오류로 반환', 'ReportBatchItemFailures', '재시도 비활성화'], 1, '실패한 메시지의 ID만 재처리 대상으로 반환할 수 있어야 합니다.'),
    ],
  },
  {
    title: '한 AZ 장애에도 살아 있는 NAT',
    description: '두 AZ의 프라이빗 앱이 외부 API를 호출합니다. 공개 IPv4를 앱에 할당하지 않고, AZ A가 중단되어도 AZ B의 인터넷 송신이 유지되게 하세요.',
    evidence: ['이 문제에서는 AZ별 공용 NAT 게이트웨이를 사용합니다. 두 AZ 모두 퍼블릭·프라이빗 서브넷이 있고 VPC에는 인터넷 게이트웨이가 연결되어 있습니다.'],
    settings: [
      choose('프라이빗 서브넷의 기본 라우트', ['A → NAT A, B → NAT B', 'A와 B → NAT A', 'A와 B → 인터넷 게이트웨이'], 0, '남은 AZ의 송신 경로가 장애 난 AZ를 지나지 않아야 합니다.'),
      choose('공용 NAT가 있는 서브넷의 기본 라우트', ['다른 AZ의 NAT', 'VPC 인터넷 게이트웨이', '각 앱 인스턴스'], 1, '공용 NAT가 외부로 나가는 다음 홉을 확인하세요.'),
    ],
  },
  {
    title: 'CloudFront 캐시를 쪼개는 추적 번호',
    description: '회원이 여러 영상 조각 파일을 봅니다. 이용 권한은 유지하고, 똑같은 영상이 캠페인 추적 값 때문에 캐시를 중복 점유하는 문제를 고치세요.',
    evidence: ['오리진은 lang 값에 따라 파일을 다르게 반환하지만 utm_source는 응답에 영향을 주지 않습니다. 영상은 동일 경로 아래 여러 파일로 나뉩니다.'],
    settings: [
      choose('캐시 키에 포함할 쿼리 값', ['전체 쿼리 값', 'utm_source만', 'lang만'], 2, '응답을 실제로 바꾸는 값만 캐시 키에 포함하세요.'),
      choose('여러 파일에 대한 회원 접근 제어', ['CloudFront 서명된 쿠키', '버킷 공개 읽기 허용', '캐시 TTL을 0으로 설정'], 0, '같은 경로의 여러 객체에 접근 권한을 부여하는 기능을 고르세요.'),
    ],
  },
  {
    title: '용량은 남는데 EBS가 밀린다',
    description: '트랜잭션 볼륨은 200GiB 중 절반만 사용합니다. gp3의 크기를 유지하고 피크 IOPS와 처리량에 각각 정확히 25%의 여유를 두세요.',
    evidence: ['관측 피크: 5,200 IOPS, 240MiB/s. EC2 인스턴스의 EBS 한도는 새 설정을 수용합니다.'],
    settings: [
      number('프로비저닝할 IOPS', 6500, '피크 IOPS에 25%를 더하세요.'),
      number('프로비저닝할 처리량 (MiB/s)', 300, '처리량도 IOPS와 별도로 25% 올리세요.'),
    ],
  },
  {
    title: '짧은 Lambda가 RDS 연결을 가득 채운다',
    description: 'API 호출이 몰릴 때 Lambda가 짧은 DB 연결을 너무 많이 엽니다. DB 인스턴스를 유지하고 연결 풀을 제공하는 관리형 구성으로 바꾸세요.',
    evidence: ['호출 경로는 API → 함수 → 관리형 연결 풀 → RDS입니다. 이 사례에서는 연결 풀에서 DB 인증에 Secrets Manager의 자격 증명을 사용합니다.'],
    settings: [
      choose('관리형 연결 풀 서비스', ['RDS 읽기 복제본', 'ElastiCache', 'RDS Proxy'], 2, 'SQL 연결을 재사용하는 계층을 고르세요.'),
      choose('Lambda의 DB 연결 대상', ['프록시 엔드포인트', '기존 RDS 엔드포인트', 'Secrets Manager 엔드포인트'], 0, '함수가 연결 풀을 우회하지 않도록 하세요.'),
      choose('프록시에 전달할 DB 자격 증명', ['함수 코드에 내장', '기존 Secrets Manager 비밀', 'API Gateway API 키'], 1, '문제에서 지정한 관리형 자격 증명 원본을 사용하세요.'),
    ],
  },
  {
    title: '관리자도 지우면 안 되는 감사 로그',
    description: '새 감사 로그 객체 버전을 365일 동안 보존해야 합니다. 보존 기간 안에는 계정의 어떤 사용자도 보존 기간을 줄이거나 객체 버전을 지울 수 없어야 합니다.',
    evidence: ['감사 범위는 S3의 객체 버전입니다. 무기한 법적 보존이 아니라 업로드 기준 365일의 기본 보존이 필요합니다.'],
    settings: [
      choose('버킷에 적용할 보존 구성', ['버전 관리 + Object Lock 거버넌스 모드', '버전 관리 + Object Lock 컴플라이언스 모드', '삭제를 늦추는 Lifecycle 만료 규칙'], 1, '특별한 우회 권한이 있어도 보존 기간을 줄일 수 없는 모드를 고르세요.'),
      number('기본 보존 기간 (일)', 365, '객체 버전별 기본 보존 요구 기간을 사용하세요.'),
    ],
  },
  {
    title: 'RDS에서 11시 42분만 되돌리기',
    description: '잘못된 배치가 DB를 수정하기 직전 상태를 복구합니다. 운영 인스턴스는 조사용으로 그대로 두고, 새 인스턴스 검증을 마친 뒤에만 연결을 전환하세요.',
    evidence: ['배치의 첫 잘못된 커밋: 11:42:00 UTC. 복원 가능 구간: 09:00:00–11:48:00 UTC.', '가장 최근의 정상 상태가 필요하며 복원 시각은 초 단위로 선택합니다.'],
    settings: [
      choose('요청할 복원 시각 (UTC)', ['11:42:00', '11:41:59', '11:48:00'], 1, '잘못된 첫 커밋을 포함하지 않는 가장 최근 시각을 선택하세요.'),
      choose('복원 후 앱 전환 방법', ['새 RDS에서 검증한 뒤 앱 연결 주소 전환', '기존 RDS를 먼저 삭제한 뒤 복원', '검증 없이 기존 엔드포인트 유지'], 0, '시점 복원이 만드는 인스턴스와 기존 운영 인스턴스를 구분하세요.'),
    ],
  },
];

export const advancedChallenges: OperationalChallenge[] = [
  ...networkChallenges.map((challenge) => ({ ...challenge, category: '네트워크 운영', aws: false })),
  ...awsChallenges.map((challenge) => ({ ...challenge, category: 'AWS', aws: true })),
].map((challenge, index) => ({ ...challenge, id: 49 + index }));

export function checkSettings(settings: Setting[], values: Record<string, string>) {
  for (const setting of settings) {
    const value = values[setting.label]?.trim();
    if (!value) return `${setting.label} 항목을 입력하세요.`;
    const matches = typeof setting.answer === 'number'
      ? /^\d+$/.test(value) && Number(value) === setting.answer
      : value === setting.answer;
    if (!matches) return setting.hint;
  }
  return null;
}
