//
// Version 6 (18 December 2026): EB-594, the changes from the version 5
// research, agreed with Mak, Jen, Jason and Rich on 16 December and page by
// page with Marie on 18 December. A copy of version 5 (app/routes/v5.js), so
// version 5 stays exactly as it was tested.
//
// What changed from version 5, in short:
// - The list has a row per submission (a resubmission is a new row with its
//   own date), the legacy service's statuses plus Started, Queried and
//   Response received, no "Overdue" or "3 days ago", and a sortable table
// - A submission lands on Submission details, not the flags
// - Flags are Warnings: Variance, Irregularity and Estimate
// - Tabs: Submission details, Warnings, Members, Resubmissions, Notes and
//   questions. Scheme details is gone (it belongs on a scheme home page, later)
// - Members: Member, BPRN, Warnings, Total tonnage. No Largest change
// - A member's figures: compare quarters or years (GOV UK tabs)
// - Questions about members go to the scheme with any decision, and are
//   checked once, at the end (app/routes/v6-decision.js)
//
// Its own pages (app/views/regulator/v6/), words (app/content/regulator/v6/)
// and dummy data (app/data/v6.js). Every address starts /regulator/pom-submissions/v6.
//
// The journey, and the page each address shows:
//
//   /regulator/pom-submissions/v6                                  > v6/pom-submissions.html
//     A row per submission for one quarter, the latest quarter first
//
//   One submission. The same top on every page (v6/_submission-header.html).
//   An older submission adds ?submitted=2026-11-06 (its date) to each address
//   /v6/batteryback/2026/3                                         > v6/details.html
//     Submission details: where you land (agreed 16 and 18 December)
//   /v6/batteryback/2026/3/warnings                                > v6/warnings.html
//   /v6/batteryback/2026/3/members                                 > v6/members.html
//   /v6/batteryback/2026/3/resubmissions                           > v6/resubmissions.html
//   /v6/batteryback/2026/3/notes-and-questions                     > v6/notes-and-questions.html
//     POST, the same address: save an internal note
//   /v6/batteryback/2026/3/download                                > a CSV file
//   /v6/batteryback/2026/3/members/BPRN101037                      > v6/member.html
//     Figures for one member, compared by quarter or by year
//
//   Asking the scheme a question about a member, and making a decision:
//   app/routes/v6-decision.js
//
// Called from app/routes.js.
//

const pom = require('../data/pom-submissions')
const details = require('../data/pom-submission-details')
const figures = require('../data/member-figures')
const v6 = require('../data/v6')
const { content } = require('../lib/content')

const V6 = '/regulator/pom-submissions/v6'

// One submission's address, for example /regulator/pom-submissions/v6/batteryback/2026/3
function submissionUrl (scheme, year, quarter) {
  return V6 + '/' + scheme + '/' + year + '/' + quarter
}

// Only keep a value we offer: anything else falls back to the default
function pick (value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback
}

// An older submission's date, from ?submitted=, or '' for the newest
function olderDate (req) {
  const date = String(req.query.submitted || '')
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ''
}

// What's been added in this session: notes, and decisions sent. Kept in the
// kit's own data, so Clear data, in the footer, clears it between research sessions
function sessionFor (req, scheme, year, quarter) {
  const key = scheme + '/' + year + '/' + quarter
  req.session.data = req.session.data || {}
  req.session.data.v6 = req.session.data.v6 || {}
  req.session.data.v6[key] = req.session.data.v6[key] || { timeline: [], status: '' }
  return req.session.data.v6[key]
}

// One submission, with any status a decision in this session has given it
function loadSubmission (req, scheme, year, quarter) {
  const submission = v6.submission(scheme, year, quarter, olderDate(req))
  if (!submission) return null
  const saved = sessionFor(req, scheme, year, quarter)
  if (saved.status && !submission.newer) {
    Object.assign(submission, { status: saved.status, statusClasses: v6.STATUS_CLASSES[saved.status] })
  }
  return submission
}

