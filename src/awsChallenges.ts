export type AwsDeviceType =
  | 'aws-client' | 'aws-alb' | 'aws-ec2' | 'aws-route-table' | 'aws-s3-endpoint' | 'aws-nat'
  | 'aws-s3' | 'aws-orders' | 'aws-sqs' | 'aws-dlq' | 'aws-lambda' | 'aws-cloudfront'
  | 'aws-rds' | 'aws-rds-replica' | 'aws-sns' | 'aws-scheduler' | 'aws-step-functions'
  | 'aws-efs' | 'aws-efs-target' | 'aws-office' | 'aws-vpc' | 'aws-tgw' | 'aws-vpn'
  | 'aws-api-gateway' | 'aws-dynamodb' | 'aws-secrets' | 'aws-kms' | 'aws-lifecycle'
  | 'aws-glacier' | 'aws-waf';

export const awsPlacements = {
  'private-a': 'AZ A · 프라이빗',
  'private-b': 'AZ B · 프라이빗',
  'public-a': 'AZ A · 퍼블릭',
  'public-b': 'AZ B · 퍼블릭',
} as const;

export type AwsPlacement = keyof typeof awsPlacements;
export type AwsRole = { type: AwsDeviceType; placement?: AwsPlacement };
export type AwsLinks = [string, string][];

type Challenge = {
  id: number;
  title: string;
  level: '보통' | '어려움';
  description: string;
  goals: string[];
  evidence?: string[];
  roles: Record<string, AwsRole>;
  links: AwsLinks;
  alternatives: AwsDeviceType[];
};

