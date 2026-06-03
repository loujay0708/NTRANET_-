# NTRANET Archive Access Model

이 문서는 대외비 아카이브 전용 접근등급을 정의한다. 일반 인트라넷 사용자 등급과
아카이브 문서 민감도는 분리한다.

## 참고한 분류 원칙

- 한국 기관 보안규정은 비밀을 중요도에 따라 1급, 2급, 3급으로 구분하고,
  비밀취급 인가를 받은 사람만 취급하도록 운영한다.
- 미국 EO 13526은 Confidential, Secret, Top Secret을 손상 정도에 따라 나누며,
  접근은 등급뿐 아니라 need-to-know, 표시, 재분류, 보호조치와 함께 운영한다.
- 미국 CUI는 기밀은 아니지만 법령/정책상 보호와 배포 통제가 필요한 정보를
  별도 체계로 다룬다.
- 영국 GSCP는 OFFICIAL, SECRET, TOP SECRET의 세 등급에 각기 다른 보호통제와
  사용자 행동기준을 붙인다.

## NTRANET 내부 등급

NTRANET은 정부기관의 공식 보안등급을 모방해 명명하지 않는다. 대신 아카이브
내부 등급 `A1`부터 `A7`까지를 사용한다.

| 등급 | 이름 | 용도 |
| --- | --- | --- |
| A1 | Directory | 폴더, 문서 제목, 분류, 접근 가능 여부 |
| A2 | Controlled Summary | 비식별 사건 요약, 마스킹된 타임라인 |
| A3 | Internal Case | 행정 구조, 선거 절차, 운영상 쟁점 |
| A4 | Named Restricted | 인물명이 포함된 사건/인사/경계 기록 |
| A5 | Evidence Chain | 증거 출처, 교차참조, 신뢰도, 검증 상태 |
| A6 | Vault Source | 원문 전체, 편집, 내보내기, 재분류 |
| A7 | Control Plane | 권한 정책, 열람 감사, 재분류 결정 기록 |

## 접근 판정

문서 접근은 세 조건을 모두 만족해야 한다.

1. 사용자에게 해당 문서의 `requiredUserLevel` 이상이 있어야 한다.
2. 사용자에게 문서가 요구하는 scope가 있어야 한다.
3. 문서 구획(compartment)에 대해 필요성(need-to-know)이 있어야 한다.

`admin:manage`는 긴급 관리자 override로 동작하지만, 아카이브 화면에서는 작성자나
대표자를 직접 드러내지 않고 감사 이벤트만 남기는 것을 기본 정책으로 한다.

## 구획

- `CORE`: 색인, 구조, 메타데이터
- `CASE`: 사건 요약
- `GOV`: 행정 구조와 의사결정 라인
- `ELECT`: 선거 절차와 투표 관련 기록
- `PEOPLE`: 인물명, 관계, 경계 관련 기록
- `EVID`: 증거 연결과 출처 검증
- `SOURCE`: 원문 전체
- `ROOT`: 권한/감사/재분류

## 운영 원칙

- 기본값은 과소공유다. 애매하면 낮은 등급 자료만 공개한다.
- 문서 제목, 원문, 증거 연결, 권한 감사는 서로 다른 등급으로 분리한다.
- 사건 당사자 자신과 관련된 가해 기록은 별도 subject-exclusion 규칙으로 차단한다.
- subject-exclusion은 서버에서 먼저 적용한다. 문서 본문에 `차단 인물: 이름`,
  `접근 차단: 이름`, `가해 관련자: 이름`, `비공개 대상: 이름` 중 하나를
  줄 단위로 적으면 해당 사용자는 그 문서를 클라이언트로도 받지 않는다.
- 명시 표기가 없더라도 `인물 및 경계` 구획 문서에서 사용자 이름과 `가해`,
  `가해자`, `가해한`, `관련 가해`, `당사자 차단`, `접근 차단` 표현이 함께
  발견되면 자기 관련 가해 기록으로 보고 숨긴다.
- A4 이상은 열람 사유와 감사 이벤트를 남긴다.
- A6 이상은 편집, 다운로드, 원문 재분류를 감사 대상으로 본다.

