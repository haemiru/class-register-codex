# 강의 신청 및 카드결제 - Design Document

> Version: 1.0.0 | Date: 2026-06-20 | Status: Complete  
> Feature: `class-registration-payment`  
> Related Plan: `docs/01-plan/features/class-registration-payment.plan.md`

---

## 1. 설계 목표

관리자 강의 운영, 참여자 신청, 카드결제를 하나의 웹 애플리케이션으로 제공한다. 구현의 최우선 기준은 다음 세 가지다.

1. 동시 신청에서도 강의 정원을 초과하지 않는다.
2. 결제 요청·콜백이 중복되어도 신청과 좌석이 한 번만 확정된다.
3. 브라우저가 보낸 금액이나 결제 성공 표시를 신뢰하지 않고 서버가 검증한다.

## 2. 기술 결정

| 영역 | 선택 | 근거 |
|---|---|---|
| 애플리케이션 | Next.js App Router + TypeScript | 관리자·참여자 UI와 서버 API를 한 저장소에서 운영 |
| UI | Tailwind CSS + 접근 가능한 Headless UI 구성요소 | 반응형 UI와 일관된 상태 표현 |
| 서버 검증 | Zod | 폼, API 요청, 환경변수 스키마 통일 |
| 데이터베이스 | PostgreSQL | 트랜잭션, 조건부 갱신, 제약조건 지원 |
| ORM | Prisma | 타입 안전한 모델과 마이그레이션 |
| 관리자 인증 | Auth.js 세션 + 관리자 계정 | 서버 라우트와 페이지의 일관된 권한 검사 |
| 결제 | `PaymentGateway` 어댑터, 최초 구현은 Toss Payments 테스트 환경 | 결제사 종속 코드를 격리하고 운영사 변경 가능 |
| 테스트 | Vitest + Playwright | 도메인/통합 테스트와 실제 사용자 흐름 검증 |
| 배포 | Node.js 호환 호스팅 + 관리형 PostgreSQL | 트랜잭션과 서버 전용 결제 키 사용 가능 |

결제사 SDK/API의 실제 필드와 웹훅 검증 방식은 구현 시 선택한 결제사의 최신 공식 문서를 기준으로 확정한다. 카드번호와 유효기간은 애플리케이션 서버에서 받거나 저장하지 않는다.

## 3. 시스템 구조

```text
[참여자 브라우저] ─┐
                   ├─ HTTPS ─ [Next.js UI / Route Handlers]
[관리자 브라우저] ─┘                    │
                       ┌────────────────┼─────────────────┐
                       │                │                 │
                  [Auth.js]       [Domain Services]  [PaymentGateway]
                                         │                 │
                                    [Prisma/Postgres]  [결제대행사]
                                         │                 │
                                    [만료 정리 작업]  [Webhook/조회]
```

### 3.1 계층 책임

- UI: 입력, 로딩, 오류, 상태 표시만 담당하며 금액·정원 판단은 하지 않는다.
- Route Handler: 인증, 요청 검증, 멱등 키 확인, 서비스 호출, HTTP 응답 변환을 담당한다.
- Domain Service: 강의 상태, 좌석 확보, 결제 확정, 만료 및 상태 전이를 담당한다.
- Repository/Prisma: 트랜잭션, 원자적 카운터 갱신, 데이터 영속화를 담당한다.
- PaymentGateway: 결제 준비·승인·조회·취소를 공급자 독립 인터페이스로 제공한다.

### 3.2 권장 디렉터리

