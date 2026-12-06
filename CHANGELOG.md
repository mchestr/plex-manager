# Changelog

Every notable change to Plex Manager, newest first. The format follows
[Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/), and versions
follow [Semantic Versioning](https://semver.org/). Each release is published as
the image `ghcr.io/mchestr/plex-manager:<version>`; `:latest` tracks `main`.

Every release has an **Upgrade notes** block, and its first step is always to
take a `pg_dump`: Prisma has no down migrations, so rolling back means
restoring the dump taken before the upgrade and running the previous tag. Read
the upgrade notes of every version you skip. `docs/releasing.md` describes how
a release is cut, and `docs/operations.md` how to back up and restore.

Pull requests never edit this file. Each adds its entry as a file under
[`changelog.d/`](changelog.d/README.md), and the release script merges those
files into the next version's section, so changes waiting for a release are
in `changelog.d/`. A pull request that touches `prisma/migrations/**`,
`lib/env.ts`, `docker/entrypoint.sh`, `Dockerfile` or `deploy/**`, or carries
the `breaking` label, must add one (the Changelog check); the `no-changelog`
label skips it.

## [0.14.0] - 2026-12-06

### Upgrade notes

- Take a `pg_dump -Fc` before you start the new release.
- **Discord commands:** run `register-discord-commands` after you deploy (`npm run register-discord-commands`, or `node scripts/dist/register-discord-commands.cjs` in the image), so Discord shows `/report` and stops offering `/mark badquality`.
- **Database:** this release adds the problem report fix ledger (`ProblemFixLedger`) and two columns on `ProblemReport` and one on `ProblemReportSettings`. The migration runs at start (or with `npm run db:deploy`).
- **Database:** this release adds members' swaps to the problem report settings (`ProblemReportSettings`: the mode, when it last changed and three limits) and the title to each fix ledger row (`ProblemFixLedger.titleKey`), filled in from each row's report. Members' swaps start Off. The migration runs at start (or with `npm run db:deploy`).
- **Members' swaps:** run Dry run for a couple of weeks and read each "Dry run" step on the reports before you choose On. On needs a recycle bin in Radarr and in Sonarr (Settings > Media Management), so a bad swap can be undone.
- **Database:** this release adds `replacedAt` to the problem report fix ledger (`ProblemFixLedger`), which the breaker for fixes that replace files counts. The migration runs at start (or with `npm run db:deploy`).
- The bundled Compose stack now runs Redis 8. Back up the Redis data volume before upgrading so you can restore the queue if you roll back.

### Added

- **Problem reports for the server admin:** Automations has a new first tab, Problem reports, that lists reports by Needs you, Fixing, Fixed and Closed. A report's page shows the timeline, each member's words and what Tautulli said, and offers Mark fixed and Close with a note, each with a note the member who reported it sees on `/report` and an internal note. The Automations badge counts the reports waiting for you, and the feature's switch is at the bottom of the tab.
- **Discord alerts for new reports:** when the bot is on, admins who linked Discord get a DM for each new report, with at most one message an hour about any one member's reports.
- **Swaps need approval:** a switch on a member's admin page that will keep automatic swaps of the copy for their reports waiting for you.
- **Problem reports, a better copy:** a member who reports a blurry or low-quality movie or episode gets a better copy when Radarr's or Sonarr's quality profile wants one: the search runs with the file in place, and the old copy keeps playing until the new one imports. A file the profile already counts as good enough gets "This is the best copy the server keeps", and the member can still send it to the server admin. A play their Plex app converted gets the playback tip first. A search that finds nothing closes the report as "No better copy right now", with **Ask the server admin** on Your reports.
- **Problem reports, one-tap fixes:** the server admin can run Look for a better copy from a report about a movie or an episode. It counts against the daily search cap.
- **`/report` in Discord:** members can report a problem with a title from Discord, with the same steps as the web: choose the title, what kind of problem and which one, then send it to the server admin. A show, and "Something else", continue on the web. `/watching` has a Report a problem button on each stream while problem reports are on.
- **Problem reports, missing episodes:** a member who reports missing episodes gets an answer when they haven't aired or aren't on the server (with a link to request them), and otherwise Sonarr looks for them, or Plex scans for files Sonarr already has. Nothing is removed.
- **Problem reports, one-tap fixes:** the server admin can run Look for the episodes or Refresh the details from a report. Fixes run in the job queue, within a daily search cap, and a breaker for fixes that replace files.
- **Problem reports, DMs:** members who made or follow a report get a Discord DM when it is fixed or closed, during the day in their zone.
- **Problem reports, Fix the Plex match:** when Plex matched a movie or show to another title than the one Radarr or Sonarr has for its file, the server admin can match it to the right title from the report. The fix searches Plex's agent by TMDB id, then by title and year, leaves Plex alone when another item already has that match (matching would merge the two), and matches back to what Plex had when the right ids don't show within a minute.
- **Problem reports, wrong details:** a member's report of a wrong title, poster or description on a movie Radarr has, or a show or episode Sonarr has, no longer waits for the server admin. It checks Plex's match against Radarr or Sonarr, then asks Plex to read the details again and messages the member. A match that differs, or an episode order Plex and Sonarr don't share, goes to the server admin.
- **Problem reports, Plex changes:** matches and refreshes share a cap of 20 an hour across every fix and trigger.
- **Report a problem from what you watched:** `/report` now lists what the member is watching now and what they watched recently, so most reports need no search. For a playback problem it asks whether anything else plays on the member's last player, and for a soft picture after a converted play it points to the playback guide first. Each report records the member's last play of the title and whether it has played to the end since its file was added, for the server admin.
- **Problem reports, members' swaps:** with members' swaps On (Automations > Problem reports, settings), a member can swap a copy that won't play right, looks filmed off a screen or has subtitles stuck on, from `/report` (in Discord, only the last two, since Discord doesn't ask about the member's player), and a report that a different title plays fixes the Plex match on its own when Radarr or Sonarr has another title for the file (within the server's Plex changes an hour, and for every member: a match changes no file). A member gets 3 swaps in any 7 days, members can swap a title once every 14 days, and the server allows 10 members' swaps a day; the server admin can change all three. A member swaps only titles they played in the last 30 days or are watching, and the sheet says how many swaps they have left, or why the report goes to the server admin instead. Swaps need approval on a member's admin page sends that member's swaps to the server admin.
- **Problem reports, Dry run:** members' swaps can run as far as finding the other copy, then go to the server admin, who sees the release it would grab and runs it in one tap. Members see the report as with the server admin throughout.
- **Problem reports, Does it play now?:** after a swap or a removal brought in a new copy, the member who reported it can say, within 7 days, whether it plays. Still broken puts the report back with the server admin with what's still wrong, and never starts another swap.
- **Problem reports, Swap the copy:** the server admin can swap a copy that won't start, or is wrong in a way a better copy wouldn't fix, for another release of the same quality or better from Radarr's or Sonarr's interactive search. The copy members have keeps playing until the new one imports, and the old release is then blocklisted. With no such release, nothing changes and the report says why.
- **Problem reports, Remove the file and search:** for a copy whose only other copies are lower quality, the server admin can delete the file and search for any copy the quality profile allows, behind a confirm that says which release is blocklisted, whether Radarr or Sonarr keeps the file in a recycle bin, and whether Plex may bring the title back as a new item.
- **Problem reports, the breaker:** both fixes count toward the breaker for fixes that replace files (5 an hour, 15 a day), and admins with a linked Discord get a DM when it trips.
- **Report a problem:** members can report a problem with a title from the new `/report` page: find a title in their libraries, pick what's wrong, add a note, and follow the report's status. A title has one open report at a time; a second member can follow it or add a different problem. Every report goes to the server admin for now. The feature is off until it is turned on, and Help and the Home help card link to the page only while it is on. Members' reports are listed in Your data and removed with the member.

### Changed

