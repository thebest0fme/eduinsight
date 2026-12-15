# HANDOVER — 작업 인수인계

새 세션은 이 문서부터 읽습니다. 작업 단위가 끝날 때마다 **3. 현재 상태**, **4. 배포 상태**, **7. 작업 로그**를 갱신합니다.
근거 없이 추정한 내용은 적지 않고, 모르는 것은 "미확인"으로 둡니다.

최종 갱신: 2026-12-11

## 1. 세션 시작 체크리스트

1. 이 문서 → [README.md](README.md)(실행·규칙 위치·배포) → [DATA_SOURCES.md](DATA_SOURCES.md)(수집 근거) 순서로 읽기
2. `eduinsight/`(개발 폴더)와 `../github-upload/`(업로드용 복사본)를 비교해 미업로드 파일 확인 (4장 참고)
3. 코드를 바꾸기 전 `AGENTS.md` 안내대로 `node_modules/next/dist/docs/` 확인 (Next.js 16.5, API가 학습 지식과 다를 수 있음)
4. 검사: `npm run typecheck`, `npm test`, `npm run build`

## 2. 환경 제약 (바꾸지 말 것)

- 이 PC에는 **git이 없습니다.** 코드를 바꾸면 `../github-upload/` 폴더를 다시 만들고, GitHub 웹 화면(Upload files)으로 올리도록 안내합니다.
  - 웹 업로드는 한 번에 100개 파일까지. 점으로 시작하는 폴더(`.github`)는 "Create new file"로 경로를 직접 입력
  - 업로드 폴더에서 빼는 것: `node_modules`, `.next`, `data`, `public/data`, `tsconfig.tsbuildinfo`, `next-env.d.ts`, `AGENTS.md` (`.gitignore`와 같음)
- 공개 저장소(`thebest0fme/eduinsight`)에 **인증키를 넣지 않습니다.** 인증키·기관 이용 승인 없이 되는 방식만 씁니다.
- 사용자는 PC를 켜 두지 않습니다. 자동 갱신은 GitHub Actions에만 의존합니다.
- 저장소 활동이 60일 동안 없으면 GitHub가 예약 실행을 멈춥니다.
- 수집은 robots.txt 허용 경로만, 호스트별 초당 1회 이하, 첨부파일 다운로드 안 함.
- 로컬 Node: v26.14.0 (요구 22.13 이상). Actions는 Node 24.

## 3. 현재 상태

| 기능 | 상태 | 근거 |
|---|---|---|
| 교육부 보도자료 수집·검색어 추출·네이버 뉴스 연결 | 완료, 배포됨 | 12-10 배포 성공(메모) |
| IRIS·한국연구재단 공고 수집·분류 | 완료, 배포됨 | 〃 |
| 대학 교육혁신 행사 (전국 4년제 + 협의체) | 완료, 배포 여부는 12-10 업로드분 기준 | 89개 대학·219개 게시판 연결, 104곳 미연결(사유 표시) |
| **교육부 사업 공고 조회** (`/moebiz`) | 코드 완료·검증 완료, **미업로드** | 12-11 검증(7장) |
| **보도자료에서 사업공고 중복 제외** (`sameNotice.ts`) | 코드 완료·검증 완료, **미업로드** | 12-11 검증 |
| **화면 하단 제작자 정보** (`SITE.maker`) | 코드 완료, **미업로드** | 빌드 통과 |
| **행사: 전공설계·학사 유연화 주제 + 내 주제어** | 코드 완료·검증 완료, **미업로드** | 12-11 오후 검증(7장) |
| **행사: 서울대 학부대학·전공설계지원센터 게시판 추가** | 〃 | Academic Advising Forum 수집 확인 |
| **행사: 교육 전문 언론 보도로 보완** (`univNews.ts`) | 코드 완료·검증 완료, **미업로드** | 언론 RSS 6곳 접속, 12-11 수집에서 보도 11건(기본 주제 2건) |
| `src/config/laws.ts` 수정 (12-11 09:45) | 업로드 폴더에는 반영됨, GitHub 업로드 여부 미확인 | 무엇을 바꿨는지 기록 없음 |
| 뉴스·법령·KOSIS API 어댑터 | 구현, 실제 호출 미검증 | 인증키 없음 |
| 첨부(PDF·HWP) 텍스트 추출, 법령 조문·연혁, 통계 수치·그래프 | 미착수 | README 1장 |

## 4. 배포 상태

