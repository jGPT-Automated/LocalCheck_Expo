# Check-in visibility and notification flow

Status: **proposed spec, not implemented.** This document defines the intended
behaviour of check-ins, who can see them, and who is notified. It is written so
it can be diffed against the database. The gap analysis against what the code
does today is a separate pass and is not in this file.

Scope: check-ins only (manual and automatic), their feed visibility, and the
notifications they produce. Score review, challenge, friend and game-invite
notifications are governed by `ELO_AND_NOTIFICATIONS.md` and are out of scope.

---

## 1. The three channels

Most of the confusion in this area comes from treating one thing as three, or
three things as one. There are exactly three independent channels, and every
rule in this document is a statement about one of them.

```mermaid
flowchart LR
  E["A check-in happens"] --> C1
  E --> C2
  E --> C3

  subgraph C1["Channel 1 — Feed (pull)"]
    F1["Court feed entry<br/>Who can SEE it<br/>Nobody is interrupted"]
  end
  subgraph C2["Channel 2 — Inbox (durable)"]
    F2["Row in public.notifications<br/>Who is TOLD<br/>Waits until read"]
  end
  subgraph C3["Channel 3 — Phone (transient)"]
    F3["Push ping<br/>Who is INTERRUPTED<br/>Optional delivery"]
  end
```

| Channel | Governed by | Question it answers |
|---|---|---|
| 1 — Feed | the check-in's own visibility (`public` / `friends` / `private`) | Who can see this if they go looking? |
| 2 — Inbox | the recipient's content preferences | Who is told about this? |
| 3 — Phone | the recipient's push setting and a registered device | Who is interrupted right now? |

**Three rules that follow, and that nothing may break:**

- **R1.** Channel 3 is the only channel the push setting may affect. Turning
  push off must never remove a feed entry or an inbox row. The inbox is the
  durable record; the ping is optional delivery.
- **R2.** The arriver always gets their own inbox row, for every check-in and
  every check-out, whatever their settings, and that row states the visibility
  it was posted at. This is how a player knows who was notified.
- **R3.** Feed visibility and notification are separate decisions. Being
  visible on the feed does not imply a notification, and being notified does
  not imply visibility to anyone else.

---

## 2. Actors

### 2.1 The court

| Attribute | Where | Effect on this flow |
|---|---|---|
| `id`, `name`, `short_name` | `public.courts` | names the check-in |
| `is_archived` | `public.courts` | cannot be checked into |
| `is_test` | `public.courts` | not part of the flow — see §7, N1 |
| **subscribers** | **does not exist** | not built — see §8, gap G1 |

A court has no followers, watchers or subscribers today. There is no table and
no app code for it. `public.subscriptions` is the RevenueCat billing table and
is unrelated.

### 2.2 The arriver (the person checking in)

| Attribute | Where | Default | Controls |
|---|---|---|---|
| **Who can see me** | `profiles.visibility` | `public` | Channel 1 — the account setting, and the only place a player picks it |
| check-in visibility | `check_ins.visibility` | copied | Channel 1 — a *stamp* of the setting above, taken when the check-in is created |
| `share_auto_check_ins` | `profiles` | **false** | Channel 2 for friends — whether friends are told at all |
| `push_notifications_enabled` | `profiles` | false | Channel 3 for their **own** notices only |
| auto check-in enabled | device geofence | off | whether arrival is detected without a tap |
| `local_court_id` | `profiles` | null | auto check-in fires at this one court and nowhere else |
| `account_tag` | `profiles` | null | not part of the flow — see §7, N1 |

**Visibility is one account setting, stamped onto each check-in.** There is no
per-check-in visibility picker anywhere in the check-in flow. The player sets it
once in Settings (`app/settings.tsx:497`), and both paths copy that value when
the row is created — manual at `context/AppContext.tsx:617`, automatic at
`20261012180000_qstash_timers.sql:456` (`coalesce(p.visibility, 'public')`).
`profiles.visibility` is the dial; `check_ins.visibility` is the stamp.