- **Problem reports off:** with the switch off, members who made or follow a report still see and can cancel it on `/report`.
- **Automations** now opens on Problem reports instead of Watchlist sync.
- **Discord `/report`:** the confirm now says what sending does, as on the web: **Look for them**, **Look for a better copy**, or **Send to the server admin**.
- **Problem reports, one-tap fixes:** a swap or a removal an admin starts gives up after 15 minutes if the title is still playing or downloading, instead of a day, and stops if that admin is no longer an admin when it acts. Turning problem reports off now stops only runs that haven't acted yet; one waiting on a new copy keeps going.
- Rewind now opens with watch time, favorite titles and one viewing habit. Members can share their poster from the last page or choose the full issue on the cover. The animated race appears when two shows trade the lead.

### Removed

- **`/mark badquality`:** `/report` replaces it. Earlier poor-quality marks stay, and `/mymarks type:badquality` still lists them.

### Fixed

- **Marks link to the right Radarr or Sonarr title:** a mark made from Discord or the admin assistant now finds its Radarr movie or Sonarr series by the TMDB, TVDB or IMDb id Plex holds for the item, instead of by title and year. A remake, a year that was off by one or a renamed title used to link to the wrong title or to none. Items on Plex's legacy agents link by the id in their guid, and a title Radarr or Sonarr doesn't have is still saved without a link.

## [0.13.1] - 2026-12-05

### Upgrade notes

- Take a `pg_dump -Fc` before you start the new release.
- Hosted ChatGPT sign-in uses the public app URL and its configured port. Register the callback shown in AI settings with OpenAI and set `OPENAI_OAUTH_CLIENT_ID` before connecting a hosted account.

### Changed

- Select **OpenAI (ChatGPT plan)** in a feature’s AI provider dropdown to connect or manage the shared account.

## [0.13.0] - 2026-12-05

### Upgrade notes

- Take a `pg_dump -Fc` before you start the new release.
- **New tables:** the release adds database tables for media cleanup. Media cleanup is off after the upgrade, and nothing is deleted until an admin turns it on and turns a rule on.
- **Kometa with `delete_collections: { configured: false }`:** add `managed: true` beside it. Without it, Kometa deletes the Leaving soon collections every run. plex-manager makes them again within the hour and shows a warning.
- **Same paths:** Plex and Radarr or Sonarr must see media at the same paths. Titles whose files are outside the Radarr or Sonarr folders are never deleted.

### Added

- Admins can connect ChatGPT in AI settings and use their plan for the assistant, Rewind, or conversation review.
- **Media cleanup** (Admin > Automations > Media cleanup): rules that find media nobody watches, a live preview with a reason for every title, and ten recipes to start from. A rule starts in Dry run and changes nothing until you turn it on.
- **Leaving soon:** matches wait for a grace period in a Plex collection on Home and on a new member page. Members can keep a title there. Then Radarr or Sonarr deletes them, inside a daily budget, after a fresh check for plays, Keeps and requests.
- **Protections, review and history:** global protections, admin exclusions, Review first batches and run history with audit rows. MCP tools to read cleanup state and change rules. Turning a rule on and approving deletions stay in the admin UI.
- **Members:** a Leaving soon page, a Home row and a Keeps list on Account.

## [0.12.0] - 2026-11-09

### Upgrade notes

- Take a `pg_dump -Fc` before you start the new release.
- **Email (optional):** set `SMTP_URL` and `EMAIL_FROM` on the web and worker containers to send email. A server with a login also needs `SMTP_USER` and `SMTP_PASSWORD`. See `docs/email.md`.
- **Unsubscribe links:** mail providers post to `/api/email/unsubscribe` from their own servers, and members open `/email/unsubscribe` from the email. If a CDN or a firewall in front of the app blocks countries or challenges bots, let both paths through. A new `NEXTAUTH_SECRET` stops every unsubscribe link already sent. See `docs/email.md`.
- **New optional variable:** `RETENTION_INACTIVITY_NOTICE_DAYS` (default 180) sets the age in days after which the app deletes a warning email record, once the member's inactive period is over. Records of an open inactive period stay at any age. See `docs/privacy.md`.
- **Inactive members:** this release adds the `InactivityNotice` table and new columns on `User`, `InactivitySettings` and `InactivityRun`, for the warning emails before removal. The migration only adds, so it needs no other step.
- **Warning emails:** `EMAIL_REPLY_TO` is also the envelope sender, so your mail provider must accept it as a sender. Set it before you send the test email.
- **Warning emails:** before you go back to a release older than the removal gate, turn automatic removal off. An older release ignores the removal dates the emails named and removes overdue members at once. Before you turn the emails on, follow the launch checklist in `docs/inactive-members.md`.

### Added

- **Email:** Admin > Settings > Email shows the mail server and sends a test email to you.
- **Email:** one-click unsubscribe (RFC 8058) for the access reminders, the warning emails before removal for inactivity. A link only turns the emails off and needs no sign-in. The test email now carries the unsubscribe link and the `List-Unsubscribe` headers, so you can try them.
- **Account:** an Email card with an Access reminders switch. It shows only while email is set up and the warning emails are on.
- **Email:** the warning emails before the inactivity sweep removes a member: a first warning, reminders and a last warning, each sent between 09:00 and 20:00 in the member's zone. No member gets one until an admin turns the warning emails on. A failed warning logs `inactivity_notice.failed`. See `docs/email.md`.
- **Email:** the test email now shows the first warning, with example dates.
- **Inactive members:** the page lists the members who wait for the removal date a warning named, the members the next run warns for the first time, and the members the app cannot email, with the reason. While warning emails are off, the last two lists show what turning them on would do. Recent runs show how many warnings each run planned, and a member's Overview tab shows their warning emails.
- **Inactive members:** warning emails before removal, 30, 7 and 1 days before by default, in a new Warning emails card. They are off until an admin turns them on, and they need email and Redis set up. The page alerts when warnings cannot go out, when warnings failed, and when the safety limit holds back members who wait.

### Changed

- **Email:** a mail server certificate that fails the check (expired, self-signed, or for another host) now counts as `refused`, not `temporary`, so a send is not tried again with the same certificate.
- **Inactive members:** with warning emails on, the run plans the warnings and removes a member only after their last warning. With them off, removals work as before. A member with no warning yet gets 30 days first. While they are on, a new number of days without a play must be at least twice the largest number of days before removal. Turning the emails off lets the next run remove members who have no sent warning yet, so turn automatic removal off first to stop removals.

### Fixed

- **Grant access after an inactivity removal:** a member can get access back through Grant access or a new Stripe subscription. That member now gets the full inactivity threshold again from that day. A sign-in with access already did this. Before, the grant cleared the end of access but did not record the return. The next member activity run then counted the member as inactive at once and removed them again.
- **Inactive members and a play in progress:** the daily last seen read now also reads the plays open in Tautulli at that moment. A member who is still watching, or left a play paused, counts as seen at the time of the read. Before, Tautulli counted a play only after it stopped, so a member who started a film late in the evening could lose access in the middle of it at the daily run. When Tautulli cannot list its open plays, the run stores the recorded plays but removes no one, and the run list on the Inactive members page says why.
- **Logs:** a line logged by a queue job, or by a route with no signed-in user, keeps the `userId` that the code logs, so the warning email lines name the member.

## [0.11.0] - 2026-11-04

### Upgrade notes

- Take a `pg_dump -Fc` before you start the new release.
- **New migration:** `20270123110000_add_brand_appearance` adds `Config.loginSubtitle`, `Config.accentColor`, `Config.brandAssetVersions` and the `BrandAsset` table. The image runs it at start.
- **Jellyfin removed (breaking):** Plex Manager is now Plex only. Keep the backup you take before the upgrade: the migration `20270123100000_remove_jellyfin` deletes data and cannot be undone. It deletes every Jellyfin invite and its usages, sets the joined-with service of each member who joined with Jellyfin to Plex when they also have a Plex account (else to none), and drops the `JellyfinServer` table, `User.jellyfinUserId`, `Invite.jellyfinLibraryIds` and `Subscription.jellyfinAccessStatus`. A member who has only a Jellyfin account keeps their row, Rewinds and history but can no longer sign in; remove them under **Admin > Members > Users** if they should go. The Jellyfin accounts and libraries on your Jellyfin server are not touched. The stored Jellyfin API key is dropped with its table but stays valid on the Jellyfin server: revoke it there, under **Dashboard > API Keys**.
- **Before the upgrade, find Jellyfin-only subscribers:** a member with only a Jellyfin account and an active Stripe subscription stays billed but has no access after the upgrade. List them on the database as it is before the upgrade, then cancel or refund each in **Admin > Members > Users** or the Stripe dashboard: `SELECT u.id, u.name, s.status FROM "User" u JOIN "Subscription" s ON s."userId" = u.id WHERE u."jellyfinUserId" IS NOT NULL AND u."plexUserId" IS NULL AND s.status IN ('ACTIVE', 'PAST_DUE');`
- **Variable no longer read:** `JELLYFIN_DEVICE_ID`. Remove it from `.env`.

