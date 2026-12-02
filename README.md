# blog.skydown

[skydown 개인 블로그](https://blog.skydown.co.kr/)를 Next.js App Router로 재구성한 프로젝트입니다. 한 앱에서 게시글 조회·검색, 댓글, 관리자 글 작성과 카테고리 관리를 제공합니다. 게시글과 댓글은 Supabase Data API로 처리하며 첨부파일은 Supabase Storage의 비공개 버킷에 저장합니다.

## 로컬 실행

Node.js 24.13.0 이상 24.x와 npm을 사용합니다. 새 Supabase 프로젝트에서 시작하려면 [Supabase 설정 및 SQL 적용 순서](./supabase/README.md#앱-연결)에 따라 개발 환경을 먼저 초기화합니다.

프로젝트 루트의 `env/.env`에 `SUPABASE_URL`과 `SUPABASE_SECRET_KEY`를 설정하고, `env/.env.local`에는 `DB_ENV=development`를 지정합니다. `env/.env.production`은 로컬에서 운영 설정으로 빌드하거나 실행할 때 사용합니다. 환경변수 파일은 Git에서 제외됩니다.

```bash
npm ci
npm run dev
```

[localhost:8080](http://localhost:8080)에서 접속합니다. 관리자 로그인에는 `BLOG_USER_ID`, `BLOG_USER_PASSWORD`, `RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY`가 필요합니다. `BLOG_ORIGIN`은 앱에 접속하는 주소로 설정합니다. [환경변수 파일 규칙](./AGENTS/web-tech-stack.md#환경-변수-파일)

## Vercel 배포

Vercel에서 저장소 루트를 Next.js 프로젝트로 설정하고 Node.js 24.x를 선택합니다. Project Settings의 Environment Variables에 해당 환경의 Supabase 연결 정보와 관리자 설정을 등록합니다.

| Vercel 환경 | `DB_ENV` | Data API 스키마 | 첨부 버킷 |
| --- | --- | --- | --- |
| Preview | `development` | `dev_api` | `dev-blog-attachments` |
| Production | `production` | `api` | `blog-attachments` |

`BLOG_ORIGIN`은 환경별 접속 주소로 지정하고 그 호스트를 reCAPTCHA 설정에 등록합니다. `SUPABASE_SECRET_KEY`는 서버 환경변수로 관리합니다. `SUPABASE_DIRECT_URL`은 SQL 적용 도구에만 설정합니다. [운영 전환 설계](./docs/project/vue-to-next-migration-design.md#실행과-운영-전환)

## 검증

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## 문서

- [프로젝트 문서 인덱스](./docs/index.md)
- [기술 스택](./AGENTS/web-tech-stack.md)
- [Supabase SQL 및 Storage 설정](./supabase/README.md)