// What every page of a submission needs for its top (v6/_submission-header.html):
// the tabs, which one you're on, and where Back goes. An older submission
// keeps its date on every tab
function submissionTabs (req, scheme, year, quarter, current) {
  const here = submissionUrl(scheme, year, quarter)
  const date = olderDate(req)
  const q = date ? '?submitted=' + date : ''
  const saved = sessionFor(req, scheme, year, quarter)
  return {
    tabs: {
      current,
      details: here + q,
      warnings: here + '/warnings' + q,
      members: here + '/members' + q,
      resubmissions: here + '/resubmissions' + q,
      notes: here + '/notes-and-questions' + q,
      notesCount: v6.timeline(scheme, year, quarter, saved.timeline).length
    },
    downloadHref: here + '/download',
    // Make a decision, at the bottom of every tab (app/routes/v6-decision.js)
    continueAction: here + '/decision/start',
    continueFrom: req.originalUrl,
    backHref: (req.session && req.session.v6ListBack) || V6 + '?year=' + year + '&quarter=' + quarter
  }
}

// Members, 30 a page: long enough to scan, short enough to tab through
const MEMBERS_PER_PAGE = 30

// The GOV UK pagination component's links: the first, the last and the ones
// either side of this one, with "…" between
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

// The warning types for each member, in the order they come
function warningsByMember (submission) {
  const map = {}
  submission.warnings.forEach(w => { (map[w.member] = map[w.member] || []).push(w) })
  return map
}

// How far back you can compare: 3 years for now (Marie, 18 December: Mak to
// say whether it's 3 or 7)
const YEARS = ['2024', '2025', '2026']

// A member's figures for a whole year: each chemistry added up over the
// quarters there are, and each quarter on its own
function yearFigures (member, year) {
  const keys = figures.quarters().filter(k => k.startsWith(year + '-'))
  const chemistries = ['Lead-acid', 'Nickel-cadmium', 'Other']
  const byQuarter = [1, 2, 3, 4].map(q => {
    const key = year + '-' + q
    return keys.includes(key) ? figures.tonnes(member, key) : null
  })
  const round = n => Math.round(n * 1000) / 1000
  const total = {}
  chemistries.forEach(c => { total[c] = round(byQuarter.reduce((t, f) => t + (f ? f[c] : 0), 0)) })
  return { byQuarter, total, complete: keys.length === 4 }
}

// The order the list opens in, and how it sorts by Status: what nobody has
// looked at yet, then what's come back from the scheme, then what's waiting on
// the scheme, then what's finished (21 December, an idea to compare with
// version 7's oldest first. The order is to check with Mak)
const STATUS_ORDER = ['Awaiting review', 'Response received', 'Queried', 'Started', 'Rejected', 'Accepted']

