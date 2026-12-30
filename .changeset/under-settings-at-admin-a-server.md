---
bump: minor
---

Safer defaults, and settings for them at /admin. An account now takes an invitation link, only server administrators create organizations, and only an organization's administrators make teams and choose who is in them. The first two can be opened to anyone under Settings; the first account and the first organization of a new server need nobody's leave. When upgrading a server that has no administrator yet, run `tey admin <email>`: until then nobody can open /admin or create another organization. Everyone can change their own password from the menu under their name, which signs their other sessions out.
