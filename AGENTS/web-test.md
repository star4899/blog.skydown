# 블로그 앱 검증

검증 명령은 저장소 루트에서 실행합니다.

- `npm run typecheck`는 `next typegen`으로 라우트 타입을 생성한 뒤 `tsc --noEmit`으로 검사합니다.
- `npm run lint`는 루트 `eslint.config.mjs`를 사용합니다.
- `npm run build`는 Webpack으로 프로덕션 빌드를 실행합니다.