- 공개 사이트: https://thebest0fme.github.io/eduinsight/
- `.github/workflows/pages.yml`: 매일 07:00 KST에 수집 → 테스트 → 정적 빌드(`src/app/api` 삭제, `NEXT_PUBLIC_STATIC=1`) → Pages 배포. 수집 DB는 actions/cache로 이어받음. `main` 브랜치 push 때도 실행(`.md` 파일만 바뀐 경우 제외)
- 업로드 폴더 갱신: 2026-12-11. `github-upload`는 `eduinsight`와 같음(90개 파일, 해시 비교로 확인). GitHub에 실제로 올렸는지는 사용자 확인 필요
- 업로드할 파일: 아래 목록 + `src/config/laws.ts`(12-10 이후 업로드 여부 미확인이라 같이 올림)

**GitHub에 올릴 파일 (2026-12-11 갱신분)**

- 새 파일: `src/app/moebiz/page.tsx`, `src/lib/engine/sameNotice.ts`, `src/server/collectors/moeBiz.ts`, `HANDOVER.md`
- 바뀐 파일: `scripts/collect.mts`, `src/server/collectors/moe.ts`, `src/server/sources/collections.ts`, `src/server/sources/registry.ts`, `src/lib/types.ts`, `src/lib/staticApi.ts`, `src/lib/links.ts`, `src/config/site.ts`, `src/components/Shell.tsx`, `src/components/ui.tsx`, `src/components/AnnView.tsx`, `src/app/globals.css`, `src/app/api/announcements/route.ts`, `src/app/api/collect/route.ts`

**2026-12-11 오후 추가 갱신분 (위 목록에 더해 올릴 것)**

- 새 파일: `src/server/collectors/univNews.ts`
- 바뀐 파일: `README.md`, `HANDOVER.md`, `DATA_SOURCES.md`, `scripts/collect.mts`, `src/config/univEvents.ts`, `src/server/http.ts`, `src/server/sources/registry.ts`, `src/lib/engine/events.ts`, `src/server/collectors/univBoard.ts`, `src/server/collectors/univEvents.ts`, `src/server/sources/collections.ts`, `src/components/EventsView.tsx`, `src/components/prefs.tsx`, `src/components/ui.tsx`, `tests/events.test.ts`
- 가장 쉬운 방법: `github-upload`의 `src`·`scripts`·`tests` 폴더와 `README.md`·`HANDOVER.md`·`DATA_SOURCES.md`를 한 번에 올림(80개, 100개 제한 안)

**2026-12-15 갱신분:** `scripts/discover-boards.mts`, `src/config/univEvents.ts`, `src/config/univBoards.generated.json`, `src/server/collectors/univBoard.ts`, `src/server/collectors/univEvents.ts`, `src/server/collectors/univNews.ts`, `tests/events.test.ts`, `README.md`, `HANDOVER.md` → 올리는 방법은 같음(`src`·`scripts`·`tests` 폴더 + 최상위 .md 3개)

공개 사이트의 사업공고 메뉴는 `public/data/announcements-moe.json`을 읽습니다. 이 파일은 업로드 후 첫 Actions 실행(`npm run collect`) 때 만들어집니다.

## 5. 결정된 사용자 기준

- **대학 교육혁신 행사:** 교육혁신·대학혁신(행정혁신 포함) 행사. 2026-12-11부터 **전공설계·학사 유연화**(Academic Advising, 유연한 교육과정, 자율전공·무전공, 학생설계전공, 연계·연합전공, 융합교육)도 기본 주제. 그 밖의 주제는 이용자가 화면의 "내 주제어"로 각자 추가(브라우저 저장). 예) 에듀테크 소프트랩 성과공유회, Edu-Fair, AI 시대의 대학행정, 교육혁신 특별포럼, 미래수업포럼, 서울대 Academic Advising Forum. 조직명이 아니라 행사 형태 + 주제로 선별. 제외: 그 학교 구성원 대상, 학내 시상·기념, AI 등 역량 함양 교육, 학생 대상. 외부 공개는 본문 근거가 있을 때만 표시. 공개 판단 규칙을 바꾸면 `src/lib/engine/events.ts`의 `RULES_VERSION`을 1 올림.
- **교육부 사업공고:** 공고문이 HWP 첨부로만 올라오고 첨부 다운로드는 robots.txt가 금지 → 신청 자격은 "원문 확인 필요". 마감일을 알 수 없어 게시 후 45일이 지나면 "마감"으로 추정(화면에 추정이라고 안내).
- **보도자료 중복 제외:** 보도자료 제목에 공고·공모·모집·신청·접수가 있고, 사업공고와 14일 이내이며, 핵심 제목이 포함 관계이거나 글자쌍 유사도가 0.6 이상이면 보도자료 목록에서 뺌.

## 6. 미해결 질문·확인 필요

