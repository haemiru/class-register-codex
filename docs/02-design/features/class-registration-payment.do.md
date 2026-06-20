# class-registration-payment - Implementation Record

> Date: 2026-06-20 | Status: Implemented, runtime verification pending

## 구현 결과

- [x] Next.js + TypeScript 프로젝트 골격
- [x] PostgreSQL/Prisma 데이터 모델과 도메인 제약 SQL
- [x] Auth.js 관리자 credentials 인증
- [x] 강의 생성·수정·공개·비공개·마감·취소
- [x] 공개 강의 목록·상세 및 반응형 UI
- [x] 참여자 신청 정보 검증과 비회원 조회 토큰
- [x] 조건부 DB 갱신 기반 좌석 확보
- [x] 결제 대기 만료 및 좌석 반환 작업
- [x] Mock/Toss 결제 게이트웨이 어댑터
- [x] 서버 금액 검증, 승인 멱등성, 웹훅 재조회
- [x] 관리자 신청자·결제 내역 화면
- [x] 단위 검증 테스트와 DB 동시성 테스트
- [x] 환경변수 예제와 실행 문서

## 주요 경로

- 데이터 모델: `prisma/schema.prisma`
- 좌석 로직: `src/server/registration/registration-service.ts`
- 결제 로직: `src/server/payment/payment-service.ts`
- 공개 UI: `src/app/page.tsx`, `src/app/lectures/[lectureId]/page.tsx`
- 관리자 UI: `src/app/admin/`
- API: `src/app/api/`
- 실행 안내: `README.md`

## 검증 상태

Windows 샌드박스의 `CreateProcessAsUserW failed: 5` 오류와 명령 시간 초과로 의존성 설치, Prisma 생성, 타입 검사, 테스트 및 빌드를 이번 단계에서 실행하지 못했다. 다음 Check 단계 전 아래 명령을 실행해야 한다.

```powershell
npm install
Copy-Item .env.example .env
npx prisma migrate dev --name init
npm run db:constraints
npm run db:seed
npm run typecheck
npm test
npm run build
```

실제 Toss Payments 적용 전 테스트 상점 키와 최신 SDK/API 계약 검증이 필요하다.
