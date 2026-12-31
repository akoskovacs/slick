---
bump: patch
---

Directory sync locks are gone from teams and profiles: no sync ever set them. A migration drops their two columns, `teams.external_id` and `users.managed`