Two consequences worth stating in the product. Sharing is still independent of
visibility, so a player can post a public check-in that notifies nobody (sharing
off) or a friends-only one that notifies every friend (sharing on). And because
the stamp is taken at creation, changing the setting does **not** rewrite
check-ins that already happened — see gap G6 in §8.

> **Trap.** `push_notifications_enabled` exists on **two** tables. The live one
> is `profiles.push_notifications_enabled` (default `false`), which the push
> sender and `register_push_token` read. There is also
> `user_settings.push_notifications_enabled` (default `true`), in a table no app
> code reads at all. Anything touching the push setting must name `profiles`.
> See `CURRENT_STATE.md` for the disposition of `user_settings`.

### 2.3 A recipient

| Attribute | Where | Default | Controls |
|---|---|---|---|
| friendship with the arriver | `friendships.status = 'accepted'` | none | eligibility for Channel 2 |
| `notify_friend_check_ins` | `profiles` | **true** | Channel 2 — wants friend check-in rows |
| `push_notifications_enabled` | `profiles` | false | Channel 3 — row only, or row plus ping |
| blocked either way | `users_are_blocked` | no | suppresses all three channels |
| `account_tag` | `profiles` | null | not part of the flow — see §7, N1 |

---

## 3. The cast

Fixed people used by every scenario below, so the tables mean something
concrete.

| Person | Friend of Jesse? | `share_auto_check_ins` | `notify_friend_check_ins` | Push | Role in the scenarios |
|---|---|---|---|---|---|
| **Jesse** | — | **on** | on | **on** | the arriver |
| **Jake** | yes | **off** | on | on | arrives but shares nothing; checks in private |
| **Maya** | yes | on | **on** | **on** | the full path: row **and** ping |
| **Dev** | yes | on | **on** | **off** | row, no ping — proves R1 |
| **Rey** | yes | on | **off** | on | no row, sees it on the feed only |
| **Sam** | **no** | — | on | on | non-friend: public feed only, never notified |
| **Tasha** | blocked ↔ Jesse | — | on | on | nothing, ever, on any channel |

Court: **Jaycee Park**.

```mermaid
graph TD
  J["Jesse<br/>sharing ON"]
  J ---|friend| M["Maya<br/>alerts ON · push ON"]
  J ---|friend| D["Dev<br/>alerts ON · push OFF"]
  J ---|friend| R["Rey<br/>alerts OFF"]
  J ---|friend| K["Jake<br/>sharing OFF"]
  J -.->|no friendship| S["Sam"]
  J ==>|blocked| T["Tasha"]
  J --> C(["Jaycee Park"])
```

---

## 4. Flow

The only difference between an automatic and a manual check-in is **when it
posts**. Everything that happens at the moment of posting is identical.

- **Automatic**: arrival is detected, then a **5-minute grace window** runs, then
  it posts.
- **Manual**: the tap *is* the decision, so it posts at once. No grace window.

### 4.1 Automatic check-in

```mermaid
sequenceDiagram
  autonumber
  participant P as Jesse's phone
  participant DB as Database
  participant F as Court feed
  participant N as Friends' inboxes

  Note over P: 6:00 — enters the Jaycee geofence
  P->>DB: arrival recorded
  DB->>DB: check-in created, visible to Jesse only
  DB-->>P: Checked in at Jaycee. Posts at 6:05.<br/>Actions offered: Cancel, Silence
  Note over P,DB: 5-minute grace window
  Note over DB: 6:05 — posts
  DB->>F: feed entry at the check-in's visibility
  DB->>N: friend rows (if sharing on)
  DB->>DB: Jesse's own inbox row, tagged with visibility
```

### 4.2 Manual check-in

```mermaid
sequenceDiagram
  autonumber
  participant P as Jesse's phone
  participant DB as Database
  participant F as Court feed
  participant N as Friends' inboxes

  Note over P: 6:00 — taps Check in
  P->>DB: check_in(court, visibility)
  Note over DB: posts immediately — no grace window
  DB->>F: feed entry at the check-in's visibility
  DB->>N: friend rows (if sharing on)
  DB->>DB: Jesse's own inbox row, tagged with visibility
```

### 4.3 The two timelines together