```text
src/
  app/
    (public)/
      page.tsx
      lectures/[lectureId]/page.tsx
      checkout/[registrationId]/page.tsx
      registrations/[registrationId]/page.tsx
    admin/
      login/page.tsx
      lectures/page.tsx
      lectures/new/page.tsx
      lectures/[lectureId]/page.tsx
      lectures/[lectureId]/edit/page.tsx
    api/
      lectures/...
      registrations/...
      payments/confirm/route.ts
      payments/webhooks/[provider]/route.ts
      admin/...
      jobs/expire-holds/route.ts
  components/
    lecture/
    registration/
    admin/
    ui/
  server/
    auth/
    db/
    lecture/
    registration/
    payment/
      payment-gateway.ts
      toss-payment-gateway.ts
  lib/
    validation/
    errors/
    money/
prisma/
  schema.prisma
  migrations/
tests/
  unit/
  integration/
  e2e/
```

## 4. 도메인 용어와 상태

| 용어 | 정의 |
|---|---|
| 정원(capacity) | 강의가 받을 수 있는 최대 확정 인원 |
| 점유 좌석(occupiedCount) | 유효한 결제 대기 신청과 확정 신청의 합 |
| 확정 인원(confirmedCount) | 결제 검증이 끝난 확정 신청 수 |
| 잔여 좌석 | `capacity - occupiedCount` |
| 좌석 확보 | 결제하는 동안 한 좌석을 제한 시간 동안 점유하는 상태 |
| 주문번호(orderId) | 결제사와 내부 결제를 연결하는 외부 노출 가능 불투명 식별자 |
| 멱등 키 | 동일 요청의 중복 처리를 방지하는 고유 값 |

### 4.1 Lecture 상태

```text
DRAFT ──publish──> PUBLISHED ──close──> CLOSED
  ▲                    │                   │
  └────unpublish───────┘                   │
                 cancel ───────────────> CANCELLED
```

- `DRAFT`: 관리자만 조회, 수정 가능
- `PUBLISHED`: 참여자 조회와 신청 가능
- `CLOSED`: 신규 신청 불가, 기존 내역 유지
- `CANCELLED`: 강의 취소 상태, 신규 신청 불가

### 4.2 Registration 상태

```text
PENDING_PAYMENT ──verified payment──> CONFIRMED
       ├────────payment failure─────> PAYMENT_FAILED
       ├────────hold timeout────────> EXPIRED
       └────────manual cancel───────> CANCELLED

늦은 승인·금액 불일치·상태 충돌 ─────> REVIEW_REQUIRED
```

최종 상태는 `CONFIRMED`, `PAYMENT_FAILED`, `EXPIRED`, `CANCELLED`, `REVIEW_REQUIRED`다. 최종 상태에서 동일 이벤트가 다시 오면 기존 결과를 반환하며 상태를 중복 변경하지 않는다.

### 4.3 Payment 상태

```text
INITIATED ──provider approved──> APPROVED
    ├────────failed────────────> FAILED
    └────────cancelled─────────> CANCELLED

APPROVED ──refund──────────────> REFUNDED
상태 불일치 ───────────────────> REVIEW_REQUIRED
```

## 5. 데이터 모델

모든 ID는 UUID/CUID 계열의 추측하기 어려운 값을 사용한다. 시간은 DB에 UTC `timestamptz`로 저장하고 화면에서는 `Asia/Seoul`로 표시한다. 금액은 KRW 정수(`integer`)로 저장한다.

### 5.1 AdminUser

| 필드 | 타입 | 제약 |
|---|---|---|
| id | string | PK |
| email | string | unique, normalized |
| passwordHash | string | nullable if external auth |
| name | string | required |
| role | enum | `ADMIN` |
| createdAt, updatedAt | datetime | required |

### 5.2 Lecture

| 필드 | 타입 | 제약 |
|---|---|---|
| id | string | PK |
| topic | string | 2~120자 |
| description | text | 최대 5,000자 |
| startsAt, endsAt | datetime | `endsAt > startsAt` |
| venue | string | 1~200자 |
| capacity | integer | `capacity >= 1` |
| occupiedCount | integer | `0 <= occupiedCount <= capacity` |
| confirmedCount | integer | `0 <= confirmedCount <= occupiedCount` |
| feeAmount | integer | `feeAmount >= 0`, KRW |
| registrationClosesAt | datetime | nullable, 기본값 `startsAt` |
| status | enum | DRAFT/PUBLISHED/CLOSED/CANCELLED |
| version | integer | 낙관적 잠금용 |
| createdBy | string | FK AdminUser |
| createdAt, updatedAt | datetime | required |