## 감사와 버전 관리

- `/archive` 접근은 항상 감사 이벤트로 남긴다.
- 감사 이벤트에는 세션 사용자, 이메일, IP, user-agent, Vercel 위치 헤더가 저장된다.
- 로컬 개발에서는 `.ntranet-vault/archive-store.json`에 저장한다.
- 운영 배포에서는 `NTRANET_STORE_API_URL` 또는 `DATABASE_URL`이 필수다. 영구 저장소 없이 운영하면 감사 불변성이 보장되지 않는다.
- 문서 저장은 삭제/덮어쓰기가 아니라 새 revision 생성으로 처리한다.
- 복원도 과거 revision을 덮어쓰지 않고 `revert` action의 새 revision으로 남긴다.
- 대표 관리자 감사 콘솔은 `/admin/archive-audit`이며 기본 대표 이름은 `김안석`이다.
- 대표 관리자 이메일을 고정하려면 `NTRANET_ROOT_ADMIN_EMAIL`을 설정한다.

## 대표 승인과 활성 상태

- 대표 계정은 `NTRANET_ROOT_ADMIN_NAME` 또는 `NTRANET_ROOT_ADMIN_EMAIL`로 식별하며,
  세션 단계에서 L5와 모든 scope를 override 받는다.
- 최초 부팅 뒤에는 `representative_authority`의 `current` record가 대표 기준이다.
  대표 콘솔의 `대표 권한 이전` 폼에서 새 이름/이메일을 지정하고 `TRANSFER`를
  입력하면 다음 로그인부터 새 계정이 전체 대표 권한을 가진다.
- 대표 권한 이전 대상 이메일은 이미 로그인 가능한 계정이어야 한다. 등록되지 않은
  이메일로 이전을 시도하면 실행하지 않고 `representative.authority.transfer_blocked`
  감사 이벤트만 남긴다.
- 대표 권한 이전은 `representative.authority.transferred` 감사 이벤트로 남기고,
  이전 실행 직후 현재 세션은 로그인 화면으로 이동한다.
- A6 이상 문서는 대표가 아니면 기본 권한이 있어도 바로 표시하지 않는다.
  접근 게이트에 도달하면 `archive_access_requests`에 승인 요청만 남긴다.
- 대표 콘솔 `/admin/representative`에서 A6/A7 요청을 승인 또는 거절한다.
  승인된 사용자에게만 해당 문서가 다시 보인다.
- 모든 주요 화면은 `/api/activity` heartbeat를 통해 `session_activity`에
  마지막 활동 시각, 현재 페이지, IP, 위치 헤더를 갱신한다.
  대표 콘솔은 이를 active/idle/offline으로 표시한다.

## 숨겨진 아카이브 진입 요소

- 인트라넷 홈의 정상 UI 요소 중 하나가 KST 날짜 기준으로 아카이브 게이트
  진입점이 된다. 현재 후보는 `공지 동기화 상태값`, `자료실 폴더 수`,
  `시스템 점검 표시점`이다.
- 회전값은 `NTRANET_ARCHIVE_ENTRY_SEED`가 있으면 이를 기준으로, 없으면
  세션 secret/root email fallback을 사용해 HMAC으로 산출한다.
- 대표 계정은 `/admin/system` 또는 `/api/archive/entry-target`에서 현재
  target id, 클릭 횟수, 다음 회전 시각을 확인할 수 있다.
- 일반 사용자는 현재 target 정보를 볼 수 없고, 활성 target을 지정 횟수만큼
  누른 뒤 별도 암호를 통과해야 `/archive`로 이동한다.
- 암호 검증은 클라이언트가 아니라 `/api/archive/gate` 서버 route에서 수행한다.
  성공 시 `ntranet_archive_gate` HttpOnly 쿠키를 `/archive` path에 10분 동안 발급한다.
  `/archive`는 대표 root가 아닌 사용자에게 이 서명된 gate cookie를 요구한다.
- 기본 암호는 `혁신하고싶다`이며, 운영에서는 `NTRANET_ARCHIVE_PASSPHRASE`로 교체할 수 있다.
