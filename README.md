# OpenAI Service Design

알바 근로조건 점검, 근무기록 관리, 급여 계산, AI 상담을 하나의 흐름으로 묶은 MVP 프로젝트입니다.  
프론트엔드는 `FE`, 백엔드는 `BE`로 분리되어 있으며, 현재는 SQLite 기반 백엔드와 React/Vite 프론트엔드가 연결된 상태입니다.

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
- 월별 예상 급여 계산
- AI 상담 화면과 백엔드 chat API 연동
- 최저임금 및 공식 상담 링크 조회
- 초기화 버튼으로 입력값, 근무기록, 상담기록 초기화
- 백엔드 health check

## 저장 방식

- 백엔드 기본 DB: `BE/data/app.sqlite`
- 환경 변수 `BE_DB_PATH`로 SQLite 경로 변경 가능
- 백엔드 연결 실패 시 프론트엔드는 `localStorage` 기반 fallback 동작 유지

## 실행 방법

### 1. 백엔드 실행

```powershell
cd BE
npm install
npm run dev
```

- 기본 주소: `http://127.0.0.1:4000`
- 상태 확인: `http://127.0.0.1:4000/health`

### 2. 프론트엔드 실행

```powershell
cd FE
npm install
npm run dev
```

- 기본 주소: `http://127.0.0.1:5173`
- 기본 API 대상: `http://127.0.0.1:4000`

다른 백엔드 주소를 쓰려면:

```powershell
$env:VITE_API_BASE_URL="http://127.0.0.1:4001"
npm run dev
```

## 검증 방법

### 백엔드

```powershell
cd BE
npm run check
npm run smoke
```

### 프론트엔드

```powershell
cd FE
npm run build
```

## AI 상담 동작

현재 AI 상담은 `CHAT_PROVIDER` 값에 따라 동작합니다.

### Gemini provider

백엔드에서 Gemini를 사용하려면 `BE/.env.example`을 참고해 `BE/.env`를 준비합니다.

```dotenv
CHAT_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash
GEMINI_MAX_OUTPUT_TOKENS=500
GEMINI_TEMPERATURE=0.3
```

추가로 아래 PDF 파일이 있어야 근로기준법 기반 근거 응답이 동작합니다.

- `BE/docs/근로기준법.pdf`

Gemini 상담 흐름은 다음과 같습니다.

1. 질문과 관련된 근로기준법 조문을 PDF에서 우선 검색
2. 관련 조문이 있으면 그 내용을 우선 근거로 사용
3. 조문만으로 부족하면 Gemini가 일반 지식으로 보완
4. PDF 파싱 결과는 `BE/runtime/labor-law-cache.json`에 캐시되어 이후 요청 속도를 줄임

Gemini 한도 초과(`429`)가 발생하면 rule fallback으로 바꾸지 않고, 사용자에게 Gemini 한도 초과 안내 메시지를 반환합니다.

### Relay provider

로컬 relay 모드도 사용할 수 있습니다.

```powershell
$env:CHAT_PROVIDER="relay"
npm run dev
```

- 요청 파일: `BE/runtime/codex-relay/requests/*.json`
- 응답 파일: `BE/runtime/codex-relay/responses/*.json`

이 모드는 정식 API 연동이 아니라 로컬 파일 기반 중계 방식입니다.

## 현재 API 범위

### 기본

- `GET /health`

### 근무 조건

- `GET /api/v1/jobs`
- `POST /api/v1/jobs`
- `GET /api/v1/jobs/:jobId`
- `PATCH /api/v1/jobs/:jobId`
- `DELETE /api/v1/jobs/:jobId`
- `GET /api/v1/jobs/:jobId/checks`

### 근무 기록

- `GET /api/v1/jobs/:jobId/work-logs`
- `POST /api/v1/jobs/:jobId/work-logs`
- `PATCH /api/v1/work-logs/:logId`
- `DELETE /api/v1/work-logs/:logId`

### 급여 계산

- `GET /api/v1/jobs/:jobId/payroll`
- `POST /api/v1/payroll/preview`

### AI 상담

- `GET /api/v1/chat/messages`
- `POST /api/v1/chat/messages`
- `DELETE /api/v1/chat/messages`

### 참고 정보

- `GET /api/v1/references/minimum-wages`
- `GET /api/v1/references/consultation-links`

## 현재 서비스 흐름

사용자 기준 주요 흐름은 아래까지 구현되어 있습니다.

1. 근무 조건 입력
2. 근무 기록 입력
3. 예상 급여 계산
4. AI 상담
5. 초기화 버튼으로 전체 입력과 상담 기록 정리

즉, 기획 단계가 아니라 MVP 흐름이 실제로 끝까지 연결된 상태입니다.

## 문서

- [docs/API.md](docs/API.md)
- [docs/FE_PROTOTYPE.md](docs/FE_PROTOTYPE.md)
- [BE/README.md](BE/README.md)

## 남은 고도화 영역

- 상담 정확도 및 근거 표시 개선
- 법령/공식 자료 확장
- CI/CD 및 배포 구성
- 운영 환경 모니터링