`capacity`를 이미 점유된 좌석보다 작게 수정할 수 없다. 공개 후 참가비 변경은 기존 신청과 불일치를 막기 위해 금지하며, 필요한 경우 새 강의를 생성한다.

### 5.3 Registration

| 필드 | 타입 | 제약 |
|---|---|---|
| id | string | PK |
| lectureId | string | FK Lecture, index |
| orderId | string | unique, 외부 결제 연결 키 |
| status | enum | registration 상태 |
| participantName | string | 1~80자 |
| participantEmail | string | normalized |
| participantPhone | string | normalized |
| agreedTermsAt | datetime | required |
| agreedPrivacyAt | datetime | required |
| priceSnapshot | integer | 생성 시 서버 참가비 복사 |
| holdExpiresAt | datetime | pending 상태에서 required, index |
| lookupTokenHash | string | 비회원 결과 조회 토큰의 해시 |
| confirmedAt | datetime | nullable |
| cancelledAt | datetime | nullable |
| createdAt, updatedAt | datetime | required |

참여자 이메일·전화번호는 관리자 외 응답에서 마스킹한다. 비회원 조회 토큰 원문은 최초 한 번만 반환하고 DB에는 해시만 저장한다.

### 5.4 Payment

| 필드 | 타입 | 제약 |
|---|---|---|
| id | string | PK |
| registrationId | string | FK Registration, unique |
| provider | enum | TOSS 등 |
| providerPaymentKey | string | nullable, unique |
| orderId | string | unique, Registration과 동일 |
| amount | integer | 서버 가격 스냅샷 |
| status | enum | payment 상태 |
| method | string | 카드 등 비민감 요약 정보만 |
| approvedAt | datetime | nullable |
| failureCode | string | nullable |
| failureMessage | string | nullable, 정제된 메시지 |
| providerPayload | json | 허용 목록만 저장, 민감정보 제외 |
| createdAt, updatedAt | datetime | required |

### 5.5 PaymentEvent

| 필드 | 타입 | 제약 |
|---|---|---|
| id | string | PK |
| paymentId | string | FK Payment |
| providerEventId | string | provider와 복합 unique |
| type | string | 이벤트 유형 |
| payloadHash | string | 감사/중복 검사용 |
| processedAt | datetime | nullable |
| result | enum | PROCESSED/IGNORED/FAILED |
| createdAt | datetime | required |

### 5.6 핵심 DB 제약과 인덱스

- `Lecture(status, startsAt)`: 공개 강의 목록
- `Registration(lectureId, status)`: 관리자 신청자 조회
- `Registration(status, holdExpiresAt)`: 만료 작업
- `Payment(provider, providerPaymentKey)` unique
- `PaymentEvent(provider, providerEventId)` unique
- 카운터 범위와 금액/정원에 DB CHECK 제약 적용
- 강의 삭제는 금지하고 상태 변경으로 이력을 보존

## 6. 좌석 무결성 알고리즘

### 6.1 좌석 확보

하나의 DB 트랜잭션에서 처리한다.

1. 강의가 `PUBLISHED`이고 신청 마감 전인지 확인한다.
2. 아래 의미의 조건부 갱신을 실행한다.

```sql
UPDATE lectures
SET occupied_count = occupied_count + 1,
    version = version + 1
WHERE id = :lectureId
  AND status = 'PUBLISHED'
  AND occupied_count < capacity
  AND (registration_closes_at IS NULL OR registration_closes_at > now());
```

3. 갱신 행이 1개인 경우에만 `PENDING_PAYMENT` Registration과 `INITIATED` Payment를 생성한다.
4. 0개이면 `LECTURE_UNAVAILABLE` 또는 `SOLD_OUT`으로 실패한다.

