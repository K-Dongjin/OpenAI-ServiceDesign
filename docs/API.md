# API 계약 문서

프론트엔드와 백엔드가 사용하는 MVP API 계약 문서입니다.  
Base URL은 `/api/v1`이며, 모든 요청과 응답은 JSON을 사용합니다.

## 기본 규칙

- 날짜 형식: `YYYY-MM-DD`
- 월 형식: `YYYY-MM`
- 시간 형식: `HH:mm`
- 금액 단위: 원 단위 정수

## 공통 에러 형식

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "입력값을 확인해 주세요.",
    "details": [
      {
        "field": "hourlyWage",
        "message": "시급은 0 이상이어야 합니다."
      }
    ]
  }
}
```

주요 상태 코드:

- `200 OK`
- `201 Created`
- `204 No Content`
- `400 Bad Request`
- `404 Not Found`
- `500 Internal Server Error`

## 데이터 모델

### Job

```json
{
  "id": "job_01HZX...",
  "workplace": "카페 오후 알바",
  "hourlyWage": 10320,
  "minimumWage": 10320,
  "startDate": "2026-05-19",
  "payDay": 25,
  "weeklyDays": 3,
  "dailyHours": 5,
  "contractStatus": "none",
  "weeklyIncluded": false,
  "createdAt": "2026-05-19T06:00:00.000Z",
  "updatedAt": "2026-05-19T06:00:00.000Z"
}
```

`contractStatus` 값:

- `none`
- `planned`
- `signed`

### WorkLog

```json
{
  "id": "log_01HZY...",
  "jobId": "job_01HZX...",
  "date": "2026-05-20",
  "clockIn": "18:00",
  "clockOut": "23:30",
  "breakMinutes": 30,
  "memo": "30분 연장",
  "createdAt": "2026-05-20T14:40:00.000Z",
  "updatedAt": "2026-05-20T14:40:00.000Z"
}
```

### PayrollResult

```json
{
  "jobId": "job_01HZX...",
  "month": "2026-05",
  "totalHours": 72,
  "basePay": 743040,
  "weeklyAllowance": 82560,
  "expectedPay": 825600,
  "actualPaid": 720000,
  "difference": -105600,
  "notes": []
}
```

### ChatMessage

```json
{
  "id": "msg_01HZZ...",
  "role": "assistant",
  "text": "답변 내용",
  "createdAt": "2026-05-19T07:00:00.000Z"
}
```

`role` 값:

- `user`
- `assistant`

## 상태 확인

### `GET /health`

Response:

```json
{
  "status": "ok",
  "service": "openai-service-design-be"
}
```

## 근무 조건 API

### `GET /api/v1/jobs`

Response:

```json
{
  "jobs": []
}
```

### `POST /api/v1/jobs`

Request:

```json
{
  "workplace": "카페 오후 알바",
  "hourlyWage": 10320,
  "minimumWage": 10320,
  "startDate": "2026-05-19",
  "payDay": 25,
  "weeklyDays": 3,
  "dailyHours": 5,
  "contractStatus": "none",
  "weeklyIncluded": false
}
```

### `GET /api/v1/jobs/{jobId}`

### `PATCH /api/v1/jobs/{jobId}`

### `DELETE /api/v1/jobs/{jobId}`

## 체크리스트 API

### `GET /api/v1/jobs/{jobId}/checks`

Response:

```json
{
  "jobId": "job_01HZX...",
  "checks": []
}
```

## 근무 기록 API

### `GET /api/v1/jobs/{jobId}/work-logs`

Query:

- `month`: optional, `YYYY-MM`

### `POST /api/v1/jobs/{jobId}/work-logs`

Request:

```json
{
  "date": "2026-05-20",
  "clockIn": "18:00",
  "clockOut": "23:30",
  "breakMinutes": 30,
  "memo": "30분 연장"
}
```

### `PATCH /api/v1/work-logs/{logId}`

### `DELETE /api/v1/work-logs/{logId}`

## 급여 계산 API

### `GET /api/v1/jobs/{jobId}/payroll`

Query:

- `month`: required, `YYYY-MM`
- `actualPaid`: optional

### `POST /api/v1/payroll/preview`

Request:

```json
{
  "job": {
    "hourlyWage": 10320,
    "weeklyIncluded": false
  },
  "logs": [
    {
      "date": "2026-05-20",
      "clockIn": "18:00",
      "clockOut": "23:30",
      "breakMinutes": 30
    }
  ],
  "month": "2026-05",
  "actualPaid": 720000
}
```

## AI 상담 API

### `POST /api/v1/chat/messages`

Request:

```json
{
  "jobId": "job_01HZX...",
  "message": "주휴수당은 어떤 조건에서 받을 수 있어?",
  "context": {
    "month": "2026-05"
  }
}
```

Response:

```json
{
  "userMessage": {
    "id": "msg_user",
    "role": "user",
    "text": "주휴수당은 어떤 조건에서 받을 수 있어?",
    "createdAt": "2026-05-19T07:00:00.000Z"
  },
  "assistantMessage": {
    "id": "msg_assistant",
    "role": "assistant",
    "text": "답변 내용",
    "createdAt": "2026-05-19T07:00:01.000Z"
  },
  "recommendedActions": [],
  "officialLinks": [],
  "provider": "gemini"
}
```

`provider`는 실제 응답을 만든 쪽을 반환합니다.

- `gemini`
- `relay`
- `rule`

Gemini 한도 초과가 발생하면 `provider`는 `gemini`로 유지되고, 응답 본문은 Gemini 한도 초과 안내 메시지가 됩니다.

### `GET /api/v1/chat/messages`

Query:

- `jobId`: optional
- `limit`: optional, default `50`

### `DELETE /api/v1/chat/messages`

Query:

- `jobId`: optional
- `jobId=null`이면 `job_id IS NULL`인 상담 기록 삭제
- 파라미터 생략 시 전체 상담 기록 삭제

Response:

```json
{
  "deletedCount": 3
}
```

## 참고 정보 API

### `GET /api/v1/references/minimum-wages`

Query:

- `year`: optional

### `GET /api/v1/references/consultation-links`

Response:

```json
{
  "items": [
    {
      "label": "고용노동부 고객상담센터",
      "phone": "1350",
      "url": "https://1350.moel.go.kr/"
    }
  ]
}
```

## 비고

- 프론트엔드는 백엔드 연결 실패 시 일부 기능에서 `localStorage` fallback을 유지합니다.
- AI 상담은 `BE/docs/근로기준법.pdf`를 우선 근거로 사용합니다.
- PDF 파싱 결과는 `BE/runtime/labor-law-cache.json`에 캐시됩니다.
