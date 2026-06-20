# Class Note

관리자가 강의를 개설하고 참여자가 좌석을 확보한 뒤 카드로 결제하는 Next.js 애플리케이션입니다.

## 주요 기능

- 관리자 로그인, 강의 생성·수정·공개·마감·취소
- 참여자 강의 목록·상세, 신청 정보 입력
- 원자적 좌석 확보와 10분 만료
- Toss Payments 카드결제 및 로컬 mock 결제
- 서버 결제 금액 검증, 멱등 승인, 웹훅 재검증
- 관리자 신청자 및 결제 상태 조회

## 로컬 실행

Node.js 20 이상과 PostgreSQL이 필요합니다.

```powershell
npm install
Copy-Item .env.example .env
npx prisma migrate dev --name init
npm run db:constraints
npm run db:seed
npm run dev
```

초기 관리자는 `.env`의 `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD`로 생성됩니다. 비밀번호는 12자 이상이어야 합니다.

## 결제 모드

기본값은 실제 승인이 발생하지 않는 개발용 mock 결제입니다.

```text
PAYMENT_PROVIDER=mock
NEXT_PUBLIC_PAYMENT_PROVIDER=mock
```

Toss Payments 테스트 또는 운영 연동 시 서버와 클라이언트 설정을 함께 변경합니다.

```text
PAYMENT_PROVIDER=toss
NEXT_PUBLIC_PAYMENT_PROVIDER=toss
NEXT_PUBLIC_TOSS_CLIENT_KEY=...
TOSS_SECRET_KEY=...
```

클라이언트 키를 제외한 secret은 브라우저 환경변수로 노출하지 않습니다. 운영 전 선택한 결제사의 최신 공식 문서에 맞춰 상점 키, 웹훅, 취소·환불 정책을 다시 검증해야 합니다.

## 좌석 만료 작업

1분 간격의 스케줄러에서 아래 API를 호출합니다.

```http
POST /api/jobs/expire-holds
Authorization: Bearer <CRON_SECRET>
```

작업은 `PENDING_PAYMENT` 상태만 조건부로 만료시키므로 중복 실행해도 좌석 카운터가 중복 감소하지 않습니다.

## 검증

```powershell
npm run typecheck
npm test
npm run build
```

설계 문서: `docs/02-design/features/class-registration-payment.design.md`