module.exports = (router) => {
  // The submissions for one quarter: a row per submission. Opens in status
  // order, and oldest first within each status.
  // Sortable by Scheme, Submitted and Status (MOJ sortable table: the assessor
  // says it's fine, Marie, 18 December), so all of one scheme's rows can sit together
  router.get(V6, (req, res) => {
    const year = pick(req.query.year, pom.YEARS, pom.LATEST_YEAR)
    const quarter = pick(req.query.quarter, ['1', '2', '3', '4'], pom.LATEST_QUARTER)
    // Back on a submission comes back to this list, on this quarter
    req.session.v6ListBack = V6 + '?year=' + year + '&quarter=' + quarter
    const rows = v6.list(year, quarter).map(row => {
      // A decision made in this session changes the newest row's status
      const saved = sessionFor(req, row.schemeSlug, year, quarter)
      const status = row.latest && saved.status ? saved.status : row.status
      return {
        ...row,
        status,
        statusClasses: v6.STATUS_CLASSES[status],
        statusSort: String(STATUS_ORDER.indexOf(status)),
        // The newest opens at the submission's address; an older one adds its date
        submissionHref: row.started ? '' : submissionUrl(row.schemeSlug, row.year, row.quarter) + (row.latest ? '' : '?submitted=' + row.submittedSort)
      }
    }).sort((a, b) => a.statusSort - b.statusSort || a.submittedSort.localeCompare(b.submittedSort) || a.scheme.localeCompare(b.scheme))
    res.render('regulator/v6/pom-submissions', {
      pom,
      rows,
      filters: { year, quarter },
      quarterText: pom.QUARTERS[quarter - 1] + ' ' + year,
      formAction: V6
    })
  })

  // Submission details: where you land (agreed 16 December, Mak; Marie's sticky)
  router.get(V6 + '/:scheme/:year/:quarter', (req, res, next) => {
    const { scheme, year, quarter } = req.params
    const submission = loadSubmission(req, scheme, year, quarter)
    if (!submission) return next()
    const saved = sessionFor(req, scheme, year, quarter)
    const entries = v6.timeline(scheme, year, quarter, saved.timeline)
    const here = submissionUrl(scheme, year, quarter)
    res.render('regulator/v6/details', {
      submission,
      timelineSummary: v6.timelineSummary(entries, submission.scheme),
      // Only links to the newest submission when you're on an older one
      latestHref: here,
      ...submissionTabs(req, scheme, year, quarter, 'details')
    })
  })

  // Warnings: what our checks found, and the scheme's note on each
  router.get(V6 + '/:scheme/:year/:quarter/warnings', (req, res, next) => {
    const { scheme, year, quarter } = req.params
    const submission = loadSubmission(req, scheme, year, quarter)
    const members = details.members(scheme, year, quarter)
    if (!submission || !members) return next()
    const here = submissionUrl(scheme, year, quarter)
    const rows = submission.warnings.map(w => {
      const member = members.find(m => m.name === w.member)
      // View figures (agreed 18 December): the same words as on Members, and
      // to the top of the member's page, where the warning sits with the figures
      return { ...w, figuresHref: member ? here + '/members/' + member.bprn + '?from=warnings' : null }
    })
    res.render('regulator/v6/warnings', {
      submission,
      rows,
      ...submissionTabs(req, scheme, year, quarter, 'warnings')
    })
  })

  // The whole submission as a spreadsheet (CSV): a row per member, with their
  // figures by chemistry for this quarter and the one before
  router.get(V6 + '/:scheme/:year/:quarter/download', (req, res, next) => {
    const { scheme, year, quarter } = req.params
    const submission = details.submission(scheme, year, quarter)
    const key = year + '-' + quarter
    const members = (details.members(scheme, year, quarter) || []).filter(m => figures.inReturn(m, key))
    if (!submission || !members.length) return next()
    const compareKey = figures.previousQuarter(key)
    const cell = (value) => '"' + String(value).replace(/"/g, '""') + '"'
    const chemistries = figures.comparison(members[0], key, compareKey).rows.map(r => r.chemistry)
    const head = ['Member', 'BPRN']
    chemistries.forEach(c => head.push(c + ' ' + figures.quarterName(key, true) + ' (tonnes)', c + ' ' + figures.quarterName(compareKey, true) + ' (tonnes)'))
    const lines = [head.map(cell).join(',')]
    members.forEach(m => {
      const row = [m.name, m.bprn]
      figures.comparison(m, key, compareKey).rows.forEach(r => row.push(r.nowText, r.beforeText))
      lines.push(row.map(cell).join(','))
    })
    res.attachment(scheme + '-' + figures.quarterName(key).toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.csv')
    res.type('text/csv').send(lines.join('\r\n'))
  })

  // Download member history (CSV): every quarter we hold for one member, a
  // row per quarter, oldest first (agreed 18 December: 3 years for now)
  router.get(V6 + '/:scheme/:year/:quarter/members/:bprn/history', (req, res, next) => {
    const { scheme, year, quarter, bprn } = req.params
    const member = (details.members(scheme, year, quarter) || []).find(m => m.bprn === bprn)
    if (!member) return next()
    const cell = (value) => '"' + String(value).replace(/"/g, '""') + '"'
    const chemistries = ['Lead-acid', 'Nickel-cadmium', 'Other']
    const lines = [['Member', 'BPRN', 'Quarter'].concat(chemistries.map(c => c + ' (tonnes)'), ['Total (tonnes)']).map(cell).join(',')]
    figures.quarters().filter(key => figures.inReturn(member, key)).forEach(key => {
      const t = figures.tonnes(member, key)
      const total = chemistries.reduce((sum, c) => sum + t[c], 0)
      lines.push([member.name, member.bprn, figures.quarterName(key)].concat(chemistries.map(c => t[c].toFixed(3)), [total.toFixed(3)]).map(cell).join(','))
    })
    res.attachment(member.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-history.csv')
    res.type('text/csv').send(lines.join('\r\n'))
  })

  // Members: Member, BPRN, Warnings and Total tonnage (agreed 16 December).
  // Search by name or BPRN, with suggestions after 2 characters (the accessible
  // autocomplete add-on, as version 5: Marie, 18 December). No Warnings filter
  // (Marie, 18 December). Sorted A to Z
  // by member to start (Marie, 18 December), 30 a page. A plain form (GET),
  // so it all works without JavaScript, and the address carries it all:
  // ?search=&sort=member[asc]&page=2
  const SORTS = {
    member: (a, b) => a.name.localeCompare(b.name),
    bprn: (a, b) => a.bprn.localeCompare(b.bprn),
    warnings: (a, b) => (a.warningText || 'zzz').localeCompare(b.warningText || 'zzz') || a.name.localeCompare(b.name),
    tonnage: (a, b) => (a.total - b.total) || a.name.localeCompare(b.name)
  }
  router.get(V6 + '/:scheme/:year/:quarter/members', (req, res, next) => {
    const { scheme, year, quarter } = req.params
    const submission = loadSubmission(req, scheme, year, quarter)
    const key = year + '-' + quarter
    const all = (details.members(scheme, year, quarter) || []).filter(m => figures.inReturn(m, key))
    if (!submission || !all.length) return next()
    const search = String(req.query.search || '').trim().slice(0, 100)
    const term = search.toLowerCase()
    const match = String(req.query.sort || '').match(/^([a-z]+)\[(asc|desc)\]$/)
    const sort = match && SORTS[match[1]] ? { column: match[1], direction: match[2] } : { column: 'member', direction: 'asc' }
    const byMember = warningsByMember(submission)
    const here = submissionUrl(scheme, year, quarter)
    const rows = all
      .map(m => {
        const types = (byMember[m.name] || []).map(w => w.type)
        const t = figures.tonnes(m, key)
        const total = Math.round((t['Lead-acid'] + t['Nickel-cadmium'] + t.Other) * 1000) / 1000
        return { ...m, types, warningText: types.join(' '), total, totalText: total.toFixed(3), href: here + '/members/' + m.bprn }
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
    // A member's page goes back to exactly this page of Members
    req.session.v6MembersBack = req.session.v6MembersBack || {}
    req.session.v6MembersBack[scheme + '/' + year + '/' + quarter] = req.originalUrl
    res.render('regulator/v6/members', {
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

  // Resubmissions (agreed 18 December): every submission for this quarter,
  // and the members whose figures changed. Never hidden: an original
  // submission says nothing has been resubmitted
  router.get(V6 + '/:scheme/:year/:quarter/resubmissions', (req, res, next) => {
    const { scheme, year, quarter } = req.params
    const submission = loadSubmission(req, scheme, year, quarter)
    if (!submission) return next()
    const here = submissionUrl(scheme, year, quarter)
    res.render('regulator/v6/resubmissions', {
      submission,
      sent: submission.sent.map(s => ({ ...s, href: here + (s.latest ? '' : '?submitted=' + s.submitted) })),
      changed: v6.changed(scheme, year, quarter).map(c => ({ ...c, href: here + '/members/' + c.bprn + '?from=resubmissions' })),
      ...submissionTabs(req, scheme, year, quarter, 'resubmissions')
    })
  })

  // Notes and questions (agreed 18 December): one timeline, newest first
  // (MOJ timeline). Questions sent to the scheme and its replies, and internal
  // notes, marked "Only regulators can see this". A note can be added here:
  // nothing is sent to the scheme from this page
  function renderNotes (req, res, scheme, year, quarter, error) {
    const submission = loadSubmission(req, scheme, year, quarter)
    const saved = sessionFor(req, scheme, year, quarter)
    res.render('regulator/v6/notes-and-questions', {
      submission,
      entries: v6.timeline(scheme, year, quarter, saved.timeline),
      error,
      formAction: req.originalUrl,
      ...submissionTabs(req, scheme, year, quarter, 'notes')
    })
  }
  router.get(V6 + '/:scheme/:year/:quarter/notes-and-questions', (req, res, next) => {
    const { scheme, year, quarter } = req.params
    if (!v6.submission(scheme, year, quarter)) return next()
    renderNotes(req, res, scheme, year, quarter)
  })
  router.post(V6 + '/:scheme/:year/:quarter/notes-and-questions', (req, res, next) => {
    const { scheme, year, quarter } = req.params
    if (!v6.submission(scheme, year, quarter)) return next()
    const note = String(req.body.note || '').trim().slice(0, 1000)
    if (!note) return renderNotes(req, res, scheme, year, quarter, true)
    // The prototype's "today" is fixed (app/data/pom-submissions.js)
    sessionFor(req, scheme, year, quarter).timeline.unshift({ date: pom.TODAY, kind: 'note', by: 'Sam Patel', message: note })
    res.redirect(req.originalUrl)
  })

  // Figures for one member (agreed 18 December): opens on the submission's
  // quarter compared with the one before. Compare quarters or Compare years
  // (GOV UK tabs, each with its own plain GET form, so it works without
  // JavaScript). Then this quarter's warnings and resubmitted figures, in
  // tables built the same way. Warnings belong to a quarter, so Compare
  // years has none
  router.get(V6 + '/:scheme/:year/:quarter/members/:bprn', (req, res, next) => {
    const { scheme, year, quarter, bprn } = req.params
    const submission = loadSubmission(req, scheme, year, quarter)
    const all = details.members(scheme, year, quarter)
    const member = all && all.find(m => m.bprn === bprn)
    if (!submission || !member) return next()
    const keys = figures.quarters()
    const submissionKey = year + '-' + quarter
    const view = pick(req.query.view, ['quarters', 'years'], 'quarters')
    // Quarters: a quarter and a year in each, so the lists stay short
    const qShow = pick(req.query.showQuarter, ['1', '2', '3', '4'], quarter)
    const yShow = pick(req.query.showYear, YEARS, year)
    let show = yShow + '-' + qShow
    if (!keys.includes(show)) show = submissionKey
    const prev = figures.previousQuarter(show) || keys[0]
    const qCompare = pick(req.query.compareQuarter, ['1', '2', '3', '4'], prev.split('-')[1])
    const yCompare = pick(req.query.compareYear, YEARS, prev.split('-')[0])
    let compare = yCompare + '-' + qCompare
    if (!keys.includes(compare)) compare = prev
    // Years
    const yearA = pick(req.query.year, YEARS, year)
    const yearB = pick(req.query.compareTo, YEARS, String(Number(yearA) - 1 >= 2024 ? Number(yearA) - 1 : 2024))
    const here = submissionUrl(scheme, year, quarter)
    const from = pick(req.query.from, ['warnings', 'resubmissions', 'members', 'check'], 'members')
    const listBack = (req.session.v6MembersBack || {})[scheme + '/' + year + '/' + quarter] || here + '/members'
    const backHref = { warnings: here + '/warnings', resubmissions: here + '/resubmissions', members: listBack, check: here + '/decision/check' }[from]
    const decisions = (req.session.data && req.session.data.v6Decisions) || {}
    const d = decisions[scheme + '/' + year + '/' + quarter] || {}
    // Ticked but left the box empty: show the error once
    const askError = d.askError === member.bprn
    if (askError) delete d.askError
    const memberWords = content('regulator/v6/member')
    // The same quarter chosen twice: an error on Compared with quarter (as
    // version 5's message, now the GOV UK error pattern, 18 December)
    const sameError = view === 'quarters' && show === compare && !!req.query.compareQuarter
    const quarterItems = (selected) => pom.QUARTERS.map((name, i) => ({ value: String(i + 1), text: name + ' (Q' + (i + 1) + ')', selected: String(i + 1) === selected }))
    const yearItems = (selected) => YEARS.map(y => ({ value: y, text: y, selected: y === selected }))
    const yA = yearFigures(member, yearA)
    const yB = yearFigures(member, yearB)
    const chemistries = ['Lead-acid', 'Nickel-cadmium', 'Other']
    const change = (now, before) => {
      const diff = Math.round((now - before) * 1000) / 1000
      return { diff, diffText: Math.abs(diff).toFixed(3), percent: before > 0 ? Math.round(Math.abs(diff) / before * 100) : null }
    }
    const sum = (f) => Math.round(chemistries.reduce((t, c) => t + f[c], 0) * 1000) / 1000
    res.render('regulator/v6/member', {
      submission,
      member,
      view,
      quarterForm: { quarterItems: quarterItems(qShow), yearItems: yearItems(yShow), compareQuarterItems: quarterItems(qCompare), compareYearItems: yearItems(yCompare) },
      yearForm: { yearItems: yearItems(yearA), compareItems: yearItems(yearB) },
      showName: figures.quarterName(show),
      compareName: figures.quarterName(compare),
      showShort: figures.quarterName(show, true),
      compareShort: figures.quarterName(compare, true),
      same: show === compare,
      table: figures.comparison(member, show, compare),
      // This quarter's warnings and resubmitted figures follow the quarter you choose
      warnings: show === submissionKey ? (warningsByMember(submission)[member.name] || []) : [],
      resubmitted: show === submissionKey ? v6.resubmittedFigures(scheme, year, quarter, member, figures.tonnes(member, submissionKey)) : [],
      years: {
        a: yearA,
        b: yearB,
        aComplete: yA.complete,
        rows: chemistries.map(c => ({ chemistry: c, aText: yA.total[c].toFixed(3), bText: yB.total[c].toFixed(3), ...change(yA.total[c], yB.total[c]) })),
        total: { aText: sum(yA.total).toFixed(3), bText: sum(yB.total).toFixed(3), ...change(sum(yA.total), sum(yB.total)) },
        quarters: chemistries.map(c => ({
          chemistry: c,
          cells: yA.byQuarter.map(f => f ? f[c].toFixed(3) : ''),
          totalText: yA.total[c].toFixed(3)
        })),
        quarterTotals: yA.byQuarter.map(f => f ? sum(f).toFixed(3) : ''),
        grandTotal: sum(yA.total).toFixed(3)
      },
      formAction: req.path,
      backHref,
      from,
      // Ask the scheme a question about this member (app/routes/v6-decision.js)
      // ticked, with the question in the box that shows (Marie, 18 December)
      asked: !!(d.questions && d.questions[member.bprn]) || askError,
      question: (d.questions && d.questions[member.bprn]) || '',
      err: Object.assign({}, askError ? { question: { text: memberWords.errorQuestion } } : {}, sameError ? { compareQuarter: { text: memberWords.errorSameQuarter } } : {}),
      errorList: [].concat(sameError ? [{ text: memberWords.errorSameQuarter, href: '#compareQuarter' }] : [], askError ? [{ text: memberWords.errorQuestion, href: '#question' }] : []),
      askAction: here + '/members/' + member.bprn + '/ask',
      // Download member history (CSV): agreed 18 December, not built yet
      historyHref: here + '/members/' + member.bprn + '/history',
      ...submissionTabs(req, scheme, year, quarter, 'members')
    })
  })
}