이 방식은 목록 화면에 표시된 잔여 좌석이 오래된 값이어도 최종 쓰기 시점에 정원을 보장한다.

### 6.2 결제 확정

1. `orderId`와 멱등 키로 기존 처리 결과를 먼저 조회한다.
2. 서버가 Payment의 금액과 Registration의 `priceSnapshot`을 읽는다.
3. 브라우저가 전달한 금액이 서버 금액과 다르면 결제사 승인 호출 없이 거절한다.
4. 서버 전용 키로 결제사 승인/조회 API를 호출한다.
5. DB 트랜잭션에서 Payment와 Registration을 잠그거나 조건부 갱신한다.
6. 결제 금액·주문번호·결제 상태가 모두 일치하고 hold가 유효하면:
   - Payment를 `APPROVED`
   - Registration을 `CONFIRMED`
   - Lecture의 `confirmedCount`를 1 증가
   - `occupiedCount`는 이미 좌석을 포함하므로 유지
7. 동일 승인 재호출은 기존 확정 결과를 반환한다.

결제사는 승인됐지만 hold가 만료됐거나 좌석 카운터와 충돌하면 `REVIEW_REQUIRED`로 기록하고 추가 좌석을 점유하지 않는다. 운영자가 결제 취소/환불 여부를 처리할 수 있도록 관리자 화면에 노출한다.

### 6.3 만료·실패 처리

만료 작업은 `PENDING_PAYMENT AND holdExpiresAt < now()`인 신청을 일정 수씩 잠근다. 각 신청을 조건부로 `EXPIRED`로 바꾸고 같은 트랜잭션에서 Lecture의 `occupiedCount`를 1 감소시킨다. 결제 실패도 동일한 좌석 반환 규칙을 따른다.

작업이 중복 실행돼도 상태 전이가 한 번 성공한 건만 카운터를 감소시킨다. 카운터가 음수가 되는 갱신은 DB 제약으로 차단한다.

## 7. API 설계

공통 응답 형식:

```json
{
  "data": {},
  "error": null,
  "requestId": "req_xxx"
}
```

오류 시 `data`는 `null`, `error`는 `{ "code", "message", "fieldErrors?" }`다. 내부 오류와 결제사 원문 오류는 참여자에게 그대로 노출하지 않는다.

### 7.1 공개 API

| Method | Path | 설명 |
|---|---|---|
| GET | `/api/lectures?cursor=&from=` | 공개·신청 가능한 강의 목록 |
| GET | `/api/lectures/{lectureId}` | 강의 상세와 잔여 좌석 |
| POST | `/api/lectures/{lectureId}/registrations` | 신청 정보 검증, 좌석 확보, 주문 생성 |
| GET | `/api/registrations/{registrationId}?token=` | 비회원 신청 결과 조회 |
| POST | `/api/payments/confirm` | 결제사 승인 검증 후 신청 확정 |
| POST | `/api/payments/webhooks/{provider}` | 결제 이벤트 수신과 상태 보정 |

#### 신청 생성 요청

```json
{
  "participantName": "홍길동",
  "participantEmail": "user@example.com",
  "participantPhone": "01012345678",
  "agreeTerms": true,
  "agreePrivacy": true
}
```

요청 헤더 `Idempotency-Key`가 필수다. 응답은 `registrationId`, `orderId`, 서버 기준 `amount`, `orderName`, `holdExpiresAt`, `lookupToken`, 결제 클라이언트 설정을 반환한다.

#### 결제 확정 요청

```json
{
  "paymentKey": "provider-key",
  "orderId": "order_xxx",
  "amount": 30000
}
```

`amount`는 결제사 SDK 결과 대조용이며 최종 기준은 서버의 Payment 레코드다. 성공 응답은 신청번호, 강의 요약, 확정 시각만 반환한다.

### 7.2 관리자 API

