//
// Compliance scheme (external) view: report members' battery data (EB-453).
// Started 4 December 2026. Pages are in app/views/scheme/, the words in
// app/content/scheme/, the dummy data in app/data/scheme.js.
// Everything works without JavaScript: the year filter is a plain form (GET).
//

const data = require('../data/scheme')
const checks = require('../data/scheme-checks')

// Only keep a value we offer: anything else falls back to the default
function pick (value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback
}

// "Not built yet" page for schemes, coming back to this address
function notBuilt (back) {
  return '/scheme/v2/not-built?back=' + encodeURIComponent(back)
}

// The sub navigation on every scheme page (Marie, 4 December).
// Submissions first, and the page a scheme lands on, to line up with Submit,
// whose landing page is its reporting table (Marie, 7 December).
// No Members tab (Marie, 7 December): schemes can't do anything with the list
// here, and members are viewed and changed in Manage account. Scheme details
// says how many there are instead.
function subNavigation (current) {
  return [
    { key: 'submissions', href: '/scheme/v2/submissions' },
    { key: 'scheme-details', href: '/scheme/v2/scheme-details' },
    { key: 'indicative-obligation', href: '/scheme/v2/indicative-obligation' }
  ].map(item => ({ ...item, active: item.key === current }))
}

module.exports = function (router) {
  // Version 2 has 2 views of explaining warnings (Marie, 7 December). The
  // default: choose the warnings with checkboxes, grouped by member, then a
  // page per member. The alternative view (variant b): summary cards, one per
  // member, each with an Explain link to the same member page, then back to
  // the cards. "Switch to alternative version", at the bottom of each, swaps
  // them, as on the regulator pages. ?variant=a or b sets it, and it's remembered
  router.use((req, res, next) => {
    if (req.path.startsWith('/scheme/v2') && ['a', 'b'].includes(req.query.variant)) {
      req.session.data = req.session.data || {}
      req.session.data.schemeReportV2 = req.session.data.schemeReportV2 || {}
      req.session.data.schemeReportV2.variant = req.query.variant
    }
    next()
  })

  // Schemes land on Submissions (Marie, 7 December)
  router.get('/scheme/v2', (req, res) => {
    res.redirect('/scheme/v2/submissions')
  })

  router.get('/scheme/v2/scheme-details', (req, res) => {
    res.render('scheme/v2/scheme-details', {
      scheme: data.scheme,
      memberCount: data.members().filter(m => m.current).length,
      subNav: subNavigation('scheme-details')
    })
  })

  // One year at a time: only ever 4 rows, one per quarter. This year first.
  router.get('/scheme/v2/submissions', (req, res) => {
    const year = pick(req.query.year, data.YEARS, data.LATEST_YEAR)
    const rows = data.returnsFor(year).map(row => {
      let action = null
      if (row.status === 'Not started' || row.status === 'Started' || row.status === 'Failed validation') {
        action = { key: row.status === 'Not started' ? 'reportNow' : 'continue', href: '/scheme/v2/upload?year=' + row.year + '&quarter=' + row.number }
      } else if (row.status !== 'Cannot start yet') {
        action = { key: 'view', href: notBuilt(req.originalUrl) }
      }
      return { ...row, action }
    })
    res.render('scheme/v2/submissions', {
      scheme: data.scheme,
      subNav: subNavigation('submissions'),
      years: data.YEARS,
      year,
      rows
    })
  })

  // One year at a time, 3 years back, the same as Submissions (Marie, 4 December)
  router.get('/scheme/v2/indicative-obligation', (req, res) => {
    const year = pick(req.query.year, data.YEARS, data.LATEST_YEAR)
    res.render('scheme/v2/indicative-obligation', {
      scheme: data.scheme,
      years: data.YEARS,
      year,
      obligation: data.obligationFor(year),
      subNav: subNavigation('indicative-obligation')
    })
  })

  router.get('/scheme/v2/upload', (req, res) => {
    const year = pick(req.query.year, data.YEARS, data.LATEST_YEAR)
    const quarter = pick(req.query.quarter, ['1', '2', '3', '4'], '3')
    res.render('scheme/v2/upload', {
      year,
      quarter,
      quarterText: data.quarterLabel(year, quarter),
      backLink: '/scheme/v2/submissions?year=' + year
    })
  })

  // ---------------------------------------------------------------------------
  // Upload, check, errors and figures to check (7 December 2026)
  // The quarter being reported and the answers are kept in the kit's session
  // data, so Back and the "not built yet" page come back to them, and Clear
  // data, in the footer, starts again.
  // ---------------------------------------------------------------------------

  function report (req) {
    req.session.data = req.session.data || {}
    req.session.data.schemeReportV2 = req.session.data.schemeReportV2 || {}
    return req.session.data.schemeReportV2
  }

  function quarterTextFor (r) {
    return data.quarterLabel(r.year || data.LATEST_YEAR, r.quarter || '3')
  }

  // ---------------------------------------------------------------------------
  // Version 2 (7 December 2026, after the call with Chris Neale, Submit).
  // Changed 9 December, after the session with Submit: errors are listed on
  // the page and fixed in the scheme's own file. Warnings: how many, then one
  // question. No error or warning files to download.
  // ---------------------------------------------------------------------------

  // Prototype only: no error if no file is chosen, so you can click straight
  // through when showing people (Marie, 7 December). The real service checks
  // the file. A file from the upload page has errors. The fixed file, from
  // "Upload your fixed file", has warnings. Reasons start empty each upload.
  // The form is a normal form, so the prototype never holds the file.
  router.post('/scheme/v2/upload', (req, res) => {
    const r = report(req)
    r.year = data.YEARS.includes(req.query.year) ? req.query.year : (r.year || data.LATEST_YEAR)
    r.quarter = ['1', '2', '3', '4'].includes(req.query.quarter) ? req.query.quarter : (r.quarter || '3')
    const body = req.body || {}
    const fileName = String(body.batteryDataFile || '').trim()
    r.uploads = (r.uploads || 0) + 1
    // Prototype only: the fixed file from the errors route has warnings; the
    // fixed file from the warnings route has none (Marie, 7 December)
    r.uploadedFrom = ['fixed', 'fixedWarnings'].includes(body.from) ? body.from : 'upload'
    r.fileName = fileName ? fileName.split(/[\\/]/).pop() : 'IronWave_Q3_2026.csv'
    r.uploadedAt = new Date().toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).replace(' at ', ', ').replace(' pm', 'pm').replace(' am', 'am')
    r.reasons = {}
    r.toExplain = []
    r.memberDocs = {}
    r.memberReasons = {}
    r.savedMembers = []
    res.redirect('/scheme/v2/checking')
  })

  // "We're checking your file": words and a way out, no spinner (Marie).
  // Prototype only: it moves on to the result after 3 seconds (see the page)
  router.get('/scheme/v2/checking', (req, res) => {
    const r = report(req)
    if (!r.uploads) return res.redirect('/scheme/v2/upload')
    res.render('scheme/v2/checking', { quarterText: quarterTextFor(r) })
  })

  // Prototype only: the result of the check
  router.get('/scheme/v2/check-result', (req, res) => {
    const r = report(req)
    if (r.uploadedFrom === 'fixedWarnings') return res.redirect('/scheme/v2/check-and-submit')
    res.redirect(r.uploadedFrom === 'fixed' ? '/scheme/v2/warnings' : '/scheme/v2/errors')
  })

  // Errors (9 December 2026, after the session with Submit). Every error is
  // listed on the page, member first. Schemes fix their own file and upload
  // it again. No fixing errors in the service for now.
  // 10 December: a download is back: the file they uploaded with the errors
  // marked (made from the data, not the uploaded file). 11 December: it's on
  // this page, above the errors. Continue goes to Upload your corrected file.
  // Later, the aim is for schemes to fix errors in the service.
  // A scheme can have about 250 members, so the real list needs paging, at
  // 30 a page, like the regulator's Members page
  router.get('/scheme/v2/errors', (req, res) => {
    const r = report(req)
    const fileName = r.fileName || 'IronWave_Q3_2026.csv'
    res.render('scheme/v2/errors', {
      fileName,
      markedFileName: fileName.replace(/\.csv$/i, '') + '_errors_marked.csv',
      quarterText: quarterTextFor(r),
      backLink: '/scheme/v2/upload?year=' + (r.year || data.LATEST_YEAR) + '&quarter=' + (r.quarter || '3'),
      count: checks.ERRORS.length,
      errors: checks.ERRORS
    })
  })

  // Fix your file (10 December): after errors, download the file with the
  // errors marked, then upload the fixed file, the same pattern as Upload.
  // After warnings ("fix my file"), the same page, with the file's warnings
  // marked instead (Marie, 10 December: the same journey). The download's
  // name: the uploaded file's name with _errors_marked or _warnings_marked,
  // so it doesn't overwrite their own file
  router.get('/scheme/v2/upload-fixed', (req, res) => {
    const r = report(req)
    const fileName = r.fileName || 'IronWave_Q3_2026.csv'
    res.render('scheme/v2/upload-fixed', {
      marked: req.query.from === 'warnings' ? 'warnings' : 'errors',
      fileName,
      markedFileName: fileName.replace(/\.csv$/i, '') + (req.query.from === 'warnings' ? '_warnings_marked.csv' : '_errors_marked.csv'),
      quarterText: quarterTextFor(r),
      backLink: req.query.from === 'warnings' ? '/scheme/v2/warnings' : '/scheme/v2/errors',
      year: r.year || data.LATEST_YEAR,
      quarter: r.quarter || '3',
      from: req.query.from === 'warnings' ? 'fixedWarnings' : 'fixed'
    })
  })

  // Warnings: how many, then what they want to do. Explain some of them here,
  // fix the file and upload it again, or send it as it is (back in: Marie and
  // Chris, 7 December). No warnings file to download (9 December)
  function warningsPage (req, res, error) {
    const r = report(req)
    res.render('scheme/v2/warnings', {
      quarterText: quarterTextFor(r),
      backLink: '/scheme/v2/upload-fixed',
      count: checks.warnings('v2').length,
      next: r.next,
      error
    })
  }

  router.get('/scheme/v2/warnings', (req, res) => warningsPage(req, res, false))

  router.post('/scheme/v2/warnings', (req, res) => {
    const r = report(req)
    const next = (req.body || {}).next
    // "Send it as it is" taken out on 9 December, after the session with Submit
    if (!['explain', 'fix'].includes(next)) return warningsPage(req, res, true)
    r.next = next
    if (next === 'fix') return res.redirect('/scheme/v2/upload-fixed?from=warnings')
    res.redirect(isB(r) ? '/scheme/v2/warnings/members' : '/scheme/v2/warnings/choose')
  })

  // ---------------------------------------------------------------------------
  // Explaining warnings, a member at a time (Marie, 7 December). Schemes work
  // in members, so each member gets one page with their warnings, a reason
  // for each, and one supporting document for the member.
  // ---------------------------------------------------------------------------
  function isB (r) { return r.variant === 'b' }
  function slugOf (bprn) { return String(bprn).toLowerCase() }

  // Every member with warnings, each warning with what they've said so far
  function membersWithWarnings (r) {
    const reasons = r.reasons || {}
    const docs = r.memberDocs || {}
    return checks.byMember(checks.warnings('v2').map(w => ({ ...w, answer: reasons[w.id] }))).map(m => ({
      ...m,
      slug: slugOf(m.bprn),
      doc: docs[slugOf(m.bprn)] || {},
      reason: (r.memberReasons || {})[slugOf(m.bprn)] || '',
      saved: (r.savedMembers || []).includes(slugOf(m.bprn))
    }))
  }

  // The members to go through: in 2, the ticked members (since 11 December,
  // ticking a member brings all their warnings); in the alternative view,
  // every member with all their warnings
  function membersToExplain (r) {
    const all = membersWithWarnings(r)
    if (isB(r)) return all
    const chosen = r.toExplain || []
    return all.map(m => ({ ...m, warnings: m.warnings.filter(w => chosen.includes(w.id)) })).filter(m => m.warnings.length)
  }

  function afterMember (r, slug, changing) {
    if (changing) return '/scheme/v2/check-and-submit'
    if (isB(r)) return '/scheme/v2/warnings/members'
    const list = membersToExplain(r)
    const next = list[list.findIndex(m => m.slug === slug) + 1]
    return next ? '/scheme/v2/members/' + next.slug : '/scheme/v2/check-and-submit'
  }

  // 2: Which figures do you want to explain? Checkboxes, grouped by member
  function choosePage (req, res, error) {
    const r = report(req)
    res.render('scheme/v2/warnings-choose', {
      quarterText: quarterTextFor(r),
      backLink: '/scheme/v2/warnings',
      // ticked: the member was ticked before (any of their warnings chosen)
      groups: membersWithWarnings(r).map(m => ({ ...m, ticked: m.warnings.some(w => (r.toExplain || []).includes(w.id)) })),
      error
    })
  }

  router.get('/scheme/v2/warnings/choose', (req, res) => choosePage(req, res, false))

  router.post('/scheme/v2/warnings/choose', (req, res) => {
    const r = report(req)
    // 11 December: they tick members, and each ticked member brings all
    // their warnings (Marie)
    const ticked = [].concat((req.body || {}).explain || [])
    const chosen = membersWithWarnings(r).filter(m => ticked.includes(m.slug)).flatMap(m => m.warnings.map(w => w.id))
    if (!chosen.length) return choosePage(req, res, true)
    r.toExplain = chosen
    Object.keys(r.reasons || {}).forEach(id => { if (!chosen.includes(id)) delete r.reasons[id] })
    const first = membersToExplain(r)[0]
    res.redirect('/scheme/v2/members/' + first.slug)
  })

  // Alternative view: summary cards, one per member, each with Explain (or Change)
  router.get('/scheme/v2/warnings/members', (req, res) => {
    const r = report(req)
    res.render('scheme/v2/warnings-members', {
      quarterText: quarterTextFor(r),
      backLink: '/scheme/v2/warnings',
      members: membersWithWarnings(r),
      count: checks.warnings('v2').length
    })
  })

  // One member: their warnings, a reason for each, and a supporting document
  router.get('/scheme/v2/members/:slug', (req, res) => {
    const r = report(req)
    const list = membersToExplain(r)
    const i = list.findIndex(m => m.slug === req.params.slug)
    if (i < 0) return res.redirect(isB(r) ? '/scheme/v2/warnings/members' : '/scheme/v2/warnings/choose')
    const changing = req.query.change === 'yes'
    res.render('scheme/v2/member', {
      quarterText: quarterTextFor(r),
      changing,
      backLink: changing ? '/scheme/v2/check-and-submit' : (isB(r) ? '/scheme/v2/warnings/members' : (i > 0 ? '/scheme/v2/members/' + list[i - 1].slug : '/scheme/v2/warnings/choose')),
      m: list[i],
      position: isB(r) ? null : i + 1,
      total: list.length
    })
  })

  router.post('/scheme/v2/members/:slug', (req, res) => {
    const r = report(req)
    const m = membersToExplain(r).find(x => x.slug === req.params.slug)
    if (!m) return res.redirect('/scheme/v2/warnings')
    const body = req.body || {}
    // One reason for the member's warnings (Marie, 7 December)
    r.memberReasons = r.memberReasons || {}
    r.memberReasons[m.slug] = String(body.reason || '').trim()
    r.memberDocs = r.memberDocs || {}
    const inDocument = [].concat(body.inDocument || []).includes('yes')
    const before = r.memberDocs[m.slug] || {}
    r.memberDocs[m.slug] = { inDocument, documents: inDocument ? (before.documents || []) : [] }
    r.savedMembers = Array.from(new Set([...(r.savedMembers || []), m.slug]))
    const changing = req.query.change === 'yes'
    // Upload the supporting document straight away, for this member
    if (inDocument) return res.redirect('/scheme/v2/members/' + m.slug + '/document' + (changing ? '?change=yes' : ''))
    res.redirect(afterMember(r, m.slug, changing))
  })

  router.get('/scheme/v2/members/:slug/document', (req, res) => {
    const r = report(req)
    const m = membersToExplain(r).find(x => x.slug === req.params.slug)
    if (!m) return res.redirect('/scheme/v2/warnings')
    const changing = req.query.change === 'yes'
    res.render('scheme/v2/member-document', {
      quarterText: quarterTextFor(r),
      changing,
      backLink: '/scheme/v2/members/' + m.slug + (changing ? '?change=yes' : ''),
      m
    })
  })

  // Prototype only: no error if no file is chosen (see the page)
  router.post('/scheme/v2/members/:slug/document', (req, res) => {
    const r = report(req)
    const m = membersToExplain(r).find(x => x.slug === req.params.slug)
    if (!m) return res.redirect('/scheme/v2/warnings')
    const files = [].concat((req.body || {}).supportingDocuments || []).filter(Boolean)
    r.memberDocs = r.memberDocs || {}
    const doc = r.memberDocs[m.slug] = r.memberDocs[m.slug] || { inDocument: true, documents: [] }
    if (files.length) doc.documents = files
    // Prototype only (Marie, 7 December): if no file was chosen, act as if
    // one was, so Check and submit shows a document
    if (!(doc.documents || []).length) doc.documents = [m.member.replace(/[^A-Za-z0-9]+/g, '_').replace(/_+$/, '') + '_supporting_document.pdf']
    res.redirect(afterMember(r, m.slug, req.query.change === 'yes'))
  })

  // Check and submit (7 December 2026). The file's details in a summary list,
  // then the figures to check as summary cards, each with a Change link
  function checkAndSubmit (req, res) {
    const r = report(req)
    // The members they've explained, with what they said
    const members = membersToExplain(r).filter(m => m.saved)
    const explained = members.reduce((n, m) => n + ((m.reason || (m.doc.documents || []).length) ? m.warnings.length : 0), 0)
    res.render('scheme/v2/check-and-submit', {
      quarterText: quarterTextFor(r),
      backLink: isB(r) ? '/scheme/v2/warnings/members' : (members.length ? '/scheme/v2/members/' + members[members.length - 1].slug : '/scheme/v2/warnings'),
      fileName: r.fileName || 'IronWave_Q3_2026.csv',
      totals: checks.TOTALS,
      count: checks.warnings('v2').length,
      explained,
      members,
      // Prototype only: a file fixed after downloading the warnings has none
      noWarnings: r.uploadedFrom === 'fixedWarnings'
    })
  }

  router.get('/scheme/v2/check-and-submit', (req, res) => checkAndSubmit(req, res))

  // Accept and send (the GOV.UK Check answers pattern: pressing the button is
  // the declaration). Then, for now, the submission goes to the approved
  // person to check and submit (Mak, 3 December: a delegated person can't
  // submit). To confirm with the team: EB-453 says they can
  router.post('/scheme/v2/check-and-submit', (req, res) => {
    report(req).sent = true
    res.redirect('/scheme/v2/sent-for-approval')
  })

  router.get('/scheme/v2/sent-for-approval', (req, res) => {
    const r = report(req)
    res.render('scheme/v2/sent-for-approval', {
      quarterText: quarterTextFor(r),
      year: r.year || data.LATEST_YEAR,
      scheme: data.scheme,
      sender: data.scheme.delegatedPeople[0]
    })
  })

  // A holding page for links to scheme pages we haven't built yet
  router.get('/scheme/v2/not-built', (req, res) => {
    const back = String(req.query.back || '')
    res.render('scheme/v2/not-built', {
      // Only go back to a page in this prototype
      backLink: /^\/(?![/\\])/.test(back) ? back : '/scheme/v2'
    })
  })
}
