# OpenAI Service Design

아르바이트 근로권리 확인을 돕는 AI 서비스 MVP 프로젝트입니다. 현재는 `FE`와 `BE`를 분리한 구조에서 근무 조건, 근무 기록, 급여 계산, 상담 프로토타입까지 기본 흐름을 사용할 수 있습니다.

## 프로젝트 구조

```text
FinalProject/
  FE/      React + Vite 프론트엔드
  BE/      Express 백엔드 API
  docs/    기획 및 API 문서
```

## 현재 구현 범위

- 근무 조건 등록, 조회, 수정, 삭제
- 근무 조건 체크리스트 표시
- 근무 기록 등록, 조회, 수정, 삭제
- 예상 급여 계산
- AI 상담 화면과 BE chat API 연동
- 최저임금/공식 상담 링크 references API 연동
- BE 연결 상태 확인 (`GET /health`)

## 저장 방식

백엔드는 이제 SQLite 기반으로 동작합니다.

- 기본 DB 파일: `BE/data/app.sqlite`
- 환경변수 `BE_DB_PATH`로 다른 경로 지정 가능
- FE는 일부 오프라인 상황에서만 `localStorage` fallback을 사용합니다

## 실행 방법

### 백엔드

```powershell
cd BE
npm install
npm run dev
```

- 기본 주소: `http://127.0.0.1:4000`
- 헬스 체크: `http://127.0.0.1:4000/health`

### 프론트엔드

```powershell
cd FE
npm install
npm run dev
```

- 기본 주소: `http://127.0.0.1:5173`
- 기본 API 대상: `http://127.0.0.1:4000`

다른 API 주소를 쓸 때:

```powershell
$env:VITE_API_BASE_URL="http://127.0.0.1:4001"
npm run dev
```

## 검증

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

### FE 연동 완료

- `GET /health`
- `GET /api/v1/jobs`
- `POST /api/v1/jobs`
- `PATCH /api/v1/jobs/:jobId`
- `DELETE /api/v1/jobs/:jobId`
- `GET /api/v1/jobs/:jobId/work-logs`
- `POST /api/v1/jobs/:jobId/work-logs`
- `PATCH /api/v1/work-logs/:logId`
- `DELETE /api/v1/work-logs/:logId`
- `GET /api/v1/jobs/:jobId/payroll`
- `POST /api/v1/payroll/preview`
- `GET /api/v1/chat/messages`
- `POST /api/v1/chat/messages`
- `GET /api/v1/references/minimum-wages`
- `GET /api/v1/references/consultation-links`

### 아직 FE에서 직접 쓰지 않는 API

- `GET /api/v1/jobs/:jobId/checks`

## 문서

- [docs/API.md](/C:/Users/kdj41/OneDrive/Tài liệu/FinalProject/docs/API.md)
- [docs/FE_PROTOTYPE.md](/C:/Users/kdj41/OneDrive/Tài liệu/FinalProject/docs/FE_PROTOTYPE.md)
- [BE/README.md](/C:/Users/kdj41/OneDrive/Tài liệu/FinalProject/BE/README.md)

## 다음 단계

- OpenAI API 실제 연동
- GitHub Actions CI
- FE/BE 배포

## 선택적 데모 모드

백엔드는 `CHAT_PROVIDER=relay` 설정으로 로컬 relay 모드를 사용할 수 있습니다.

- 질문 파일 생성: `BE/runtime/codex-relay/requests/*.json`
- 응답 파일 입력: `BE/runtime/codex-relay/responses/*.json`

이 모드는 정식 API 연동이 아니라 데모용 수동/반자동 중계 방식입니다.

## Gemini chat provider

Backend chat can also run with a Gemini-backed provider.

Create `BE/.env` from `BE/.env.example`, then replace `GEMINI_API_KEY` with your key.

```dotenv
CHAT_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash
GEMINI_MAX_OUTPUT_TOKENS=500
GEMINI_TEMPERATURE=0.3
```

If the Gemini API key is missing or the request fails, chat falls back to the existing rule-based response path.
