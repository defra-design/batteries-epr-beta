//
// Compliance scheme (external) view, version C (9 December 2026).
// Stripped back for EB-436, "BCS Submits Quarterly PoM Data - No Errors,
// No Supporting Documents": the happy path only, so the developers can see
// exactly which pages are in the ticket.
// https://eaflood.atlassian.net/browse/EB-436
//
// In: Submissions (to start from), Upload, Checking your file (the virus
// check), Battery data sent.
// Out (later tickets): checking the data in the file, errors, warnings,
// supporting documents, the declaration and approval step, Scheme details,
// Indicative obligation.
// 10 December 2026, after refinement: statuses are Accepted and Not started
// only, a valid file is accepted straight away, a page shows while the
// uploader checks the file for viruses, no confirmation email, and the
// standard error if the upload fails.
// One quarter at a time. Anyone who signs in can submit (first release).
// Pages: app/views/scheme/c/. Words: app/content/scheme/c/. Data: app/data/scheme.js
//

const data = require('../data/scheme')

module.exports = function (router) {
  function report (req) {
    req.session.data = req.session.data || {}
    req.session.data.schemeReportC = req.session.data.schemeReportC || {}
    return req.session.data.schemeReportC
  }

  function quarterTextFor (r) {
    return data.quarterLabel(r.year || data.LATEST_YEAR, r.quarter || '3')
  }

  router.get('/scheme/c', (req, res) => res.redirect('/scheme/c/submissions'))

  // The page to start from. This year only, no year select (not in the
  // ticket: the year comes from the page address in the real service).
  // Statuses (refinement, 10 December): only 2 in this ticket.
  // - Accepted (green): a quarter that's been sent. A valid file is accepted
  //   straight away, as there's no regulator decision in this ticket
  // - Not started (blue): the open quarter, with Report now
  // - A quarter that can't be started yet has no status (was "Cannot start
  //   yet"). Screen readers hear "No status yet" so the cell isn't silent
  // Prototype only (Marie, 9 December): sending doesn't change this page, so
  // you can go round again. The real service shows the quarter as Accepted
  router.get('/scheme/c/submissions', (req, res) => {
    const year = data.LATEST_YEAR
    const rows = data.returnsFor(year).map(row => {
      let status = row.number === '3' ? 'Not started' : 'Accepted'
      if (row.status === 'Cannot start yet') status = ''
      const action = status === 'Not started' ? { href: '/scheme/c/upload?quarter=' + row.number } : null
      return { ...row, status, statusClasses: data.STATUSES[status], action }
    })
    res.render('scheme/c/submissions', { scheme: data.scheme, year, rows })
  })

  router.get('/scheme/c/upload', (req, res) => {
    const r = report(req)
    r.year = data.LATEST_YEAR
    r.quarter = ['1', '2', '3', '4'].includes(req.query.quarter) ? req.query.quarter : (r.quarter || '3')
    // Prototype only: ?error=uploadFailed shows the error for when the upload
    // itself fails (the footer has a link), so it can be seen and tested
    const error = req.query.error === 'uploadFailed' ? 'uploadFailed' : null
    res.render('scheme/c/upload', { quarterText: quarterTextFor(r), quarter: r.quarter, backLink: '/scheme/c/submissions', error })
  })

  // Upload errors (9 December 2026: back on, as version C is for building).
  // The prototype only gets the file's name, so it checks 2 things: a file
  // was chosen, and it's a CSV. The real service also checks, with the GOV.UK
  // file upload error messages (words in app/content/scheme/c/upload.md):
  // - the file is empty: "The selected file is empty"
  // - the file is too big: "The selected file must be smaller than [size]"
  //   (the size is to agree)
  // - the file has a virus: "The selected file contains a virus"
  // - the upload fails (10 December, refinement: show the standard error):
  //   "The selected file could not be uploaded – try again". Words from the
  //   GOV.UK file upload component, for Jen to check
  // Refinement (10 December) also agreed: the API's own checks (numbers only,
  // 3 decimal places) are shown on this page as they are for now. Their
  // proper words, and Welsh, come in a later ticket
  // Errors in the data itself (wrong columns, missing BPRNs) are a later
  // ticket. Happy path: a CSV is sent straight away (Marie, 9 December: no
  // Check your data page. Schemes check their own CSV before they upload it). The real service uses the CDP uploader
  router.post('/scheme/c/upload', (req, res) => {
    const r = report(req)
    const fileName = String((req.body || {}).batteryDataFile || '').trim()
    let error = null
    if (!fileName) error = 'noFile'
    else if (!/\.csv$/i.test(fileName)) error = 'notCsv'
    if (error) {
      return res.render('scheme/c/upload', { quarterText: quarterTextFor(r), quarter: r.quarter || '3', backLink: '/scheme/c/submissions', error })
    }
    r.fileName = fileName
    res.redirect('/scheme/c/checking')
  })

  // Checking your file (10 December): the CDP uploader checks every file for
  // viruses, so there's a wait. Words and a spinner, as version 2 and Submit
  router.get('/scheme/c/checking', (req, res) => {
    const r = report(req)
    res.render('scheme/c/checking', { quarterText: quarterTextFor(r) })
  })

  router.get('/scheme/c/submitted', (req, res) => {
    const r = report(req)
    // The reference (refinement, 10 December): a fixed string for now, made
    // from the scheme, year and quarter. Whether it's needed, and whether each
    // upload gets its own, is still to agree
    res.render('scheme/c/submitted', {
      quarterText: quarterTextFor(r),
      reference: 'BCS00871-' + (r.year || data.LATEST_YEAR) + '-Q' + (r.quarter || '3')
    })
  })
}
