# NetOps

브라우저에서 네트워크 구성을 연습하는 실습형 문제집입니다.  
문제 목록에서 미션을 선택하고, 장비를 배치/연결한 뒤 IP·게이트웨이·DNS를 설정해 제출하면 채점 로그로 결과를 확인할 수 있습니다.

## Features

- 38개 네트워크·AWS 실습 미션 (기초, 라우팅, 트러블슈팅, 보안, 서비스, 실전)
- 고난도 시나리오 5개 (서브넷 분할, 단선 대비, DNS 이전 복구, IoT 격리, 경계 감사)
- AWS SAA 범위의 아키텍처 시나리오 3개 (멀티 AZ 웹 계층, 비공개 S3 연결, SQS 실패 메시지 처리)
- 문제 제시문/조건 기반 채점
- 장비 배치 및 케이블 연결 캔버스 (React Flow)
- 장비 설정 패널 (IP, 서브넷 마스크, 게이트웨이, DNS)
- 예산/연결/경로/주소 검사
- 로컬 저장(localStorage)으로 풀이 진행 상태 유지

## Devices

- PC / 노트북: 단말 장비
- 허브 / 스위치: 같은 네트워크 연결
- 라우터: 다른 네트워크 간 라우팅
- 방화벽: 네트워크 경계 경유
- 서버: 서비스 및 DNS 대상

## Run

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Stack

- React
- TypeScript
- Vite
- @xyflow/react
- lucide-react
