//
// Version 7, happy path (18 December 2026): the regulator placed on the market
// journey stripped back to what Mak's happy path tickets ask for. Ready
// for dev (21 December 2026).
//
// Tickets (all under EB-208):
// - EB-433 Submissions list         /regulator/pom-submissions/v7
// - EB-589 Submission details       /v7/batteryback/2026/3
// - EB-588 Download (CSV)           /v7/batteryback/2026/3/download
// - EB-587 Members                  /v7/batteryback/2026/3/members
// - EB-439 Resubmissions            /v7/batteryback/2026/3/resubmissions
//   (it was EB-590, "Updated data")
// - EB-593 A member's figures       /v7/batteryback/2026/3/members/BPRN101037
//
// A copy of version 6 (app/routes/v6.js), the full version agreed from
// research, with everything outside those tickets taken out. Nothing is
// added that version 6 doesn't have (Marie, 18 December): warnings, notes and questions, Make a decision (EB-440,
// in the backlog), asking a question, Being reviewed by, Compare years and
// uploaded files. Version 6 stays as it is: version 7 is a separate copy.
//
// Where a ticket asks for something different from what we agreed for
// version 6, version 7 follows version 6, and the ticket is flagged for Mak
// to update (the version 7 canvas, board 6).
//
// Its own pages (app/views/regulator/v7/) and words (app/content/regulator/v7/).
// The dummy data is its own copy of version 6's (app/data/v7.js). No decisions are made in
// the happy path.
//
// Submitted by was taken out on 21 December: it needs Manage account's data,
// which we don't have yet (agreed with Mak, EB-589, EB-439 and EB-593).
//
// The CSV download is only on Submission details (it was on Members too, until
// 21 December).
//
// Called from app/routes.js.
//

const pom = require('../data/pom-submissions')
const details = require('../data/pom-submission-details')
const figures = require('../data/member-figures')
// Version 7's own copy of version 6's data, so version 6 can change (21 December)
const v7 = require('../data/v7')
const { content } = require('../lib/content')

const V7 = '/regulator/pom-submissions/v7'
const MEMBERS_PER_PAGE = 30
// This year and the 2 before (EB-433)
const YEARS = ['2024', '2025', '2026']
// The order of the list: what needs a regulator first, what's finished last
const STATUS_ORDER = ['Awaiting review', 'Rejected', 'Accepted']

function submissionUrl (scheme, year, quarter) {
  return V7 + '/' + scheme + '/' + year + '/' + quarter
}

function pick (value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback
}

function olderDate (req) {
  const date = String(req.query.submitted || '')
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ''
}

// The statuses agreed for version 6 come from the legacy service (NPWD):
// Awaiting review, Accepted and Rejected. The 3 new ones version 6 tries
// (Started, Queried, Response received) are case management, so not in the
// happy path: a queried submission is still Awaiting review
function happyStatus (year, quarter, status) {
  return ['Queried', 'Response received'].includes(status) ? 'Awaiting review' : status
}

function loadSubmission (req, scheme, year, quarter) {
  const submission = v7.submission(scheme, year, quarter, olderDate(req))
  if (!submission) return null
  const status = happyStatus(year, quarter, submission.status)
  Object.assign(submission, { status, statusClasses: v7.STATUS_CLASSES[status] })
  submission.sent = submission.sent.map(s => {
    const st = happyStatus(year, quarter, s.status)
    return { ...s, status: st, statusClasses: v7.STATUS_CLASSES[st] }
  })
  return submission
}

// The top of every page of a submission: the tabs, and where Back goes
function submissionTabs (req, scheme, year, quarter, current) {
  const here = submissionUrl(scheme, year, quarter)
  const date = olderDate(req)
  const q = date ? '?submitted=' + date : ''
  return {
    tabs: {
      current,
      details: here + q,
      members: here + '/members' + q,
      resubmissions: here + '/resubmissions' + q
    },
    downloadHref: here + '/download',
    backHref: (req.session && req.session.v7ListBack) || V7 + '?year=' + year + '&quarter=' + quarter
  }
}

function paginationFor (page, pages, baseUrl) {
  if (pages < 2) return null
  const href = n => baseUrl + '&page=' + n
  const items = []
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 1) {
      items.push({ number: n, href: href(n), current: n === page })
    } else if (items.length && !items[items.length - 1].ellipsis) {
      items.push({ ellipsis: true })
    }
  }
  return {
    items,
    previous: page > 1 ? { href: href(page - 1) } : null,
    next: page < pages ? { href: href(page + 1) } : null
  }
}

