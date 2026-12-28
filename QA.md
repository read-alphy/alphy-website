# Alphy frontend QA

Use Node.js and npm. Run the commands from `alphy-website`.

```sh
npm ci
npx playwright install chromium --only-shell
npm run qa:agent
```

The QA agent checks the app and test types, runs ESLint and Vitest, and builds a temporary production copy. It starts two local servers. Playwright uses separate browser contexts for each test. A failed check stops the command and returns a nonzero exit code.

## Review a run

- Open `qa-output/3440/gallery.html` for the screenshots. Select a screen to see the original PNG.
- Run `npm run qa:report` to see each test, its steps and its attachments. Open the trace for a failed test.
- Run `npm run qa -- reader.spec.ts --project=mobile` to repeat one group. Run `npm run qa:gallery` to rebuild the gallery from the last run.
- The next run replaces the results for that port. To keep reports separate, set `QA_PORT` to a free port. The API uses that port plus 100. For example, `QA_PORT=3441 npm run qa -- reader.spec.ts` writes to `qa-output/3441`.

## Interaction tests

| File | Actions and expected results |
| --- | --- |
| [Discovery](e2e/discovery.spec.ts) | Open recordings and Arcs. Search by phrase and URL. Open a timestamp. Apply and clear filters. Go back. Load more results. Recover after an outage. Check all navigation commands, keyboard focus, theme persistence, sign-out, FAQ, privacy, missing pages, fallback images and public HTML. |
| [Reader](e2e/reader.spec.ts) | Read, resize text, seek, minimize and resume playback. Check timestamp zero, selection actions, highlighting, long transcripts, downloads and translation status. Stream, stop, retry and follow a citation. Check all 16 Studio tools, custom prompts, history, visibility, bookmarks and Arcs. |
| [Library](e2e/library.spec.ts) | Check guest and owner access. Navigate tabs. Search, paginate, ask questions, change scope, and use citations. Create, reorder, edit, share and delete test Arcs. Check rollback and cancellation. Find, copy and download a Studio result. |
| [Accounts](e2e/account.spec.ts) | Register, verify, sign in, reset a password and return to a protected page. Check social sign-in errors, appearance, sign-out, balances, billing links, price calculations and checkout redirects. Check supported URLs, file validation, drag and drop, privacy and upload cancellation. |
| [Layout](e2e/layout.spec.ts) | Scan 18 page states with axe. Check visible control bounds on nine key pages at four additional widths. |
| [Unit tests](src/lib/__tests__) | Check parsers, timestamps, exports, API errors and a single retry after a token refresh. |

The two browser projects use Chromium at 390 × 844 with touch and 1600 × 1000 with a mouse. Extra checks use 320, 768, 1024 and 1920 CSS pixels. The tests fail on uncaught page errors. Review the images for legibility, overlapping controls, missing pictures and misplaced panels. These captures are evidence for review. They do not compare pixels with an approved baseline.

## Data and limits

[The local archive](e2e/archive.mjs) supplies fictional recordings for server and client requests. [Browser fixtures](e2e/fixtures.ts) simulate identity responses and block external HTTP traffic. Individual tests simulate streaming, uploads, media embeds, credit purchases and failure responses. They check what the app sends and displays. They do not verify live providers, real charges, email delivery or transcription quality.

For an additional read-only check, use `npm run qa:local` when the local app and API already run on ports 3000 and 8000. It checks the home page, Explore, and available public recording and Arc pages at 1440 and 390 pixels. It saves separate images in `qa-output/local`. Keep these images local. They can show local records.

The automated checks do not verify physical devices, Safari, Firefox, screen reader output or full accessibility conformance. No test deploys the app.