| Time | Automatic | Manual |
|---|---|---|
| 6:00 | checked in privately; grace window opens; Jesse is told it posts at 6:05 | posts: feed, friend rows, Jesse's own row |
| 6:00–6:05 | Jesse may **Cancel** or **Silence** | nothing to undo |
| 6:05 | posts: feed, friend rows, Jesse's own row | already posted |

Maya sees Jesse's manual check-in at 6:00 and his automatic one at 6:05. That
five minutes is the whole difference.

---

## 5. The grace window

Two actions, and they are not the same thing.

```mermaid
flowchart TD
  A["6:00 — arrived<br/>checked in privately"] --> B{"Jesse acts<br/>before 6:05?"}
  B -->|"Cancel"| C["No check-in at all.<br/>Not on the feed.<br/>Not in Jesse's own history.<br/>As if he was never there."]
  B -->|"Silence"| D["Check-in stands.<br/>Appears on the feed at its visibility.<br/>No friend rows. No pings.<br/>Jesse still gets his own row."]
  B -->|"nothing"| E["6:05 — posts normally"]
```

| Action | Check-in exists | On the court feed | Friends notified | Jesse's own row |
|---|---|---|---|---|
| **Cancel** | no | no | no | no |
| **Silence** | yes | yes (see D2) | **no** | yes, tagged *Silenced* |
| nothing | yes | yes | if sharing on | yes |

**Cancel** answers "I drove past, I'm not playing." **Silence** answers "I'm
here, but don't summon anybody."

Silence must suppress friend notifications **even for friends whose alerts and
push are both on**. It is an override, not a preference.

Manual check-ins have neither action. A player who wants a quiet manual
check-in sets the visibility to private before tapping.

---

## 6. Who hears about it

### 6.1 The cascade

Evaluated per recipient. The first gate that fails ends it.

Six gates, walked in order, and every one of them is something a player could
explain. Gate 1 is absolute, gate 2 settles the feed, gates 3 and 4 settle the
inbox — one is the arriver's choice and the other the recipient's — and gate 5
settles the phone and only the phone.

Mechanisms that exist in the database but that no player chooses (hidden
accounts, test courts, the two-hour per-friend cap) are deliberately **not**
gates here. They are recorded in §8, because this document states intent; the
gap analysis is where everything the code does has to be accounted for.

```mermaid
flowchart TD
  S["Jesse posts a check-in"] --> G0{"0 · Recipient is Jesse?"}
  G0 -->|yes| SELF["Own feed, inbox row ALWAYS,<br/>ping if push on and not Silenced. Rule 2."]
  G0 -->|no| G1{"1 · Blocked either way?"}

  G1 -->|yes| NO["Nothing. No feed, no row, no ping."]
  G1 -->|no| G2{"2 · Visibility"}

  G2 -->|private| NO2["Cannot see it. Never notified."]
  G2 -->|friends| FR{"Accepted friendship?"}
  G2 -->|public| SEE["Can SEE it on the feed"]
  FR -->|no| NO2
  FR -->|yes| SEE

  SEE --> G3{"3 · Jesse sharing,<br/>and not Silenced?"}
  G3 -->|no| FEEDONLY["Feed only. No row, no ping."]
  G3 -->|yes| G4{"4 · Accepted friend who<br/>wants check-in alerts?"}

  G4 -->|no| FEEDONLY
  G4 -->|yes| ROW["Inbox row created"]

  ROW --> G5{"5 · Push on and a<br/>device registered?"}
  G5 -->|yes| PING["Row plus a ping"]
  G5 -->|no| ROWONLY["Row only — waiting when they look"]
```

Read the right-hand outcomes downward and they are a complete list of every way a
person can end up not hearing about a check-in. Only gate 5 concerns push; every
gate above it decides whether there is anything to deliver.

### 6.2 Full matrix — a friend as recipient

Jesse posts; the named friend is the recipient.