module.exports = (router) => {
  // EB-433: the submissions for one quarter. A row per submission (a
  // resubmission is a new row) and no days waiting (taken out after research).
  // In status order, so what needs a regulator is at the top, and oldest first
  // within each status (agreed with Mak for EB-433 on 21 December, the same as
  // version 6). Schemes that have started but not sent anything are case
  // management, so not here
  router.get(V7, (req, res) => {
    const year = pick(req.query.year, YEARS, pom.LATEST_YEAR)
    const quarter = pick(req.query.quarter, ['1', '2', '3', '4'], pom.LATEST_QUARTER)
    req.session.v7ListBack = V7 + '?year=' + year + '&quarter=' + quarter
    const rows = v7.list(year, quarter)
      .filter(row => !row.started)
      .map(row => {
        const status = happyStatus(year, quarter, row.status)
        return {
          ...row,
          status,
          statusClasses: v7.STATUS_CLASSES[status],
          statusSort: String(STATUS_ORDER.indexOf(status)),
          submissionHref: submissionUrl(row.schemeSlug, row.year, row.quarter) + (row.latest ? '' : '?submitted=' + row.submittedSort)
        }
      })
      .sort((a, b) => a.statusSort - b.statusSort || a.submittedSort.localeCompare(b.submittedSort) || a.scheme.localeCompare(b.scheme))
    res.render('regulator/v7/pom-submissions', {
      pom: { ...pom, YEARS },
      rows,
      filters: { year, quarter },
      quarterText: pom.QUARTERS[quarter - 1] + ' ' + year,
      formAction: V7
    })
  })

  // EB-589: Submission details, where you land
  router.get(V7 + '/:scheme/:year/:quarter', (req, res, next) => {
    const { scheme, year, quarter } = req.params
    const submission = loadSubmission(req, scheme, year, quarter)
    if (!submission) return next()
    res.render('regulator/v7/details', {
      submission,
      latestHref: submissionUrl(scheme, year, quarter),
      ...submissionTabs(req, scheme, year, quarter, 'details')
    })
  })

  // EB-588: the whole submission as a CSV, a row per member. The same columns
  // as the file attached to the ticket (bcs-quarterly-market-data.csv), which
  // is also the layout schemes upload. Version 6's download has the quarter
  // before next to each figure instead
  router.get(V7 + '/:scheme/:year/:quarter/download', (req, res, next) => {
    const { scheme, year, quarter } = req.params
    const key = year + '-' + quarter
    const members = (details.members(scheme, year, quarter) || []).filter(m => figures.inReturn(m, key))
    const submission = details.submission(scheme, year, quarter)
    if (!submission || !members.length) return next()
    const schemeRef = submission.organisation.bcsNumber.replace(/\s/g, '')
    // Quotes only where a name has a comma or a quote in it
    const cell = (value) => /[",]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value
    const lines = ['MemberName,BPRN,SchemeRefNumber,PBAcid,NiCd,Other,StatusOfData']
    members.forEach(m => {
      const t = figures.tonnes(m, key)
      const status = figures.comparison(m, key, key).nowEstimated ? 'Estimated' : 'Actual'
      const row = [m.name, m.bprn, schemeRef, t['Lead-acid'].toFixed(3), t['Nickel-cadmium'].toFixed(3), t.Other.toFixed(3), status]
      lines.push(row.map(cell).join(','))
    })
    res.attachment(scheme + '-' + figures.quarterName(key).toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.csv')
    res.type('text/csv').send(lines.join('\r\n'))
  })

  // EB-587: Members, as version 6 without warnings: Member, BPRN, Total
  // tonnage. A to Z by member to start, 30 a page. Search by name or BPRN.
  // A plain form (GET), so it works without JavaScript
  const SORTS = {
    member: (a, b) => a.name.localeCompare(b.name),
    bprn: (a, b) => a.bprn.localeCompare(b.bprn),
    tonnage: (a, b) => (a.total - b.total) || a.name.localeCompare(b.name)
  }
  router.get(V7 + '/:scheme/:year/:quarter/members', (req, res, next) => {
    const { scheme, year, quarter } = req.params
    const submission = loadSubmission(req, scheme, year, quarter)
    const key = year + '-' + quarter
    const all = (details.members(scheme, year, quarter) || []).filter(m => figures.inReturn(m, key))
    if (!submission || !all.length) return next()
    const search = String(req.query.search || '').trim().slice(0, 100)
    const term = search.toLowerCase()
    const match = String(req.query.sort || '').match(/^([a-z]+)\[(asc|desc)\]$/)
    const sort = match && SORTS[match[1]] ? { column: match[1], direction: match[2] } : { column: 'member', direction: 'asc' }
    const here = submissionUrl(scheme, year, quarter)
    const rows = all
      .map(m => {
        const t = figures.tonnes(m, key)
        const total = Math.round((t['Lead-acid'] + t['Nickel-cadmium'] + t.Other) * 1000) / 1000
        return { ...m, total, totalText: total.toFixed(3), href: here + '/members/' + m.bprn }
      })
      .filter(m => !term || m.name.toLowerCase().includes(term) || m.bprn.toLowerCase().includes(term) ||
        (m.name + ' (' + m.bprn + ')').toLowerCase() === term)
      .sort(SORTS[sort.column])
    if (sort.direction === 'desc') rows.reverse()
    const pages = Math.max(1, Math.ceil(rows.length / MEMBERS_PER_PAGE))
    const page = Math.min(pages, Math.max(1, parseInt(req.query.page, 10) || 1))
    const shown = rows.slice((page - 1) * MEMBERS_PER_PAGE, page * MEMBERS_PER_PAGE)
    const baseQuery = new URLSearchParams()
    if (search) baseQuery.set('search', search)
    const baseUrl = req.path + '?' + baseQuery.toString()
    const sortText = sort.column + '[' + sort.direction + ']'
    req.session.v7MembersBack = req.session.v7MembersBack || {}
    req.session.v7MembersBack[scheme + '/' + year + '/' + quarter] = req.originalUrl
    res.render('regulator/v7/members', {
      submission,
      members: shown,
      found: rows.length,
      total: all.length,
      showingFrom: shown.length ? (page - 1) * MEMBERS_PER_PAGE + 1 : 0,
      showingTo: (page - 1) * MEMBERS_PER_PAGE + shown.length,
      sort: { ...sort, baseUrl, text: sortText },
      pagination: paginationFor(page, pages, baseUrl + '&sort=' + encodeURIComponent(sortText)),
      // Every member, "Name (BPRN)", for the search suggestions (as version 5)
      suggestions: all.map(m => m.name + ' (' + m.bprn + ')'),
      filters: { search },
      formAction: req.path,
      ...submissionTabs(req, scheme, year, quarter, 'members')
    })
  })

  // EB-439: Resubmissions: every submission for this
  // quarter, and the members whose figures changed
  router.get(V7 + '/:scheme/:year/:quarter/resubmissions', (req, res, next) => {
    const { scheme, year, quarter } = req.params
    const submission = loadSubmission(req, scheme, year, quarter)
    if (!submission) return next()
    const here = submissionUrl(scheme, year, quarter)
    res.render('regulator/v7/resubmissions', {
      submission,
      sent: submission.sent.map(s => ({ ...s, href: here + (s.latest ? '' : '?submitted=' + s.submitted) })),
      changed: v7.changed(scheme, year, quarter).map(c => ({ ...c, href: here + '/members/' + c.bprn + '?from=resubmissions' })),
      ...submissionTabs(req, scheme, year, quarter, 'resubmissions')
    })
  })

  // EB-593: one member's figures, 2 quarters side by side. Opens on the
  // submission's quarter compared with the one before
  router.get(V7 + '/:scheme/:year/:quarter/members/:bprn', (req, res, next) => {
    const { scheme, year, quarter, bprn } = req.params
    const submission = loadSubmission(req, scheme, year, quarter)
    const member = (details.members(scheme, year, quarter) || []).find(m => m.bprn === bprn)
    if (!submission || !member) return next()
    const keys = figures.quarters()
    const submissionKey = year + '-' + quarter
    const qShow = pick(req.query.showQuarter, ['1', '2', '3', '4'], quarter)
    const yShow = pick(req.query.showYear, YEARS, year)
    let show = yShow + '-' + qShow
    if (!keys.includes(show)) show = submissionKey
    const prev = figures.previousQuarter(show) || keys[0]
    const qCompare = pick(req.query.compareQuarter, ['1', '2', '3', '4'], prev.split('-')[1])
    const yCompare = pick(req.query.compareYear, YEARS, prev.split('-')[0])
    let compare = yCompare + '-' + qCompare
    if (!keys.includes(compare)) compare = prev
    const here = submissionUrl(scheme, year, quarter)
    const from = pick(req.query.from, ['resubmissions', 'members'], 'members')
    const listBack = (req.session.v7MembersBack || {})[scheme + '/' + year + '/' + quarter] || here + '/members'
    const words = content('regulator/v7/member')
    // EB-593, scenario 3: the same quarter twice
    const same = show === compare
    const quarterItems = (selected) => pom.QUARTERS.map((name, i) => ({ value: String(i + 1), text: name + ' (Q' + (i + 1) + ')', selected: String(i + 1) === selected }))
    const yearItems = (selected) => YEARS.map(y => ({ value: y, text: y, selected: y === selected }))
    res.render('regulator/v7/member', {
      submission,
      member,
      quarterForm: { quarterItems: quarterItems(qShow), yearItems: yearItems(yShow), compareQuarterItems: quarterItems(qCompare), compareYearItems: yearItems(yCompare) },
      showName: figures.quarterName(show),
      compareName: figures.quarterName(compare),
      showShort: figures.quarterName(show, true),
      compareShort: figures.quarterName(compare, true),
      same,
      err: same ? { compareQuarter: { text: words.errorSameQuarter } } : {},
      errorList: same ? [{ text: words.errorSameQuarter, href: '#compareQuarter' }] : [],
      table: figures.comparison(member, show, compare),
      resubmitted: show === submissionKey ? v7.resubmittedFigures(scheme, year, quarter, member, figures.tonnes(member, submissionKey)) : [],
      formAction: req.path,
      backHref: from === 'resubmissions' ? here + '/resubmissions' : listBack,
      from
    })
  })
}
