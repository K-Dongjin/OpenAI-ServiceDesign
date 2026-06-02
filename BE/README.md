# BE

아르바이트 근로권리 확인 서비스의 Express 백엔드입니다. 현재는 SQLite 기반 저장소로 동작합니다.

## 실행

```powershell
cd BE
npm install
npm run dev
```

- 기본 주소: `http://127.0.0.1:4000`
- 헬스 체크: `http://127.0.0.1:4000/health`

## 저장소

- 기본 DB 파일: `BE/data/app.sqlite`
- 환경변수 `BE_DB_PATH`로 DB 파일 경로 변경 가능
- `CHAT_PROVIDER=relay`로 로컬 relay 모드 사용 가능
- relay 기본 폴더: `BE/runtime/codex-relay`

예시:

```powershell
$env:BE_DB_PATH="C:\temp\openai-service-design.sqlite"
npm run dev
```

relay 예시:

```powershell
$env:CHAT_PROVIDER="relay"
npm run dev
```

relay 모드에서는:

- 질문이 `BE/runtime/codex-relay/requests/*.json`에 저장됩니다.
- 응답은 같은 `requestId` 파일명으로 `responses/*.json`에 넣으면 됩니다.

응답 파일 예시:

```json
{
  "text": "근로계약서는 근무 시작 전에 작성하는 편이 안전합니다.",
  "recommendedActions": ["근로계약서 작성 요청", "시급과 주휴수당 포함 여부 확인"],
  "officialLinks": [
    {
      "label": "고용노동부 고객상담센터",
      "url": "https://1350.moel.go.kr/"
    }
  ]
}
```

## 검증

```powershell
cd BE
npm run check
npm run smoke
```

`smoke` 테스트는 임시 SQLite 파일을 사용합니다.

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
- `POST /api/v1/chat/messages`
- `GET /api/v1/chat/messages`
- `GET /api/v1/references/minimum-wages`
- `GET /api/v1/references/consultation-links`

## 참고 문서

- [docs/API.md](/C:/Users/kdj41/OneDrive/Tài liệu/FinalProject/docs/API.md)
- [README.md](/C:/Users/kdj41/OneDrive/Tài liệu/FinalProject/README.md)

## Gemini provider

Backend chat can also run with a Gemini-backed provider.

Create `BE/.env` from `BE/.env.example`, then replace `GEMINI_API_KEY` with your key.

```dotenv
CHAT_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash
GEMINI_MAX_OUTPUT_TOKENS=500
GEMINI_TEMPERATURE=0.3
```

Then start the backend:

```powershell
npm run dev
```

If the Gemini API key is missing or the request fails, the route falls back to the existing rule-based chat response.
