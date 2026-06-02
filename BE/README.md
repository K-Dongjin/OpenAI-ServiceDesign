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