### Added

- **Appearance settings:** Admin, Settings, System has an Appearance section for the server name, a login subtitle and an accent colour (`#RRGGBB`), which every button, link and focus ring takes in both themes, adjusted to stay readable. A Logos and images section uploads a wordmark, an icon, a favicon and a login background (PNG, JPEG, WebP or SVG by slot, up to 768 KB each), served from `/api/branding/<kind>/<version>`. The wordmark replaces the name in every shell, the icon replaces the monogram on the sign-in pass, the app icons and the link preview card, and the background fills the sign-in screen.
- **Remove Sonarr or Radarr:** each Sonarr or Radarr row that is set up in **Admin > Settings** has a Remove button, behind a confirmation that says what stops working. Removal deletes every stored row of that service, including old ones that still hold API keys, and writes an audit event.

### Changed

- **Sonarr and Radarr descriptions:** the connection rows say what each service feeds. Sonarr feeds the assistant's show lookups, Rewind's returning shows and Discord media links. Radarr feeds the assistant's movie lookups and Discord media links.

### Removed

- **Jellyfin:** Jellyfin sign-in, Jellyfin invites, the Jellyfin connection in **Admin > Settings**, turning Jellyfin accounts on and off with a Stripe subscription, member removal disabling Jellyfin accounts, and the Jellyfin instructions in onboarding and the Discord bot.

## [0.10.0] - 2026-11-03

### Upgrade notes

- Take a `pg_dump -Fc` before you start the new release.
- **Inactive members:** the run can now remove members who are exempt from the subscription. If you turned on automatic removal, read the list under **Admin > Inactive members** before the next daily run. To keep a member, exclude them on their page.

### Added

- **Assistant skills:** add a GitHub repository of Agent Skills (`SKILL.md` folders) in Settings, Assistant sources, Skills. The admin assistant lists them and follows the one that matches a request. Pin a tag or commit. See `docs/assistant.md`.

### Changed

- **Admin navigation:** the sidebar has ten items and no group headings: Overview, Assistant, Members, Announcements, Rewind, Discord, AI, Automations, Audit log and Settings. Each feature's controls are a **Settings** tab on its own page (for example **Admin > Rewind > Settings**), and **Admin > Settings** keeps only Connections, Billing and System. URLs are unchanged, and old `/admin/settings#<section>` links open the section's new page. The command menu jumps to section tabs, and every section tab shows a loading skeleton.
- **Database for assistant skills:** the database gets the `SkillSource` table. The next boot runs one automatic pass that re-encrypts the stored secrets, because a new secret column is added.
- **Knowledge base reads:** when GitHub rate-limits a knowledge base or skill read, the app waits a minute before asking GitHub again, instead of retrying on every message. A knowledge base pinned to a commit is cached at that commit.
- **Inactive members:** an exemption from the subscription no longer protects a member from the inactivity run, because it is about billing and not about use.

## [0.9.0] - 2026-11-02

### Upgrade notes

- Take a `pg_dump -Fc` before you start the new release.
- **AI activity:** Bookmarks to `/admin/llm-usage` need updating; the old path has no redirect.

### Added

- **Audit log:** **Admin > Audit log** lists every recorded event: who did it (a person or System), whom it was about, when, and a short summary. Filter by category, event, date range, person or member, and open an event to see its stored details. Support users can open the audit log too, but only admins see an event's stored details. Opening the audit log is itself recorded, at most once an hour for each viewer. A member's page has a new **Audit** tab with the events about or by that member.
- **Last seen:** a daily job reads when each member last played something on Plex from Tautulli. The users list shows it in a new **Last seen** column, which you can sort and filter (for example "Not seen in 180 days"), and the member page shows it on the Overview tab. Last seen never moves back, so a Tautulli that loses history cannot make an active member look inactive.
- **Inactive members:** **Admin > Inactive members** can remove Plex access from members who have not played anything for a number of days (180 by default). It is off until an admin turns it on. It never removes admins, the server owner, members with a role, exempt or paying members, or members that an admin excludes on their page. A scheduled run removes no one when more members qualify than its safety limit, or when Tautulli or Plex does not answer, or when Tautulli has recorded no play in 14 days. **Run now** asks you to confirm the number of members first. Each removal does the same as **Remove Plex access** and writes an audit row with the reason. See `docs/inactive-members.md`.
- **Conversation judge:** a second model can review admin assistant conversations and record what the assistant got wrong: a wrong or unsupported fact, a wrong or missing tool, an unneeded refusal or a misread question. Admins start a review from a conversation's page, or turn on a nightly review of changed conversations (off by default). Each finding points at its message and can be marked fixed, won't fix or a false alarm. The judge has its own model and daily spend cap, and never reviews members' Discord chats. So the judge can check answers, the assistant now stores each answer's tool calls with the conversation, redacted and encrypted, and they go when the conversation does.
- **MCP endpoint:** Plex Manager is now an MCP server at `/api/mcp`. Make a personal API token in Admin, Settings, API access, add it to Claude Code with the command shown, and Claude can run every admin action you can (make and send invites, look up members, change settings, retry jobs), with the same checks and audit entries as the admin UI. See `docs/mcp.md`.

### Changed

- **AI activity:** LLM usage is now AI activity, at `/admin/ai`.
- **Database for last seen and the audit log:** the database gets each member's last seen date and exclusion flag, the inactivity settings and run history tables, and two new audit log indexes (by person, and by member over time), so the audit log pages stay fast.

### Fixed

- **Stopping after a Redis restart:** `docker stop` could take the whole grace period and exit with 1 when it came soon after Redis restarted, or while Redis was down. A queue worker waited on a Redis connection that was still reconnecting, and closing the Redis connection waited on commands queued for a Redis it could not reach. While a worker's Redis connections are not both connected, it now closes without waiting for its running jobs (BullMQ's stall check hands those to the next worker), and the Redis connection closes at once. When a stop does run out of time, the `Shutdown deadline passed` log line now names the tasks still running and their phase.

## [0.8.0] - 2026-10-29

### Upgrade notes

- Take a `pg_dump -Fc` before you start the new release.

### Added

- **Affiliate invites:** members who watch a lot can apply to be affiliates on their Invites page. An admin approves them in **Admin > Affiliates**, and then they can make single-use Plex invites that expire after 48 hours. Their watch hours set how many invites they get in 30 days, and a server cap limits the affiliate invites for the whole server. The person who joins gets the libraries that the admin selected, with downloads off, and does not pay. The feature is off until an admin turns it on in **Admin > Affiliates > Settings**, which needs a library list, Tautulli and a Plex server. Turning it off, or changing the Plex server, cancels all open affiliate invites. See `docs/affiliate-invites.md`.

### Changed

- **Database for affiliate invites:** the database gets the tables and columns for affiliate invites. The new optional variable `RETENTION_AFFILIATE_DAYS` (default 365) sets how many days ended affiliate applications and unused affiliate invites are kept. The next boot runs one automatic pass that re-encrypts the stored secrets, because a new secret column is added.

### Fixed

- **Markdown tables:** assistant answers, saved conversations and announcements now render GitHub-flavored Markdown, so a table shows as a table (scrolling sideways when it is wide) instead of a line of pipes, and `~~strikethrough~~` and bare links work. A `#` heading shows as a section heading instead of plain text, and a footnote link stays on the page instead of opening the home page. The assistant's prompt says which Markdown renders, and the Discord prompt says Discord shows no tables.

### Security

