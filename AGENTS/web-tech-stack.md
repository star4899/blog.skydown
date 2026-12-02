# 블로그 기술 스택

현재 Node.js 및 관련 도구와 호환되고 공개 보안 패치가 반영된 정식 릴리스를 사용합니다. 직접 의존성은 [package.json](../package.json), 설치 버전은 [package-lock.json](../package-lock.json)에서 관리합니다.

- **런타임** · Node.js `24.13.0`, npm `11.6.2`
- **프레임워크** · `next` 16.4.6 App Router, `react`와 `react-dom` 19.3.1
- **언어** · `typescript` 6.0.3, 엄격 모드 사용
- **스타일** · `tailwindcss` 4.3.5, 공용 UI용 `shadcn` 4.23.1
- **아이콘** · [Heroicons](https://heroicons.com/) 우선 사용, `@heroicons/react` 2.2.0
- **상태 관리** · `zustand` 5.1.0, `@tanstack/react-query` 5.108.4
- **데이터 API** · `@supabase/supabase-js` 2.120.0
- **콘텐츠 검증** · `sanitize-html` 2.18.2
- **코드 품질** · `eslint` 10.16.0, `prettier` 3.10.1
- **테스트** · `vitest` 5.1.2, `@testing-library/react` 16.3.3, `@testing-library/dom` 10.4.2, `@testing-library/jest-dom` 8.0.0, `jsdom` 29.1.1

## 환경 변수 파일

- 프로젝트의 환경 변수 파일은 루트 `env/`에 두고 Git에서 제외합니다. `.env`는 공용 기본값, `.env.local`은 로컬 개발 값, `.env.production`은 로컬에서 운영 빌드·실행을 확인할 때 사용할 값을 담습니다.
- Next.js 실행 전에 `env/.env`를 읽고 해당 환경의 파일로 덮어씁니다. `npm run dev`와 `npm run typecheck`는 `env/.env.local`을 사용합니다. `npm run build`와 `npm start`는 `env/.env.production`을 사용합니다. 빌드된 앱을 개발 데이터로 확인할 때는 `DB_ENV=development`를 지정해 `env/.env.local`을 선택합니다. 실행 환경에서 직접 주입한 값이 파일보다 우선합니다.
- Vercel 배포에는 Project Settings의 Environment Variables에서 서버 설정을 주입합니다. Preview는 `DB_ENV=development`, Production은 `DB_ENV=production`을 명시합니다. `SUPABASE_URL`과 `SUPABASE_SECRET_KEY`는 서버에서 읽고, `npm run dev`에서 `DB_ENV`의 기본값은 `development`입니다. [환경별 테이블과 RPC](../supabase/README.md#환경별-테이블과-rpc) · [Vercel 환경 변수](https://vercel.com/docs/environment-variables)
- `SUPABASE_DIRECT_URL`은 SQL 적용과 DB 검증에서만 사용합니다. Next.js에는 `SUPABASE_URL`과 `SUPABASE_SECRET_KEY`를 전달해 Data API를 사용합니다.