| Visibility | Jesse shares | Recipient | Can see on feed | Inbox row | Phone ping |
|---|---|---|---|---|---|
| public | on | Maya | ✅ | ✅ | ✅ |
| public | on | Dev | ✅ | ✅ | ❌ |
| public | on | Rey | ✅ | ❌ | ❌ |
| public | **off** | Maya | ✅ | ❌ | ❌ |
| friends | on | Maya | ✅ | ✅ | ✅ |
| friends | on | Dev | ✅ | ✅ | ❌ |
| friends | **off** | Maya | ✅ | ❌ | ❌ |
| private | any | Maya | ❌ | ❌ | ❌ |
| any | any | Tasha (blocked) | ❌ | ❌ | ❌ |

Dev's row is R1 in one line: push off costs him the ping and nothing else.

### 6.3 Full matrix — a non-friend as recipient

| Visibility | Recipient | Can see on feed | Inbox row | Phone ping |
|---|---|---|---|---|
| public | Sam | ✅ | ❌ | ❌ |
| friends | Sam | ❌ | ❌ | ❌ |
| private | Sam | ❌ | ❌ | ❌ |

A non-friend is never notified at any visibility. Public means *visible*, not
*broadcast*. Changing that is open decision D3.

### 6.4 The arriver as recipient — R2

| Visibility | Sharing | Jesse's push | Jesse's own feed | Jesse's inbox row | Jesse's ping |
|---|---|---|---|---|---|
| public | on | on | ✅ | ✅ | ✅ |
| public | on | **off** | ✅ | **✅** | ❌ |
| friends | off | off | ✅ | **✅** | ❌ |
| private | off | off | ✅ | **✅** | ❌ |
| any | any | any, **Silenced** | ✅ | **✅** tagged *Silenced* | ❌ |

There is no row in this table where Jesse does not get his own inbox row. That
is the point of R2, and it is how he knows who was notified.

### 6.5 What the arriver's own row must say

Every own-check-in row carries, visibly:

1. **Where and when** — "You're at Jaycee Park."
2. **Visibility tag** — `Private · Only you`, `Friends`, or `Public`.
3. **Who was told** — "4 friends were notified", "Nobody was notified", or
   "Silenced".
4. **Source** — Manual or Automatic.

Point 3 is the one a player cannot currently get anywhere in the app, and it is
the reason this document exists. A visibility tag alone says who *could* see
it; it does not say who was *interrupted*.

The same four facts appear on each row of the player's own activity history, so
the question "was that one public?" is answerable after the fact.

### 6.6 Check-out — how a session ends

Arriving has an audience. Leaving does not, and the reason is worth stating
plainly: **a check-out notice is retroactive.** "Jesse left Jaycee Park" is
information nobody can act on — the whole value of a check-in notice is *people
are there now, come play*. A departure notice is the opposite of that.

So **nobody but the arriver is ever told about a check-out.** The gate cascade
does not run; there is no audience to gate. Friends simply see the session end
on the court feed. R2 still applies in full: every exit writes the arriver their
own row, stating the visibility the session ran at, how many people were told
when it started, and how it ended.

There is exactly one check-out notice worth sending, and it goes to the person
leaving: the **still here?** prompt, before the backstop closes a session they
may not have meant to end. That one is actionable — tapping it keeps them
checked in.

There are four exits, and today they do not behave alike.

| Exit | What fires it | Closes | Arriver's row | Today |
|---|---|---|---|---|
| Tap Check out | the player | any check-in | required | **nothing is written** (`public.check_out`, `20260723034511:656+`) |
| Leave the circle | geofence exit | **auto only** | required | **silent** (`auto_check_in_leave`, `20261009120000:176-183`) |
| Backstop timer | 45 or 90 min | any check-in | required | writes a row (`private.end_check_in`, `20261012200000:25-63`) |
| Local court changed | settings | old court's auto check-in | required | **silent** (`end_auto_check_in_on_court_change`, `20261009120000:427-435`) |

**Walking away does not end a manual check-in.** `auto_check_in_leave` filters
on `source = 'auto'`, so a tapped check-in stands until the player taps out or
the backstop fires — up to 45 minutes of a court feed showing someone who has
gone home. Presence is the product's core claim, which makes this a correctness
problem rather than tidying. See gap G4.