- **Disabled members and Plex invites:** a disabled member who opens a valid Plex invite no longer gets the server shared again or a Stripe exemption. The redemption refuses the account before it counts the use, and the sign-in ends as it does for any disabled account.
- **Plex invites record before they share:** a Plex invite now records the member, their exemption and the use before it shares the server. If the share fails, the redemption removes that record and gives the use back. Before, a record that failed after the share left the person with access but no record and no exemption. If Plex's automatic accept fails, the redemption now stays, because the share exists: the member can accept it in Plex.

## [0.7.0] - 2026-10-28

### Added

- **Assistant page:** the admin assistant is now a page of its own, `/admin/assistant`, opened from **Assistant** at the top of the admin sidebar (and from the assistant button in the phone's top bar) instead of a side panel. Conversations are saved: the history beside the conversation (a sheet on phones) lists them by day, each one opens at its own address and carries on where it left off, and **Delete** removes one from your history. A new conversation offers a few questions to start with; Enter sends and Shift+Enter starts a new line. While AI features are off or no chat model is chosen, Assistant stays in the nav for anyone with saved conversations, and its page keeps them readable and deletable, saying why nothing can be sent. Admins and Support users see only their own history, and admins still review every conversation on the LLM usage pages. A conversation leaves the history 90 days after its last message (`RETENTION_ASSISTANT_CHAT_DAYS`), and removing an admin's role ends all of their conversations on the page. Member removal's dry run counts the saved messages too.

### Changed

- **No more assistant side panel:** the panel and its buttons in the sidebar and on Admin, Settings are gone; the Settings button opens the page. The model now reads a conversation's earlier turns from the server, never from the browser.
- **Privacy in admin settings:** the Privacy section now shows only when the daily sweep of old personal data last ran. The table of retention windows and **Run now** are gone. The `RETENTION_*_DAYS` variables still set the windows, and `docs/privacy.md` lists them.
- **Secret re-encryption without Redis:** an install without Redis now re-encrypts stored secrets at boot, as installs with Redis already did through the queue. To move to a keyring or rotate a key, put the new key first in `ENCRYPTION_KEYS` and restart. Then wait for `secrets.reencrypted` in the log before you remove the old key (`docs/operations.md`, "Encryption keys").
- **Watchlist sync has its own page:** Admin → Community → Watchlist sync (`/admin/watchlist`) now holds the watchlist sync switch and interval, which have left Settings. Under them are the figures and a table of every title members' watchlists have synced: the member, how its Overseerr request went and when, with a search by title or member, Status and Type filters, and sorting by title, member or date. It replaces the few recent titles the settings section listed, and opening it is audited as a listing of members' content.
- **Plain text across the app:** the text on member, admin, setup, Rewind, help and Discord bot pages follows ASD-STE100 Simplified Technical English. Descriptions that repeated their heading are gone.
- **A shorter README:** the README is now a short landing page in ASD-STE100 Simplified Technical English: what Plex Manager does, a Docker Compose install, the upgrade steps and a map of the guides. The development setup and checks moved to `.github/CONTRIBUTING.md`; the full upgrade procedure, the `db push` baseline commands and the notes from before 0.1.0 moved to `docs/operations.md`; the setup wizard steps moved to `docs/deployment.md`.
- **Entrypoint in `docker/`:** the image's entrypoint script moved from `docker-entrypoint.sh` to `docker/entrypoint.sh` in the repository. The image still runs it as `/app/docker-entrypoint.sh`, so a custom `entrypoint:` keeps working.
- **Node.js floor:** `engines.node` is now `^22.13.0 || >=24`, the versions that Prisma 7 and ESLint 10 support. The docs said 22.9, where `npm ci` fails in Prisma's preinstall. The image and CI already run Node.js 24.
- **Repository root:** the Renovate config moved to `.github/renovate.json` and the integration-test helper to `__tests__/helpers/integration.ts`. `.mise.toml` now pins only Node.js; its tasks repeated the npm scripts, and `mise run setup` still used `db:push`.
- **Plainer Rewind lines:** the archetype motifs, the poster lines and the token-free template lines say what the member's plays show, in short plain sentences, with no slogans or filler ("Much of your viewing started after dark." in place of "Up past the credits, every night."; "Earned from your own viewing." in place of "Wear it well."). Rewind, the setup wizard and the watchlist say "movie" and "show" in place of "film" and "series". The `rewind-2026.1` freeze lock is rewritten for it.

### Removed

- The **Security** section of Admin > Settings, with **Encrypt stored secrets** and **Check service rows**. Boot re-encrypts stored secrets. Each service's section still asks again for a key that the app cannot read. `npm run services:rows-audit` and `services:rows-apply` still find and fix a service with more than one active row.
- The **Privacy** card on Help. Account, Your data, still tells members what admins can see.
- The planning documents under `.agents/planning/` (about 12 MB of plans, mockups and fonts). Git history keeps them: read them at tag `v0.6.0`.
- The Dockerfile's `dev` stage. Nothing built it, and it could not build without a `DATABASE_URL`.
- The finished one-off codemods and their npm scripts: `codemod:spinners`, `codemod:icons` and `codemod:adapters`, and the barrel-import and framer-motion codemods. `codemod:tokens` stays.

### Upgrade notes

- Take a `pg_dump -Fc` before you upgrade. This release adds the migration `20270119000007_add_assistant_chat_history` (a title on assistant conversations and the `ChatConversationMessage` table, both encrypted at rest) and the optional `RETENTION_ASSISTANT_CHAT_DAYS` (default 90).
- **Assistant history starts empty:** the side panel never stored its conversations, so everyone's assistant history starts empty. Its conversation records end 90 days after they started (the new rule), and the existing `RETENTION_CHAT_CONVERSATION_DAYS` rule deletes them 180 days after that; their LLM usage keeps its cost.
- Run `npm run register-discord-commands` (`node scripts/dist/register-discord-commands.cjs` in the image) after the upgrade, because the slash command descriptions changed.
- Without Redis, the first boot after the upgrade re-encrypts each stored secret that is in plain text or under an older key. The app process does this work, and logs `secrets.reencrypted` when it finishes.

## [0.6.0] - 2026-10-28

### Added

- **Full screen for Rewind:** a Full screen control in the story's top bar. In the admin preview of a member's Rewind (Admin, Users, a member, Rewind) it lifts the story out of its frame to fill the screen in any browser, iPhone Safari included; where the browser supports it (Android, iPad and desktop browsers) it also hides the browser's bars, and on a member's own Rewind it shows only in those browsers. Esc, the browser's own exit or the control returns to the frame.

### Changed

- **Request limits on home:** the home page no longer shows the full tier table. Members now see their own tier, its limits, the requests they have left, and the hours to the next tier and its limits. Only admins see the full table, in Admin > Settings, Request limits. Discord `/mystats` already showed only these figures. The card gives the next tier's period when it differs from the member's own, and tells the member when it cannot read their limits. A one-day period reads "every day", not "every 1 days".
- **Rewind times are implicit:** Rewind no longer prints a time zone. The "Times in America/Chicago, the server's time zone" notes are gone from the bookends, clock, short list and centrefold pages, the desktop Notes, article mode, chart and table captions and the clock and centrefold share cards. Times and days are still counted in the member's Rewind zone (their saved zone, else the server's), and nothing on the page names it.
- **Tables on phones and tablets:** the users list and every other admin table, and the marks list on Account, now lay out by the room the table itself has, not the window's width, so the admin sidebar counts. A narrow table shows each row as a card: the name and its actions on top, then every other column under its own label in two columns (four on a tablet), with nothing hidden or unlabelled. The users list shows cards up to about 1,100 px and its table from there, with the Rewind column from 1,440 px; a long email is cut short in the table and shown in full on the card. While a table shows cards, its toolbar offers Filters (in a sheet) and Sort; beside a table, the filters sit in one row that no longer breaks into a block. The page is laid out before it loads, so a phone no longer shows the desktop table first.
- **No final cut:** a Rewind is final when it is generated. The back cover, cover, Notes, cards and home card no longer promise December or a "final cut" in January (the cover and cards read "Data through November 30"), the sign-off reads "See you next year" or "That was the year", and the template decks no longer say "so far". Rewinds made before this release keep their stored sign-off until they are generated again.
- **Hiding a title keeps the issue's days:** hiding or unhiding a title after 1 January no longer turns a 1 January to 30 November Rewind into a whole-year one; it reads the same days as before.
- **A lighter Rewind article:** article mode states each fact once. Each page gives its headline, a line and at most one small table, with no summary that repeats the table, no date range in a caption and no method lines ("Nobody is named", "Every reason here comes from what you watched"). Guess, Top shows and Top films get sections of their own. Every hour, day and month stays in the story's Table sheets and the desktop Notes.
- **Shorter template lines:** the template decks and the centrefold dedication end on a short line instead of describing the page or the method ("Here's to more of it.", "All in good fun." in place of "Every minute of it counted from your own history.", "Where you stand, with nobody named."), and never cite a count or share of zero ("0% of your viewing started after dark"). The Short list deck no longer repeats the total. A Regenerate or a hide writes a template-only Rewind's words from the current templates instead of reusing the stored ones.
- **About the words** in the story's Settings shows only when a model wrote some of the words.