1. 협의체 3곳의 누리집 주소: 원격대학협의회, KACTL, 거점국립대총장협의회 (사용자에게 문의 중이었음)
2. 12-11 변경분과 `laws.ts`를 GitHub에 올렸는지
3. `moeBiz.ts`, `sameNotice.ts`에 단위 테스트가 없음 → 추가 여부
4. 사업공고 분류 규칙 검토: "고등교육 평가·인증 인정기관 재지정 신청사실 공고"처럼 공모가 아닌 공고도 `CALL` 규칙(신청)에 걸려 수집됨
5. 문서 갱신 필요: README 1장(12-09 기준, "메뉴 5개"), DATA_SOURCES의 대학 행사 행("서울·거점국립대 31개", 전국 확대 이전), IMPLEMENTATION_PLAN 3단계(IRIS 수집 완료인데 ⏳), NEXT_STEPS.md(12-09 기준 → 이 문서로 대체 가능)
6. 작업 폴더 루트의 `index.html`(12-10 09:04)과 `github-test/probe.yml`(접속 시험용)을 계속 둘지

## 7. 작업 로그

- **2026-12-09** 기본 화면·분류 엔진·인증키 없는 수집기(교육부 보도자료, IRIS) 완성 (README·IMPLEMENTATION_PLAN 기준)
- **2026-12-10** GitHub Pages 첫 배포 성공. 대학 교육혁신 행사 메뉴 추가 → 전국 4년제·협의체로 확대(`npm run discover`)
- **2026-12-11 오전** (이전 세션, 컨텍스트 97%에서 압축 실패로 종료) 교육부 사업 공고 조회 메뉴, 보도자료 중복 제외, 하단 제작자 정보, `laws.ts` 수정
- **2026-12-11 새 세션 검증 결과**
  - `npm run typecheck` 통과, `npm test` 78개 통과, `npm run build` 통과(`/moebiz` 포함 22개 경로)
  - 실제 교육부 사업공고 게시판 1쪽 수집(DB 복사본 사용): 공모 8건, 공고번호·첨부 이름 정상 추출(예: 교육부 공고 제2026-452호, 첨부 6개)
  - 중복 제외: 저장된 보도자료 35건 중 2건 제외(첨단산업 특성화대학 재정지원, 부트캠프 운영계획), 오탐 없음
  - 정적 모드 빌드(`NEXT_PUBLIC_STATIC=1`, API 제외)는 로컬에서 실행하지 않음 → Actions 첫 실행에서 확인 필요
  - `github-upload` 폴더에 바뀐·새 파일 18개 복사, 두 폴더 일치 확인. GitHub 업로드는 사용자가 진행
- **2026-12-11 오후** 사용자 문의: 서울대 Academic Advising Forum(12/16)이 행사 목록에 없음
  - 원인: ① 서울대는 본부 일반공지·입학처 게시판만 수집 중이었고 행사는 전공설계지원센터(advising.snu.ac.kr)·학부대학 게시판에만 게시 ② 주제 규칙에 Academic Advising이 없었음 ③ 그 게시판은 onclick(go_board_view)으로만 상세가 열려 상세 주소를 몰랐음
  - 조치: 서울대 학부대학 공지사항·전공설계지원센터 공지를 `MANUAL_BOARDS`에 추가, 기본 주제 "전공설계·학사 유연화" 추가(무전공·자유전공은 교육과정 혁신에서 이 주제로 옮김), go_board_view 상세 주소 해석, 협의체가 "○○대학교 ○○센터" 머리를 붙여 옮겨 실은 글 중복 제거와 행사일 보완
  - "내 주제어" 기능: 행사 형태가 있는 글은 기본 주제가 없어도 후보로 저장(`keepEvent(e, true)`), 화면에서 이용자가 추가한 주제어와 맞는 후보만 보여 줌(브라우저 저장, 공개 사이트에서도 동작). 후보 상세 조회는 게시판당 4건까지
  - 검증: 타입 검사 통과, 테스트 85개 통과, 빌드 통과. 전체 게시판 실제 수집(230개 중 222개 접속, 28초): 기본 주제 14건 + 후보 142건, 서울대 포럼 1건(행사일 2026-12-16, 대교협 재게시분에서 보완). 개발 서버에서 주제어 추가·삭제·필터 동작 확인(8건 → 24건)
