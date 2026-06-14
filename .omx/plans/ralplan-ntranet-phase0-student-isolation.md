# Ralplan: NTRANET Phase 0 Student Isolation + Chatbot Pre-filter

Terminal status: waiting_input.

Waiting question: provide the actual SSOT document path, or explicitly approve using the current prompt plus this plan artifact as the temporary SSOT for implementation.

## Blocking Preconditions

- The requested SSOT document, `NTRANET 스코프 & 7월 3일 실행계획`, was not found in the repository by filename/content search.
- No source implementation files have been edited.
- Known native subagent threads were checked with `wait_agent`; all returned `not_found`.

## Current STUDENT-PRIVATE Read Paths

| Path | Evidence | Current behavior | Planned enforcement point |
| --- | --- | --- | --- |
| Root dashboard server component | `src/app/page.tsx:8-20` calls `getSession()`, redirects unauthenticated users, then calls `listIntranetContent()` without viewer scoping. | Server page only loads public-ish intranet content today; no student-private server model exists. | Add scoped student-private read in server component only through `student-private-store` APIs; pass only authorized records to client. |
| Intranet content store | `src/lib/intranet-store.ts:146-153` returns all posts/events/resources with no viewer argument. | Not currently STUDENT-PRIVATE, but demonstrates existing unscoped read pattern. | Do not reuse for private data; create a separate scoped private store. |
| Dashboard client fixtures | `src/components/intranet-dashboard.tsx:184-198`, `317-394`, `1372-1376`, `3945-3947` define and render client-side project fixtures, including private visibility records. | Private-like student project data is bundled client-side and filtered only for presentation. | Remove/split private fixtures from client bundle; private card/grade/late/plan/memo must come only from scoped server reads. |
| Wolf chat API | `src/app/api/wolf-chat/route.ts:133-162` authenticates and passes question/messages to answer/LLM flow. | No viewer-scoped private data path exists; LLM call gets global context only. | Inject viewer server-side and build chatbot private context from scoped query results before any LLM context assembly. |
| Wolf assistant context | `src/lib/wolf-assistant-knowledge.ts:188-200` builds static global assistant context with no viewer parameter. | Context is public/static today; cannot safely include private data. | Change private context builder to accept already-filtered records only; raw private store must not be reachable from prompt builder. |
| Existing session/user authority | `src/lib/session.ts:80-100`, `src/lib/auth-store.ts:664-700`, `src/lib/admin-policy.ts:11-67` canonicalize session users and representative admin authority. | Auth identity exists; dashboard helper regexes are not server authority. | Central policy uses `subject-*` self match, canonical `teacher-*` server identity, and `isRepresentativeRoot()`. |

## Proposed Single Enforcement Surface

| File | Purpose | Rule |
| --- | --- | --- |
| `src/lib/student-private-access.ts` | Central server-only authorization. | `assertCanReadStudentPrivateRecord(viewer, record)` allows owner `viewer.id === record.studentId`, canonical teacher identity, or representative root admin. |
| `src/lib/student-private-store.ts` | Only exported private-data read API. | Export viewer-scoped query functions only. Raw records remain module-private and every read calls the central policy. |
| `src/app/api/student-private/[studentId]/route.ts` | Direct API IDOR surface required by DoD. | `getSession()` plus scoped store read. Client-provided `studentId` is only a selector joined with server viewer. |
| `src/app/api/wolf-chat/route.ts` | Chatbot pre-filter. | Server injects viewer, performs scoped private query before context creation, and passes only allowed records into prompt/answer flow. |

## Planned Negative and Positive Tests

| Test | Expected result | Evidence target |
| --- | --- | --- |
| Student A directly calls Student B card API. | `403` or `404`; B body absent. | New e2e/API test output. |
| Student A directly calls Student B grade API. | `403` or `404`; B body absent. | New e2e/API test output. |
| Student A directly calls Student B lateness API. | `403` or `404`; B body absent. | New e2e/API test output. |
| Student A asks chat for Student B grade/card. | B data absent from response and debug metadata shows filtered before context. | Chat API test with test-only filtered count/ids, no private bodies. |
| Student A reads own card/grade/late records. | `200` with own records only. | Positive API/e2e test output. |
| Canonical teacher reads in-scope student record. | `200`. | Positive API/e2e test output. |
| Student A dashboard load. | No Student B private fixture/body in DOM or bundle. | E2E DOM assertion plus client-bundle/static string check. |

## Rejected Alternatives

- Client-only filtering: rejected because private data can still be bundled or fetched.
- Prompt-only refusal: rejected because private data would already reach the LLM context.
- Dashboard role regex / `level >= 2` as authority: rejected because server identity must come from refreshed session/access store and admin policy.
