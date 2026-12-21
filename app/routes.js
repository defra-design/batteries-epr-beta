//
// For guidance on how to create routes see:
// https://prototype-kit.service.gov.uk/create-routes/
//

const govukPrototypeKit = require('govuk-prototype-kit')
const router = govukPrototypeKit.requests.setupRouter()

// Add your routes here

// Every page gets its own address as currentUrl, so the regulator layout can
// send people back here from the "not built yet" page.
//
// Language: ?lang=cy in the address, as the live regulator service does.
// Prototype only: this flips the language navigation (English or Cymraeg),
// but the words stay in English. englishUrl and welshUrl are this page with
// and without ?lang=cy, keeping anything else in the address (like filters).
router.use((req, res, next) => {
  res.locals.currentUrl = req.originalUrl
  const url = new URL(req.originalUrl, 'http://prototype')
  url.searchParams.delete('lang')
  const english = url.pathname + url.search
  url.searchParams.set('lang', 'cy')
  res.locals.englishUrl = english
  res.locals.welshUrl = url.pathname + url.search
  res.locals.lang = req.query.lang === 'cy' ? 'cy' : 'en'
  next()
})

// The indicative obligation check's overview page was replaced by the
// Regulators page (30 October 2026). Old links go there instead.
router.get('/regulator/indicative-obligation', (req, res) => {
  res.redirect('/regulators')
})

// Patterns moved into the Regulators area (7 December 2026), as it was all
// about regulator pages. Old links go there instead
router.get('/patterns', (req, res) => {
  res.redirect('/regulators/patterns')
})

// -----------------------------------------------------------------------------
// EB-324: placed on the market (PoM) submissions, brief and full versions (5 November 2026)
// The filters are a plain form (GET), so they work without JavaScript. The
// pages read the filters from the address, not the session, so the two
// versions don't change each other's filters.
// -----------------------------------------------------------------------------

const pom = require('./data/pom-submissions')

// Only keep a filter value we offer: anything else falls back to the default
function pick (value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback
}

// "Not built yet" page, coming back to this address
function notBuilt (back) {
  return '/regulator/not-built?back=' + encodeURIComponent(back)
}

// Brief version: one quarter at a time. Lands on the latest quarter with submissions.
// The scheme name links to that quarter's organisation details, and
// "View submission" opens the submission (team playback, 16 November 2026).
// What needs action first: soonest review by date first, accepted last
// (design session, 10 November; was alphabetical by scheme)
router.get('/regulator/pom-submissions/latest-quarter', (req, res) => {
  const year = pick(req.query.year, pom.YEARS, pom.LATEST_YEAR)
  const quarter = pick(req.query.quarter, ['1', '2', '3', '4'], pom.LATEST_QUARTER)
  const rows = pom.all()
    .filter(row => row.year === year && row.quarter === quarter)
    .sort(pom.byDue)
    .map(row => ({ ...row, submissionHref: briefUrl(row), organisationHref: briefUrl(row) + '/organisation-details' }))
  res.render('regulator/pom-submissions/latest-quarter', {
    pom, rows, filters: { year, quarter }, quarterText: pom.QUARTERS[quarter - 1] + ' ' + year
  })
})

// Full version: everything (3 years). Lands on all years, quarters and statuses.
// The scheme name links to that quarter's organisation details, and
// "View submission" opens the submission (team playback, 16 November 2026).
// What needs action first: soonest review by date first, then accepted, newest
// quarter first (design session, 10 November; was newest quarter first).
// The filters chosen are remembered, so the back link on the submission
// comes back to the same list (design session, 10 November)
router.get('/regulator/pom-submissions/all-submissions', (req, res) => {
  const year = pick(req.query.year, ['all', ...pom.YEARS], 'all')
  const quarter = pick(req.query.quarter, ['all', '1', '2', '3', '4'], 'all')
  const status = pick(req.query.status, ['all', ...pom.STATUSES], 'all')
  req.session.pomFullListQuery = '?' + new URLSearchParams({ quarter, year, status }).toString()
  const rows = pom.all()
    .filter(row => (year === 'all' || row.year === year) &&
      (quarter === 'all' || row.quarter === quarter) &&
      (status === 'all' || row.status === status))
    .sort(pom.byDueThenNewest)
    .map(row => ({ ...row, submissionHref: fullUrl(row), organisationHref: fullUrl(row) + '/organisation-details' }))
  res.render('regulator/pom-submissions/all-submissions', {
    pom, rows, filters: { year, quarter, status }
  })
})