One backstop window, not two. A check-in should end automatically after a single
fixed period regardless of how it began — see decision D1. That window is also
the whole answer to stale presence: a player who walks off without tapping out
is cleaned up by it, which is why check-out needs no further machinery.

---

## 7. Not part of the flow

These exist in the database and change who gets notified, but none of them is
*product*: no player chooses them, and no player could explain them. They are
recorded here, outside §6, so that §6 stays a statement of intent. The gap
analysis must account for all three, because the code implements them.

| # | Mechanism | Why it is not a gate |
|---|---|---|
| **N1** | **Hidden accounts and test courts.** `account_tag` in (`TEST`, `REVIEWER`) and `courts.is_test` are RLS-hidden from ordinary players (`20261008120000:159,165`). | Test infrastructure that lets real testing happen in production. It sits underneath the model, not inside it as a step. |
| **N2** | **The two-hour per-friend cap** (`20261012180000:511-517`). | An anti-spam rate limit against someone re-checking-in all afternoon. The right guard to have, but not a rule about who should hear from whom. |
| **N3** | **Two columns named `push_notifications_enabled`.** `profiles` (default **false**) is live and read by the push sender; `user_settings` (default **true**) is read by nothing. | A defect, not a design. Anything touching the push setting must name `profiles`. |

---

## 8. Gaps logged

Things this model names that the product does not have. Logged, not designed.

| # | Gap |
|---|---|
| **G1** | **Court subscriptions do not exist.** There is no way for a stranger to be told about a public check-in, because following a court is not built: no table, no settings surface, no notification type. §6.3 is complete without it, and nothing in this spec depends on it. Parked. |
| **G2** | **No "inbox, not phone" option for friends' check-ins.** Turning the preference off stops the row at gate 4. There is no setting that keeps the row and drops only the ping. R1 says push governs the channel rather than the content, so this may be correct, but it is a real hole in the settings surface. |
| **G3** | **"Share my check-ins" is stored as an auto-check-in setting** (`share_auto_check_ins`) but governs gate 3 for every check-in in this model. It is an account-level broadcast switch and should be named as one. |
| **G4** | **Walking away does not end a manual check-in.** The geofence exit closes automatic check-ins only (`source = 'auto'`), so a tapped check-in can sit on the court feed for up to 45 minutes after the player has left. |
| **G5** | **Three of the four exits are silent.** Only the backstop timer writes anything when a session ends. Tapping out, leaving the circle and changing your local court all close the check-in without a word, leaving the player's own history with arrivals that have no matching departures. |
| **G6** | **Changing your visibility does not rewrite the past.** Visibility is stamped onto each check-in at creation, so switching the account setting to Friends leaves yesterday's public check-ins public. Defensible as a record of what was true at the time, but a player switching to Private may expect the opposite, and nothing in the app says which it is. |

## 9. Decisions needed

These block the gap analysis, because the spec cannot be diffed against the
database until they are settled.

| # | Decision | Options | Recommendation |
|---|---|---|---|
| **D1** | The automatic check-out backstop is 45 minutes for manual check-ins and 90 for automatic. One window or two? | one window; or keep two | **One.** Two windows for the same notice is the inconsistency this spec exists to remove. 90 minutes for both. |
| **D2** | Does **Silence** also hide the check-in from the court feed? | feed keeps it; or feed hides it too | **Feed keeps it.** Silence stops the telling; Private and Cancel are what stop the seeing. |

---

## 10. Relationship to other documents

- `ELO_AND_NOTIFICATIONS.md` is the notification product contract and already
  states the rule this spec builds on: *"The durable Supabase inbox is source
  of truth. Phone push is optional delivery."* Its MVP event list does not
  include check-ins; check-in notifications were added in October 2026 and that
  list was never updated. It should be, when this spec lands.
- `docs/CURRENT_STATE.md` and `docs/ARCHITECTURE.md` remain engineering truth.
  This file is product intent and does not describe what ships today.
- The notifications defect backlog is tracked outside the repo.
- A rendered version of this model, with the gate cascade and scenario matrices
  drawn out, is at <https://claude.ai/artifact/RCMxbsh8UfqAGEGVPtpaJw>. This
  file stays the source of truth; that page follows it.