export const awsChallenges: Challenge[] = [
  {
    id: 39, title: '개막 영상과 비공개 원본', level: '보통',
    description: '영화제 개막 영상이 여러 나라에 동시에 공개됩니다. 시청자 가까이에서 영상을 제공하면서 원본 S3 버킷은 비공개로 유지하세요.',
    goals: ['시청자는 엣지 캐시를 제공하는 배포 서비스로 접속하세요.', '배포 서비스가 비공개 S3 버킷을 오리진으로 사용하게 연결하세요.'],
    evidence: ['버킷 공개 접근 차단은 활성화되어 있고, 배포에는 Origin Access Control을 적용한다고 가정합니다.'],
    roles: { '시청자': { type: 'aws-client' }, 'CloudFront': { type: 'aws-cloudfront' }, 'S3 원본': { type: 'aws-s3' } },
    links: [['시청자', 'CloudFront'], ['CloudFront', 'S3 원본']],
    alternatives: ['aws-alb', 'aws-nat'],
  },
  {
    id: 40, title: '결산 보고서가 주문을 늦추는 날', level: '어려움',
    description: '월말 집계 쿼리가 주문 데이터베이스를 점유합니다. 결제 쓰기는 유지하고, 수 초 지연을 허용하는 보고서 읽기만 다른 인스턴스로 분리하세요.',
    goals: ['주문 API는 쓰기 가능한 RDS에 연결하세요.', '원본 DB의 비동기 읽기 복제본을 만들고 보고서 EC2를 복제본으로 연결하세요.'],
    evidence: ['원본 DB에서 복제본으로 향하는 화살표는 데이터 복제를 뜻합니다.'],
    roles: { '주문 API': { type: 'aws-orders' }, '원본 RDS': { type: 'aws-rds' }, '읽기 복제본': { type: 'aws-rds-replica' }, '보고서 EC2': { type: 'aws-ec2' } },
    links: [['주문 API', '원본 RDS'], ['원본 RDS', '읽기 복제본'], ['보고서 EC2', '읽기 복제본']],
    alternatives: ['aws-dynamodb', 'aws-dlq'],
  },
  {
    id: 41, title: '한 번의 주문, 두 팀의 일감', level: '보통',
    description: '배송팀은 남은 주문을 모아 처리하고, 알림팀은 결제 직후 함수를 실행합니다. 주문 API가 이벤트를 한 번만 발행해 두 팀에 전달되게 구성하세요.',
    goals: ['주문 API를 발행·구독 토픽에 연결하세요.', '배송용 SQS와 알림용 Lambda가 각각 같은 토픽을 구독하게 연결하세요.'],
    roles: { '주문 API': { type: 'aws-orders' }, 'SNS 토픽': { type: 'aws-sns' }, '배송용 SQS': { type: 'aws-sqs' }, '알림용 Lambda': { type: 'aws-lambda' } },
    links: [['주문 API', 'SNS 토픽'], ['SNS 토픽', '배송용 SQS'], ['SNS 토픽', '알림용 Lambda']],
    alternatives: ['aws-dlq', 'aws-dynamodb'],
  },
  {
    id: 42, title: '자정 정산의 두 단계', level: '어려움',
    description: '매일 자정에 정산 함수를 실행하고, 함수가 끝난 뒤 결과를 운영팀의 토픽으로 보내야 합니다. 개별 단계의 성공과 실패도 추적해야 합니다.',
    goals: ['정해진 시간에 실행되는 스케줄러를 상태 머신에 연결하세요.', '상태 머신에서 정산 Lambda와 알림 SNS를 각각 호출하게 연결하세요.'],
    evidence: ['두 화살표는 워크플로의 호출 대상을 나타냅니다. 상태 머신 내부에서 정산 후 알림 순서로 실행한다고 가정합니다.'],
    roles: { 'EventBridge Scheduler': { type: 'aws-scheduler' }, 'Step Functions': { type: 'aws-step-functions' }, '정산 Lambda': { type: 'aws-lambda' }, '알림 SNS': { type: 'aws-sns' } },
    links: [['EventBridge Scheduler', 'Step Functions'], ['Step Functions', '정산 Lambda'], ['Step Functions', '알림 SNS']],
    alternatives: ['aws-sqs', 'aws-alb'],
  },
  {
    id: 43, title: '두 편집실, 하나의 공유 폴더', level: '어려움',
    description: '영상 편집 서버 두 대가 같은 파일을 NFS로 쓰고 읽습니다. 한 AZ의 마운트 대상에 양쪽 서버가 의존하면 안 됩니다.',
    goals: ['AZ A와 AZ B의 프라이빗 서브넷에 EC2를 한 대씩 배치하세요.', '각 EC2가 자기 AZ의 마운트 대상에 연결하고, 두 마운트 대상은 같은 Regional EFS에 연결하세요.'],
    roles: {
      '공유 EFS': { type: 'aws-efs' },
      'AZ A EC2': { type: 'aws-ec2', placement: 'private-a' },
      'AZ B EC2': { type: 'aws-ec2', placement: 'private-b' },
      'AZ A 마운트 대상': { type: 'aws-efs-target', placement: 'private-a' },
      'AZ B 마운트 대상': { type: 'aws-efs-target', placement: 'private-b' },
    },
    links: [['AZ A EC2', 'AZ A 마운트 대상'], ['AZ B EC2', 'AZ B 마운트 대상'], ['AZ A 마운트 대상', '공유 EFS'], ['AZ B 마운트 대상', '공유 EFS']],
    alternatives: ['aws-s3', 'aws-s3-endpoint'],
  },
  {
    id: 44, title: '본사망을 잇는 새 지점', level: '어려움',
    description: '본사 전산실에서 AWS 운영 VPC로 암호화된 연결을 열어야 합니다. 이후 VPC를 계속 추가할 예정이라 모든 연결을 중앙 허브에 모읍니다.',
    goals: ['본사에서 Site-to-Site VPN으로 연결하세요.', 'VPN을 중앙 Transit Gateway에 연결하고, 허브에서 운영 VPC 연결을 구성하세요.'],
    evidence: ['화살표는 VPN 종단과 허브 연결 관계를 나타냅니다. 라우팅 테이블과 터널 설정은 이 실습의 범위 밖입니다.'],
    roles: { '본사망': { type: 'aws-office' }, 'Site-to-Site VPN': { type: 'aws-vpn' }, 'Transit Gateway': { type: 'aws-tgw' }, '운영 VPC': { type: 'aws-vpc' } },
    links: [['본사망', 'Site-to-Site VPN'], ['Site-to-Site VPN', 'Transit Gateway'], ['Transit Gateway', '운영 VPC']],
    alternatives: ['aws-nat', 'aws-s3-endpoint'],
  },
  {
    id: 45, title: '공연장 퇴장 직전의 투표', level: '보통',
    description: '공연이 끝나는 30초 동안 투표가 집중됩니다. 상시 서버를 운영하지 않고 HTTP 요청을 받아 행사 ID와 좌석 ID로 결과를 저장하세요.',
    goals: ['관객의 HTTP 요청을 관리형 API 서비스로 받으세요.', 'API가 Lambda를 호출하고, 함수는 키 기반의 관리형 NoSQL 데이터베이스에 투표를 저장하게 연결하세요.'],
    roles: { '관객': { type: 'aws-client' }, 'API Gateway': { type: 'aws-api-gateway' }, '투표 Lambda': { type: 'aws-lambda' }, 'DynamoDB': { type: 'aws-dynamodb' } },
    links: [['관객', 'API Gateway'], ['API Gateway', '투표 Lambda'], ['투표 Lambda', 'DynamoDB']],
    alternatives: ['aws-ec2', 'aws-rds'],
  },
  {
    id: 46, title: '배포 이미지에서 DB 비밀번호 빼기', level: '어려움',
    description: '운영팀은 DB 비밀번호를 배포 이미지에서 분리하고 주기적으로 교체하려고 합니다. 앱은 실행 중 비밀을 조회하고, 비밀 암호화에는 팀이 관리하는 키를 써야 합니다.',
    goals: ['앱 EC2에서 RDS와 비밀 저장 서비스에 각각 연결하세요.', '비밀 저장 서비스에서 고객 관리형 KMS 키로 암호화 관계를 연결하세요.'],
    evidence: ['EC2 역할에는 비밀 조회 권한이 있고, DB 자격 증명 회전은 운영팀이 구성한다고 가정합니다.'],
    roles: { '앱 EC2': { type: 'aws-ec2' }, 'RDS': { type: 'aws-rds' }, 'Secrets Manager': { type: 'aws-secrets' }, 'KMS 키': { type: 'aws-kms' } },
    links: [['앱 EC2', 'RDS'], ['앱 EC2', 'Secrets Manager'], ['Secrets Manager', 'KMS 키']],
    alternatives: ['aws-s3', 'aws-nat'],
  },
  {
    id: 47, title: '앨범 7년 치 보관 비용 낮추기', level: '보통',
    description: '행사 원본 영상은 최근 한 달 동안 자주 열지만, 이후에는 감사가 있을 때만 봅니다. 기존 S3 버킷에서 수동 복사 없이 장기 보관 계층으로 전환하세요.',
    goals: ['S3 버킷에 객체 수명 주기 규칙을 연결하세요.', '규칙의 전환 대상으로 S3 Glacier Deep Archive를 선택하세요.'],
    evidence: ['대상은 업로드 후 30일이 지난 영상입니다. 복원 요청 후 기다릴 수 있고, 여기서는 정책 관계만 채점합니다.'],
    roles: { '영상 S3': { type: 'aws-s3' }, 'S3 Lifecycle': { type: 'aws-lifecycle' }, 'S3 Glacier Deep Archive': { type: 'aws-glacier' } },
    links: [['영상 S3', 'S3 Lifecycle'], ['S3 Lifecycle', 'S3 Glacier Deep Archive']],
    alternatives: ['aws-efs', 'aws-cloudfront'],
  },
  {
    id: 48, title: '공개 신청서 앞의 요청 필터', level: '어려움',
    description: '장학금 신청서가 공개되는 날 비정상 HTTP 요청이 급증할 수 있습니다. 엣지에서 승인된 웹 요청만 오리진으로 이어지게 구성하세요.',
    goals: ['신청자를 CloudFront에 연결하고 CloudFront는 기존 ALB를 오리진으로 사용하세요.', 'HTTP 요청 검사 규칙을 적용할 AWS WAF 웹 ACL을 CloudFront에 연결하세요.'],
    evidence: ['WAF에서 CloudFront로 향하는 화살표는 웹 ACL 연결을 나타냅니다. 신청자의 요청 흐름은 신청자에서 CloudFront 방향입니다.'],
    roles: { '신청자': { type: 'aws-client' }, 'CloudFront': { type: 'aws-cloudfront' }, '신청서 ALB': { type: 'aws-alb' }, 'WAF 웹 ACL': { type: 'aws-waf' } },
    links: [['신청자', 'CloudFront'], ['CloudFront', '신청서 ALB'], ['WAF 웹 ACL', 'CloudFront']],
    alternatives: ['aws-nat', 'aws-vpn'],
  },
];