모든 요청에 관리자 세션과 `ADMIN` 권한이 필요하다.

| Method | Path | 설명 |
|---|---|---|
| GET | `/api/admin/lectures` | 상태를 포함한 강의 목록 |
| POST | `/api/admin/lectures` | 강의 생성 |
| GET | `/api/admin/lectures/{lectureId}` | 강의/신청 현황 상세 |
| PATCH | `/api/admin/lectures/{lectureId}` | 허용된 강의 정보 수정 |
| POST | `/api/admin/lectures/{lectureId}/publish` | 강의 공개 |
| POST | `/api/admin/lectures/{lectureId}/close` | 신청 마감 |
| POST | `/api/admin/lectures/{lectureId}/cancel` | 강의 취소 |
| GET | `/api/admin/lectures/{lectureId}/registrations` | 상태별 신청자 목록 |
| GET | `/api/admin/payments?status=` | 결제 및 검토 필요 건 조회 |

목록 API는 cursor pagination을 사용하고 기본 20개, 최대 100개로 제한한다.

### 7.3 내부 작업 API

`POST /api/jobs/expire-holds`는 호스팅 플랫폼의 예약 실행에서 호출한다. 별도 `CRON_SECRET` 또는 플랫폼 서명 검증이 필요하며 공개 사용자는 호출할 수 없다.

### 7.4 대표 오류 코드

| 코드 | HTTP | 의미 |
|---|---:|---|
| VALIDATION_ERROR | 400 | 입력 형식 오류 |
| UNAUTHORIZED | 401 | 인증 필요 |
| FORBIDDEN | 403 | 권한 없음 |
| LECTURE_NOT_FOUND | 404 | 강의 없음/공개되지 않음 |
| LECTURE_UNAVAILABLE | 409 | 비공개·마감·취소 상태 |
| SOLD_OUT | 409 | 잔여 좌석 없음 |
| HOLD_EXPIRED | 409 | 좌석 확보 시간 만료 |
| PAYMENT_AMOUNT_MISMATCH | 409 | 결제 금액 불일치 |
| PAYMENT_CONFIRM_FAILED | 502 | 결제사 승인 실패 |
| REVIEW_REQUIRED | 202 | 자동 확정 불가, 운영 확인 필요 |
| RATE_LIMITED | 429 | 요청 제한 초과 |

## 8. 화면 설계

### 8.1 참여자 화면

| 화면 | 주요 요소 | 상태 처리 |
|---|---|---|
| 강의 목록 `/` | 날짜, 주제, 장소, 참가비, 잔여 좌석 | 로딩, 빈 목록, 매진/마감 배지 |
| 강의 상세 | 설명, 일정, 장소, 비용, 신청 버튼 | 매진/마감 시 버튼 비활성화 |
| 신청/결제 | 신청자 폼, 약관, 주문 요약, 결제 버튼 | 확보 만료 카운트다운, 중복 제출 방지 |
| 완료 | 신청번호, 강의 정보, 결제 결과 | 새로고침에도 서버 결과 재조회 |
| 실패/검토 | 재시도 가능 여부와 문의 안내 | 결제사 내부 메시지 숨김 |

### 8.2 관리자 화면

| 화면 | 주요 요소 |
|---|---|
| 로그인 | 이메일, 비밀번호, 일반화된 인증 오류 |
| 강의 목록 | 상태, 일정, 정원/점유/확정, 참가비, 생성 버튼 |
| 강의 작성/수정 | 서버와 동일한 검증 규칙, 공개 전 미리보기 |
| 강의 상세 | 신청 현황 요약, 상태 변경, 신청자 목록 |
| 결제 검토 | 승인됐으나 자동 확정되지 않은 건과 감사 정보 |

폼 오류는 해당 필드와 오류 요약 영역에 동시에 표시한다. 결제 진행 버튼은 한 번 누르면 잠그지만, 서버 멱등성이 최종 중복 방지 수단이다.

## 9. 인증·보안·개인정보