### Removed

- The 1 January final cut (the scheduled rebuild of every Rewind with December), **Run final cut** on Admin, Rewind, the "now includes December" Discord message and banner, `npm run rewind:final-cut`, `rewind:final-cut-report` and `rewind:rollback-final-cut`, and `npm run rewind:validate -- --final-cut`.
- The admin Rewind **Gallery** (Admin, Rewind, Gallery), `npm run rewind:gallery`, the manual Rewind Gallery workflow and the story preview's `?page=` and `still=1`. The playground still previews a fixture's story and cards.
- The admin Rewind **Evals** page (Admin, Rewind, Evals). Evals stay on the command line (`npm run eval:rewind`, `npm run eval:rewind:select`), which now writes only its results file and no longer a `RewindEvalRun` row.
- The "Every word here comes from a template" line on the back cover, in article mode, in Why this?, in the desktop Notes and in Settings, the back cover's "Some of the words are written by AI" line and the Why this? provider line. Settings' About the words keeps the one AI disclosure.
- The admin **Prompts** page (`/admin/prompts`), the editable Rewind style guide and the playground's Style guide field: every Rewind is written in the same built-in voice. A style guide that was in use no longer applies to new copy, though a Rewind whose facts have not changed keeps the copy it has. Stored templates stay in the database, unused.

### Fixed

- **Assistant times in your own zone:** the admin assistant now gives times in your browser's time zone, both in its answers and under each message, instead of the server zone (UTC when no server zone is set). A browser zone the app does not know falls back to the server zone. Sonarr, Radarr, Overseerr, background job and library times reach it as local times too, and both assistants (web and Discord) now give plain local times without naming a zone or offset.
- **Rewind preview on phones:** the cover's colour field no longer spreads over the whole admin page behind the framed preview, and the "screen is small" article offer no longer covers the admin preview (its header already has Read as an article).
- **Standing in the credits:** the back cover's billing, its Notes and the Standing Table sheet name a percentile only in the top half, as the Standing page does, so no member reads "Standing: Top 84%".
- **Share in previews:** Share the poster and Change on the back cover of the admin preview and of a playground dry run opened nothing. They now open a sheet that says sharing is off in previews, and on an admin's own Rewind it links to that Rewind's share sheet.

### Upgrade notes

- Take a `pg_dump -Fc` before you start the new release. This release adds no migrations and no environment variables.
- **Final cut cancelled:** 0.2.0 to 0.5.0 keep a final cut scheduled for 00:30 on 1 January in the westernmost zone (the delayed `rewind:final-cut` job on the `rewind-batch` queue). The new worker removes it at start and every 10 minutes, and one it picks up first completes without doing anything. An older worker adds it again, and would run it, so upgrade every worker container before 00:30 on 1 January in the westernmost zone.
- **Sign-off and template lines:** a Rewind made before the upgrade keeps its stored "See you in the final cut" sign-off (or "The final cut lands in the new year") and its older template lines until it is generated again. An upgrade before 1 December needs nothing more, because the season-open run regenerates every Rewind; after it, a Regenerate from Admin, Rewind, or the member hiding a title, writes the sign-off again, since copy that mentions the final cut is never reused or kept, and renders a template-only Rewind's lines from the current templates. In a Rewind with model-written words, an older template line in a slot the model did not write stays until the Rewind's facts change. Until then `npm run rewind:validate` may count those older lines as model copy, because it compares each slot with the current templates.
- **`REWIND_STAGING`** now only gates the season-open rehearsal (`npm run rewind:season-open -- --rehearse`).

## [0.5.0] - 2026-10-27

### Added

- **Request limits on the user page:** the Overview tab of a Plex member shows their request tier, checked live: all-time watch time from Tautulli, the tier it earns, the hours to the next tier, and the quota Overseerr has for them now. A badge says whether the two match, and **Update Overseerr** writes the tier's quota for that one member, with the daily sync on or off. A step that fails is named (such as "Could not reach Overseerr"), and Overseerr admins and user managers, whose quotas Overseerr ignores, are marked **No limits**. See `docs/request-limits.md`.
- **App version in System information:** Admin > Settings, System now shows the running version from `package.json`.

### Changed

- **Admin settings open read-only:** each section of Admin > Settings now shows its saved values as a summary, with its status, Test connection and "Last saved", and an Edit button (Set up, when nothing is saved) opens its form in place. Save returns to the summary; Cancel and Escape ask before discarding unsaved changes, one section is edited at a time, and the browser asks before a tab with unsaved changes closes. The AI features, Stripe Subscriptions and Allow Jellyfin sign-in switches still take effect at once (Allow Jellyfin sign-in moved from the Jellyfin form to its row), and the other on/off settings are checkboxes saved with Save.
- **Rewind time zone:** a member's Rewind now reads their own clock by default. The first time a signed-in member opens the app, their browser's time zone is saved as their time zone (never over one already saved), so the busiest hour, after-dark share and other clock figures are no longer counted in the server zone, or in UTC when no server zone is set. The account page's time zone list now always saves a zone; the "Server time zone" entry is gone. Rewinds already made keep their times until they are made again; an admin can regenerate one from Admin, Rewind.

### Removed

- The member data export: the "Download my data" button on Account, Your data, and `/account/export`.
- Deleting an assistant conversation from Account, Your data, and the conversation list there. Single deletes of marks and watchlist items stay; conversations still age out under retention.

### Fixed

- **Member home on phones:** the home page no longer scrolls sideways. The "New on" poster row's hidden "(opens Plex)" labels escaped the row and widened the page by the row's full length (about 1,950 px at every width, desktop included). Long words (an email-style username in the greeting, a long server name, an announcement title or a URL) now wrap inside their card. The request-limits table keeps "200 h" and "/ 7 d" together and spaces its columns, the help card's links grow to fit a wrapped label, the top bar's links no longer wrap at tablet widths, and the loading skeleton uses the page's own layout, so nothing jumps sideways when the page loads.
- **Tab bars:** the tab row on the user page and in the AI settings no longer shows a vertical scrollbar where scrollbars are always drawn (Windows, Linux), and the active tab's underline shows at its full 2px.
- **Admin link for Support users:** the member app's top bar, account menu and mobile menu now show the Admin link to Support users, not only to admins, so they can reach the trimmed admin area and the assistant without typing the URL.

### Upgrade notes

- Take a `pg_dump -Fc` before you start the new release. This release adds no migrations and no environment variables.
- **Rewind time zone:** members' existing Rewinds keep their server-zone times. To recount one in the member's own zone, wait until they have signed in once (their browser zone is saved then) and regenerate it from Admin, Rewind.

## [0.4.0] - 2026-10-26

### Added

- **Admin assistant:** read-only tools over the app's own data (`get_app_invites`, `get_app_member`, `get_app_failed_jobs`), MCP servers an admin registers in Settings, Assistant sources (Streamable HTTP, an encrypted auth header, a switch per tool; a tool is off until switched on), and GitHub-backed knowledge bases the assistant searches and cites (`search_knowledge_base`, `read_knowledge_doc`). None of these are available in Discord. See `docs/assistant.md`.

### Changed

- **Billing statuses:** members who do not pay now read as one state, **Exempt**, in the Users table, the user's Billing tab and `/membership`; admins and the owner read **Not required**. "Comp" and "Grandfathered" are gone from the UI and docs, and "Grant comp access" is now "Grant access and exempt". `User.exemptReason` is now `User.exemptNote`, an optional free-text note shown under the badge. Access rules are unchanged.