// -----------------------------------------------------------------------------
// EB-325: one submission and the scheme's organisation details (6 November 2026)
// Each version has 2 pages: the submission, then the organisation details.
// The organisation details are the same page in both versions (since 10 November 2026).
// Each back link goes to the page before it in the journey, worked out from
// the address (no browser history, so it works without JavaScript too).
// -----------------------------------------------------------------------------

const details = require('./data/pom-submission-details')

function briefUrl (row) {
  return '/regulator/pom-submissions/brief/' + row.schemeSlug + '/' + row.year + '/' + row.quarter
}
function fullUrl (row) {
  return '/regulator/pom-submissions/full/' + row.schemeSlug + '/' + row.year + '/' + row.quarter
}

// Brief, page 1: back to the brief list, on this submission's quarter
router.get('/regulator/pom-submissions/brief/:scheme/:year/:quarter', (req, res, next) => {
  const submission = details.submission(req.params.scheme, req.params.year, req.params.quarter)
  if (!submission) return next()
  res.render('regulator/pom-submission/brief', {
    submission,
    backHref: '/regulator/pom-submissions/latest-quarter?year=' + submission.year + '&quarter=' + submission.quarter,
    membersHref: req.path.replace(/\/$/, '') + '/members',
    notBuiltHref: notBuilt(req.originalUrl)
  })
})

// Organisation details, brief version: back to the brief list, on that quarter.
// Reached from the scheme name on the list (team playback, 16 November 2026).
// One organisation details page for both versions (design session, 10 November 2026).
// Each version keeps its own address, so Back goes to that version's list
router.get('/regulator/pom-submissions/brief/:scheme/:year/:quarter/organisation-details', (req, res, next) => {
  const organisation = details.organisation(req.params.scheme)
  const submission = details.submission(req.params.scheme, req.params.year, req.params.quarter)
  if (!organisation || !submission) return next()
  res.render('regulator/pom-submission/organisation-details', {
    organisation,
    quarterText: submission.yearQuarterFull,
    backHref: '/regulator/pom-submissions/latest-quarter?year=' + submission.year + '&quarter=' + submission.quarter,
    notBuiltHref: notBuilt(req.originalUrl)
  })
})

// EB-326: members. One page for both versions (11 November 2026: the brief
// version, with just a search box, was dropped). Each version keeps its own
// address, so Back goes to the page you came from in that version.
// The filters are a plain form (GET): they're read from the address, so they
// work without JavaScript
function membersPage (req, res, next, backHref) {
  const organisation = details.organisation(req.params.scheme)
  const all = details.members(req.params.scheme, req.params.year, req.params.quarter)
  const submission = details.submission(req.params.scheme, req.params.year, req.params.quarter)
  if (!organisation || !all || !submission) return next()
  const search = String(req.query.search || '').trim().slice(0, 100)
  const status = pick(req.query.status, ['current', 'former', 'all'], 'current')
  const term = search.toLowerCase()
  const members = all.filter(m =>
    (!term || m.name.toLowerCase().includes(term) || m.bprn.toLowerCase().includes(term)) &&
    (status === 'all' || (status === 'current') === m.current))
  res.render('regulator/pom-submission/members', {
    org: organisation,
    // The heading says which quarter's submission these members are from
    quarterText: submission.yearQuarterFull,
    members,
    total: all.length,
    filters: { search, status },
    formAction: req.path,
    backHref,
    notBuiltHref: notBuilt(req.originalUrl)
  })
}
router.get('/regulator/pom-submissions/brief/:scheme/:year/:quarter/members', (req, res, next) => {
  membersPage(req, res, next, briefUrl({ schemeSlug: req.params.scheme, year: req.params.year, quarter: req.params.quarter }))
})

