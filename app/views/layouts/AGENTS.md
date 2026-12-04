# Layouts

Chain (outer → inner): Prototype Kit `layouts/main.html` → `layouts/v1-0-0.html` → `layouts/form.html` → your view. Each file extends the one outside it and fills the gap that parent left open.

Aligned with `waste-submit-reg-packaging-fe` (`page.njk` → `main.njk` → `form.njk`): here `v1-0-0.html` is the signed-in service chrome (header, service navigation, phase banner, back link / breadcrumbs).

## Which layout to extend

| Kind                                                                             | Extend                 | Fill                      | Examples                                                                                         |
| -------------------------------------------------------------------------------- | ---------------------- | ------------------------- | ------------------------------------------------------------------------------------------------ |
| **Transactional step** — one question / form in a journey                        | `layouts/form.html`    | `{% block formContent %}` | `v1-0-0/producer/report-packaging/confirm-period.html`, upload, check-your-answers               |
| **Hub / service page** — dashboard, task list, start, landing, signed-in content | `layouts/v1-0-0.html`  | `{% block content %}`     | `v1-0-0/producer/dashboard.html`, report-packaging start / task list, email mockups              |
| **Kit default** — only when you must skip the signed-in service menu and banner  | `layouts/main.html`    | `{% block content %}`     | Rare; prefer `v1-0-0.html` for producer packaging pages                                          |

`form.html` already turns the back link on, wraps a two-thirds `<form>`, prints caption/heading, and adds Continue. `v1-0-0.html` adds service navigation and the phase banner; it does not print a title — call `appHeading` (or your own h1) in `content`.

Other layouts in this folder (`areas.html`, `regulator.html`) are for the prototype home / area pages and regulator journeys — not for `/v1-0-0` packaging pages.

## Prefer variables from the page or route

Set these before overriding markup. On form steps: `pageTitle`, `heading`, `caption`, `headingMode`, `headingSize`, `formAction`, `formMethod`, `buttonText`, `buttonClasses`, `backLinkHref`, `showBackLink`. Breadcrumbs: `showBreadcrumbs` + `breadcrumbs` (at least two items), or the session landing flags the layout already understands. Pass a real previous-step `backLinkHref`; without one, `v1-0-0.html` falls back to `javascript:history.back()`. Do not default it to `#`.

**`headingMode`** (form layout owns caption/h1 — pages must not emit `govuk-caption-*` when the layout does):

- `appHeading` (default when `heading` is set) — caption + h1 via `appHeading`
- `legend` — caption only; fieldset legend is the h1 (`isPageHeading`, `govuk-fieldset__legend--` + `headingSize`)
- `none` — neither; page owns the title inside `formContent` (panels, some confirmations)

`headingSize` defaults to `l` and sizes caption and heading together. Wide tables set `contentColumn = "full"`.

## When to override a block

Layouts do not call `super()` — replacing a block drops the parent markup for that name.

| Block                    | Override when                                                                                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `formContent`            | Every form step — fields go here under the layout title                                                                                                                                          |
| `formButton`             | Action is not a single Continue (empty the block for no button; or replace for a different control). Prefer `buttonText` when only the label changes                                              |
| `content`                | Body of a `v1-0-0.html` page. Do **not** replace `content` on a form page — that removes the form wrapper                                                                                        |
| `beforeContent`          | Need neither back link nor breadcrumbs (a `{% set showBackLink = false %}` in the view is overwritten by `form.html`; set `showBackLink` false from the route/page before the form layout runs, or replace this block) |
| `govukServiceNavigation` | Different nav links while keeping the phase banner — replace once so the header still has one menu                                                                                               |

Leave header, service navigation, phase banner, footer, and shared assets in the layouts.

## Related

- Form layout conventions also live as the comment at the top of `form.html`
- Shared heading macro: `app/views/components/heading/` (`appHeading`)
- Prototype working rules: `CLAUDE.md` and the README
