# NetOps 구조

## 미션과 채점

| 파일 | 역할 |
| --- | --- |
| [src/main.tsx](../src/main.tsx) | 앱 진입점 |
| [src/App.tsx](../src/App.tsx) | 미션 목록, 장비 카탈로그, React Flow 캔버스, 문제 화면, 채점과 로그 |
| [src/awsChallenges.ts](../src/awsChallenges.ts) | AWS 서비스 타입과 배치 구역, 서비스 역할과 링크로 정의하는 미션 |
| [src/advancedChallenges.ts](../src/advancedChallenges.ts) | 운영 미션 제시문과 현장 기록, 입력 항목과 정답, 선택적 캔버스 토폴로지 |
| [src/devopsChallenges.ts](../src/devopsChallenges.ts) | DevOps 69~78번 미션과 CI/CD·쿠버네티스 운영 설정 |
| [src/practicalChallenges.ts](../src/practicalChallenges.ts) | 79~94번 리눅스·DevOps 실습 데이터 |
| [src/ExercisePanel.tsx](../src/ExercisePanel.tsx), [src/exercises.ts](../src/exercises.ts) | 8개 풀이 유형의 인터페이스와 브라우저 채점 로직 |
| [src/timeAttack.ts](../src/timeAttack.ts) | 중복 없는 5문제 선택, 진행 상태 복원, 최근·최고 기록 계산 |
| [src/styles.css](../src/styles.css) | 문제 목록, 풀이 화면과 반응형 스타일 |

`App.tsx`에서 각 문제 데이터를 `Mission`으로 조립한다. 문제를 열면 `setup()`으로 장비·노드·링크를 초기화한다. 운영 설정과 캔버스가 함께 있는 문제는 설정부터 검사한다. 파일 탐색이나 명령 작성 등을 요구하는 문제는 `checkExercise()`에서 답안을 검사한다. Linux 명령은 실습에서 지정한 형식과 비교하며 가상 파일은 미션 데이터에서 읽는다. 첫 오류 메시지를 로그에 표시하며, 모든 조건을 만족하면 미션 ID를 완료 목록에 저장한다.

## 화면과 브라우저 저장

- 루트 화면에서는 번호·제목·분류·실습 유형 검색, 해결 여부 필터와 페이지 이동을 사용한다. `#problem-<id>`는 개별 문제를 연다.
- `#time-attack`에서는 5문제를 순서대로 풀고, 마지막 정답 제출 시 최근·최고 시간을 반영한다.
- `localStorage`의 `netops-mission`은 마지막 일반 미션 ID, `netops-completed`는 해결한 미션 ID 목록, `netops-time-attack-records`는 타임어택 최근·최고 기록을 저장한다.
- `sessionStorage`의 `netops-time-attack-run`은 현재 타임어택의 문제 ID, 해결 수, 시작 시간을 저장한다. 새로고침 후 문제와 시간은 복원되고 캔버스 편집 내용과 입력값은 미션 초기 상태로 돌아간다.
