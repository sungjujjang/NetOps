# NetOps 작업 지침

NetOps는 브라우저에서 네트워크 구성, AWS 아키텍처와 DevOps 운영을 연습하는 한국어 실습 앱이다. React, TypeScript, Vite, React Flow를 사용하며 미션 채점은 브라우저에서 이루어진다.

- 실행 방법은 [README.md](README.md), 코드 구조와 상태 저장은 [docs/architecture.md](docs/architecture.md), 작업 우선순위는 [docs/plan.md](docs/plan.md)를 참고한다.
- 기존 네트워크 미션과 미션 조립·제출 흐름은 `src/App.tsx`에서 확인한다. AWS 배치 미션은 `src/awsChallenges.ts`, 네트워크·AWS 운영 미션은 `src/advancedChallenges.ts`, DevOps 미션은 `src/devopsChallenges.ts`, 타임어택 상태와 기록은 `src/timeAttack.ts`에서 관리한다.
- 미션 ID는 문제 URL, 완료 기록, 진행 중인 타임어택에서 공통으로 사용한다. 새 미션에는 사용하지 않은 ID를 부여하고 기존 미션의 ID를 유지한다. 49~68번은 배열 위치로 ID를 계산하므로 삽입이나 재정렬 시 기존 ID가 바뀌지 않도록 한다.
- 미션을 변경할 때 제시문, 현장 기록, 목표, 초기 상태와 채점 조건을 함께 확인한다. 네트워크 케이블은 양방향으로, AWS 아키텍처 링크는 제시된 흐름의 방향대로 검증한다. 운영 설정과 캔버스를 모두 요구하는 미션은 두 조건을 모두 만족해야 통과한다.
- 리눅스·DevOps 실습은 `src/practicalChallenges.ts`에서 정의하고 `src/exercises.ts`에서 채점한다. 파일 탐색에는 미션의 가상 파일을 사용하고 명령 답안은 브라우저에서 명령 문자열로 검사한다.
- 저장 구조를 변경할 때는 이전 브라우저 저장값을 읽을 수 있게 한다. 문구는 기존 화면에 맞춰 한국어로 작성하고 AWS 서비스명은 제품명을 사용한다.
- 변경 후 `npm run build`로 타입 검사와 빌드를 확인한다. 동작을 변경했다면 `npm run dev`로 해당 풀이 경로를 열고 정답·오답 제출을 확인한다. 화면을 변경했다면 좁은 화면에서 관련 조작도 확인한다.
