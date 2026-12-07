# Skiftlista in the app

This ExecPlan is a living document. The sections Progress, Surprises & Discoveries, Decision Log and Outcomes & Retrospective must be kept up to date as work proceeds. It follows `PLANS.md` in this repository.


## Purpose / Big Picture

Kvarteret's bars plan their shifts in Skiftlista. Leaders plan on the website; volunteers use this app. After this change a volunteer opens the "Skift" tab and can see their own shifts, report that they cannot come, answer which shifts they want, can or cannot take in weeks that are still being planned, take a free place in their own bar, or ask for a shift a leader then decides on. A skiftleder can also turn off that they train others.

To see it working, run Kvarteret Personal locally with its dev seed (Skiftlista PRs kvarteret/kvarteret-personal#146 to #153), point the app at it with `EXPO_PUBLIC_INTERNKORT_BASE_URL=http://<your machine>:8001/api/v1/mobile-card`, sign in as a seeded volunteer and open the Skift tab.


## Progress

- [x] (2026-12-07) Branch `feat/skiftlista` from `development` (74eb289). Files of the earlier branch `feat/skiftlista-mobile` brought over as a starting point; its generated Personal client, generator script, course section and progress bar left out; `package.json`, `biome.json` and `README.md` kept as on `development`.
- [x] (2026-12-07) Data layer: response schemas in `src/features/shifts/domain/shiftsSchemas.ts`, errors as Personal's codes in `domain/shiftsError.ts`, `fetch` with token renewal in `data/shiftsRequester.ts`, the routes in `data/shiftsRepository.ts`. 6 tests pass.
- [x] (2026-12-07) Domain: day and time labels in Oslo time, tabs, the wish calendar built from the new wish list, and who may choose to take trainees (`domain/shiftsView.ts`, `domain/wishCalendar.ts`, `domain/shiftNotice.ts`).
- [x] (2026-12-07) Hooks in `vm/`: queries per list (`useShiftsQueries.ts`), one action runner with the volunteer's actions (`useShiftActions.ts`, `shiftActions.ts`), the wish month and saving answers.
- [x] (2026-12-07) Screens on the new data: Mine with absence and qualifications, Ledige with take or ask, the place screen, and the wish calendar with three answers. Personal's codes become texts in `ui/components/ShiftsErrorText.ts`; all texts in `no` and `en`.
- [x] (2026-12-07) Tests for data, domain, hooks and screens: 358 pass. `biome ci`, `tsc --noEmit`, `check:style-exceptions`, `lint:architecture` and `api:check` pass.
- [ ] Tried against a local Personal.


## Surprises & Discoveries

- Observation: the app already follows the phone's language. `lng: "no"` in `src/app/localization/i18n.ts` is only the start value; `src/app/providers/LanguageProvider.tsx` switches to English on an English phone. Every text key exists in both `no` and `en`.
- Observation: Personal has no GET for weekday wishes or for a volunteer's week note, so the app cannot show what is stored. The wish calendar's "select all Fridays" sets an answer on each shift instead, which needs no weekday-wish route; the week note waits for a GET in Personal.
- Observation: Personal has no way to clear a wish answer, so "Fjern svar" is gone; an answer is changed, never removed.
- Observation: `dependency-cruiser` keeps routes thin (routes import screens only), so the route hands the notice on as a string and `ShiftsScreen` checks it with `isShiftNotice`.
- Observation: the earlier branch parsed no responses with Zod; rule 4 of `docs/architecture/FEATURE_FIRST_MVVM_LITE.md` requires it.


## Decision Log

- Decision: call Personal with `fetch` and parse with Zod in `data/`, like `features/auth/data/authRepository.ts`, not with a client generated from Personal's `openapi.json`.
  Rationale: `npm run api:check` in CI would compare a generated client with Personal's `develop` artifact, which has no Skiftlista routes until the Personal PRs are merged, so CI would stay red. The schemas follow `app/api/v1/mobile_shifts.py`.
  Date/Author: 2026-12-07.
- Decision: no swap requests, course sign-up, quota or samfunnettjeneste progress.
  Rationale: none of these exist in Personal's current Skiftlista; course sign-up was taken out of Skiftlista on purpose.
  Date/Author: 2026-12-07.
- Decision: a request for a shift in a published week is an answer "want" through `PUT /wishes`, and "cannot" takes it back.
  Rationale: that is how Personal records requests (a want set after the week was published).
  Date/Author: 2026-12-07.


- Decision: the place screen reads the place from the free-places list already in the cache and asks Personal's check route for the live answer.
  Rationale: Personal has no route for one free place; the volunteer always comes from the list.
  Date/Author: 2026-12-07.
- Decision: the trainee switches show for an approved skiftleder (both kinds) and an approved kokk, not for a skjenker who is not an approved skiftleder in the same bar.
  Rationale: Personal counts "trains new skjenkere" only for approved skiftledere (`facts.py`), so the switch would do nothing for anyone else.
  Date/Author: 2026-12-07.
- Decision: the tabs are Ønsker, Mine, Ledige, and the screen opens on Ønsker.
  Rationale: the wishes are what the leaders plan from and where volunteers spend most of their time; own shifts are checked now and then. After taking or asking for a place the app still goes to Mine or Ledige.
  Date/Author: 2026-12-07.


## Outcomes & Retrospective

The app side is built and passes CI locally. Not yet tried against a running Personal.


## Context and Orientation

The app is Expo/React Native with feature folders (`src/features/<feature>/{data,domain,vm,ui}`), TanStack Query for server state, Zod for parsing, i18next texts in `src/app/localization/translations.ts`, Uniwind `className` styling and shared primitives in `src/shared/ui`. The rules are in `docs/architecture/FEATURE_FIRST_MVVM_LITE.md` and checked in CI by `.github/workflows/code-quality.yml`.

Personal's routes for one volunteer are under `{EXPO_PUBLIC_INTERNKORT_BASE_URL}/shifts` and use the mobile-card bearer token from `SessionProvider` (`getSessionToken`, `renewSessionToken`):

    GET  /groups                          the volunteer's bars
    GET  /placements                      their own placements
    GET  /free-places?first&last          free places, with action take|request and requested
    GET  /places/{id}/check               what taking a place would give
    POST /places/{id}/placement           take a place
    POST|DELETE /placements/{id}/absence  report or withdraw absence (optional message)
    GET  /wishes?month=YYYY-MM            shifts in draft weeks with the answer
    PUT  /wishes {answers}                set answers (204)
    GET  /qualifications                  own qualifications with takes_trainees
    PUT  /qualifications/{g}/{kind}/takes-trainees

Errors are `{code, data}` with status 401, 403, 404, 409 or 422.


## Concrete Steps

From the repository root, with Node 24.16 (mise):

    npx biome ci .
    npx tsc --noEmit
    npx jest --ci
    npm run check:style-exceptions
    npm run lint:architecture
    npm run api:check


## Validation and Acceptance

Against a local Personal with the dev seed: the Skift tab shows the volunteer's shifts; a draft-week answer in the calendar is saved; a free place in the own bar can be taken; a place in another bar shows "be om skiftet", and after asking, the leader page shows "1 spør om skiftet"; reporting absence shows on the leader page; a skiftleder can turn off "Lærer opp nye". All with the phone in Norwegian and in English.


## Idempotence and Recovery

All changes are in `src/features/shifts`, the route files and the texts. The earlier branch `feat/skiftlista-mobile` is untouched and stays as reference.


## Interfaces and Dependencies

No new packages. Uses `zod`, `@tanstack/react-query`, `react-i18next`, `expo-router` and `@/shared/*` as the rest of the app.
