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
  return '/scheme/not-built?back=' + encodeURIComponent(back)
}

// The sub navigation on every scheme page (Marie, 4 December).
// Submissions first, and the page a scheme lands on, to line up with Submit,
// whose landing page is its reporting table (Marie, 7 December).
// No Members tab (Marie, 7 December): schemes can't do anything with the list
// here, and members are viewed and changed in Manage account. Scheme details
// says how many there are instead.
function subNavigation (current) {
  return [
    { key: 'submissions', href: '/scheme/submissions' },
    { key: 'scheme-details', href: '/scheme/scheme-details' },
    { key: 'indicative-obligation', href: '/scheme/indicative-obligation' }
  ].map(item => ({ ...item, active: item.key === current }))
}

module.exports = function (router) {
  // Schemes land on Submissions (Marie, 7 December)
  router.get('/scheme', (req, res) => {
    res.redirect('/scheme/submissions')
  })

  router.get('/scheme/scheme-details', (req, res) => {
    res.render('scheme/scheme-details', {
      scheme: data.scheme,
      memberCount: data.members().filter(m => m.current).length,
      subNav: subNavigation('scheme-details')
    })
  })

  // One year at a time: only ever 4 rows, one per quarter. This year first.
  router.get('/scheme/submissions', (req, res) => {
    const year = pick(req.query.year, data.YEARS, data.LATEST_YEAR)
    const rows = data.returnsFor(year).map(row => {
      let action = null
      if (row.status === 'Not started' || row.status === 'Started' || row.status === 'Failed validation') {
        action = { key: row.status === 'Not started' ? 'reportNow' : 'continue', href: '/scheme/upload?year=' + row.year + '&quarter=' + row.number }
      } else if (row.status !== 'Cannot start yet') {
        action = { key: 'view', href: notBuilt(req.originalUrl) }
      }
      return { ...row, action }
    })
    res.render('scheme/submissions', {
      scheme: data.scheme,
      subNav: subNavigation('submissions'),
      years: data.YEARS,
      year,
      rows
    })
  })

  // One year at a time, 3 years back, the same as Submissions (Marie, 4 December)
  router.get('/scheme/indicative-obligation', (req, res) => {
    const year = pick(req.query.year, data.YEARS, data.LATEST_YEAR)
    res.render('scheme/indicative-obligation', {
      scheme: data.scheme,
      years: data.YEARS,
      year,
      obligation: data.obligationFor(year),
      subNav: subNavigation('indicative-obligation')
    })
  })

  router.get('/scheme/upload', (req, res) => {
    const year = pick(req.query.year, data.YEARS, data.LATEST_YEAR)
    const quarter = pick(req.query.quarter, ['1', '2', '3', '4'], '3')
    res.render('scheme/upload', {
      year,
      quarter,
      quarterText: data.quarterLabel(year, quarter),
      backLink: '/scheme/submissions?year=' + year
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
    req.session.data.schemeReport = req.session.data.schemeReport || {}
    return req.session.data.schemeReport
  }

  function quarterTextFor (r) {
    return data.quarterLabel(r.year || data.LATEST_YEAR, r.quarter || '3')
  }

  // Prototype only: the first upload has errors; the next (the "fixed" file)
  // has no errors, only figures to check. Reasons start empty each upload.
  //
  // Checking a file was chosen (Marie, 7 December): the form is a normal form,
  // not a file upload form (no enctype="multipart/form-data"), so the browser
  // sends just the file's name, and the prototype never holds the file. If
  // there's no name, or it isn't a CSV, the page comes back with a GOV.UK
  // error message. The upload page and the errors page both post here: "from"
  // says which page to show the error on.
  router.post('/scheme/upload', (req, res) => {
    const r = report(req)
    r.year = data.YEARS.includes(req.query.year) ? req.query.year : (r.year || data.LATEST_YEAR)
    r.quarter = ['1', '2', '3', '4'].includes(req.query.quarter) ? req.query.quarter : (r.quarter || '3')
    const body = req.body || {}
    const fileName = String(body.batteryDataFile || '').trim()
    const fileError = !fileName ? 'none' : (!/\.csv$/i.test(fileName) ? 'notCsv' : null)
    if (fileError) {
      if (body.from === 'errors') {
        return res.render('scheme/errors', {
          quarterText: quarterTextFor(r), year: r.year, quarter: r.quarter, errors: checks.ERRORS, fileError
        })
      }
      return res.render('scheme/upload', {
        year: r.year,
        quarter: r.quarter,
        quarterText: quarterTextFor(r),
        backLink: '/scheme/submissions?year=' + r.year,
        fileError
      })
    }
    r.uploads = (r.uploads || 0) + 1
    // Prototype only: which page the file came from decides the demo result
    r.uploadedFrom = body.from === 'errors' ? 'errors' : 'upload'
    r.fileName = fileName.split(/[\\/]/).pop()
    r.uploadedAt = new Date().toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).replace(' at ', ', ').replace(' pm', 'pm').replace(' am', 'am')
    r.reasons = {}
    res.redirect('/scheme/checking')
  })

  // "We're checking your file" (Marie, 7 December). Kept simple and vanilla:
  // no spinner, no "check if it's ready" button and no page that reloads
  // itself (automated checks flag a timed reload as an accessibility failure).
  // Just the words: what we're checking, and a way out to Submissions if it
  // gets stuck. How the real page moves on is for the devs.
  // Prototype only: the page moves on to the result after 5 seconds (see
  // the page), and footer links show the result, or a problem checking.
  router.get('/scheme/checking', (req, res) => {
    const r = report(req)
    if (!r.uploads) return res.redirect('/scheme/upload')
    res.render('scheme/checking', { quarterText: quarterTextFor(r) })
  })

  // Prototype only: the result of the check (Marie, 7 December: always show
  // the errors after an upload, whatever happened before). A file from the
  // upload page has errors. The fixed file, uploaded again from the errors
  // page, has figures to check
  router.get('/scheme/check-result', (req, res) => {
    const r = report(req)
    res.redirect(r.uploadedFrom === 'errors' ? '/scheme/check-figures' : '/scheme/errors')
  })

  // Prototype only: a problem checking the file
  router.get('/scheme/check-failed', (req, res) => {
    const r = report(req)
    res.render('scheme/check-failed', { quarterText: quarterTextFor(r), year: r.year || data.LATEST_YEAR, quarter: r.quarter || '3' })
  })

  router.get('/scheme/errors', (req, res) => {
    const r = report(req)
    res.render('scheme/errors', {
      quarterText: quarterTextFor(r),
      year: r.year || data.LATEST_YEAR,
      quarter: r.quarter || '3',
      errors: checks.ERRORS
    })
  })

  // Figures to check: one summary card per member, then what to do next
  router.get('/scheme/check-figures', (req, res) => {
    const r = report(req)
    const reasons = r.reasons || {}
    const list = checks.warnings().map(w => ({ ...w, answer: reasons[w.id] }))
    res.render('scheme/check-figures', {
      quarterText: quarterTextFor(r),
      backLink: '/scheme/upload?year=' + (r.year || data.LATEST_YEAR) + '&quarter=' + (r.quarter || '3'),
      count: list.length,
      members: checks.byMember(list),
      answered: list.filter(w => w.answer && (w.answer.reason || w.answer.inDocument)).length,
      next: r.next,
      error: req.query.error === 'next'
    })
  })

  router.post('/scheme/check-figures', (req, res) => {
    const r = report(req)
    const next = (req.body || {}).next
    r.next = next
    if (next === 'reasons') return res.redirect('/scheme/check-figures/1')
    if (next === 'fix') return res.redirect('/scheme/upload?year=' + (r.year || '') + '&quarter=' + (r.quarter || ''))
    res.redirect('/scheme/check-figures?error=next')
  })

  // One figure per page (Marie, 7 December), "Figure 2 of 5"
  router.get('/scheme/check-figures/:id', (req, res) => {
    const r = report(req)
    const list = checks.warnings()
    const w = list.find(x => x.id === req.params.id)
    if (!w) return res.redirect('/scheme/check-figures')
    const i = list.findIndex(x => x.id === w.id)
    // From Check and submit (?change=yes): Back and Save go back there
    const changing = req.query.change === 'yes'
    res.render('scheme/check-figure', {
      quarterText: quarterTextFor(r),
      changing,
      // Back goes to the figure before, or to Check these figures from the first
      backLink: changing ? '/scheme/check-and-submit' : (i > 0 ? '/scheme/check-figures/' + list[i - 1].id : '/scheme/check-figures'),
      w,
      total: list.length,
      answer: (r.reasons || {})[w.id] || {}
    })
  })

  router.post('/scheme/check-figures/:id', (req, res) => {
    const r = report(req)
    const list = checks.warnings()
    const i = list.findIndex(x => x.id === req.params.id)
    if (i < 0) return res.redirect('/scheme/check-figures')
    r.reasons = r.reasons || {}
    const before = r.reasons[req.params.id] || {}
    const inDocument = [].concat((req.body || {}).inDocument || []).includes('yes')
    r.reasons[req.params.id] = {
      reason: String((req.body || {}).reason || '').trim(),
      inDocument,
      // Keep a document already uploaded for this figure, unless they've unticked the box
      documents: inDocument ? (before.documents || []) : []
    }
    const changing = req.query.change === 'yes'
    // Ticked "I'll explain this in a supporting document": upload it now, for
    // this figure (Marie, 7 December: people forget which document is which
    // if they're all uploaded at the end)
    if (inDocument) return res.redirect('/scheme/check-figures/' + req.params.id + '/document' + (changing ? '?change=yes' : ''))
    if (changing) return res.redirect('/scheme/check-and-submit')
    // After the last figure, on to the next step (Marie, 7 December: schemes
    // look at every figure, then carry on)
    const nextFigure = list[i + 1]
    res.redirect(nextFigure ? '/scheme/check-figures/' + nextFigure.id : '/scheme/check-and-submit')
  })

  // Upload a supporting document for one figure (Marie, 7 December), straight
  // after ticking "I'll explain this in a supporting document" on it. Then on
  // to the next figure, or back to Check and submit if changing.
  // Prototype only: the form sends just the files' names, which we keep to
  // show on Check and submit
  function figureDocument (req, res, error) {
    const r = report(req)
    const list = checks.warnings()
    const w = list.find(x => x.id === req.params.id)
    if (!w) return res.redirect('/scheme/check-figures')
    const changing = req.query.change === 'yes'
    res.render('scheme/figure-document', {
      quarterText: quarterTextFor(r),
      changing,
      backLink: '/scheme/check-figures/' + w.id + (changing ? '?change=yes' : ''),
      w,
      total: list.length,
      answer: (r.reasons || {})[w.id] || {},
      error
    })
  }

  router.get('/scheme/check-figures/:id/document', (req, res) => figureDocument(req, res, false))

  router.post('/scheme/check-figures/:id/document', (req, res) => {
    const r = report(req)
    const list = checks.warnings()
    const i = list.findIndex(x => x.id === req.params.id)
    if (i < 0) return res.redirect('/scheme/check-figures')
    const answer = ((r.reasons = r.reasons || {})[req.params.id] = r.reasons[req.params.id] || { inDocument: true })
    const files = [].concat((req.body || {}).supportingDocuments || []).filter(Boolean)
    // A new file replaces what was there. No file, and nothing uploaded before: an error
    if (files.length) answer.documents = files
    if (!(answer.documents || []).length) return figureDocument(req, res, true)
    if (req.query.change === 'yes') return res.redirect('/scheme/check-and-submit')
    const nextFigure = list[i + 1]
    res.redirect(nextFigure ? '/scheme/check-figures/' + nextFigure.id : '/scheme/check-and-submit')
  })

  // Check and submit (7 December 2026). The file's details in a summary list,
  // then the figures to check as summary cards, each with a Change link
  function checkAndSubmit (req, res) {
    const r = report(req)
    const reasons = r.reasons || {}
    const list = checks.warnings().map(w => ({ ...w, answer: reasons[w.id] }))
    res.render('scheme/check-and-submit', {
      quarterText: quarterTextFor(r),
      backLink: '/scheme/check-figures',
      fileName: r.fileName || 'IronWave_Q3_2026.csv',
      uploadedAt: r.uploadedAt,
      upload: '/scheme/upload?year=' + (r.year || data.LATEST_YEAR) + '&quarter=' + (r.quarter || '3'),
      totals: checks.TOTALS,
      count: list.length,
      withReason: list.filter(w => w.answer && (w.answer.reason || w.answer.inDocument)).length,
      members: checks.byMember(list),
      scheme: data.scheme,
      sender: data.scheme.delegatedPeople[0],
    })
  }

  router.get('/scheme/check-and-submit', (req, res) => checkAndSubmit(req, res))

  // Accept and send (the GOV.UK Check answers pattern: pressing the button is
  // the declaration). Then, for now, the submission goes to the approved
  // person to check and submit (Mak, 3 December: a delegated person can't
  // submit). To confirm with the team: EB-453 says they can
  router.post('/scheme/check-and-submit', (req, res) => {
    report(req).sent = true
    res.redirect('/scheme/sent-for-approval')
  })

  router.get('/scheme/sent-for-approval', (req, res) => {
    const r = report(req)
    res.render('scheme/sent-for-approval', {
      quarterText: quarterTextFor(r),
      year: r.year || data.LATEST_YEAR,
      scheme: data.scheme,
      sender: data.scheme.delegatedPeople[0]
    })
  })

  // A holding page for links to scheme pages we haven't built yet
  router.get('/scheme/not-built', (req, res) => {
    const back = String(req.query.back || '')
    res.render('scheme/not-built', {
      // Only go back to a page in this prototype
      backLink: /^\/(?![/\\])/.test(back) ? back : '/scheme'
    })
  })
}
