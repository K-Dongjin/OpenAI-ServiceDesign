# OpenAI Service Design

아르바이트 근로권리 확인을 돕는 AI 서비스 MVP 프로젝트입니다. 현재는 `FE`와 `BE`를 분리한 구조에서, 근무 조건 등록, 근무 기록 관리, 예상 급여 계산까지 기본 흐름을 사용할 수 있습니다.

## 프로젝트 구조

```text
FinalProject/
  FE/      React + Vite 프론트엔드
  BE/      Express 백엔드 API
  docs/    기획 및 API 문서
```

## 현재 구현 범위

현재 `main` 기준으로 동작하는 기능은 아래와 같습니다.

- 근무 조건 등록, 조회, 수정, 삭제
- 근무 조건 기반 체크리스트 표시
- 근무 기록 등록, 조회, 삭제
- 예상 급여 계산
  - 저장된 근무 기록이 있으면 BE payroll API 사용
  - 일부 조건에서는 FE 계산 결과로 fallback
- BE 연결 상태 확인 (`GET /health`)
- AI 상담 프로토타입 화면
  - 현재 FE 규칙 기반 응답

## 현재 저장 방식

백엔드는 아직 DB를 사용하지 않고 메모리 저장소로 동작합니다.

- `jobs`, `work-logs`는 BE 메모리에 저장됩니다.
- FE는 일부 상황에서 `localStorage` fallback을 사용합니다.
- BE 서버를 재시작하면 메모리 데이터는 사라집니다.

즉, 지금 단계는 서비스 흐름 검증용 MVP에 가깝고, 데이터 영속화는 다음 단계입니다.

## 실행 방법

### 1. 백엔드 실행

```powershell
cd BE
npm install
npm run dev
```

기본 주소:

```text
http://127.0.0.1:4000
```

헬스 체크:

```text
http://127.0.0.1:4000/health
```

### 2. 프론트엔드 실행

```powershell
cd FE
npm install
npm run dev
```

기본 주소:

```text
http://127.0.0.1:5173
```

프론트엔드는 기본적으로 `http://127.0.0.1:4000` 백엔드와 통신합니다. 다른 백엔드 주소를 쓰려면 `VITE_API_BASE_URL` 환경변수를 설정하면 됩니다.

예시:

```powershell
$env:VITE_API_BASE_URL="http://127.0.0.1:4001"
npm run dev
```

## 검증 명령

### FE

```powershell
cd FE
npm run build
```

### BE

```powershell
cd BE
npm run check
npm run smoke
```

## API 연동 상태

### FE에서 연동 완료

- `GET /health`
- `GET /api/v1/jobs`
- `POST /api/v1/jobs`
- `PATCH /api/v1/jobs/:jobId`
- `DELETE /api/v1/jobs/:jobId`
- `GET /api/v1/jobs/:jobId/work-logs`
- `POST /api/v1/jobs/:jobId/work-logs`
- `DELETE /api/v1/work-logs/:logId`
- `GET /api/v1/jobs/:jobId/payroll`
- `POST /api/v1/payroll/preview`

### BE에 구현되어 있지만 FE 연동은 아직 아님

- `GET /api/v1/jobs/:jobId/checks`
- `PATCH /api/v1/work-logs/:logId`
- `POST /api/v1/chat/messages`
- `GET /api/v1/chat/messages`
- `GET /api/v1/references/minimum-wages`
- `GET /api/v1/references/consultation-links`

## 문서

- 루트 API 문서: [docs/API.md](/C:/Users/kdj41/OneDrive/Tài liệu/FinalProject/docs/API.md)
- FE 프로토타입 메모: [docs/FE_PROTOTYPE.md](/C:/Users/kdj41/OneDrive/Tài liệu/FinalProject/docs/FE_PROTOTYPE.md)
- BE 실행/구현 범위: [BE/README.md](/C:/Users/kdj41/OneDrive/Tài liệu/FinalProject/BE/README.md)

## 진행 현황 요약

완료:

- FE / BE / docs 디렉토리 구조 정리
- FE React/Vite 전환
- BE Express 서버 스캐폴딩
- `jobs` API 연동
- `work-logs` API 연동
- `payroll` API 연동
- health check 연동

남음:

- chat API FE 연동
- references API 활용
- DB 도입
- OpenAI API 실제 연동
- 테스트/CI 보강
- 배포
