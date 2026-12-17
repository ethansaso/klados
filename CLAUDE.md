# Klados

Web platform for learning to identify organisms through resources like collaborative visual guides built on a structured glossary (features, characters, traits) and a taxon hierarchy. Links to GBIF and iNaturalist for IDs, names, and media.

## Stack

TanStack Start (React 19, Router, Query) · Radix Themes · react-hook-form + zod · Drizzle ORM on Postgres · better-auth · nice-modal-react · Vite.

## Commands

- `npm run dev`: dev server on :3000 (Postgres via `docker compose up -d`, port 5434)
- `npm run typecheck` and `npm run lint`: what CI enforces; run both before calling work done
- `npm run db:generate` / `npm run db:migrate`: after schema changes in `db/schema/`
- There is no meaningful test suite yet; verify with typecheck, lint, and targeted scripts.

## Layout

- `db/schema/`: Drizzle tables. `db/` may only import from `db/`.
- `src/lib/domain/<area>/`: server logic as `service.ts` (transactions, invariants) → `repo.ts` (queries), plus `types.ts` and `validation.ts` (zod).
- `src/lib/server-fns/<area>/`: `createServerFn` wrappers that validate input and call a domain service. Curator-only writes use `requireCuratorMiddleware`.
- `src/lib/queries/`: React Query `queryOptions` factories.
- `src/routes/`: file-based routes. Folders prefixed `-` (`-components`, `-hooks`, `-external`) are route-private, not routes. `routeTree.gen.ts` is generated.
- `src/components/`: shared UI.

## Conventions

- **File order:** types → `UPPER_CASE` consts → other variables (schemas, `NiceModal.create` components) → functions. Prefer function declarations over arrow-function consts for helpers.
- **`types.ts` files hold only types.** Helpers go in their own files.
- **Backend layers**: `repo` holds database logic, `service` holds business logic, `serverFn` generally wraps service except in rare cases where additional logic is required.
- **Modals:** `NiceModal.create`, closed with `remove()`, plus an exported promise helper (`pickX`/`selectX`) that resolves to the result or `null`.
- **Forms:** label rows use `Label.Root` + `ConditionalAlert`, inputs spread `a11yProps(errorId, invalid)`. Notifications use `toast()` from `src/lib/utils/toast`.
- **Backend is resilient, frontend stays simple:** normalize or dedupe messy input (e.g. external names, repeated media ids) in the service layer instead of in every caller.
- **CSS:** It is preferable to make identically named, sibling CSS files that components import, rather than adding styles to the assets CSS directory. Avoid using "magic numbers" in place of Radix variables, except when no nearby Radix variables exist.
- **Formatting:** Prettier.

## Query options

- They live in `src/lib/queries/` as one `<entity>Queries` object per file of the same name (e.g. `taxonQueries.ts` exports `taxonQueries`), passed straight to `useQuery(...)`.
- Keys are camelCase and rooted at the entity whose mutations invalidate them: paginated lists `[root, "list", params]` (variants after `"list"`: `["users", "list", "admin", params]`), id-scoped `[root, id, "<name>"]`, separate collections nested by name (`["modifiers", "groups", "list", params]`), other lookups `[root, "<name>", params]`.
- Key-only members start with `key`: `keyAll` always, `keyAllFor(id)` when there are id-scoped entries, others only when several queries share them. Build keys from these, referring to the object by name (not `this`), and never write key arrays outside `src/lib/queries/`.
- Factories hold `queryKey`, `queryFn` and cache policy (`staleTime`, `retry`); `enabled`, `placeholderData` and context-specific `select` are spread in at the call site. Don't pass type arguments to `queryOptions`; they drop the key's tuple type.

## Comments

- Keep them brief. Only explain a non-obvious "why"; never restate a name or obvious logic.
- Describe what the code does, not where or why callers use it, and without pointing to other code for contrast. Never carry over task or conversation context.
- Write full sentences, without colons or fragments.
- Prefer {@link declarationWithIdenticalComment} to duplicating comments across files.

## Workflow

- Work is tracked as GitHub Issues.
- Never commit, push, or stage.
- For UI or UX changes, discuss the approach before building unless told to go ahead.
- Never permanently modify the local database.
- Never attempt to access, and especially never attempt to modify, the production server or database.
- Any time you attempt to make a claim about another tool during a discussion, you need to look up and verify your claim, or specify you don't have evidence.