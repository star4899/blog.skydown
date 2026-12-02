# Supabase SQL 관리

| 디렉터리 | 작성할 SQL | 적용 대상 |
| --- | --- | --- |
| `migrations/` | 공통 스키마, dev·live 테이블, 제약, RPC·권한, 카테고리 기본값 | 두 환경을 빈 공유 프로젝트에 동시에 초기화 |
| `dev/` | 개발 테이블에만 적용할 SQL | dev |
| `live/` | 운영 테이블에만 적용할 SQL | live |

SQL은 `YYYYMMDDHHMMSS_description.sql` 형식으로 저장하고 파일명 순서대로 적용한다. 최초 적용은 설치할 환경에 맞춰 아래 절차를 따른다.

대상 프로젝트와 환경을 확인하고 `env/.env.local`의 `SUPABASE_DIRECT_URL`로 PostgreSQL에 연결해 SQL을 적용할 수 있다. 직접 연결은 TLS로 검증한다. 적용 대상 테이블과 실행한 파일명을 기록한다. 앱은 `SUPABASE_URL`과 `SUPABASE_SECRET_KEY`로 Data API에 연결한다. Supabase CLI의 기본 마이그레이션 대상은 `supabase/migrations/`이다. [Supabase 마이그레이션 가이드](https://supabase.com/docs/guides/local-development/database-migrations)

스키마 변경과 초기 적용 순서는 [블로그 개발 계획](../docs/project/vue-to-next-migration-development-plan.md)을 따른다.

## 환경별 테이블과 RPC

같은 Supabase 프로젝트의 비노출 `blog` 스키마에 두 환경을 둔다. 테이블 기본명은 `blog_`로 시작하고, 개발 테이블에는 앞에 `dev_`를 붙인다.

| 데이터 | dev | live |
| --- | --- | --- |
| 카테고리 | `dev_blog_categories` | `blog_categories` |
| 게시글 | `dev_blog_posts` | `blog_posts` |
| 댓글 | `dev_blog_comments` | `blog_comments` |
| 첨부 | `dev_blog_attachments` | `blog_attachments` |
| 관리자 세션 | `dev_blog_admin_sessions` | `blog_admin_sessions` |
| Data API RPC 스키마 | `dev_api` | `api` |

각 환경은 자체 외래 키, 글 번호 시퀀스, 카테고리 기본값을 사용한다. RPC는 해당 환경의 테이블만 참조한다. 공유 프로젝트의 서버 키에는 두 RPC 스키마의 실행 권한이 있다.

## 앱 연결

1. 개발이나 운영만 초기화할 때는 각각 [dev 초기 SQL](./dev/20261202000200_blog_dev_initial.sql), [live 초기 SQL](./live/20261202000200_blog_live_initial.sql)부터 해당 환경의 SQL을 파일명 순서대로 적용한다. 빈 프로젝트에서 두 환경을 동시에 초기화할 때는 공통 SQL 두 파일을 적용한 뒤 환경별 `00300` 이후의 변경 SQL을 적용한다.
2. Supabase Data API의 Exposed schemas에 설치한 환경의 RPC 스키마를 추가한다. dev는 `dev_api`, live는 `api`다. `blog`는 비노출 스키마로 유지한다.
3. 로컬 공용 `env/.env`에 `SUPABASE_URL`과 `SUPABASE_SECRET_KEY`를 설정한다. 로컬 개발 값은 `env/.env.local`, 로컬 운영 빌드·실행용 값은 `env/.env.production`에 둔다. `npm run dev`는 포트 `8080`에서 동작하며 `DB_ENV`의 기본값은 `development`다.
4. Vercel의 Preview와 Production에 각각 `DB_ENV=development`, `DB_ENV=production`을 지정하고 `SUPABASE_URL`과 `SUPABASE_SECRET_KEY`를 등록한다. 블로그 오리진과 관리자 로그인에는 `BLOG_ORIGIN`, `BLOG_USER_ID`, `BLOG_USER_PASSWORD`, `RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY`를 사용한다. [환경 변수 파일 규칙](../AGENTS/web-tech-stack.md#환경-변수-파일)
5. [dev Storage SQL](./dev/20261202000500_blog_attachment_storage.sql) 또는 [live Storage SQL](./live/20261202000500_blog_attachment_storage.sql)을 적용해 해당 환경의 10 MB 비공개 버킷을 생성한다. Storage 서명에는 기존 서버 키를 사용한다. 파일 본체는 Storage API로 관리한다. [첨부 설계](../docs/project/vue-to-next-migration-design.md#파일-저장과-읽기)

## 적용 이력

| 환경 | SQL | 적용 시각 | 검증 |
| --- | --- | --- | --- |
| dev | [dev 초기 SQL](./dev/20261202000200_blog_dev_initial.sql) | 2026-12-02 16:22:08 KST | PostgreSQL 직접 연결로 테이블 5개와 RPC 14개를 생성하고 기본 카테고리 22개, 서버 역할 실행 권한과 익명·인증 역할 차단을 확인했다. |
| dev | [카테고리 추가 SQL](./dev/20261202000300_blog_category_create.sql) | 2026-12-02 16:56:45 KST | 카테고리 생성 RPC와 기존 최상위 소속 글 편집을 적용했다. 기존 카테고리 22개와 서비스 역할 전용 실행 권한을 확인했다. |
| dev | [카테고리 주소 수정 SQL](./dev/20261202000400_blog_category_slug.sql) | 2026-12-02 17:07:59 KST | 기존 카테고리 주소 수정 RPC를 적용했다. 기존 카테고리 22개, 서버 역할 전용 실행 권한, Data API 등록을 확인했다. |
| dev | [첨부 Storage SQL](./dev/20261202000500_blog_attachment_storage.sql) | 2026-12-02 17:22 KST | 비공개 버킷과 접근 정책을 생성했다. 실제 Storage에 최대 크기 파일을 직접 업로드하고, 미리보기 권한·원본 다운로드 이름·재시도를 확인했다. |
| live | [초기 SQL](./live/20261202000200_blog_live_initial.sql), [카테고리 추가 SQL](./live/20261202000300_blog_category_create.sql), [카테고리 주소 수정 SQL](./live/20261202000400_blog_category_slug.sql), [첨부 Storage SQL](./live/20261202000500_blog_attachment_storage.sql) | 2026-12-02 17:30:19 KST | PostgreSQL 직접 연결로 한 트랜잭션에서 적용했다. live 테이블 5개, 서버 역할 전용 RPC 16개, 기본 카테고리 22개, 10 MB 비공개 버킷과 dev 데이터 보존을 확인했다. |

live Data API 호출에는 `api`를 Exposed schemas에 추가해야 한다. SQL 적용 직후 live 요청은 `406 PGRST106`을 반환했다. [Supabase 커스텀 스키마 가이드](https://supabase.com/docs/guides/api/using-custom-schemas)

dev 초기 SQL의 SHA-256은 `f6134f2d43791382c05b0f40a734a8a9ffa58483afd6b7faacec239af906cdfa`다.
카테고리 추가 SQL의 SHA-256은 `4b9c8eb69304f15efe111d4d58aece1f129976293184ea47f6cca139e665e231`이다.
카테고리 주소 수정 SQL의 SHA-256은 `4b0ef97438022622644650daf46eae1ed4ccfc90be31b1b2cd2a559f9dcdd4ee`다.
첨부 Storage SQL의 SHA-256은 `5f800cde326319816fb26e5f7b179cf03b98856044abdc902c7049e17dd5c645`다.