### Fixed

- **404 status after a deploy:** a share link that shares nothing, an invalid Rewind year and a membership page the member lacks now answer 404 from the first request after a new build. Before, they showed the right page with status 200 until an admin saved a setting. The postbuild step (`scripts/build/prerender-status.mjs`) drops the 200 that `next build` stores with each prerendered page, which overrode the 404 proxy.ts sets.

### Upgrade notes

- Take a `pg_dump -Fc` before you start the new release, and check afterwards that `npx prisma migrate status` reports the schema is up to date. This release adds seven migrations: `20270117000001_p1111_subscription_jellyfin_access`, `20270117000004_p1114_retention_run`, `20270117000009_p1132_setup_claim`, `20270117000010_p1024_setup_step_ids`, `20270118000002_p111_encryption_canary` and `20270118000003_p113_drop_legacy_lock_tables` and `20270119000002_add_request_tiers_and_channel_stats`.
- **Exempt note migration:** `20270119000001_rename_exempt_reason_to_note` renames `User.exemptReason` to `exemptNote`, clears the `comp` and `grandfathered` values, and turns `invite` into `Joined by invite`. Who is exempt does not change.
- Adds the migration `20270119000004_add_assistant_sources` (the `McpServer` and `KnowledgeSource` tables). Run `npx prisma migrate status` after the upgrade.
- **Discord stat channels and request limits:** both are off after the upgrade. They replace the Windmill flows `f/mflix/discord_channel_status` and `f/mflix/sync_overseerr_quotas_from_tautulli_watchtime`. In Admin > Settings, turn on "Discord channel stats" (paste each channel's ID) and "Request limits", press "Update now" and "Run now" to check the result, then disable both Windmill schedules so the two do not fight over the channel names and quotas. Members with an Overseerr quota you set by hand: turn on "Set request limits by hand" on their user page before the first run, since the sync overwrites every other matched member's quota. Both jobs need Redis and a worker. See `docs/request-limits.md`.
- Take a `pg_dump -Fc` before you start the new release, and check afterwards that `npx prisma migrate status` reports the schema is up to date. This release adds seven migrations: `20270117000001_p1111_subscription_jellyfin_access`, `20270117000004_p1114_retention_run`, `20270117000009_p1132_setup_claim`, `20270117000010_p1024_setup_step_ids`, `20270118000002_p111_encryption_canary` and `20270118000003_p113_drop_legacy_lock_tables` and `20270119000003_add_user_role`. An install that already applied it under its first name, `20270119000002_add_user_role`, applies the renamed one as a no-op.
- **Light theme migration:** `20270119000005_drop_light_theme_flag` drops `Config.lightThemeEnabled`. Every signed-in user can now pick Dark or Light; Dark stays the default until they choose.
- Take a `pg_dump -Fc` before you start the new release, and check afterwards that `npx prisma migrate status` reports the schema is up to date. This release adds nine migrations: `20270117000001_p1111_subscription_jellyfin_access`, `20270117000004_p1114_retention_run`, `20270117000009_p1132_setup_claim`, `20270117000010_p1024_setup_step_ids`, `20270118000002_p111_encryption_canary` and `20270118000003_p113_drop_legacy_lock_tables`, `20270119000001_rename_exempt_reason_to_note`, `20270119000002_add_request_tiers_and_channel_stats`, `20270119000003_add_user_role` and `20270119000006_drop_prometheus_status`. An install that already applied it under its first name, `20270119000002_add_user_role`, applies the renamed one as a no-op.
- **Setup claim:** an install whose first-run setup is still unfinished must enter the one-time setup code to continue. Find it with `docker logs <container> | grep 'Setup code'`, or set `SETUP_TOKEN` to at least 16 characters; production refuses to start with a shorter one. Finished installs are unaffected.
- **Retention:** the first daily retention sweep deletes data past its window, including audit rows older than 400 days and Discord command logs older than 90 days. To keep more, set the `RETENTION_*_DAYS` variables (`docs/privacy.md`) before you deploy.
- **Stripe:** turning Stripe on now asks for confirmation when there are Jellyfin-only members who are not exempt.
- **Setup steps:** an unfinished setup resumes on the matching step.
- **Prometheus status removed:** the stored Prometheus status config (the `Prometheus` table, with its URL and query) is dropped and cannot be exported or restored except from your `pg_dump`, and the home page no longer shows the uptime strip or an outage notice. A setup that stopped on the Prometheus step resumes on the summary. Remove any `DEV_PROMETHEUS_*` variables from your `.env`; nothing reads them. The `/api/metrics` exporter and `METRICS_TOKEN` are unchanged.
- **Duplicate service rows:** reads of a service's active row now take the most recently updated one. Before you deploy, run `npm run services:rows-audit`; where a service lists a "read after this release" row that differs from the "read today" one, run `services:rows-apply` (after a dump) soon after the deploy to keep the row you want.
- **Deploy outside the Rewind season.** The encryption keyring and the worker role change how stored secrets are read and where the Rewind queues run, so deploy this release before the season opens on 2026-12-01 or after it closes on 2027-01-31, not while it is live.
- **Encryption keys (breaking):** a production server now refuses to start without a key for the secrets it stores. Before you pull this release, set `ENCRYPTION_KEYS="k1:$(openssl rand -base64 32)"` (a comma-separated `kid:base64` keyring; the first entry encrypts new writes). An install that already sets only `ENCRYPTION_KEY` keeps working and writes `enc:v2:legacy:` values; to move to a keyring, add `ENCRYPTION_KEYS` beside it, run Admin > Settings > Security > "Encrypt stored secrets", then remove `ENCRYPTION_KEY`. `ALLOW_PLAINTEXT_SECRETS=true` is the unsafe escape hatch: it starts without a key, stores secrets as plain text and warns at every boot. A boot check stops the server with `crypto.key_mismatch` when the key does not match the database, so a restore under the wrong key never serves. Keep every key in your password manager, never beside a dump; rotation and lost-key recovery are in `docs/operations.md` ("Encryption keys"). After the first boot with Redis the app re-encrypts stored plaintext in the background.
- **Worker role:** every running container must be on a 0.3.0 (P11.2 lease lock) or later release before you deploy this one, because its migration drops the `DiscordBotLock` and `WatchlistSyncLock` tables that older releases still use. `PROCESS_ROLE` (`web`, `worker` or `all`, default `all`) now picks what a container runs: one `all` container behaves as before; `web` serves requests only; `worker` runs the queues, schedulers and Discord bot and answers 404 for everything but `/api/health` and `/api/metrics`. Any other value stops a production boot. `docs/examples/docker-compose.workers.yml` runs web containers and one worker. While Redis is down, request-path enqueues fail fast with "the queue is unavailable" and the Stripe webhook answers `503`, so Stripe retries.
- **HSTS:** releases before this one sent `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` on every response. It is now one year with neither flag by default; browsers that saw the old header keep it until it expires. If your domain is on the preload list or your subdomains rely on it, set `HSTS_INCLUDE_SUBDOMAINS=true` and `HSTS_PRELOAD=true` (and `HSTS_MAX_AGE=63072000`) before you deploy.
- **Bare metal:** `npm run start:prod` now runs the standalone server (`node --env-file-if-exists=.env .next/standalone/server.js`, Node.js 22.9 or later); `npm run build` copies `.next/static` and `public` beside it. `example.env` is regenerated from `lib/env.ts`, so compare your `.env` with it, and every variable is listed in `docs/environment.md`. Discord account-linking links no longer fall back to `localhost` outside development: set `NEXTAUTH_URL` (or `DISCORD_PORTAL_URL`).

### Added

- Discord bot login safety: backoff between failed logins (30 s up to 30 min), no retries after a rejected token or disallowed intents (Admin, Settings, Discord shows "Login rejected"), a cap of 100 logins per rolling 24 hours, a destroyed client after every failed login, a kept gateway session across one failed lease renewal or a settings save that left the token alone, and `plex_manager_discord_*` metrics. If Discord reset your bot token, paste a new one in Admin, Settings, Discord (`docs/discord-bot.md`).
- Discord stat channels: a BullMQ job (every 10 minutes or more) that renames voice channels with live Tautulli numbers (server status, streams, transcodes, bandwidth, movies, shows, episodes). Channels and name formats are set in Admin > Settings; a channel is renamed only when its name changes, and Discord's `429` is left for the next run.
- Request limits: a daily BullMQ job that sets each member's Overseerr request quota from their all-time Tautulli watch time, with editable tiers, a per-member exclusion for quotas set by hand, a stored last run in Admin > Settings, and every Overseerr user paged (not only the first 100). Members see their tier, requests left, the hours to the next tier and the tier table on the home page and in Discord `/mystats`.

- A built-in **Support** role (`docs/roles.md`): an admin gives a user the role from the users list, and they get a trimmed admin area with the assistant's read-only tools and the users list, with no settings, connections, secrets, billing or member actions. Permissions are a typed list (`lib/permissions`), `isAdmin` stays the superuser, and `permissionAction` and `assertPermission` guard actions and loaders. Assigning or removing the role is audited (`USER_ROLE_CHANGED`), and so is every assistant tool call a Support user makes or is refused (`ASSISTANT_TOOL_CALLED`, `ASSISTANT_TOOL_DENIED`).

- Production deployment: `deploy/docker-compose.yml` for the published image, `docs/deployment.md` (compose, Caddy and nginx, the setup claim, bare metal, web and worker containers), `docs/domain-move.md`, and `docs/environment.md`, generated with `example.env` from `lib/env.ts` by `npm run env:docs` and checked in CI.
- At-rest encryption keyring: `ENCRYPTION_KEYS` with key ids and rotation, a boot check against the database, a background and on-demand re-encryption (Admin > Settings > Security), and settings that ask you to re-enter a secret the current keys cannot read instead of failing.
- `PROCESS_ROLE=web|worker|all` to run the job queue, schedulers and Discord bot in a separate worker container.
- Releases: this changelog, a release workflow that publishes the GitHub Release from a version's section when its `v*` tag is pushed, `scripts/release/prepare.mjs` to cut a release, and the Changelog check on pull requests.
- Member data export at `/account/export` (at most 3 a day; no tokens, hashes or Stripe ids), and item-level deletes of marks, watchlist history and assistant conversations from the new "Your data" section on `/account`.
- A daily retention sweep, with per-table `RETENTION_*_DAYS` overrides and an audited "Run now" in the new Privacy section of admin settings.
- Stripe for Jellyfin-only members: checkout without an email, and a subscription turns the member's Jellyfin account on and a cancellation turns it off.
- Discord replies for Jellyfin-only members. `/mystats` and the linked-role hours are computed from stored data.
- One active row per service: "Check service rows" (Admin > Settings > Security) and `npm run services:rows-audit` list any service with more than one active row, with each row's host, dates, connection result and the row the app reads today; `npm run services:rows-apply -- --dump <file> --keep <Table>=<id>` (or the same check after you confirm a dump) keeps the chosen row and deactivates the rest, audited. Every read of a service's active row is now ordered by its last update.

### Changed

- Every signed-in user can pick the Dark or Light theme under Appearance, with no admin setting to turn on first. Dark stays the default until the choice is saved. The "Light theme for members" switch in Admin > Settings is gone, and its `Config.lightThemeEnabled` column is dropped by the `20270119000005_drop_light_theme_flag` migration.
- The setup wizard is rebuilt: string step ids, "Skip for now" on optional steps, "Connect with Plex" instead of pasting a token, one service form, and a summary step that signs the owner in. Setup and admin settings save through the same flow.
- The assistants use the member's or the server's time zone and the app locale, and `<html lang>` follows the configured locale.
- The package is named `plex-manager`, to match the repository and the image.
- One lease lock (database or Redis) runs the Discord bot, watchlist sync, Rewind generation and member access changes; every job type has a deduplication or deterministic id, and a job that exhausts its retries logs `queue.job_exhausted`.
- The Discord bot starts within one poll (10 s) of "Bot enabled" being turned on with a token saved, with no restart, and `/admin/discord` says "Turned off", "Waiting for a bot token" or "Online". `ENABLE_DISCORD_BOT=false` still opts a process out. Slash commands register from the image with `docker compose exec app node scripts/dist/register-discord-commands.cjs` (or `register-discord-metadata.cjs`), and the script falls back to the token and client ID saved in admin settings.

### Removed

- The Prometheus status integration: its setup step, its Admin > Settings > Other integrations entry, the stored config, the home page's 7-day uptime strip and the outage notice it drove. The app's own `/api/metrics` exporter is unchanged.

### Security

- Every assistant tool declares the permission it needs. The tool list sent to the model and each call are checked against the caller's permissions, so a hallucinated or injected tool name is refused before any service is called. Tool output for a role below admin has credentials and personal contact details removed, and a tool error returns a fixed line instead of the upstream text. A Support user has a lower hourly message limit and counts against the member spend cap, not the admin one.
- Stored secrets, member Plex tokens and AI prompt and reply text are encrypted by default; production refuses to start without a key unless `ALLOW_PLAINTEXT_SECRETS=true`.
- First-run setup needs a claim: the one-time setup code from the container log, or `SETUP_TOKEN`. A wrong code is limited to 5 a minute, and after setup every setup action is admin-only.
- The automatic Stripe revoke never removes a member whose Jellyfin admin status is "admin" or "unknown".
- A strict Content Security Policy: a per-request nonce with `'strict-dynamic'`, no inline or eval scripts, and violations logged through the rate-limited `/api/csp-report`. `CSP_REPORT_ONLY=true` sends it report-only while you investigate a violation.
- `X-XSS-Protection` and `X-DNS-Prefetch-Control` are gone and `Referrer-Policy` is `strict-origin-when-cross-origin`. HSTS is sent only when `NEXTAUTH_URL` is https, for `HSTS_MAX_AGE` (default one year), with `includeSubDomains` and `preload` only when `HSTS_INCLUDE_SUBDOMAINS` or `HSTS_PRELOAD` is true.

## [0.3.0] - 2026-10-23

Phase 11 wave 2 of the 2026 refresh (#387).

### Upgrade notes

- Take a `pg_dump -Fc` before you start the new release, and check afterwards that `npx prisma migrate status` reports the schema is up to date. This release adds four migrations: `20270116000000_p1110_primary_auth_service_enum`, `20270116000002_p112_lease_lock`, `20270116000003_p1113_discord_command_log_user_fk` and `20270116000006_p1116_discord_command_log_args_length`.
- **`User.primaryAuthService`** becomes an enum. It is backfilled, and any value other than `plex` or `jellyfin` becomes NULL.
- **Discord command log:** assistant text already stored there is replaced by its length.
- **Watchlist sync:** members who were unshared or revoked have it turned off. Their Plex token comes back at their next sign-in, but they must turn sync on again.
- **New optional variables:** `METRICS_TOKEN` (without it, `/api/metrics` answers 404) and `BUILD_COMMIT` (a Docker build argument the image sets).
- After deploying, run `npm run register-discord-commands`: the `/assistant ask` description changed.
- **Contributors:** the merged migration `20251122201244_combined_schema_updates` was edited to check `current_schema()`. On an existing development database, `migrate dev` reports it as modified; to avoid a reset, run `UPDATE "_prisma_migrations" SET checksum='af13d7e87e9a3687266696b8daa07909e189c98a5fe6b548cf5f098680e8a83a' WHERE migration_name='20251122201244_combined_schema_updates';`.

### Added

- Member offboarding: an admin can erase a member from the user detail page's danger zone. `docs/privacy.md` lists the personal data the app stores.
- Jellyfin member parity in admin: a Service column on the users table, Jellyfin access on the user detail page, and one home quick link per linked service.
- Observability: a request id on every route handler and queued job, and `/api/metrics` with queue gauges and LLM spend behind `METRICS_TOKEN`.
- A shared lease lock and poller, which now run the Discord bot and watchlist sync. Without Redis, watchlist sync follows the admin setting without a restart.
- `?schema=` in `DATABASE_URL` is honoured by the app and the seed.

### Changed

- One disclosure names the active chat provider, in Discord, `/help`, the sign-in screen and `/account`.
- Unsharing, the Stripe revoke and Discord unlink clear the related tokens, grants and chat sessions.

### Security

- The Discord command log keeps only the length of what a member types to the assistant. Unsharing and member import are audited, and admin reads of a member's content are audited at most once an hour.

## [0.2.0] - 2026-10-22

The 2026 refresh from Phase 1 to Phase 11 wave 1, by milestone: baselines and CI gates, the safe upgrade path, security and reliability hardening, Rewind 2026 (data layer, story player, pages, sharing, season tooling, freeze and final cut), the app, public and admin shells, and the UI refresh on the design system (#334 to #386).

### Upgrade notes

- Take a `pg_dump -Fc` before you start the new release, and keep it off the host. This release carries many migrations, among them one that adds `AuditLog`, one that versions sessions and the Rewind v3 tables. Check afterwards that `npx prisma migrate status` reports the schema is up to date.
- **Migrations:** `npm run db:deploy` (`prisma migrate deploy`) is the only install and upgrade command; `db:push` and `db:migrate` are contributor-only. The image logs `prisma migrate status` and then applies migrations at every start; set `SKIP_MIGRATIONS=true` to apply them by hand. An install whose schema was created with `db push` must be baselined on the old release first (`docs/operations.md`, "Installed with db push").
- **Boot refusal:** a production server now exits with code 1, logging `env.invalid` and the variable's name, when `NEXTAUTH_SECRET` is missing, shorter than 32 characters, has fewer than 10 distinct characters or is a published placeholder; when `NEXTAUTH_URL` or `NEXT_PUBLIC_APP_URL` is not `https:` (loopback excepted; `ALLOW_INSECURE_HTTP=true` for a LAN-only install); or when `PLEX_CLIENT_IDENTIFIER` is empty. Check these before you pull.
- **Compose:** `POSTGRES_PASSWORD` and `REDIS_PASSWORD` are required, Postgres and Redis publish on `127.0.0.1` only, and the database moves from Postgres 15 to 16. Postgres 16 cannot open a 15 data directory: dump the `db` volume while it still runs 15, remove the volume, start the new one and restore the dump. A volume created before this change keeps its old password (`postgres`).
- **Image:** Node.js 24 under `tini` as the unprivileged `nextjs` user, with read-only app files. The one writable path is `/app/.next/cache` (Next's cache and Rewind's posters, cards and fonts); mount a volume there to keep it. The `HEALTHCHECK` calls `/api/health?probe=live`, and `GET /api/health` checks the database and Redis.
- **Sessions:** a disabled, unshared or demoted user loses access within five minutes, and turning Discord on needs a restart before the daily role reconcile starts.
- **Rewind:** v2 share links open the paper article, and the v2 viewer is gone. `chart.js` and `react-chartjs-2` are removed.

### Added

- Rewind 2026: stats engine v3, facts and archetypes on golden fixtures, generation as a queued job, the story player and its pages, share-safe cards and links with a public share page, the admin season console, dry runs, the eval results page, feature flags for the P1 story features, the freeze lock, the season open and the final cut (`docs/rewind.md`).
- The app, public and admin shells, the admin Overview, analytics on Recharts, the queues page with live status, the command menu (Ctrl or Cmd K), help, announcements and membership pages, and a light theme behind a setting.
- `/api/health`, the image smoke test, and backup, restore and upgrade docs in `docs/operations.md`.
- Daily LLM quotas and spend caps for the assistant and Discord.
- Watchlist sync pages the whole watchlist, resolves TMDB and TVDB ids and files TV requests for every season.

### Changed

- Every admin and member page is rebuilt on the design system's tokens and `components/ui` primitives.
- Every server action runs through the action helper, which checks the session, validates the input and never returns error text.
- Plex imports count managed users and pending invites separately, and a pending invite counts as no access.

### Security

- Entitlement is enforced in actions, routes and the proxy; sessions end when access ends; the Plex PIN and the Discord OAuth state are bound to the browser that started them.
- Stripe events are processed in order and once each; unsharing removes only this server's share; Jellyfin invites cannot be redeemed for Plex.
- Stored secrets are resent only to their saved origin, admin changes are written to the audit log, and secrets are redacted from logs.

### Removed

- The v2 Rewind viewer and the old UI adapters (`StyledInput`, `StyledTextarea`, `StyledDropdown`, `LoadingSpinner`, `ConfirmModal`).

## [0.1.0] - 2026-10-18

The Phase 0 safety fixes of the 2026 refresh (#321) and the 2026-07 Discord enhancements.

### Upgrade notes

- Take an encrypted `pg_dump` before you start the new release: a migration clears the stored emails of Jellyfin-only members and cannot be undone. Before deploying, list the accounts that hold both a Plex and a Jellyfin id and review them (`docs/operations.md`, "Upgrade notes from before 0.1.0").
- **Proxies:** with more than one proxy in front of the app, set `TRUSTED_PROXY_HOPS` (default 1). `docker-compose.yml` publishes the app on `127.0.0.1:3000` only.
- **Test and dev settings:** test tokens need `E2E_TEST_MODE=true` and the setup prefill needs `DEV_SETUP_PREFILL`; never set either on a public host. E2E refuses a database whose name does not end in `_test`.
- **Sharing:** share links are opt-in. After deploying, run `npm run rewind:strip-leaderboards` as a dry run, then with `--apply`, then once more to confirm zero changes. A share token that is not 43 URL-safe characters stops resolving.
- **Discord:** the `!`-prefix commands are replaced by slash commands, with no grace period. Apply the migrations (then `npm run db:migrate`; now `npm run db:deploy`), run `npm run register-discord-commands`, and turn off the Message Content privileged intent in the Discord Developer Portal. The bot token and channel ids can move to Admin → Settings → Discord; the environment variables remain a fallback.

### Added

- Discord slash commands: `/help`, `/mark`, `/assistant ask`, `/assistant reset`, and the personal `/mystats`, `/mymarks` and `/watching`. The assistant runs in DMs, and the media picker is a select menu.

### Changed

- The Overseerr request status mapping is corrected, the Rewind year comes from the data, and members without Plex history get an explanation.

### Security

- Next.js 16.4.2, React 19.3.1 and next-auth 4.24.15, with the image optimizer off and no `unsafe-eval` in the production CSP; no production `npm audit` advisories.
- Images publish only from `main` and `v*` tags, with every action pinned by SHA.
- No account linking by email; the Jellyfin sign-in toggle is enforced; share routes serve a share-safe projection; a failed Tautulli match no longer shows emails; a Redis-backed rate limiter keys on the trusted proxy hop; generation is single-flight and rate-limited; the poster proxy checks access; `plexAuthToken` no longer reaches the admin browser.
- The Discord bot no longer uses the Message Content intent, keeps its token encrypted in the database, and scrubs personal fields before the LLM.

[0.14.0]: https://github.com/mchestr/plex-manager/releases/tag/v0.14.0
[0.13.1]: https://github.com/mchestr/plex-manager/releases/tag/v0.13.1
[0.13.0]: https://github.com/mchestr/plex-manager/releases/tag/v0.13.0
[0.12.0]: https://github.com/mchestr/plex-manager/releases/tag/v0.12.0
[0.11.0]: https://github.com/mchestr/plex-manager/releases/tag/v0.11.0
[0.10.0]: https://github.com/mchestr/plex-manager/releases/tag/v0.10.0
[0.9.0]: https://github.com/mchestr/plex-manager/releases/tag/v0.9.0
[0.8.0]: https://github.com/mchestr/plex-manager/releases/tag/v0.8.0
[0.7.0]: https://github.com/mchestr/plex-manager/releases/tag/v0.7.0
[0.6.0]: https://github.com/mchestr/plex-manager/releases/tag/v0.6.0
[0.5.0]: https://github.com/mchestr/plex-manager/releases/tag/v0.5.0
[0.4.0]: https://github.com/mchestr/plex-manager/releases/tag/v0.4.0
[0.3.0]: https://github.com/mchestr/plex-manager/releases/tag/v0.3.0
[0.2.0]: https://github.com/mchestr/plex-manager/releases/tag/v0.2.0
[0.1.0]: https://github.com/mchestr/plex-manager/releases/tag/v0.1.0
