# Vue 2 블로그의 Next.js 전환 설계

## 목표와 기준

기존 URL 형식과 사용자 흐름을 기준으로 Vue 2 UI와 `blog.skydown_server`의 Express 기능을 단일 Next.js App Router 앱에 구현한다. 구현 대상은 현재 `main`이다. UI의 기준은 `codex/merge-projects`의 `cf865f18db07028431b811f0887e72b1a5c3d1d8`, 서버의 기준은 `blog.skydown_server`의 `4adb5150d2ccecdf7558f204ffd22458922cef1e`다. [Vue 원본](https://github.com/star4899/blog.skydown/tree/cf865f18db07028431b811f0887e72b1a5c3d1d8/public_dev/src/vue) · [서버 패키지](https://github.com/star4899/blog.skydown_server/blob/4adb5150d2ccecdf7558f204ffd22458922cef1e/package.json) · [Express API 원본](https://github.com/star4899/blog.skydown_server/tree/4adb5150d2ccecdf7558f204ffd22458922cef1e/src/routes)

Next.js가 화면, API, 관리자 인증과 세션, 글·댓글 데이터 처리, 업로드와 파일 제공, SEO, 오류 응답과 보안 헤더를 담당한다. Next.js 서버는 Supabase Data API로 PostgreSQL에 접근한다. 데이터베이스는 새 스키마와 카테고리 기본값으로 시작하고 글·댓글·첨부·세션은 개설 이후 생성한다. 운영 전환 후에는 Next.js 앱 한 개가 같은 공개 호스트의 화면과 API를 처리한다. 원본에서 비활성 상태인 광고는 비활성으로 유지한다.

아래 **원본 URL 및 동작**과 **API 계약**은 소스에서 확인한 기준이다. **구현 설계**와 **배포 전 확인 사항**은 후속 구현에서 적용하거나 검증할 내용이다. 이 문서의 조사 범위는 소스와 배포 설정이며, 신규 화면 및 API의 실제 동작은 구현 시 확인한다.

관리자 로그인 후 카테고리 표시 이름과 순서를 수정하는 신규 기능은 [관리자 카테고리 수정 설계](./category-management-design.md)를 따른다.

## 원본 URL 및 동작

| URL | 원본 동작 | 원본 기준 파일 |
| --- | --- | --- |
| 모든 화면 | 고정 헤더, 블로그 이름, 본문 바로가기, 검색, 내비게이션 펼침·접기, 하위 카테고리, SNS와 관리자 메일을 유지한다. 헤더는 로그인 상태에 따라 로그인 또는 글쓰기·로그아웃을 표시한다. | `main.vue`, `component/header.vue`, `component/gnb/` |
| `/`, `/:category`, `/:category/:subCategory` | 제목, 첫 이미지 썸네일, 텍스트 요약, 분류·작성일·첨부·댓글 수를 표시한다. 페이지당 10개를 사용하며 이전·다음과 숫자 입력은 `?page=`에 반영한다. 목록이 비면 `등록된 게시물이 없습니다.`를 표시한다. | `views/list.vue`, `component/page.vue` |
| `/search/:keyword` | 버튼과 Enter 모두 검색을 실행한다. 공백만 있는 입력은 요청 없이 입력란에 포커스를 돌린다. 검색 결과에 같은 목록과 페이지 이동을 적용한다. 헤더의 작성 중 링크인 `/search/complete`는 미완료 글 목록이다. | `component/header.vue`, `views/list.vue`, 서버 `get.ts` |
| `/:category/:idx`, `/:category/:subCategory/:idx` | 제목, 작성자·작성일, 카테고리, 공개 상태, HTML 본문, 첨부 표와 댓글을 표시한다. 목록 버튼은 방문한 목록·검색 이력으로 돌아간다. 로그인 상태에서 수정·삭제를 제공하고, 삭제 확인과 성공 후 `/` 이동을 유지한다. | `views/view.vue`, `lib/skycode.js` |
| `/login` | 아이디, 비밀번호, reCAPTCHA 입력과 검증 문구를 유지한다. 로그인 성공 후 브라우저 이력으로 돌아가고, 로그아웃하면 현재 화면의 세션·표시를 갱신한다. | `views/login.vue`, `component/header.vue` |
| `/write`, `/modify/:idx` | 비로그인 접근에는 `로그인이 필요합니다.`를 안내하고 `/login`으로 이동한다. 같은 편집 폼을 쓰며 수정 시 기존 값과 등록 작성일을 로드한다. 저장 성공 시 응답의 카테고리와 `idx`로 상세 주소를 만들고, 취소는 이전 화면으로 돌아간다. | `router/index.js`, `views/write.vue`, `component/editor.vue` |
| 글 상세의 댓글 영역 | 비로그인 방문자도 닉네임·비밀번호로 댓글과 답글을 작성할 수 있다. 수정·삭제에는 댓글 비밀번호를 사용한다. 답글에 다시 답할 경우 같은 최상위 댓글 아래에서 대상 작성자를 표시한다. 삭제된 댓글과 답글은 원본의 안내 문구를 표시한다. | `component/view/comment*.vue`, `store/modules/post.js` |
| 알 수 없는 경로 | 공통 화면 안에서 빈 글 안내를 표시한다. 새로고침과 직접 진입에서도 적절한 목록 또는 오류 화면을 표시한다. | `router/routes.js`, `views/error.vue` |

- 카테고리·서브 카테고리는 영문과 하이픈, 글 `idx`는 숫자를 사용한다. 원본처럼 로그인·작성·수정·검색 패턴을 우선 판별하고 남은 경로를 목록·상세 패턴에 대조한다. `Vuejs`, `Nodejs`, `IIS` 등 원본 메뉴 경로의 대소문자, 검색어 인코딩, 뒤로가기, 해시 스크롤을 검증한다. 개별 글 경로는 새 DB의 분류와 글 번호로 해석하며 해당 글이 없으면 404를 표시한다. [원본 라우터](https://github.com/star4899/blog.skydown/blob/cf865f18db07028431b811f0887e72b1a5c3d1d8/public_dev/src/vue/router/routes.js)
- 카테고리의 초기 순서와 표시 이름은 `store/modules/category.js`를 기준으로 삼는다. 글의 `auth`와 `complete`에 따른 라벨·강조, `fixed` 입력과 저장을 유지한다. 원본 API의 목록 순서는 `idx` 내림차순이다.
- 글 폼은 카테고리와 연동되는 서브 카테고리, 공개 여부, 작성일, 제목, 상단 고정, 작성 완료, 편집기와 저장·취소를 유지한다. 작성 API는 입력한 작성일을 저장하고, 수정 API는 기존 작성일을 보존하며 `updateDate`를 갱신한다.

## UI 구현 기준

화면 점검에서는 운영 블로그의 공개 화면을 시각 비교 대상으로 사용한다. 운영 화면과 원본 브랜치의 차이는 점검 기록에 남기고, 브랜치에 고정한 소스는 기능과 API 계약의 기준으로 삼는다. [운영 블로그](https://blog.skydown.co.kr/)

| 영역 | 원본에서 맞출 항목 |
| --- | --- |
| 공통 | 헤더·검색·페이지·본문에 [공용 컬러 토큰](#공용-컬러-토큰)을 적용하고 Lato·Noto Sans 계열 글꼴을 원본의 사용 위치에 맞춘다. 헤더·본문·푸터의 정렬, 여백과 스크롤을 비교한다. |
| 반응형 | CSS 뷰포트 `1024px` 이상에서 검색을 헤더 행에, `1023px` 이하에서 하단 행에 배치한다. 탐색 메뉴는 데스크톱에서 `300px` 너비로 본문을 밀고 모바일에서는 `220px` 너비로 겹친다. 목록 썸네일은 각각 `170 × 130px`, `110 × 110px`이고 요약은 각각 최대 4줄, 5줄이다. |
| 글 상세와 댓글 | 본문 글꼴·행간, 이미지, 코드 강조, 링크, 표, 배경·테두리 박스와 임베드의 크기와 줄바꿈을 비교한다. 댓글과 답글의 들여쓰기, 작성 대상, 수정·삭제·답글 폼 및 삭제 안내를 같은 위치에 둔다. |
| 글 편집기 | `15/35/15/35%` 4열 폼, `40px` 입력, 최대 `100 × 30px` 토글, 데스크톱에서 고정되는 툴바, 편집 영역 최소 높이 `500px`·`300px`, `80 × 40px` 저장·취소를 기준으로 삼는다. 파일 목록과 이미지 미리보기의 순서와 동작을 유지한다. |

- 공용 UI는 필요한 곳에서 shadcn/ui를 사용하고 원본 치수와 스타일을 적용한다. 기능 아이콘은 [프로젝트 기술 스택](../../AGENTS/web-tech-stack.md)에 따라 Heroicons를 우선 사용하며 슬롯 크기, 정렬, 색상, 이름과 클릭 영역을 유지한다. 원본의 로컬 글꼴, 파비콘, 공유 이미지와 manifest 자산을 사용처에 맞게 이관한다.
- 키보드 포커스와 본문 바로가기를 유지한다. `contenteditable`, 툴바 메뉴, 모바일 탐색, 첨부 선택과 로그인 실패 상태를 마우스·터치·키보드로 각각 확인한다.

### 공용 컬러 토큰

원본의 청색 헤더, 진한 청색 검색창, 밝은 회색 페이지와 흰색 본문을 기준으로 한다. 공개 화면과 관리자 화면은 같은 컬러 토큰을 사용한다. [원본 공통 스타일](https://github.com/star4899/blog.skydown/blob/cf865f18db07028431b811f0887e72b1a5c3d1d8/public_dev/src/style/common.scss) · [원본 헤더 스타일](https://github.com/star4899/blog.skydown/blob/cf865f18db07028431b811f0887e72b1a5c3d1d8/public_dev/src/vue/component/header.vue) · [원본 댓글 스타일](https://github.com/star4899/blog.skydown/blob/cf865f18db07028431b811f0887e72b1a5c3d1d8/public_dev/src/style/comment.scss)

| 역할 | 토큰과 기본값 | 적용 위치 |
| --- | --- | --- |
| 페이지·본문 | `--background` `#f1f1f1`, `--card` `#ffffff`, `--foreground` `#333333` | 바깥 배경, 본문·메뉴·폼의 흰색 바탕, 기본 글자. `--card-foreground`는 `--foreground`를 참조한다. |
| 보조 표면·텍스트 | `--muted` `#efefef`, `--muted-foreground` `#666666` | 입력 배경, 보조 버튼과 댓글 배경, 작성일·개수·보조 설명 등 작은 글자. |
| 구분선·입력 경계 | `--border` `#dddddd`, `--input` `#747474` | 목록·표의 구분선과 입력 상자의 외곽선에 각각 적용한다. |
| 브랜드 | `--brand` `#3f87a6`, `--brand-foreground` `#ffffff` | 고정 헤더, 헤더의 굵은 블로그 이름과 아이콘, 메뉴·코드 박스의 청색 강조선. |
| 주요 동작 | `--primary` `#36738e`, `--primary-foreground` `#ffffff`, `--primary-hover` `#2b596f` | 원본의 검색창 배경, 로그인·저장·페이지 이동 버튼, 본문 링크. `--primary-hover`는 호버 상태의 진한 청색이다. |
| 선택·강조 | `--accent` `#eefaff`, `--accent-foreground` `#36738e` | 원본 댓글 입력의 옅은 청색과 카테고리 선택·현재 항목 강조. |
| 오류·삭제 | `--destructive` `#b33333`, `--destructive-foreground` `#ffffff` | 오류 안내와 삭제 버튼. 작은 오류 글자와 흰색 삭제 버튼 글자의 대비를 위해 원본 빨강 `#da4848`을 어둡게 조정한 값이다. |
| 주의 안내 | `--warning` `#fff3d4`, `--warning-foreground` `#624214` | 본문 바로가기와 주의 메시지. 원본의 황색 테두리 `#f6b73c`는 장식선으로 유지할 수 있다. |
| 키보드 포커스 | `--ring`은 `--primary`, `--ring-inverse`는 `--brand-foreground` 참조 | 밝은 표면에는 청색, 청색 헤더에는 흰색 포커스 표시. 버튼 테두리에서 띄워 인접 배경과 대비를 확보한다. |
| 모바일 메뉴 오버레이 | `--overlay` `rgb(255 255 255 / 50%)` | 모바일 메뉴를 열 때 뒤쪽 본문을 덮는 원본의 반투명 흰색. |
| 코드 배경 | `--code-background` `#eeeeee` | 인라인 코드와 코드 박스. 글자색은 기본 본문색과 코드 강조 색을 사용한다. |

- 구현 시 `src/app/globals.css`의 `:root`에 값을 두고 Tailwind CSS v4의 `@theme inline`에서 `--color-*`로 연결한다. shadcn/ui와 각 화면은 `bg-card`, `text-foreground`, `bg-primary`, `border-input` 같은 역할 기반 유틸리티를 사용한다. 보조 버튼 토큰은 `--secondary`에서 `--muted`, `--secondary-foreground`에서 `--foreground`를 참조한다. [shadcn/ui 테마](https://ui.shadcn.com/docs/theming)
- 일반 텍스트는 4.5:1, 큰 텍스트와 상태 식별에 필요한 아이콘·컨트롤 경계는 3:1 이상을 기준으로 검증한다. 원본 청색 헤더와 흰색은 4.02:1이므로 20px 이상의 굵은 로고와 아이콘에 사용한다. 작은 흰색 글자는 5.25:1인 `--primary` 배경에 배치한다. 오류와 선택 상태는 색과 함께 문구 또는 의미를 전달하는 표시로 구분한다. [텍스트 명도 대비](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [비텍스트 명도 대비](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- 코드 문법별 강조는 원본 `skycode`의 역할을 참고하고, 코드 배경에 맞춰 일반 텍스트의 명도 대비 기준을 적용한다. [원본 본문·코드 스타일](https://github.com/star4899/blog.skydown/blob/cf865f18db07028431b811f0887e72b1a5c3d1d8/public_dev/src/vue/views/view.vue)

## API 계약

| 경로 | 요청과 처리 기준 |
| --- | --- |
| `GET /api`, `GET /api/:category[/:subCategory]`, `GET /api/search/:keyword` | 목록의 `post`, `page`, `total`, `loginState`를 사용한다. 페이지는 `?page=`로 넘긴다. 빈 검색·분류 결과를 네트워크 오류와 구분한다. |
| `GET /api/:category[/:subCategory]/:idx`, `GET /api/modify/:idx` | `post[0]`에서 상세·수정 데이터를 읽는다. URL의 숫자 `idx`와 변경·삭제 API가 `_id` 필드로 주고받는 글 UUID를 구분한다. 비공개·삭제·미존재 글과 세션 만료 응답을 별도 상태로 처리한다. |
| `GET /loginCheck`, `POST /api/login`, `POST /api/logout` | `loginState` 응답과 세션 쿠키 기반 인증을 유지한다. 로그인 본문은 `id`, `password`, `grecaptcha`다. Next.js가 세션을 검증하고 만료된 세션의 보호 화면 접근을 차단한다. |
| `POST /api/write`, `PUT /api/update`, `DELETE /api/delete` | 글 본문에 `author`, `title`, `category`, `subCategory`, `content`, `auth`, `date`, `fixed`, `complete`, `view`, `images`, `files`를 유지한다. 수정·삭제는 `_id`를 사용한다. 삭제는 서버의 `view` 변경 결과를 반영한다. |
| `PUT /api/reply-write`, `PUT /api/re-reply-write`, `PUT /api/reply-modify`, `DELETE /api/reply-delete` | `_id`는 글, `idx`는 최상위 댓글, `slaveIdx`는 수정·삭제할 답글 번호다. 답글 작성의 `replyToId`는 서버가 확인하고 대상 표시 이름을 `originUser`로 응답한다. API 경계에서 `{br}`와 실제 개행을 변환하고 화면에는 텍스트와 줄바꿈을 렌더링한다. |
| `POST /api/imgUpload[/prepare]`, `POST /api/fileUpload[/prepare]` | 관리자가 `/prepare`에서 서명된 업로드 주소를 받아 Supabase Storage에 직접 전송하고, 기존 경로에서 업로드를 확정한다. 확정 응답 배열은 `filename`, `originalname`, `mimetype`, `size`를 유지한다. 기존 multipart 요청에는 배포 플랫폼의 요청 한도도 적용된다. |
| `GET /temp/:name`, `GET /upload/:name` | 새 이미지의 편집 중 미리보기는 `/temp/`, 저장된 본문과 다운로드는 `/upload/`를 사용한다. 선택한 첨부의 원래 파일명과 크기를 유지하고, API의 `registered`는 DB의 첨부 연결 상태에서 계산한다. |

글·댓글의 성공과 실패는 HTTP 상태와 응답의 `type`, `msg`, `post`, `reply`를 함께 확인한다. 기존 소비자가 사용하는 응답 필드와 오류 안내를 유지하고, 브라우저 응답에는 화면에 필요한 필드만 포함한다. 원본 Vue에는 `x-xsrf-token` 전송 코드가 있지만 Express의 로그인 확인은 `loginState`를 반환한다. Next.js의 변경 요청 보호는 아래 인증 설계를 따른다. [Vue 요청 헬퍼](https://github.com/star4899/blog.skydown/blob/cf865f18db07028431b811f0887e72b1a5c3d1d8/public_dev/src/vue/plugin/index.js) · [Express GET 계약](https://github.com/star4899/blog.skydown_server/blob/4adb5150d2ccecdf7558f204ffd22458922cef1e/src/routes/get.ts)

## 구현 설계

### 라우트와 렌더링

- `src/app`의 공통 레이아웃에서 헤더·본문·푸터를 제공한다. `/`, `/login`, `/write`, `/modify/[idx]`, `/search/[...keyword]`를 두고, 나머지 카테고리·상세 경로는 하나의 해석 규칙을 공유한다. `/modify/other`처럼 전용 패턴에 맞지 않지만 원본 카테고리 패턴에 맞는 주소는 공통 해석 규칙에 넘긴다.
- 목록·상세의 Server Component는 요청의 세션을 확인한 뒤 앱 내부 데이터 함수를 직접 호출한다. 같은 함수를 Route Handler에서도 사용한다. 세션에 따라 달라지는 HTML·RSC·API 응답은 공유 캐시에서 제외한다. 클라이언트 컴포넌트는 검색·탐색, 로그인 폼, 댓글 변경과 글 편집기에 한정한다. 로그인·로그아웃과 변경 성공 시 관련 화면 데이터를 다시 동기화한다.
- 보호 화면은 서버 렌더링 전에 세션을 검사한다. 로그인 성공 후에는 원본처럼 이전 내부 화면으로 돌아가고, 직접 로그인 주소를 연 경우 내부 이력이 없으면 `/`를 사용한다. 검증되지 않은 외부 주소를 로그인 복귀 대상으로 받지 않는다.
- 공개 글의 제목, canonical, 설명과 공유 이미지는 현재 주소와 사용할 수 있는 공개 데이터로 설정한다. 비공개 글이나 인증 화면의 본문을 공유 메타데이터에 넣지 않는다. 기존 manifest·파비콘과 공개 SEO 응답은 전환 직전 실제 서비스와 대조한다. [Next.js 메타데이터](https://nextjs.org/docs/app/api-reference/functions/generate-metadata)

### 에디터 및 사용자 상태

- 편집기는 브라우저 DOM을 사용하는 단일 클라이언트 컴포넌트로 둔다. 저장한 HTML 표시, 선택 범위와 커서 복원, 입력·붙여넣기·실행 취소, 포커스 이동, 리스너 정리를 한곳에서 다룬다. 새 글을 저장한 뒤 수정 화면에서 동일한 표현을 다시 편집할 수 있어야 한다.
- 글자 크기·색·강조·정렬, 위·아래 첨자, 스타일 제거, 링크·인라인 코드, 코드·배경·테두리 박스, iframe, 이미지 삽입·삭제와 파일 선택을 원본 순서대로 이관한다. 저장 시 본문에 사용한 임시 이미지 주소를 `/upload/` 기준으로 바꾸고, 체크한 첨부만 전송한다. 안전한 태그·속성·프로토콜 범위에서 원본의 `skycode`, 박스, iframe 표현을 유지한다.
- 초기 조회는 서버 값에서 시작하고, 댓글 등의 변경 결과는 해당 글에만 적용한다. 글 폼과 편집 선택은 해당 컴포넌트가 관리한다. TanStack Query는 변경 후 조회 동기화가 필요한 곳에, Zustand는 탐색 메뉴처럼 실제로 공유하는 UI 상태가 필요한 곳에 사용한다.

### 서버 책임과 코드 배치

| Express 원본 | Next.js에서 맡을 위치 |
| --- | --- |
| `src/routes/get.ts`의 글 목록·검색·상세·수정 조회, `post.ts`·`put.ts`·`delete.ts`의 글·댓글 변경 | `src/app/api/`의 Node.js Route Handler에서 기존 경로와 메서드를 제공한다. 쓰기와 전용 경로는 명시적으로 정의하고, 가변 조회는 문서화된 주소 패턴만 허용한다. 검증·권한·조회·저장은 `src/server/`의 서버 전용 모듈에서 공유한다. |
| Passport, express-session, connect-mongo와 관리자 환경 변수 | Node.js 인증 모듈에서 관리자 자격 증명·reCAPTCHA를 검증하고 Supabase PostgreSQL에 세션을 저장한다. `/loginCheck`는 `src/app/loginCheck/route.ts`에서 제공한다. |
| Mongoose 연결, 글 모델, 날짜·검색·해시 유틸리티 | 서버 전용 모듈에서 Supabase Data API 클라이언트를 재사용한다. 공개 여부, 검색, 날짜, 댓글 비밀번호의 동작은 Next.js 서비스와 조회·변경 RPC에서 처리한다. |
| Multer, 임시 파일, 등록 시 파일 이동, 첨부 읽기 | Next.js가 업로드 권한과 첨부 상태를 확인한다. 파일 본체는 Supabase Storage에 저장한다. |
| EJS 봇 응답, 정적 파일, 파비콘과 `robots.txt`·`sitemap.xml` | 일반 방문자와 크롤러에 App Router 서버 렌더링으로 공개 글과 메타데이터를 제공한다. 앱 자산은 `public/` 또는 메타데이터 파일 규약에 둔다. 기존 URL에서 유효한 robots·사이트맵 응답을 제공하며, 사이트맵에는 공개 상태이고 삭제되지 않은 글만 넣는다. |
| Helmet, 신뢰 프록시, 본문 파싱과 공통 오류 처리 | Next.js와 배포 프록시에서 CSP·HSTS와 요청 크기 제한을 담당한다. 전달 헤더는 신뢰하는 프록시에서 받은 값만 사용한다. Route Handler에서 본문을 검증하고 API 오류 상태·메시지를 반환한다. 페이지 오류·미존재 상태는 App Router에서 처리하고 개발 도구 탐색 요청은 해당 경로에서 빈 응답으로 호환한다. |

글·세션·파일을 사용하는 코드는 서버 런타임에 둔다. Data API와 업로드 디렉터리의 준비 상태를 확인하고, 글 데이터는 요청 시 조회해 운영 DB 접근 없이 앱을 빌드할 수 있게 한다. [서버 진입점](https://github.com/star4899/blog.skydown_server/blob/4adb5150d2ccecdf7558f204ffd22458922cef1e/index.ts) · [Next.js Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers)

### Supabase Data API와 데이터 모델

- 브라우저는 기존 Next.js API를 호출한다. Next.js 서버는 서버 전용 `SUPABASE_URL`과 `SUPABASE_SECRET_KEY`로 만든 `@supabase/supabase-js` 클라이언트로 Data API를 호출한다. Supabase secret key는 RLS를 우회하므로 Next.js에서 관리자 세션과 리소스 접근 권한을 검증하고 키는 서버 환경에만 둔다. [Supabase Data API](https://supabase.com/docs/guides/api) · [Supabase API 키](https://supabase.com/docs/guides/getting-started/api-keys)
- dev와 live는 같은 Supabase 프로젝트의 비노출 `blog` 스키마를 공유한다. live 테이블명은 `blog_`로 시작하고 dev 테이블은 앞에 `dev_`를 붙인다. `DB_ENV=development`는 dev의 `dev_api`를, `DB_ENV=production`은 live의 `api`를 사용한다. 각 RPC는 자신의 환경에 속한 테이블만 참조한다. RPC는 호출자 권한으로 실행한다. 서버의 `service_role`에만 스키마 접근과 RPC 실행, 내부 테이블·시퀀스에 필요한 권한을 부여하고 `PUBLIC`, `anon`, `authenticated`의 블로그 RPC 접근은 차단한다. 공개용 조회 RPC는 공개된 활성 글의 필요한 필드만 반환한다. 스키마와 권한은 SQL 마이그레이션에서 관리한다. [Supabase 데이터 접근 제어](https://supabase.com/docs/guides/api/securing-your-api) · [Supabase 함수 권한](https://supabase.com/docs/guides/database/functions)
- 댓글 번호 발급과 저장, 카테고리 순서 변경, 글 저장과 첨부 연결은 작업마다 단일 변경 RPC에서 트랜잭션으로 처리한다. 파일 이동은 Next.js가 수행하며 RPC의 저장 상태가 확정될 때까지 파일을 보존해 재시도할 수 있게 한다. [Supabase RPC](https://supabase.com/docs/reference/javascript/rpc) · [PostgREST 트랜잭션](https://docs.postgrest.org/en/stable/references/transactions.html)

| 테이블 | 저장 구조 |
| --- | --- |
| `blog_categories` / `dev_blog_categories` | UUID 기본 키, 메뉴 이름, 주소용 `slug`, 정렬 순서, 상위 분류를 가리키는 `parent_id`. 상위와 하위의 두 단계로 구성하고 같은 상위 분류 안의 `slug`는 유일하게 유지한다. 최상위 분류의 `slug`도 유일하다. |
| `blog_posts` / `dev_blog_posts` | UUID 기본 키, 고유한 숫자 `idx`, `category_id` 외래 키, 제목·HTML 본문·작성자, 공개 상태, 상단 고정·작성 완료, 작성일·수정일·삭제 시각. 새 글은 선택한 최하위 분류를 참조한다. 이후 하위 분류가 생긴 경우 기존 글은 저장된 상위 분류를 유지할 수 있다. |
| `blog_comments` / `dev_blog_comments` | UUID 기본 키와 글 외래 키 `post_id`, 최상위 댓글을 가리키는 `parent_id`와 실제 답글 대상을 가리키는 `reply_to_id` 자체 참조 외래 키, 그룹 내 표시 번호, 닉네임·본문·비밀번호 해시, 작성·수정·삭제 시각. |
| `blog_attachments` / `dev_blog_attachments` | UUID 기본 키, 글 외래 키 `post_id`, 임시 업로드 소유 세션, 고유 저장 키, 이미지·파일 구분, 원래 이름·MIME 유형·바이트 크기, 표시 순서. 등록 전에는 소유 세션으로 조회하고 등록 시 글에 연결한다. |
| `blog_admin_sessions` / `dev_blog_admin_sessions` | 세션 레코드 UUID, 고유한 세션 토큰 해시, 발급·만료 시각. 관리자 세션을 검증하거나 폐기할 때 사용한다. |

- 새 글의 `idx`는 PostgreSQL IDENTITY 열에서 발급하고 고유 제약을 적용한다. 날짜는 `timestamptz`로 저장하고 화면에서는 한국시간으로 표시한다. `deleted_at`을 기준으로 글을 숨기고 삭제된 댓글·답글은 기존 화면과 같은 안내로 표시한다. [PostgreSQL IDENTITY 열](https://www.postgresql.org/docs/current/ddl-identity-columns.html)
- 최상위 댓글 번호는 글 안에서, 답글 번호는 최상위 댓글 안에서 유일하게 유지한다. 답글의 상위 댓글과 대상이 같은 글과 댓글 그룹에 속하는지 확인한다. 새 번호 발급과 저장은 해당 글 행을 잠근 트랜잭션에서 처리한다. 댓글 비밀번호는 개별 솔트가 포함된 해시로 저장하고 응답에서는 제외한다. [PostgreSQL 행 잠금](https://www.postgresql.org/docs/current/explicit-locking.html#LOCKING-ROWS)
- 페이지와 API의 공통 응답 변환에서 댓글 행을 `reply`·`slave`, 첨부 행을 `images`·`files` 구조로 조합한다. 댓글과 답글 응답에는 답글 대상으로 사용할 UUID를 포함한다. 등록 파일의 노출 여부는 연결된 글의 공개·삭제 상태로 판단한다. 제목·본문의 대소문자 무시 검색은 검색어를 문자 그대로 처리하고, 미완료 검색과 페이지당 10개, `idx` 내림차순을 유지한다.

### 관리자 인증과 세션

- 관리자 계정은 서버 환경 변수에서 읽고, Next.js가 reCAPTCHA의 Google 응답과 허용 호스트를 검증한다. 로그인 성공 시 새 세션 토큰을 발급하고 해시를 Data API를 통해 `admin_sessions`에 만료 시각과 함께 저장한다. 요청마다 2시간 만료 조건을 확인하고 만료된 세션은 정리한다. dev와 live는 서로 다른 쿠키 이름을 쓴다. 쿠키는 `HttpOnly`, 운영 HTTPS의 `Secure`, `SameSite=Lax`, `Path=/`를 사용한다. 로그아웃 시 서버 세션과 쿠키를 함께 폐기한다. [reCAPTCHA 서버 검증](https://developers.google.com/recaptcha/docs/verify)
- 관리자는 개설 후 새 앱에서 로그인한다. 상태 변경 요청은 설정된 공개 오리진과 일치해야 한다. 인증된 `/loginCheck` 응답에서 세션에 묶인 CSRF 토큰을 제공하고, 관리자 인증을 쓰는 변경 요청의 `x-xsrf-token`을 검증한다. 익명 댓글·답글은 동일 오리진 검증과 기존 UI의 비밀번호 흐름으로 처리한다.

### 파일 저장과 읽기

- 파일 본체는 dev의 `dev-blog-attachments`와 live의 `blog-attachments` 비공개 버킷에 저장한다. 관리자 인증과 CSRF 검증 후 생성한 서명 주소로 브라우저가 최대 10 MB를 직접 전송한다. Next.js는 같은 세션에 발급한 요청인지 확인하고 실제 저장된 크기와 MIME 유형을 확인한 뒤 첨부 행을 생성한다. [Supabase 서명 업로드](https://supabase.com/docs/reference/javascript/file-buckets-createsigneduploadurl) · [Vercel Functions 한도](https://vercel.com/docs/functions/limitations#request-body-size)
- 임시 첨부를 글에 등록할 때 같은 객체 키를 유지한다. 단일 Data API RPC가 첨부 소유권과 글·첨부 연결을 처리한다. 글 저장에 실패해도 임시 첨부를 재사용할 수 있다.
- `/temp/`는 업로드한 관리자 세션에, `/upload/`는 연결된 글을 볼 수 있는 사용자에게 60초 유효한 다운로드 주소로 이동시킨다. 이미지 외 파일은 원래 이름으로 다운로드한다. [Supabase 서명 다운로드](https://supabase.com/docs/reference/javascript/file-buckets-createsignedurl)

### 실행과 운영 전환

- 로컬에서는 `env/.env`와 실행 환경에 맞는 `env/.env.local` 또는 `env/.env.production`을 읽는다. Vercel은 Preview와 Production의 환경 변수를 각각 주입한다. [환경 변수 파일 규칙](../../AGENTS/web-tech-stack.md#환경-변수-파일)
- 저장소 루트를 Vercel의 Next.js 프로젝트로 빌드한다. Preview에는 `DB_ENV=development`와 검증 주소에 해당하는 `BLOG_ORIGIN`을, Production에는 `DB_ENV=production`과 운영 주소에 해당하는 `BLOG_ORIGIN`을 설정한다. 각 환경에서 reCAPTCHA가 해당 호스트의 요청을 검증하는지 확인한다. 화면·`/api`·`/loginCheck`·`/upload`·`/temp`의 공개 진입점은 같은 오리진에서 제공한다.

### DB 초기화와 배포 복귀

1. 공통 스키마와 원본 코드의 카테고리 기본값은 `supabase/migrations/`에서 관리한다. 환경별 SQL은 `supabase/dev/`와 `supabase/live/`에 둔다. 개발·스테이징 검증은 같은 Supabase 프로젝트의 dev 테이블과 합성 글·댓글·첨부를 사용한다. [Supabase SQL 관리](../../supabase/README.md)
2. 공통 SQL을 공유 프로젝트에 처음 적용할 때 두 환경의 테이블과 카테고리 기본값을 생성한다. 운영 전용 SQL이 있으면 `supabase/live/`에서 적용한다. 빈 목록과 검색, 첫 글의 주소·번호, 첫 댓글과 첨부를 스테이징에서 확인한 뒤 앱을 전환한다.
3. 배포 장애 시 Supabase DB와 Storage의 첨부를 보존한다. 정상 동작이 확인된 이전 Vercel 배포가 같은 스키마와 호환되면 그 배포로 복귀한다. 최초 전환에서 이전 서비스로 트래픽을 돌리는 경우에도 새 글과 첨부를 보존한다.

## 배포 전 확인 사항

- 원본의 비인증 오류 본문과 댓글 직렬화에는 비공개 본문이나 비밀번호 관련 필드가 포함될 수 있다. Next.js에서 권한 확인 후 안전한 필드만 응답하고, HTML·RSC·API·캐시에 세션·댓글 비밀번호·비공개 데이터가 잘못 노출되지 않는지 검증한다.
- 스테이징에서 서버 전용 Data API RPC의 호출을 확인하고, 공개 키나 사용자 역할로 블로그 RPC와 테이블에 접근할 수 없는지 검증한다.
- 원본 댓글 수정·삭제는 최상위 댓글을 문자열 `"0"`으로 표시하는 부분이 있고, 서버는 `slaveIdx`의 값 유무로 답글을 판별한다. 최상위 댓글과 답글을 분리해 검증하고, 요청 값은 서버가 의도한 숫자 식별자로 정규화한다.
- 새 스키마와 합성 데이터로 외래 키·유일성 제약, 공개·비공개 첨부, 임시 파일 접근, 저장 실패 후 재시도, 동시 글·댓글 작성과 다운로드를 확인한다.
- CSP와 reCAPTCHA 로딩, 전환 후 재로그인·세션 만료, 공개 글만 포함한 사이트맵을 스테이징에서 확인한다. 기존 SEO 라우트는 자리 표시 응답을 보내므로 신규 robots·사이트맵 응답의 실제 형식과 공개 범위를 검증한다.

## 구현 순서와 검증

단계별 작업, 선행 관계와 완료 기준은 [Next.js 블로그 개발 계획](./vue-to-next-migration-development-plan.md)에 정리한다.

| 순서 | 구현 범위 | 완료 기준 |
| --- | --- | --- |
| 1 | Supabase 초기 스키마·Data API, 카테고리 기본값, 공통 레이아웃과 원본 자산 | 빈 DB에 스키마를 적용하고 서버 RPC 권한을 확인한다. 분류 경로와 데스크톱·모바일 헤더·메뉴를 원본과 비교한다. |
| 2 | 인증·세션, 글 조회 API, 홈·분류·검색·상세, 메타데이터 | 같은 주소에서 새로고침, 뒤로가기, 검색·페이지 이동·오류를 확인한다. 게스트와 관리자, 로그인 실패와 만료를 검증한다. |
| 3 | 글·댓글 변경 API, 업로드·파일 응답, 댓글 UI, 관리자 카테고리 수정 | Supabase 스테이징 DB에서 글·댓글과 첨부의 변경을 검증한다. 관리자 카테고리 저장의 권한과 메뉴·글 화면 반영을 확인한다. |
| 4 | 작성·수정 폼과 에디터 | 새 글을 저장하고 수정 화면에서 다시 열어 툴바·미리보기·첨부 선택·실패·취소·저장을 원본과 비교한다. |
| 5 | 스테이징 통합과 새 운영 앱 전환 | Next.js와 Supabase에서 빈 상태와 첫 데이터 생성, 화면·API·세션·파일·SEO와 배포 복귀를 검증한다. |

- 운영 공개 화면과 Next.js를 같은 뷰포트·브라우저·폰트·DPR 조건으로 비교한다. 데이터나 관리자 세션을 맞춰야 하는 경우 원본 브랜치와 Next.js를 격리된 환경에서 같은 테스트 데이터로 실행한다. 데스크톱 `1440 × 900`, 모바일 `390 × 844`, 경계 `1023px`·`1024px`에서 홈, 메뉴 열림, 검색, 상세·댓글, 로그인, 인증된 작성·수정 화면의 캡처와 불일치 원인을 기록한다. 주요 배치·문구·동작 차이는 수정한다. 아이콘과 접근성을 위해 조정한 색은 각각의 설계 기준으로 판정한다.
- Vitest로 경로 해석·검색 인코딩·댓글 개행·첨부 변환을, Testing Library로 입력·메뉴·댓글 상태를, 실제 브라우저로 편집기 선택·포커스·multipart·세션·뒤로가기를 검증한다. 쓰기와 삭제는 격리된 테스트 데이터에서 실행한다. 루트 `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `git diff --check`까지 통과해야 한다. [프로젝트 검증 지침](../../AGENTS/web-test.md)
