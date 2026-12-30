# Working on Slick

Slick is a Kex application on Metro (the web) and Harmat (the database). Kex
looks like Ruby but is a statically typed, immutable, functional language:
Ruby and Elixir habits produce code that does not compile.

**Before writing or editing any Kex, run `kex --skill`** and read it, and
`kex --skill style` with it. It is the language guide the compiler carries, so
it describes exactly the Kex installed here. `kex --skill <topic>` goes deeper:
`functions`, `make`, `control`, `errors`, `modules`, `processes`, `testing`,
`style`, `tey`.

## While working

- Look names up, never guess them: `kex -s List`, `kex -s List.find`,
  `kex -s find`.
- Use the standard library, Metro and Harmat before writing your own.
- A task the project needs is a `command(...)` in `package.kex`, run as
  `tey <name>`. `tey help` lists them.
- Check after every edit: `tey build`.
- Run the specs: `tey test`, and `tey test:browser` for the ones in Chrome. One
  file: `tey test spec/teams.spec.kex`. One case:
  `tey test --only "<describe> > <it>"`.
- Run Slick: `tey server`, on http://localhost:4000.
- A change that matters to whoever runs Slick gets a changeset:
  `tey change --bump patch --message "What changed"`.

## Style

`kex --skill style` is the guide. What is easily missed:

- A function that fits on one line is `let f(x: T) -> R = expr`. Any other is
  `do ... end`, one long expression included.
- Types go in the `let`. A declaration of its own, `f : T -> R`, is only for
  a function of several clauses.
- Actions are imperative verbs (`Teams.addMembers`), queries are nouns
  (`unreadCounts`), and a `Bool` ends in `?`. The module carries the noun.
- `A or! E`, not `Result<A, E>`. A query has one clause on each line.

## Layout

- `src/main.kex` starts it. `package.kex` is the manifest, `tey.lock` is committed,
  and `ebin/` is build output.
- `app/` is `App.*`: `models/`, `services/`, `controllers/` (HTTP), `live/`
  (what a tab does), `views/` (Kex, with its `.ket` templates).
- `config/` is `Config.*`: the routes, the database, which part answers a live
  event.
- `db/` is `DB.*`. A table is declared in `schema/` and made in `migrate/`, and
  the server refuses to start when the two disagree. `migrations.kex` lists
  the migrations; one that has been released is never edited.
- `spec/` has the specs, and `spec/browser/` the ones in Chrome.
  `Spec.Support` makes a database and people for each example.
- `docs/kex-findings.md` has the Kex bugs met here, and the names chosen
  because of them.
