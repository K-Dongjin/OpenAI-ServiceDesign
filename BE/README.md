# BE

아르바이트 근로권리 확인 서비스의 Express 백엔드입니다. 현재는 DB 없이 메모리 저장소 기반으로 동작하는 MVP 서버입니다.

## 실행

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

## 검증

```powershell
cd BE
npm run check
npm run smoke
```

## 현재 구현 범위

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

## 저장 방식

- `jobs`, `work-logs`, `chat messages`는 메모리 저장소에 저장됩니다.
- 서버를 재시작하면 데이터는 초기화됩니다.
- 아직 SQLite, PostgreSQL 같은 영속 저장소는 연결되지 않았습니다.

## 현재 FE 연동 상태

현재 프론트엔드와 연결된 API:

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

아직 FE에 완전히 연결되지 않은 API:

- `GET /api/v1/jobs/:jobId/checks`
- `PATCH /api/v1/work-logs/:logId`
- `POST /api/v1/chat/messages`
- `GET /api/v1/chat/messages`
- `GET /api/v1/references/minimum-wages`
- `GET /api/v1/references/consultation-links`

## 참고 문서

- API 계약: [docs/API.md](/C:/Users/kdj41/OneDrive/Tài liệu/FinalProject/docs/API.md)
- 프로젝트 개요: [README.md](/C:/Users/kdj41/OneDrive/Tài liệu/FinalProject/README.md)
