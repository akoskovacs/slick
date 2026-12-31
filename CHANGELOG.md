# Changelog

## 0.3.0

- What a bot is writing shows while it writes it: a bot sends it over its `/api/events` socket.
- Whoever creates a channel manages it, and chooses who else does under the channel's settings, which they can now open. A team that owns a channel takes part in it: until now every one of its members could change the channel's settings, people and bots. An organization's administrators manage every channel they can read, as before.
- A team's channels are listed under the team in the sidebar, and teams come right after the channels.
- The administration says what the server is running: Slick, its commit, Kex, Erlang/OTP, Metro and Harmat. An image built by hand takes its commit from the `SLICK_COMMIT` build argument
- Administration is one place, in the menu under your name. An organization's administrators have its people, teams, channels and bots there, in place of the people dialog. Server administrators also have every account and bot: suspend and restore them, edit profiles, reset passwords, name other administrators, renew and delete bots. Signing out now also ends the tabs that are still open.
- An organization's administrator can make a link to invite people with, and copy it with words for an email. Whoever opens it makes an account or signs in, and has joined.
- Bots are managed on one page, for their owners and for administrators, instead of in a dialog and in the administration
- Bots can send pictures and files, and read those sent with the messages they may read.
- Find people, channels, teams and organizations by name from the top bar, or with Ctrl+K. The sidebar lists only the people you have a chat with and the teams you are in, or that have something new for you, and a team's channels fold away.
- A picture opens in a viewer over the chat, with zoom and the ones before and after it
- Safer defaults, and settings for them in the administration. An account now takes an invitation link, only server administrators create organizations, and only an organization's administrators make teams and choose who is in them. The first two can be opened to anyone under Settings; the first account and the first organization of a new server need nobody's leave. The first account on a new server is its server administrator. A server that had people before gets one as it starts: whoever created its oldest organization, named in the log. Everyone can change their own password from the menu under their name, which signs their other sessions out.
- A server administrator can be saved as a bot's operator
- Administration and Change password look like the rest of the menu under one's name.
- A question answered with a button folds to one line that says what was answered, and unfolds to change it.
- Choosing a bot's operators is a tidy list with a clear button, and a bot that has none says so
- Clicks and messages sent while a page is still connecting are no longer lost. Building Slick now needs Kex 0.4.1 or newer.
- A form that asks several things, or offers many options, is answered again when Send is pressed: the answer was dropped
- Directory sync locks are gone from teams and profiles: no sync ever set them. A migration drops their two columns, `teams.external_id` and `users.managed`
- Security: a suspended person's bots are kept out with them. Removing somebody from an organization also removes their own bots and turns its invitation link off. A server administrator can no longer open private and group chats they are not in. Guessing passwords is slowed down: after five wrong ones each further attempt waits, up to a minute. Pages carry a Content-Security-Policy and cannot be framed. A bot's open connection ends when its token is renewed or it is deleted.
- A server administrator can open the files of an organization they have not joined, in the conversations they may read
