# Batteries EPR beta prototypes

The private beta prototype for Defra's Batteries EPR service. It's the
[GOV.UK Prototype Kit](https://prototype-kit.service.gov.uk/) (version 14)
with as few changes as possible, so anyone who knows the kit can pick it up.

## Run it

You need Node.js 24.

```
npm install
npm run dev
```

Then open http://localhost:3000.

## Where things are

| What | Where |
|---|---|
| Pages | `app/views/` (the web address matches the file: `/regulator/indicative-obligation/option-a-table` is `app/views/regulator/indicative-obligation/option-a-table.html`) |
| Words and dummy figures for each page | `app/content/` (see "Add-ons") |
| Answers a journey remembers | the kit's session data (`app/data/session-data-defaults.js` for starting values) |
| Branching between pages | `app/routes.js`. Versions 4 and 5 have their own files in `app/routes/` (for example `v5.js` and `v5-decision.js`), called from `app/routes.js` |
| Dummy data | `app/data/`: the submissions (`pom-submissions.js`), one submission and its scheme (`pom-submission-details.js`), and members' figures (`member-figures.js`) |
| Homepage | `app/views/index.html`: one section per area (Regulators, Compliance schemes, Treatment operators, Producers), each with a link to its page |
| Area pages (organised by area, 7 December 2026) | Regulators and Compliance schemes each have 3 pages, in the menu: Designs (`app/views/regulators.html`, a table of all the area's work, newest first. To add work, add it to the top of the list in the page), Patterns (`app/views/regulators/patterns.html`: what the area's pages align with, and why) and What's changed (`/regulators/changes`, made by `npm run changes`). The same for `compliance-schemes`. `/patterns` goes to the regulators' Patterns |
| What's changed (change log) | One record per interaction design change in `app/data/changes/`, screenshots in `app/assets/images/changes/`. Add `"area": "compliance-schemes"` to a record for scheme pages (regulators is the default). Run `npm run changes` to build the pages (don't edit those by hand): each change at `/changes/<name>`, each area's list at `/<area>/changes`, and every change at `/changes`. Content changes aren't recorded: they're in GitHub's history for `app/content/` |
| Layout for the homepage and area pages (adds the area's menu: Designs, Patterns, What's changed) | `app/views/layouts/areas.html` |
| Layout for regulator (internal) pages | `app/views/layouts/regulator.html` |
| Beta banner and Welsh language navigation (every regulator page) | `app/views/layouts/regulator.html`, words in `app/content/regulator/header.md`. Both are standard GOV.UK components, not add-ons: the [phase banner](https://design-system.service.gov.uk/components/phase-banner/) and [language navigation](https://design-system.service.gov.uk/components/language-navigation/) (GOV.UK Frontend 6.5 or later). The language navigation sits below the phase banner, right aligned, in the same place as the regulator toolkit prototype. For now, Cymraeg adds `?lang=cy` to the address (as the live regulator service does) and flips which language is current, but the words stay in English. The feedback link goes to a "not built yet" page. The language is set in `app/routes.js` |
| Service name | `app/config.json` |

## Versions

Each version of a journey keeps its own pages, so a version that's been
tested is never changed. The Regulators page (`/regulators`) lists every
version, with its date, status and Jira ticket.

| Version | What | Pages | Words | Addresses start |
|---|---|---|---|---|
| Scheme 1 | Compliance schemes report their members' battery data each quarter (EB-453, started 4 December 2026): Submissions (where schemes land), Scheme details, Indicative obligation, upload, checking the file, errors, figures to check, supporting documents, check and submit, sent for approval | `app/views/scheme/`, layout `app/views/layouts/scheme.html`, routes `app/routes/scheme.js`, dummy data `app/data/scheme.js` and `app/data/scheme-checks.js` | `app/content/scheme/` | `/scheme` |
| Scheme C | Stripped back for EB-436 (9 December 2026), so developers can see what's in the ticket: Submissions, upload and send (with its error messages), Battery data sent. Happy path only | `app/views/scheme/c/`, routes `app/routes/scheme-c.js` | `app/content/scheme/c/` | `/scheme/c` |
| 3 | The placed on the market submissions journey, as played back on 16 November 2026 (EB-324 to EB-326) | `app/views/regulator/pom-submissions/` and `app/views/regulator/pom-submission/` | `app/content/regulator/` | `/regulator/pom-submissions/latest-quarter`, `/regulator/pom-submissions/brief/` |
| 3B | An alternative to version 3: every quarter on one list, and a fuller submission page. Was called "full" (version 3 was "brief") | the same folders as version 3 (`all-submissions.html`, `full.html`) | `app/content/regulator/` (the `-full` files) | `/regulator/pom-submissions/all-submissions`, `/regulator/pom-submissions/full/` |
| 4 | EB-366 and EB-367: checking a member's figures, and the journey to them. A copy of version 3, with one link per row on the list, the flags first on the submission, and two new pages: member figures (every member, with their biggest change by chemistry) and one member (their details, flags and figures by chemistry) | `app/views/regulator/v4/` | `app/content/regulator/v4/` | `/regulator/pom-submissions/v4` |
| 5 | Tested with regulators, 23 to 26 November (EB-366 and EB-367). A copy of version 4 with a simpler way to query members: regulators pick a member to query only on that member's own page, check them on "Members you're querying", then make the decision. Flags and Members are just for looking | `app/views/regulator/v5/` | `app/content/regulator/v5/` | `/regulator/pom-submissions/v5` |
| 7 | Happy path (18 December 2026), ready for dev (21 December 2026): version 6 stripped back to Mak's happy path tickets (EB-433, EB-439, EB-587, EB-588, EB-589, EB-593), with nothing added. The list (a row per submission, in status order, then oldest first), Submission details with the CSV download, Members, Resubmissions, and a member's figures by quarter. No warnings, notes, decisions, Compare years or case management | `app/views/regulator/v7/`, routes `app/routes/v7.js`, dummy data `app/data/v7.js` (its own copy, so version 6 can change) | `app/content/regulator/v7/` | `/regulator/pom-submissions/v7` |
| 6 | The full version (EB-594, 18 December 2026): the changes from the version 5 research. A copy of version 5: lands on Submission details; warnings (Variance, Irregularity, Estimate) not flags; a row per submission on the list, in status order, with new statuses to try (Started, Queried, Response received); Resubmissions and Notes and questions tabs; a member's figures by quarter or year; questions to the scheme go with any decision and are checked once, at the end | `app/views/regulator/v6/`, routes `app/routes/v6.js` and `app/routes/v6-decision.js`, dummy data `app/data/v6.js` | `app/content/regulator/v6/` | `/regulator/pom-submissions/v6` |

To start a new version: copy the last version's pages and words into new
`v6` folders, give it its own routes files (`app/routes/v6.js` and
`app/routes/v6-decision.js`, called from `app/routes.js`), and add it to the top of the list on the Regulators page.
Version 3 and 3B keep their old addresses (with "brief" and "full" in them),
as people already have links to them.

## Building from the prototype (developers)

Draft (Marie, 9 December 2026): the first time a journey goes from this prototype into build. To agree with the team.

At the moment, pages haven't been through an accessibility check or a content review before refinement. Check the ticket's change log page for what's not agreed yet.

1. **Start from the ticket.** Each ticket links to the version of the prototype it's for, and says which pages are in it. Version C (`/scheme/c`) is EB-436, and its What's changed page (`/changes/add-scheme-version-c`) is the place to start: what's in the ticket, screenshots, and what's not agreed yet. If a page isn't in the ticket, don't build it yet
2. **Components:** every page uses GOV.UK Design System components through their Nunjucks macros, set up the way the Design System website shows them. Copy the macro calls from the page in `app/views/`
3. **Add-ons:** read "Add-ons" below. "Part of the design" are things to build. "Prototype only" are there to make the prototype work: don't build them. Search the repo for `Add-on:` to find every one
4. **Words:** the words are in `app/content/`, not in the pages. Use those files, as content design edits them there. Content design hasn't reviewed the scheme journey yet
5. **Why it's like this:** each page starts with a comment saying what was decided and why. The What's changed log (`/compliance-schemes/changes` and `/regulators/changes`) has the history
6. **Not built in the prototype:** the real file check (the CDP uploader), saving data, emails, sign in. The prototype fakes these with the kit's session data
7. **Accessibility:** every page works without JavaScript and at 320 pixels wide. Keep it that way, and run the automated checks
8. **Questions:** ask Marie (interaction design) or Jen (content)

## Updating the content

You change the words on the GitHub website. There's nothing to install.

1. Sign in to [GitHub](https://github.com) with your Defra GitHub account
2. Open the prototype, go to the page you want to change, scroll to the footer and select **Content update**. Or find the file yourself in `app/content/`
3. Change the words under the labels. Don't change the labels themselves (the lines starting `##`)
4. To add a paragraph, leave a blank line and type it, under a label that says "paragraphs welcome"
5. To add a link, type `[link text](address)` inside a paragraph. Addresses starting `https://` open in a new tab. Don't type "(opens in new tab)" yourself: it's added to the link text automatically. Addresses starting `/` stay in the prototype
6. Select **Commit changes...**, write a short note of what you changed, leave "Commit directly to the main branch" selected, and select **Commit changes**
7. The live prototype updates in about 5 minutes. Refresh to see it

If something looks wrong, edit it again, or ask Marie. Every change is saved in GitHub's history, so anything can be undone. New headings, lists, tables and other components: ask Marie. Please don't use bold or italics.

## How we work

- Pages use GOV.UK Design System components, set up the way the Design
  System website shows them.
- Every page works without JavaScript and is accessible by default.
- The interaction designer builds the pages. The content designer edits the
  words in `app/content/`, not in the pages.
- Working with Claude: the rules for it are in `CLAUDE.md`, and they're the
  same as these. Keep it vanilla: if a designer couldn't have built it by
  copying from the Design System, it's too clever.

## Add-ons

Everything here that isn't part of the standard kit or the GOV.UK Design
System. If it isn't listed here, it shouldn't be in this repo.

Every file that uses an add-on says so in a comment starting `Add-on:`.
Search the repo for `Add-on:` to find them all. Designers can see them
working on each area's Patterns page (`/regulators/patterns` and `/compliance-schemes/patterns`).

They're in two groups: the ones that are part of the design, which
developers should build, and the ones that only make the prototype work.

### Part of the design: developers, build these

#### Defra internal branding

- **What it does:** the Defra header, green service navigation, footer and Arial typeface for regulator (internal) pages, which can't use GOV.UK branding
- **Why:** copied from Alex Colbeck's regulator prototype, so this work can move into Defra's shared regulator tooling. Two changes: two colour functions swapped for GOV.UK Frontend 6 (see the top of the Sass file), and footer links can take `attributes`, so the prototype-only "Content update" link opens in a new tab
- **Where:** `app/views/layouts/regulator.html`, `app/views/macros/defra-internal/`, `app/assets/sass/_defra-internal.scss`, `app/assets/sass/settings.scss`, two lines at the top of `app/assets/sass/application.scss`
- **Added by:** Alex Colbeck; added by Marie Moyles, October 2026
- **To remove:** delete those, and change regulator pages to extend `layouts/main.html`

#### Narrow year select

- **What it does:** a select that only holds years is as wide as a year, not GOV.UK's 11.5em minimum
- **Why:** so a member's Compare quarters filters (Quarter, Year, Compared with, Year) and Show fit on one line on desktop (Marie, 18 December 2026). They still drop onto new lines on small screens
- **Where:** `.app-select--year` in `app/assets/sass/application.scss`. Used on `app/views/regulator/v6/member.html` and `app/views/regulator/v7/member.html`
- **Added by:** Marie Moyles, 18 December 2026
- **To remove:** delete the class and the `classes: "app-select--year"` on those selects

#### Accessible autocomplete (GOV.UK)

- **What it does:** the search on the version 4 member figures list suggests members as you type, by name or registration number. Picking one fills the box, and Search shows just that member. Without JavaScript it's a normal search box
- **Why:** schemes have up to 281 members, so this finds one quickly without scrolling a long list (EB-366)
- **Where:** `accessible-autocomplete` in `package.json`, loaded through `app/plugin-proxy.json` (it isn't a Prototype Kit plugin by itself), its styles imported in `app/assets/sass/application.scss`, and `suggestMembers` in `app/assets/javascripts/application.js`. Used on `app/views/regulator/v4/member-figures.html`, version 5's, and the Members pages in versions 6 and 7 (`app/views/regulator/v6/members.html`, `app/views/regulator/v7/members.html`) (`data-app-suggestions`)
- **Added by:** Marie Moyles, 17 November 2026
- **To remove:** delete those, then `npm uninstall accessible-autocomplete`

#### MOJ Frontend (sortable table)

- **What it does:** components from the MOJ Design System that the GOV.UK Design System doesn't have. We use the [sortable table](https://design-patterns.service.justice.gov.uk/components/sortable-table/) (`data-module="moj-sortable-table"`). Without JavaScript it's a normal GOV.UK table
- **Watch out:** it sorts in the browser, so it only sorts the rows on the page. Don't use it with pagination
- **Where:** `@ministryofjustice/frontend` in `package.json` (a Prototype Kit plugin, so its styles and scripts load automatically). Used on the placed on the market submissions page (full version, all submissions), the members pages and on `app/views/regulators.html` (the list of designs, prototype only)
- **Added by:** Marie Moyles, November 2026
- **To remove:** remove the table's `data-module` and `aria-sort` attributes, then `npm uninstall @ministryofjustice/frontend`

#### MOJ scrollable pane

- **What it does:** lets a wide table scroll sideways on its own at small widths and 400% zoom, so the page still reflows (WCAG 1.4.10). The regulator toolkit wraps its sortable tables in it too
- **Why it's a copy:** it's an exact copy of the MOJ component from MOJ Frontend 12, because MOJ Frontend 10 (the newest that works with this kit) doesn't have it. Plus two fixes, so visually hidden text in a table can't make the page scroll sideways, or make the pane scroll up and down by a pixel and catch the mouse wheel (the sortable table's "sorted by" message did this)
- **Where:** `app/assets/sass/vendor/_moj-scrollable-pane.scss`, and the fixes in `app/assets/sass/application.scss`. Used on the placed on the market submissions pages, the files tables on the submission pages, the people tables on organisation details, and the Regulators list (`moj-scrollable-pane`, with `role`, `tabindex` and `aria-label`)
- **Added by:** Marie Moyles, November 2026
- **To remove:** delete the copy and the fix, and use the real one when we can upgrade MOJ Frontend

#### Wrapping names in a scrollable table

- **What it does:** lets one column (scheme names) wrap inside the MOJ scrollable pane, which otherwise stops every cell wrapping
- **Why:** without it, a long scheme name made the table wider than a 1020px desktop, so it scrolled sideways on a normal screen. Web standards and fitting a desktop come first
- **Where:** the `app-table-cell--wrap` style in `app/assets/sass/application.scss`, on the Scheme column of the placed on the market submissions pages, the File name column on the full submission page, and the Design column of the Regulators and Compliance schemes lists
- **Added by:** Marie Moyles, November 2026
- **To remove:** remove the class from those cells and the style

#### Keeping a ticket on one line (prototype only)

- **What it does:** stops a column of short codes wrapping, so a Jira ticket like EB-453 doesn't split over 2 lines at the hyphen
- **Where:** the `app-table-cell--nowrap` style in `app/assets/sass/application.scss`, on the Ticket column of the Regulators and Compliance schemes lists
- **Added by:** Marie Moyles, 7 December 2026
- **To remove:** remove the class from those cells and the style

#### Filters in a row

- **What it does:** puts filter dropdowns and their button side by side with a fixed 10px gap, wrapping onto a new line when there isn't room. The button lines up with the bottom of the dropdowns. Full width, one under the other, on a phone. A free-text field can grow to fill its line (`app-filters__grow`), and two buttons (Apply and Clear filters) stay together in a GOV.UK button group. A field with an error is only as wide as its dropdown, so a long error message wraps under its label and the row stays on one line (22 December 2026)
- **Why:** a GOV.UK select won't go narrower than 11.5em, so in grid columns they squashed into each other at some widths
- **Where:** the `app-filters` style in `app/assets/sass/application.scss`. Used on the placed on the market submissions pages and the members page (full version)
- **Added by:** Marie Moyles, November 2026
- **To remove:** remove the `app-filters` wrapper and the style: the dropdowns and button then stack, one under the other

#### Download on the right of a heading

- **What it does:** puts a grey Download button on the right, level with a page's heading, with the heading taking the rest of the line. When there isn't room, the button drops underneath, full width on a phone
- **Why:** the download is secondary but always in the same place, so people know where to get the data (regulator pages, 23 November). The GOV.UK way would be a button under the heading
- **Where:** the `app-heading-row` style in `app/assets/sass/application.scss`. Used on the regulator's Flags, Members, Submission details and member pages (version 5)
- **Added by:** Marie Moyles, November 2026
- **To remove:** swap `app-heading-row` back to a GOV.UK grid row with two columns

#### Submit's header (compliance scheme pages): to check with the assessors

- **What it does:** puts Your account and Sign out on the right of the GOV.UK header, as Submit (EPR for packaging) does, instead of in the service navigation
- **Why:** to line up with Submit, so schemes see the same header in both services. EPR signs in with Defra ID, not GOV.UK One Login, so there's no One Login header to use. The Design System says the GOV.UK header is only for the GOV.UK logo and GOV.UK-wide tools, so we'll ask the assessors. If they push back, both services move the links into the service navigation
- **Where:** `app/views/layouts/scheme.html` (the header) and `app/assets/sass/_scheme-header.scss`, imported in `app/assets/sass/application.scss`. Copied from Chris Neale's page layout (submit-epr-templates branch)
- **Added by:** Marie Moyles, 4 December 2026
- **To remove:** delete the Sass file and its import, put back `govukHeader` in the layout, and add the 2 links to the service navigation

### Prototype only: developers, don't build these

#### Loading spinner (scheme journey, version 2)

- **What it does:** a spinning circle on "We're checking your file", made with CSS only (no JavaScript, no GIF). It follows the [Home Office loading spinner](https://design.homeoffice.gov.uk/design-system/components?name=Loading+spinner): `role="status"` round the spinner and the words, the words say what people are waiting for, and there's a way out if it takes too long. Still for people who ask their device for less motion
- **Where:** `app/assets/sass/_loading-spinner.scss`, used in `app/views/scheme/v2/checking.html`
- **Added by:** Marie Moyles, 7 December 2026
- **To remove:** delete the file, its import in `application.scss`, and the wrapper in the page. One for the EPR patterns catch-up: one spinner for every service

#### Scheme journey, version 2 (7 December 2026)

- **What it is:** a copy of the compliance scheme journey at `/scheme/v2`, changed after the call with Submit. Version 1 at `/scheme` stays as it was
- **Where:** `app/routes/scheme-v2.js`, `app/views/scheme/v2/` and `app/content/scheme/v2/` (its own words, so content design can change either version)
- **Changed 9 December 2026, after the session with Submit:** errors are listed on the page and fixed in the scheme's own file (no fixing them in the service, no error or warning files to download), no resubmission fee or enforcement warnings, downloads are links on scheme pages, and the spinner sits under the words
- **Alternative view:** explaining warnings has 2 views, checkboxes grouped by member, or summary cards per member. "Switch to alternative version" at the bottom of each swaps them (`?variant=a` or `?variant=b`), and it's remembered
- **Prototype only:** no error if no file is chosen. A file from the upload page has errors, the fixed file has warnings. Its answers are kept apart from version 1's (`schemeReportV2` in the session)



- **What it does:** the file upload forms are normal forms, so the browser sends only the file's name: enough to check a CSV was chosen, without the prototype holding the file. A file uploaded from the upload page always shows errors. The fixed file, uploaded again from the errors page, shows figures to check. On "We're checking your file", the page moves on to the result after 5 seconds by itself (a meta refresh, to fake the check: automated accessibility checks flag a timed refresh, so don't build it), and a footer link shows the result straight away
- **Where:** `app/routes/scheme.js`, `app/data/scheme-checks.js`, and `prototypeLinks` in `app/views/scheme/checking.html` (shown in the footer by `app/views/layouts/scheme.html`)
- **Added by:** Marie Moyles, 7 December 2026
- **To remove:** not needed in the real service: developers build the real upload and check

#### Words-only content files

- **What it does:** keeps each page's words in a simple file the content designer can edit without touching HTML. Pages get the words with `content("folder/page")`. Links in paragraphs: `[link text](address)`
- **Where:** `app/lib/content.js`, `app/content/`, one line in `app/filters.js`
- **Added by:** Marie Moyles, October 2026
- **To remove:** delete those, and type the words back into the pages that use them

#### Record a change (What's changed)

- **What it does:** a change log the business analyst and developers can read without the code: one record per interaction design change, with what changed and why, the pages it touched, and screenshots. Before and after only when there was a before. Same format as the regulator toolkit's, so records can move across
- **Links:** in a record's "why", type `[link text](https://...)`. It opens in a new tab, and "(opens in new tab)" is added for you
- **Not recorded:** changes to the prototype itself (menus, list pages, add-ons) and content changes
- **Screenshots:** desktop (1020 pixels wide, where GOV.UK pages stop getting wider) and 320 pixels wide (the WCAG reflow width, which is also 1280 pixels at 400% zoom), each from the top of the page to the end of the content
- **Areas:** a record's `"area"` is `regulators` (the default) or `compliance-schemes`. Each area has its own list, and the change pages are in their area's menu
- **Where:** `scripts/build-changes.js` (run it with `npm run changes`), `app/data/changes/`, `app/assets/images/changes/`, `app/views/changes/`, `app/views/regulators/changes.html`, `app/views/compliance-schemes/changes.html`, the `app-change-screenshot` style in `app/assets/sass/application.scss`
- **Added by:** Alex Colbeck (record-a-change); added by Marie Moyles, November 2026
- **To remove:** delete those, and the What's changed link in `app/views/layouts/areas.html`

### More about the words-only content files

Each page's words are in `app/content/<folder>/<page>.md`, as labels
(lines starting `##`) with the words underneath:

```
## Heading
Indicative obligation for 2027
```

In a page:

```
{% set words = content("regulator/indicative-obligation") %}
<h1 class="govuk-heading-l">{{ words.heading }}</h1>
```

A label becomes a short name: "Collection target" is `words.collectionTarget`.
Changes show when you refresh the page. If a page asks for a label the file
doesn't have, it shows `[missing: ...]` instead.

The dummy figures on a page go in its content file too, so the content
designer sees and can change everything on the page in one place. They're
only for the prototype: developers use the real data.