- 관리자 페이지와 API 양쪽에서 세션과 역할을 검사한다.
- 관리자 비밀번호는 강한 단방향 해시를 사용하고 로그인 시도에 rate limit을 적용한다.
- 상태 변경 요청은 SameSite 쿠키, Origin 검사 및 프레임워크 권장 CSRF 방어를 적용한다.
- 결제 secret, Auth secret, DB URL, cron secret은 서버 환경변수로만 보관한다.
- 결제 성공 redirect는 성공 증거가 아니며 서버 승인/조회 결과만 신뢰한다.
- 웹훅은 결제사가 제공하는 서명·secret 검증 또는 서버 간 결제 조회로 진위를 검증한다.
- 로그에 카드정보, 결제 키 원문, 비밀번호, 조회 토큰, 전체 전화번호를 기록하지 않는다.
- 관리자 신청자 응답에만 PII를 포함하고 캐시를 금지한다.
- 공개 API에 요청 크기 제한, rate limit, 입력 길이 제한을 적용한다.
- 보안 헤더는 CSP, frame-ancestors, nosniff, referrer-policy를 포함한다.
- 개인정보 동의 시점과 정책 버전을 기록하고 보유 기간 만료 시 익명화할 수 있게 한다.

## 10. 캐시와 일관성

- 관리자·신청·결제 API는 `no-store`다.
- 공개 강의 목록/상세는 짧은 캐시를 허용할 수 있으나 잔여 좌석은 참고값이다.
- 신청 생성 시 반드시 DB의 조건부 갱신으로 가용성을 재검증한다.
- 강의 상태 또는 좌석 변화 후 관련 공개 경로를 재검증한다.

## 11. 결제 게이트웨이 인터페이스

```ts
interface PaymentGateway {
  confirm(input: {
    paymentKey: string;
    orderId: string;
    amount: number;
    idempotencyKey: string;
  }): Promise<ConfirmedPayment>;

  get(paymentKey: string): Promise<ProviderPayment>;
  cancel(input: CancelPaymentInput): Promise<CancelledPayment>;
  verifyWebhook(input: WebhookInput): Promise<VerifiedPaymentEvent>;
}
```

도메인 서비스는 공급자 응답 객체를 직접 사용하지 않고 내부 `ConfirmedPayment`로 변환된 값만 사용한다. 공급자 API의 네트워크 오류는 재시도 가능/불가능 유형으로 분류한다.

## 12. 관측성과 운영

- 모든 API 요청에 `requestId`를 부여한다.
- 구조화 로그 필드: requestId, lectureId, registrationId, orderId, eventType, result, duration.
- 감사 대상: 관리자 로그인, 강의 생성/수정/상태 변경, 결제 상태 전이, 수동 검토 처리.
- 경보 후보: 결제 승인 실패율, `REVIEW_REQUIRED` 증가, 만료 작업 실패, 카운터 제약 오류.
- 일일 대사 작업에서 내부 APPROVED 결제와 결제사 조회 결과의 차이를 보고한다.
- DB 백업과 마이그레이션 롤백 절차를 배포 전에 확인한다.

## 13. 테스트 계획

### 13.1 단위 테스트

- 강의 시간, 정원, 참가비, 신청 마감 검증
- Lecture/Registration/Payment 허용·금지 상태 전이
- 잔여 좌석 계산과 개인정보 마스킹
- 결제사 응답을 내부 모델로 변환하는 어댑터

### 13.2 통합 테스트

- 정원 1인 강의에 20개 병렬 신청을 보내 성공한 좌석 확보가 정확히 1개인지 검증
- 좌석 확보와 Registration/Payment 생성이 한 트랜잭션인지 검증
- 결제 성공 시 confirmedCount만 증가하고 occupiedCount는 유지되는지 검증
- 실패·만료 시 occupiedCount가 정확히 한 번 감소하는지 검증
- 동일 멱등 키, 결제 승인, 웹훅을 반복해도 레코드와 카운터가 중복 변경되지 않는지 검증
- 금액 변조, 만료 후 승인, 결제사 timeout 및 재시도 검증
- 권한 없는 관리자 API 호출과 다른 사용자의 조회 토큰 거절