router.get('/regulator/pom-submissions/full/:scheme/:year/:quarter/members', (req, res, next) => {
  membersPage(req, res, next, fullUrl({ schemeSlug: req.params.scheme, year: req.params.year, quarter: req.params.quarter }))
})

// Full, page 1: back to the full list
router.get('/regulator/pom-submissions/full/:scheme/:year/:quarter', (req, res, next) => {
  const submission = details.submission(req.params.scheme, req.params.year, req.params.quarter)
  if (!submission) return next()
  res.render('regulator/pom-submission/full', {
    submission,
    backHref: '/regulator/pom-submissions/all-submissions' + (req.session.pomFullListQuery || ''),
    membersHref: req.path.replace(/\/$/, '') + '/members',
    notBuiltHref: notBuilt(req.originalUrl)
  })
})

// Organisation details, full version: back to the full list, with its filters.
// The same page as the brief version's
router.get('/regulator/pom-submissions/full/:scheme/:year/:quarter/organisation-details', (req, res, next) => {
  const organisation = details.organisation(req.params.scheme)
  const submission = details.submission(req.params.scheme, req.params.year, req.params.quarter)
  if (!organisation || !submission) return next()
  res.render('regulator/pom-submission/organisation-details', {
    organisation,
    quarterText: submission.yearQuarterFull,
    backHref: '/regulator/pom-submissions/all-submissions' + (req.session.pomFullListQuery || ''),
    notBuiltHref: notBuilt(req.originalUrl)
  })
})


// -----------------------------------------------------------------------------
// Version 4 (17 November 2026): EB-366, a member's figures, and the journey
// to them. In its own file, so each version's logic stays separate, like its
// pages and words: app/routes/v4.js
// -----------------------------------------------------------------------------

require('./routes/v4')(router)

// Version 4 (18 November 2026): EB-367, making a decision on a submission
// (accept, query or reject). In its own file: app/routes/v4-decision.js
require('./routes/v4-decision')(router)

// Version 5 (19 November 2026): a copy of version 4, with a simpler way to
// pick members to query. Only on a member's page, then a summary of the
// members you want to query, then the decision. Version 4 stays as it was.
// Pages: app/views/regulator/v5/, words: app/content/regulator/v5/
require('./routes/v5')(router)
require('./routes/v5-decision')(router)

// Version 6 (18 December 2026): EB-594, the changes from the version 5
// research (16 December session, page by page review on 18 December).
// A copy of version 5. Pages: app/views/regulator/v6/, words: app/content/regulator/v6/
require('./routes/v6')(router)
require('./routes/v6-decision')(router)

// Version 7, happy path (18 December 2026): version 6 stripped back to Mak's
// happy path tickets (EB-433, EB-587, EB-588, EB-589, EB-439, EB-593).
// Ready for dev (21 December 2026). Pages: app/views/regulator/v7/, words: app/content/regulator/v7/
require('./routes/v7')(router)

// EB-327 (30 November 2026): choose a year and a scheme, then see its
// indicative obligation (version 3, Jen's content).
// In its own file: app/routes/indicative-obligation.js
require('./routes/indicative-obligation')(router)

// Compliance scheme (external) view: report members' battery data (EB-453).
// In its own file: app/routes/scheme.js
require('./routes/scheme')(router)
// Version 2 (7 December 2026, after the call with Chris Neale): /scheme/v2
require('./routes/scheme-v2')(router)
// Version C (9 December 2026): stripped back for EB-436, the happy path: /scheme/c
require('./routes/scheme-c')(router)

// A holding page for links to pages we haven't built yet
router.get('/regulator/not-built', (req, res) => {
  const back = String(req.query.back || '')
  res.render('regulator/not-built', {
    // Only go back to a page in this prototype
    backHref: /^\/(?![/\\])/.test(back) ? back : '/regulators'
  })
})
