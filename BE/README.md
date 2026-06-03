# BE

Express 기반 백엔드 API입니다.  
현재는 SQLite를 기본 저장소로 사용하며, 근무 조건, 근무 기록, 급여 계산, AI 상담 API를 제공합니다.

## 실행

```powershell
cd BE
npm install
npm run dev
```

- 기본 주소: `http://127.0.0.1:4000`
- 상태 확인: `http://127.0.0.1:4000/health`

## 저장소

- 기본 DB 파일: `BE/data/app.sqlite`
- 환경 변수 `BE_DB_PATH`로 SQLite 경로 변경 가능

예시:

```powershell
$env:BE_DB_PATH="C:\temp\openai-service-design.sqlite"
npm run dev
```

## 검증

```powershell
cd BE
npm run check
npm run smoke
```

`smoke` 테스트는 임시 SQLite 파일을 사용합니다.

## AI 상담 provider

### Gemini

Gemini를 사용하려면 `BE/.env.example`을 참고해 `BE/.env`를 준비합니다.

```dotenv
CHAT_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash
GEMINI_MAX_OUTPUT_TOKENS=500
GEMINI_TEMPERATURE=0.3
```

또한 아래 PDF 파일이 있어야 근로기준법 기반 근거 응답이 동작합니다.

- `BE/docs/근로기준법.pdf`

Gemini 상담 흐름:

1. 질문과 관련된 근로기준법 조문을 PDF에서 우선 검색
2. 관련 조문이 있으면 그 내용을 우선 근거로 사용
3. 조문만으로 부족하면 Gemini가 일반 지식으로 보완
4. PDF 파싱 결과는 `BE/runtime/labor-law-cache.json`에 캐시

주의:

- Gemini가 `429` 한도 초과를 반환하면 rule fallback으로 바꾸지 않고, Gemini 한도 초과 안내 메시지를 반환합니다.
- API 키가 없으면 Gemini 응답은 사용할 수 없습니다.

### Relay

로컬 relay 모드도 사용할 수 있습니다.

```powershell
$env:CHAT_PROVIDER="relay"
npm run dev
```

- 요청 파일: `BE/runtime/codex-relay/requests/*.json`
- 응답 파일: `BE/runtime/codex-relay/responses/*.json`

이 모드는 정식 API 연동이 아니라 로컬 파일 기반 중계 방식입니다.

## 현재 구현 API

- `GET /health`
- `GET /api/v1/jobs`
- `POST /api/v1/jobs`
- `GET /api/v1/jobs/:jobId`
- `PATCH /api/v1/jobs/:jobId`
- `DELETE /api/v1/jobs/:jobId`
- `GET /api/v1/jobs/:jobId/checks`
- `GET /api/v1/jobs/:jobId/work-logs`
- `POST /api/v1/jobs/:jobId/work-logs`
- `PATCH /api/v1/work-logs/:logId`
- `DELETE /api/v1/work-logs/:logId`
- `GET /api/v1/jobs/:jobId/payroll`
- `POST /api/v1/payroll/preview`
- `GET /api/v1/chat/messages`
- `POST /api/v1/chat/messages`
- `DELETE /api/v1/chat/messages`
- `GET /api/v1/references/minimum-wages`
- `GET /api/v1/references/consultation-links`

## 참고 문서

- [../docs/API.md](../docs/API.md)
- [../README.md](../README.md)
