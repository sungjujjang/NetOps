# NetOps

브라우저에서 네트워크, AWS, DevOps 구성을 연습하는 실습형 문제집입니다.

미션에 따라 장비를 배치·연결하고, 운영 설정을 입력하거나 리눅스 파일과 로그를 조사합니다. 제출 후 채점 로그에서 결과를 확인할 수 있습니다.

## Features

- 94개 네트워크·AWS·DevOps 실습 미션
- 고난도 시나리오 5개 (서브넷 분할, 단선 대비, DNS 이전 복구, IoT 격리, 경계 감사)
- AWS SAA 범위의 아키텍처 시나리오 13개 (네트워크, 스토리지, 데이터베이스, 이벤트 처리, 보안)
- 타임어택 모드 (무작위 5문제, 최근·최고 기록 브라우저 저장)
- 고난도 운영 시나리오 20개 (네트워크 10개, AWS 10개), 현장 기록 기반 설정과 일부 캔버스 연결 채점
- DevOps 시나리오 10개 (CI/CD·GitOps 5개, 쿠버네티스 구축·운영 5개)
- 리눅스·DevOps 실습 16개 (파일 탐색, 명령 작성, 로그 표시, 작업 순서 정렬, 장애와 조치 연결, 설정 파일 편집, 리소스 배분, 파일 권한)
- 리눅스 파일은 가상 파일 시스템에서 열고, 명령 답안은 브라우저에서 채점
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

## Docker

```bash
docker build -t netops .
docker run --rm -p 8080:80 netops
```

브라우저에서 `http://localhost:8080`으로 접속합니다.

## Stack

- React
- TypeScript
- Vite
- @xyflow/react
- lucide-react