- **2026-12-11 오후 (2)** 사용자 요청: 직접 접속이 안 되는 학교·부서는 언론 보도로 보완
  - 출처 검토(robots.txt 직접 확인): 한국대학신문·교수신문·유니프레스·베리타스알파·에듀프레스·교육플러스의 `/rss/allArticle.xml` 사용. 구글 뉴스 RSS(robots.txt 금지), 대학저널(AI 수집기 차단 표시·RSS 없음), 한국교육신문(RSS 0건)은 제외
  - 구현: `src/server/collectors/univNews.ts`(RSS 읽기, 제목에 같은 분류 규칙, 기관 찾기는 `config/univEvents.ts`의 `findOrg`·`ORGS`), `collectUnivEvents`에 합침(별도 수집 종류 없이 "univ"로 저장). 공개 여부는 항상 "확인 필요"(기사 요약의 "○○대학교 교수"를 학내 대상으로 오판하지 않도록 요약은 판단에 안 씀). 중복 제거는 `lib/engine/events.ts`의 `dedupeEvents`(게시판 > 협의체 > 언론, 같은 기관·30일 이내·제목 유사도 0.5), 수집 때와 목록 만들 때 모두 적용. 화면에 "언론 보도"·"게시판 미연결 대학" 표시, "언론 보도만"·"게시판 원문만" 필터
  - 검증: 타입 검사·테스트 89개·빌드 통과. 실제 수집: 언론 RSS 6곳 모두 접속, 보도 11건(기본 주제 2건: 서강대 AI중심대학 교육 성과 공유, 한국전문대학교양교육협의회 세미나). 개발 서버에서 "언론 보도만" 필터 확인
  - 한계: RSS는 최근 약 50건만 주므로 하루 한 번 수집이 쌓여야 범위가 넓어짐. 기관을 제목에서 찾으므로 틀릴 수 있음(목록에 없는 단체는 제목의 ○○협의회·○○학회 이름을 씀)
- **2026-12-15** 사용자 문의: 부산대 교수학습지원센터 '미래수업포럼: AI+X, 전공을 넘어 교육의 새로운 가능성으로'(12/15)가 누락
  - 원인: 분류 규칙은 문제 없음(제목 "12/15(화) 2026학년도 미래수업포럼 개최 안내" → 포럼 + 수업·교수법 혁신). 수집 범위 문제였음. ① 부산대 본부 첫 화면이 JavaScript라 자동 탐색이 게시판을 하나도 못 찾았고, 수동 목록에는 본부 공지/참여 게시판만 있었음 ② 자동 탐색은 첫 화면 링크로만 교육혁신 부서를 찾음 ③ 부서 사이트에서도 행사 이름 메뉴(미래수업포럼·학습성과포럼 등 소개 페이지) 5개가 시도 몫을 다 써서 공지 게시판까지 못 감 ④ 센터 루트(/)는 스크립트로 사이트를 고르고, 스크립트가 없을 때 가는 주소는 다른 사이트임
  - 조치: `MANUAL_BOARDS`에 부산대 교수학습지원센터 교수 공지사항 추가. `discover-boards.mts`: 첫 화면을 못 읽거나 교육혁신 부서를 못 찾으면 ctl·tlc·ile·celt·cte·iihe·innov·eduinno·ctl2 하위 도메인과 `/{sub}/index.do`·`/sites/{sub}/index.do`를 직접 열어 봄, 부서 사이트에서 행사 메뉴 3개 + 공지 3개로 몫을 나눔. 제목의 "12/15(화)" 같은 날짜를 행사일로 사용(`titleEventDate`, 본문이 포스터뿐인 글). 자동 탐색이 http로 찾은 게시판은 https로 읽음
  - 전체 재탐색(백업: scratchpad의 univBoards.generated.backup-1215.json, 이번에 못 읽은 이전 게시판 22개는 합쳐서 보존): 게시판 연결 대학 85→101곳, 게시판 205→252개, 교육혁신 부서 게시판 보유 56→77곳. 새로 연결: 부산대·건국대·명지대·서강대·충남대·전주대·국립부경대 교수학습/혁신 부서 등 30곳
  - 검증: 타입 검사·테스트 91개·빌드 통과. 실제 수집에서 미래수업포럼 수집 확인(행사일 2026-12-15), 기본 주제 행사 16→24건. http→https로 대구교대·덕성여대·배재대 게시판 3개 추가로 읽힘(동아대 2개는 robots.txt 금지, 루터대는 https 없음)
  - 남은 것: 자동 탐색이 학과 게시판(충남대 인공지능학과, 신라대 융합기술공학과)이나 후원소식 같은 관련 없는 게시판도 일부 골랐음. 분류 규칙이 걸러 내므로 결과에는 영향이 적지만 수집 요청은 늘어남
  - 한계(앞 작업): 내 주제어는 제목에 행사 형태(포럼·세미나 등)가 있는 글만 찾음. "학술대회"처럼 넓은 말은 대학 홍보 기사도 함께 걸림. 서울대 교수학습개발센터(ctl.snu.ac.kr)는 접속 실패로 미추가, 서울대 SNU 캘린더는 목록을 1건만 읽어 미추가