### 13.3 E2E 테스트

- 관리자 로그인 → 강의 작성 → 공개
- 참여자 목록 → 상세 → 신청 → 결제 테스트 모드 → 완료
- 매진/마감 강의 버튼과 오류 메시지
- 결제 실패 후 좌석 반환 및 재신청
- 모바일 360px과 데스크톱 핵심 화면
- 키보드 탐색, label, focus, 오류 알림 접근성

### 13.4 완료 기준 매핑

| Plan 기준 | 설계 검증 수단 |
|---|---|
| 관리자 강의 운영 | 관리자 API/E2E |
| 카드결제 신청 | PaymentGateway 통합/E2E |
| 정원 초과 방지 | 병렬 통합 테스트 + DB 제약 |
| 금액 변조 방지 | 서버 가격 대조 테스트 |
| 중복 콜백 방지 | 멱등/unique 제약 테스트 |
| 실패 후 좌석 반환 | 만료·실패 통합 테스트 |
| 관리자 접근 통제 | 인증/인가 통합 테스트 |
| 반응형·접근성 | Playwright viewport 및 접근성 검사 |

## 14. 구현 순서

1. Next.js/TypeScript 프로젝트와 품질 도구 설정
2. Prisma 모델, 제약조건, 마이그레이션, seed 관리자 구성
3. 도메인 상태 머신과 Lecture/Registration 서비스 구현
4. 관리자 인증과 강의 CRUD/상태 API 구현
5. 참여자 강의 목록·상세와 좌석 확보 API 구현
6. PaymentGateway와 결제 테스트 환경 연동
7. 결제 확정, 웹훅, 만료 작업, 운영 검토 화면 구현
8. 관리자/참여자 UI 통합과 접근성 보완
9. 병렬 좌석·멱등성·금액 변조 테스트 및 E2E 검증
10. 보안 헤더, rate limit, 관측성, 배포 설정

## 15. 환경변수

```text
DATABASE_URL=
AUTH_SECRET=
ADMIN_SEED_EMAIL=
ADMIN_SEED_PASSWORD_HASH=
PAYMENT_PROVIDER=toss
TOSS_CLIENT_KEY=
TOSS_SECRET_KEY=
PAYMENT_WEBHOOK_SECRET=
APP_BASE_URL=
CRON_SECRET=
PII_HASH_PEPPER=
```

클라이언트에 노출 가능한 결제 client key 외에는 `NEXT_PUBLIC_` 접두사를 사용하지 않는다. 운영 환경은 seed 평문 비밀번호를 받지 않는다.

## 16. 설계 가정과 후속 결정

- 한 신청은 한 강의의 한 좌석만 구매한다.
- 좌석 확보 기본 시간은 10분이며 환경설정 가능하게 구현한다.
- 통화는 KRW, 참가비는 정수다.
- 초기 참여자는 비회원 신청이며 조회 토큰으로 결과를 확인한다.
- 자동 환불은 1차 범위에서 제외하고 `REVIEW_REQUIRED` 관리자 처리로 보완한다.
- 실제 운영 전 결제사 계약, 테스트 상점, 취소/환불 정책, 개인정보 보유 기간을 확정해야 한다.

## 17. 설계 완료 조건

- [x] 시스템 구조와 계층 책임 정의
- [x] 데이터 모델과 무결성 제약 정의
- [x] 좌석 확보·결제·만료 알고리즘 정의
- [x] 공개/관리자/내부 API 정의
- [x] 참여자와 관리자 화면 정의
- [x] 인증·보안·개인정보 기준 정의
- [x] 단위·통합·E2E 테스트 계획 정의
- [x] 구현 순서와 환경변수 정의

