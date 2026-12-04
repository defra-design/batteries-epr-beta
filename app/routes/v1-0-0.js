//
// v1-0-0 — Producer packaging data submission
//
// Ported from producer-responsibility-prototype v1.0.1 and labelled 1.0.0
// here. Starts at /v1-0-0 (prototype setup), then the producer or compliance
// scheme dashboard and the report packaging journey. Registration and other
// shared journeys came with the port so the dashboards keep working.
//
// The registration journey under /v1-0-0/registration/ is SHARED by both user types.
// Content varies by "role" (producer | cso), which is passed in via the URL
// (e.g. ?role=cso) on entry, persisted to the session so it survives the
// multi-page POST flow, and exposed to the views as derived display variables.
//

const version = 'v1-0-0'
// Express lives under the Prototype Kit. We resolve it from there so we do not
// need a new package. Plain router so it is mounted ONLY at /v1-0-0 (by
// app/routes.js). Using the kit's setupRouter() would also auto-mount it at
// the site root, so its bare "/" route would hijack the prototype home page.
const express = require(require.resolve('express', { paths: [require.resolve('govuk-prototype-kit')] }))
const router = express.Router()

function isValidationEnabled (request) {
  return request.session.data['errorValidation'] === 'on'
}

// Period the packaging journey is currently reporting. Set from ?period= on entry.
function reportedPeriod (data) {
  return data['report-period'] || data['period'] || ''
}

// Basic team member has uploaded and reached check your answers, but cannot submit.
function markAwaitingSubmission (data) {
  const period = reportedPeriod(data)
  if (!period) return
  const awaiting = data['awaiting-submission-periods'] || []
  if (awaiting.indexOf(period) === -1) awaiting.push(period)
  data['awaiting-submission-periods'] = awaiting
}

function clearAwaitingSubmission (data, period) {
  const awaiting = data['awaiting-submission-periods']
  if (!period || !awaiting) return
  const index = awaiting.indexOf(period)
  if (index !== -1) awaiting.splice(index, 1)
}

// Account home path for the chosen user type and home-page-variant setup option.
function homeDashboardPath (data) {
  const isCso = data['reg-is-cso'] || data['user-type'] === 'compliance-scheme'
  const base = isCso ? '/compliance-scheme/dashboard' : '/producer/dashboard'
  const variant = data['home-page-variant']
  if (variant === 'overdue' || variant === 'happy-path' || variant === 'minimal' || variant === 'epr' || variant === 'epr-2' || variant === 'epr-submissions') {
    return base + '-' + variant
  }
  return base
}

// ---------------------------------------------------------------------------
// Role resolution — thread the chosen user type through the shared journey.
// ---------------------------------------------------------------------------
// Priority: explicit ?role= in the URL  >  the user type chosen at setup.
// Once resolved it is stored in session.data so later pages (reached by form
// POST redirects, which drop query strings) keep the same role, and derived
// display values are pre-computed so the views can stay simple.
router.use(function (request, response, next) {
  const data = request.session.data
  // The kit snapshots res.locals.data from the session BEFORE this middleware
  // runs, so write every derived value to BOTH the session (to persist across
  // the POST-redirect flow) and res.locals.data (so this render sees it).
  response.locals.data = response.locals.data || {}
  const set = function (key, value) { data[key] = value; response.locals.data[key] = value }

  // Remember which reporting period the user started (from ?period= on "Start now").
  // Must use set() so this render's locals see the new value, not the pre-middleware snapshot.
  // The kit also stores the raw query as data.period; keep report-period as the journey key.
  if (request.query.period) {
    set('period', request.query.period)
    set('report-period', request.query.period)
  }

  let role = request.query.role
  if (role === 'producer' || role === 'cso') {
    set('reg-role', role)
  } else if (!data['reg-role'] && data['user-type']) {
    set('reg-role', data['user-type'] === 'compliance-scheme' ? 'cso' : 'producer')
  }

  role = data['reg-role'] || 'producer'
  const isCso = role === 'cso'
  set('reg-is-cso', isCso)
  set('reg-org-name', isCso ? 'COMPLIANCE LTD' : 'PRODUCER LIMITED')
  // Registration year — passed in on entry (?year=2027), persisted to session so
  // the caption shows the right date on every reused screen. Default 2026.
  if (request.query.year === '2026' || request.query.year === '2027' || request.query.year === '2028') {
    set('reg-year', request.query.year)
  }
  const regYear = data['reg-year'] || '2026'
  set('reg-year', regYear)
  // Caption size follows the organisation chosen at setup (defaults to small).
  // Small producers report a full calendar year; large producers and compliance
  // schemes use half-year periods.
  const isSmallProducer = !isCso &&
    data['organisation'] !== 'large-producer' &&
    data['organisation'] !== 'compliance-scheme' &&
    data['organisation-subtype'] !== 'large'
  const sizeLabel = data['organisation-subtype'] === 'large' ? 'Large producer' : 'Small producer'
  set('is-small-producer', isSmallProducer)
  set('reg-size-label', sizeLabel)
  set('reg-caption', sizeLabel + ' ' + regYear + ' registration')
  // Regulator / packaging-task status applies to the current deadline-passed period:
  // full 2025 year for small producers; January–June 2026 (H1) for large producers / schemes.
  set('pom-status-period', isSmallProducer ? '2025-P0' : '2027-H1')
  set('pom-status-period-label', isSmallProducer ? 'January to December 2025' : 'January to June 2026')
  // Hub / wording differences between the two journeys
  const regHubTitle = isCso ? 'Register your members' : 'Register your organisation'
  set('reg-hub-title', regHubTitle)
  set('reg-data-owner', isCso ? "your members'" : 'your')       // "Report {owner} organisation details"
  set('reg-return-text', 'Return to ' + regHubTitle)

  // Breadcrumb on the report-packaging landing and start page — content pages, not
  // transaction steps (the steps below them use back links). Path-based, recomputed each request.
  set('pom-landing-breadcrumb', /\/producer\/report-packaging(\/start)?\/?$/.test(request.path))
  // Breadcrumb on the registration start page and hub — content pages, not transaction steps.
  set('reg-landing-breadcrumb', /\/registration\/(scheme-reg-details|index)\/?$/.test(request.path))

  // Resubmit journey flag. Set by ?resubmit=1 (start or upload entry); cleared when
  // entering the packaging landing or a fresh start without that query.
  if (request.query.resubmit === '1') {
    data['pom-resubmit'] = true
    // Without ?period=, use the rejected status period so captions/headings match the hub card.
    if (!request.query.period) {
      set('report-period', data['pom-status-period'] || data['report-period'])
      // Start page prefers data.period. Keep it in step so the heading matches this period.
      set('period', data['report-period'])
    }
  } else if (
    /\/producer\/report-packaging\/?$/.test(request.path) ||
    (/\/producer\/report-packaging\/start\/?$/.test(request.path) && request.query.resubmit !== '1')
  ) {
    data['pom-resubmit'] = false
  }
  set('pom-resubmit', data['pom-resubmit'] === true)

  // Period wording used in the start-page heading. Journey captions repeat it
  // exactly (no half-year code). Same fallback chain as the start page.
  const pomPeriodLabels = {
    '2027-H1': 'Jan to June 2026',
    '2027-H2': 'July to Dec 2026',
    '2026-H1': 'Jan to June 2025',
    '2026-H2': 'July to Dec 2025',
    '2026-P0': 'Jan to Dec 2026',
    '2025-P0': 'Jan to Dec 2025'
  }
  const pomPeriod = data['period'] || data['report-period'] || data['pom-status-period'] || '2027-H1'
  const pomPeriodLabel = pomPeriodLabels[pomPeriod] || pomPeriod
  set('pom-period-label', pomPeriodLabel)
  set('pom-caption', pomPeriodLabel)

  // Clean re-upload state for the packaging-data summary (set via ?clean=1). Recomputed
  // each request so it never sticks onto a later view.
  set('pom-clean', request.query.clean === '1')

  // Simulate how many distinct error types the packaging-data error page shows (?errors=N).
  // Persists once set, so it carries through the flow until changed.
  if (request.query.errors !== undefined) { set('sim-error-types', request.query.errors) }

  // check-packaging-data-error defaults to the flat view; ?tabs=true shows the tabbed view.
  set('pom-error-tabs', request.query.tabs === 'true')

  // Warnings copy on the data-error page. ?advisories=none or ?advisories=show overrides
  // this request; otherwise follow the Report packaging journey setup toggle.
  // Recomputed each request so it never sticks onto a later view.
  const advisoriesQuery = request.query.advisories
  const showDataFileWarnings = advisoriesQuery === 'show' ||
    (advisoriesQuery !== 'none' && data['pom-data-file-warnings'] === 'yes')
  set('pom-show-data-file-warnings', showDataFileWarnings)
  set('pom-no-advisories', !showDataFileWarnings)

  // Resubmission-of-registration task progress. The registration-data update is automatic,
  // so once it is confirmed (return from the "Registration details updated" page with
  // ?updated=1) the first task is complete and the fee/submit tasks unlock. Reset each time
  // the user starts a fresh resubmission.
  if (/\/registration\/resubmit-start\/?$/.test(request.path)) { data['resub-updated'] = false }
  if (request.query.updated === '1') { data['resub-updated'] = true }
  set('resub-updated', data['resub-updated'] === true)

  next()
})

// Apply the setup "Report packaging data state" choice to pom-status and related flags.
function applyReportPackagingState (data, state) {
  if (!state) return

  delete data['packaging-data-awaiting-payment']
  delete data['pom-resubmission-required']
  delete data['awaiting-submission-periods']
  delete data['submitted-periods']
  delete data['pom-uploaded-by-basic']
  data['pom-resubmit'] = false

  if (state === 'deadline-passed') {
    data['pom-status'] = 'none'
  } else if (state === 'awaiting-submission' || state === 'awaiting-resubmission') {
    // Basic team member has uploaded; approved/delegated person still needs to submit.
    // Dashboard links to check your answers with Uploaded by. Resubmission also sets
    // pom-resubmit so the tag says Awaiting resubmission and submit continues to the fee.
    data['pom-status'] = 'none'
    const period = data['pom-status-period'] || data['report-period']
    if (period) {
      data['report-period'] = period
      data['period'] = period
      data['awaiting-submission-periods'] = [period]
    }
    data['pom-uploaded-by-basic'] = true
    data['pom-resubmit'] = state === 'awaiting-resubmission'
  } else if (state === 'awaiting-payment') {
    data['pom-status'] = 'none'
    data['packaging-data-awaiting-payment'] = true
    data['report-period'] = data['pom-status-period'] || data['report-period']
  } else if (state === 'awaiting-decision') {
    data['pom-status'] = 'none'
    const period = data['pom-status-period'] || data['report-period']
    if (period) {
      data['report-period'] = period
      data['submitted-periods'] = [period]
    }
  } else if (state === 'rejected-no-resubmit') {
    data['pom-status'] = 'rejected'
    data['pom-resubmission-required'] = 'no'
  } else if (state === 'rejected-resubmit') {
    data['pom-status'] = 'rejected'
    data['pom-resubmission-required'] = 'yes'
  } else if (state === 'approved') {
    data['pom-status'] = 'accepted'
  }
}

// Setup screen — choose user type. Arriving here seeds the same defaults as
// Continue with: no submission yet, errors/warnings no, Large producer,
// Approved person, Minimal — so the rest of the prototype works before the
// user submits the form.
router.get('/', function (request, response) {
  const data = request.session.data
  if (!data['organisation'] && !data['user-type']) {
    data['organisation'] = 'large-producer'
    data['user-type'] = 'producer'
    data['organisation-subtype'] = 'large'
  }
  if (!data['user-role']) {
    data['user-role'] = 'approved-person'
  }
  if (!data['home-page-variant']) {
    data['home-page-variant'] = 'minimal'
  }
  if (!data['report-packaging-state']) {
    data['report-packaging-state'] = 'deadline-passed'
  }
  if (!data['pom-catastrophic-errors']) {
    data['pom-catastrophic-errors'] = 'no'
  }
  if (!data['pom-data-file-errors']) {
    data['pom-data-file-errors'] = 'no'
  }
  if (!data['pom-data-file-warnings']) {
    data['pom-data-file-warnings'] = 'no'
  }
  return response.render(version + '/index')
})

router.post('/setup', function (request, response) {
  const data = request.session.data
  const organisation = data['organisation']
  const userRole = data['user-role']

  // Map the setup Organisation choice to the existing user-type used elsewhere,
  // plus organisation-subtype for small vs large producers.
  if (organisation === 'compliance-scheme') {
    data['user-type'] = 'compliance-scheme'
    data['organisation-subtype'] = null
  } else if (organisation === 'small-producer') {
    data['user-type'] = 'producer'
    data['organisation-subtype'] = 'small'
  } else if (organisation === 'large-producer') {
    data['user-type'] = 'producer'
    data['organisation-subtype'] = 'large'
  }

  let hasError = false
  if (isValidationEnabled(request) && !organisation) {
    data['error-user-type'] = true
    hasError = true
  } else {
    data['error-user-type'] = false
  }
  if (isValidationEnabled(request) && !userRole) {
    data['error-user-role'] = true
    hasError = true
  } else {
    data['error-user-role'] = false
  }
  if (hasError) {
    return response.redirect('/' + version)
  }

  applyReportPackagingState(data, data['report-packaging-state'])

  // Applying setup starts the packaging upload problems from the beginning.
  data['pom-seen-catastrophic-error'] = false
  data['pom-seen-packaging-data-error'] = false

  return response.redirect('/' + version + homeDashboardPath(data))
})

// Contents — list of the replatforming prototype's key pages
router.get('/contents', function (request, response) {
  return response.render(version + '/contents')
})

// Waste disposal fees — compliance-scheme users see the scheme page;
// direct producers enter the FSS / PackUK payments service.
router.get('/fees', function (request, response) {
  // ?cs=yes|no forces the view (used by the contents page); otherwise use session
  const cs = request.query.cs
  const usingCs = cs === 'yes' ? true : (cs === 'no' ? false : request.session.data['using-compliance-scheme'] === 'yes')
  if (usingCs) {
    return response.render(version + '/producer/fees-scheme')
  }
  return response.render(version + '/fees/landing')
})
router.all(/^\/fees\/(.+)$/, function (request, response, next) {
  const page = request.params[0].replace(/\.html$/, '')
  response.render(version + '/fees/' + page, {}, function (err, html) {
    if (err) { return next() }
    response.send(html)
  })
})

// Sign in — reached from the regulator email; signs the user in to their dashboard
router.get('/sign-in', function (request, response) {
  return response.render(version + '/sign-in')
})

router.post('/sign-in', function (request, response) {
  return response.redirect('/' + version + homeDashboardPath(request.session.data))
})

// User-type start pages
router.get('/producer/dashboard', function (request, response) {
  return response.render(version + '/producer/dashboard')
})
router.get('/producer/dashboard-overdue', function (request, response) {
  return response.render(version + '/producer/dashboard-overdue')
})
router.get('/producer/dashboard-happy-path', function (request, response) {
  return response.render(version + '/producer/dashboard-happy-path')
})
router.get('/producer/dashboard-minimal', function (request, response) {
  return response.render(version + '/producer/dashboard-minimal')
})
router.get('/producer/dashboard-epr', function (request, response) {
  return response.render(version + '/producer/dashboard-epr')
})
router.get('/producer/dashboard-epr-2', function (request, response) {
  return response.render(version + '/producer/dashboard-epr-2')
})
router.get('/producer/dashboard-epr-submissions', function (request, response) {
  return response.render(version + '/producer/dashboard-epr-submissions')
})

// Producer — add a compliance scheme to the account
router.get('/producer/compliance-scheme/using', function (request, response) {
  return response.render(version + '/producer/compliance-scheme/using')
})
router.post('/producer/compliance-scheme/using', function (request, response) {
  if (request.session.data['using-cs-choice'] === 'yes') {
    return response.redirect('/' + version + '/producer/compliance-scheme/name')
  }
  // No — stay set up to submit own data, back to dashboard
  request.session.data['using-compliance-scheme'] = 'no'
  return response.redirect('/' + version + homeDashboardPath(request.session.data))
})
router.get('/producer/compliance-scheme/name', function (request, response) {
  return response.render(version + '/producer/compliance-scheme/name')
})
router.post('/producer/compliance-scheme/name', function (request, response) {
  return response.redirect('/' + version + '/producer/compliance-scheme/confirm')
})
router.get('/producer/compliance-scheme/confirm', function (request, response) {
  return response.render(version + '/producer/compliance-scheme/confirm')
})
router.post('/producer/compliance-scheme/confirm', function (request, response) {
  request.session.data['using-compliance-scheme'] = 'yes'
  return response.redirect('/' + version + homeDashboardPath(request.session.data))
})

// Report packaging data — landing page (period cards). Period "Start now" links
// enter the start page, then confirm-period, then the upload journey below.
router.get('/producer/report-packaging', function (request, response) {
  return response.render(version + '/producer/report-packaging')
})

// Confirm the reporting period chosen on the dashboard / landing, then enter upload.
router.post('/producer/report-packaging/confirm-period-answer', function (request, response) {
  const data = request.session.data
  const answer = request.body['confirm-report-period']

  if (isValidationEnabled(request) && !answer) {
    data['error-confirm-report-period'] = true
    return response.redirect('/' + version + '/producer/report-packaging/confirm-period')
  }
  data['error-confirm-report-period'] = false

  if (answer === 'no') {
    return response.redirect('/' + version + homeDashboardPath(data))
  }
  return response.redirect('/' + version + '/producer/report-packaging/packaging-report-upload')
})

// Next page after the upload spinner.
// Each problem set to yes in prototype setup is shown once. Later uploads move on
// to the next problem that is still yes, then to check your answers.
// Warnings stay on the summary for every later upload while that option is yes.
function packagingUploadNextPath (data) {
  const base = '/' + version + '/producer/report-packaging/'
  if (data['pom-catastrophic-errors'] === 'yes' && data['pom-seen-catastrophic-error'] !== true) {
    return base + 'packaging-report-template-error'
  }
  if (data['pom-data-file-errors'] === 'yes' && data['pom-seen-packaging-data-error'] !== true) {
    return base + 'check-packaging-data-error'
  }
  if (data['pom-data-file-warnings'] === 'yes') {
    return base + 'summary-of-uploads'
  }
  return base + 'check-your-answers'
}

// Upload journey POST handlers
router.post('/producer/report-packaging/packaging-report-upload-answer', function (request, response) {
  const data = request.session.data
  // Remember if a basic team member uploaded, so an approved or delegated person
  // later sees both Uploaded by and Submitted by on check your answers.
  data['pom-uploaded-by-basic'] = data['user-role'] === 'basic-team-member'
  return response.redirect('/' + version + '/producer/report-packaging/checking-packaging-data-file')
})

router.get('/producer/report-packaging/checking-packaging-data-file', function (request, response) {
  return response.render(version + '/producer/report-packaging/checking-packaging-data-file', {
    pomNextPath: packagingUploadNextPath(request.session.data),
    // ?redirect=off keeps the spinner on screen (for contents links / screenshots)
    pomRedirect: request.query.redirect !== 'off'
  })
})

// No-advisories uploads skip the warnings summary (there is no regulator comments step).
router.get('/producer/report-packaging/summary-of-uploads', function (request, response, next) {
  if (request.query.clean === '1') {
    request.session.data['pom-summary-clean'] = true
    return response.redirect('/' + version + '/producer/report-packaging/check-your-answers')
  }
  next()
})

router.post('/producer/report-packaging/summary-of-uploads-answer', function (request, response) {
  const data = request.session.data
  // On a file with warnings the user chooses: continue (yes), or leave without submitting (no).
  if (request.body['summary-decision'] === 'no') {
    return response.redirect('/' + version + '/producer/report-packaging/file-not-submitted')
  }
  // Remember whether this was the clean (no-warnings) summary so check-your-answers
  // can send Change/Back links back with ?clean=1.
  data['pom-summary-clean'] = !request.body['summary-decision']
  data['error-packaging-data-confirmation'] = false
  return response.redirect('/' + version + '/producer/report-packaging/check-your-answers')
})

// Check your answers — role decides whether this is a submission or an approval request.
// Resubmit (approved/delegated) continues to the resubmission fee/payment journey.
router.post('/producer/report-packaging/check-your-answers-answer', function (request, response) {
  const data = request.session.data
  const userRole = data['user-role']
  const isResubmit = data['pom-resubmit'] === true

  // Basic team member requests approval — no accuracy declaration required.
  if (userRole === 'basic-team-member') {
    data['error-packaging-data-confirmation'] = false
    data['packaging-data-awaiting-approval'] = true
    markAwaitingSubmission(data)
    return response.redirect('/' + version + '/producer/report-packaging/awaiting-approval')
  }

  // Approved person / delegated person — confirm accuracy, then mark submitted.
  const confirmed = request.body['packaging-data-confirmation']

  if (isValidationEnabled(request) && !confirmed) {
    data['error-packaging-data-confirmation'] = true
    return response.redirect('/' + version + '/producer/report-packaging/check-your-answers')
  }
  data['error-packaging-data-confirmation'] = false
  data['packaging-data-confirmation'] = confirmed

  data['packaging-data-submitted'] = true
  data['packaging-data-awaiting-approval'] = false
  data['pom-uploaded-by-basic'] = false
  const now = new Date()
  data['packaging-data-submitted-date'] =
    now.getDate() + ' ' + now.toLocaleString('en-GB', { month: 'long' }) + ' ' + now.getFullYear()

  if (isResubmit) {
    // Resubmit the period the journey was started for. Fall back to the
    // regulator status period when the link had no ?period=.
    const period = data['report-period'] || data['pom-status-period'] || '2026-H2'
    data['report-period'] = period
    const submitted = data['submitted-periods'] || []
    if (submitted.indexOf(period) === -1) { submitted.push(period) }
    data['submitted-periods'] = submitted
    clearAwaitingSubmission(data, period)
    if (period === data['pom-status-period']) {
      data['pom-status'] = 'none'
    }
    data['resub-data-done'] = 'yes'
    data['resub-fee-done'] = ''
    data['resub-submitted'] = ''
    data['error-pay-now'] = false
    return response.redirect('/' + version + '/producer/report-packaging/resubmission-fee')
  }

  // First-time submit: record the completed reporting period for the landing page.
  const submitted = data['submitted-periods'] || []
  const period = data['report-period']
  if (period && submitted.indexOf(period) === -1) { submitted.push(period) }
  data['submitted-periods'] = submitted
  clearAwaitingSubmission(data, period)
  // A new submission replaces any earlier regulator decision for this period.
  if (period && period === data['pom-status-period']) {
    data['pom-status'] = 'none'
  }
  return response.redirect('/' + version + '/producer/report-packaging/upload-success')
})

// Basic team member cannot submit. Reaching check your answers on a first submit
// or a resubmit leaves that period awaiting an approved or delegated person.
router.get('/producer/report-packaging/check-your-answers', function (request, response) {
  const data = request.session.data
  if (data['user-role'] === 'basic-team-member') {
    markAwaitingSubmission(data)
    data['pom-uploaded-by-basic'] = true
  }
  return response.render(version + '/producer/report-packaging/check-your-answers')
})

// Resubmission fee — do you want to pay now?
router.post('/producer/report-packaging/pay-now-answer', function (request, response) {
  const data = request.session.data
  const answer = request.body['pay-now']

  if (isValidationEnabled(request) && !answer) {
    data['error-pay-now'] = true
    return response.redirect('/' + version + '/producer/report-packaging/resubmission-fee')
  }
  data['error-pay-now'] = false

  if (answer === 'no') {
    data['packaging-data-awaiting-payment'] = true
    return response.redirect('/' + version + '/producer/report-packaging/awaiting-payment')
  }

  data['packaging-data-awaiting-payment'] = false
  return response.redirect('/' + version + '/producer/report-packaging/resub-how-to-pay')
})

// Resubmission fee — payment method choice
router.post('/producer/report-packaging/resub-pay-form', function (request, response) {
  const data = request.session.data
  const base = '/' + version + '/producer/report-packaging/'
  const m = data['resub-pay-method']
  if (m === 'bank-transfer') { return response.redirect(base + 'resub-pay-bank') }
  if (m === 'cheque') { return response.redirect(base + 'resub-pay-cheque') }
  if (m === 'phone') { return response.redirect(base + 'resub-pay-phone') }
  return response.redirect(base + 'resub-pay-card')
})

// Bank transfer details → confirm they have paid
router.post('/producer/report-packaging/resub-pay-bank-answer', function (request, response) {
  return response.redirect('/' + version + '/producer/report-packaging/resub-pay-bank-made')
})

// Have you made the bank transfer?
router.post('/producer/report-packaging/resub-pay-bank-made-answer', function (request, response) {
  const data = request.session.data
  const answer = data['bank-transfer-made']
  const base = '/' + version + '/producer/report-packaging/'

  if (isValidationEnabled(request) && !answer) {
    data['error-bank-transfer-made'] = true
    return response.redirect(base + 'resub-pay-bank-made')
  }
  data['error-bank-transfer-made'] = false

  if (answer === 'no') {
    return response.redirect(base + 'resub-pay-bank')
  }

  data['resub-fee-done'] = 'yes'
  data['packaging-data-awaiting-payment'] = false
  return response.redirect(base + 'upload-success')
})

// Card payment → confirmation
router.post('/producer/report-packaging/resub-pay-card-answer', function (request, response) {
  const data = request.session.data
  data['resub-pay-method'] = 'card'
  data['resub-fee-done'] = 'yes'
  data['packaging-data-awaiting-payment'] = false
  return response.redirect('/' + version + '/producer/report-packaging/upload-success')
})

// Fee viewed + payment method selected -> task 2 complete.
// Cheque/phone return to the task list (card and bank transfer finish the journey).
router.post('/producer/report-packaging/resub-fee-done', function (request, response) {
  const data = request.session.data
  data['resub-fee-done'] = 'yes'
  data['packaging-data-awaiting-payment'] = false
  return response.redirect('/' + version + '/producer/report-packaging/resubmission-task-list')
})

// Visiting awaiting-payment (e.g. from contents) sets the dashboard status for that period.
router.get('/producer/report-packaging/awaiting-payment', function (request, response) {
  const data = request.session.data
  data['packaging-data-awaiting-payment'] = true
  const period = data['report-period'] || data['pom-status-period'] || '2026-H2'
  data['report-period'] = period
  const submitted = data['submitted-periods'] || []
  if (submitted.indexOf(period) === -1) { submitted.push(period) }
  data['submitted-periods'] = submitted
  return response.render(version + '/producer/report-packaging/awaiting-payment')
})

// Submit to the environment regulator -> task 3 complete, confirmation
router.post('/producer/report-packaging/resub-submit-answer', function (request, response) {
  request.session.data['resub-submitted'] = 'yes'
  return response.redirect('/' + version + '/producer/report-packaging/resub-submitted')
})

// Visiting an upload problem marks it as shown, so the next upload moves on.
router.get('/producer/report-packaging/packaging-report-template-error', function (request, response) {
  request.session.data['pom-seen-catastrophic-error'] = true
  return response.render(version + '/producer/report-packaging/packaging-report-template-error')
})

router.get('/producer/report-packaging/check-packaging-data-error', function (request, response) {
  request.session.data['pom-seen-packaging-data-error'] = true
  return response.render(version + '/producer/report-packaging/check-packaging-data-error')
})

// Full packaging-data error list — paginated, filterable by column (ported from v2).
// Linked from check-packaging-data-error. Must precede the catch-all GET below.
router.get('/producer/report-packaging/check-packaging-data-error-list', function (request, response) {
  const pageSize = 5
  let page = parseInt(request.query.page, 10)
  if (isNaN(page) || page < 1) page = 1
  const filterColumn = request.query.column || ''
  let pageBase = '/' + version + '/producer/report-packaging/check-packaging-data-error-list'
  let pageQueryJoin = '?'
  if (filterColumn) {
    pageBase += '?column=' + encodeURIComponent(filterColumn)
    pageQueryJoin = '&'
  }
  return response.render(version + '/producer/report-packaging/check-packaging-data-error-list', {
    currentPage: page,
    pageSize: pageSize,
    pageBase: pageBase,
    pageQueryJoin: pageQueryJoin,
    filterColumn: filterColumn
  })
})

// Full packaging-data advisory list — paginated. Linked from check-packaging-data-error.
// Must precede the catch-all GET below.
router.get('/producer/report-packaging/check-packaging-data-advisory-list', function (request, response) {
  const pageSize = 5
  let page = parseInt(request.query.page, 10)
  if (isNaN(page) || page < 1) page = 1
  const pageBase = '/' + version + '/producer/report-packaging/check-packaging-data-advisory-list'
  return response.render(version + '/producer/report-packaging/check-packaging-data-advisory-list', {
    currentPage: page,
    pageSize: pageSize,
    pageBase: pageBase,
    pageQueryJoin: '?'
  })
})

// Render any report-packaging journey view (GET); falls through if none exists.
router.get(/^\/producer\/report-packaging\/(.+)$/, function (request, response, next) {
  const page = request.params[0].replace(/\.html$/, '')
  response.render(version + '/producer/report-packaging/' + page, {}, function (err, html) {
    if (err) { return next() }
    response.send(html)
  })
})

router.get('/compliance-scheme/dashboard', function (request, response) {
  return response.render(version + '/compliance-scheme/dashboard')
})
router.get('/compliance-scheme/dashboard-overdue', function (request, response) {
  return response.render(version + '/compliance-scheme/dashboard-overdue')
})
router.get('/compliance-scheme/dashboard-happy-path', function (request, response) {
  return response.render(version + '/compliance-scheme/dashboard-happy-path')
})
router.get('/compliance-scheme/dashboard-minimal', function (request, response) {
  return response.render(version + '/compliance-scheme/dashboard-minimal')
})
router.get('/compliance-scheme/dashboard-epr', function (request, response) {
  return response.render(version + '/compliance-scheme/dashboard-epr')
})
router.get('/compliance-scheme/dashboard-epr-2', function (request, response) {
  return response.render(version + '/compliance-scheme/dashboard-epr-2')
})
router.get('/compliance-scheme/dashboard-epr-submissions', function (request, response) {
  return response.render(version + '/compliance-scheme/dashboard-epr-submissions')
})

// ---------------------------------------------------------------------------
// Manage recycling obligations (shared producer + CSO)
// ---------------------------------------------------------------------------
router.get('/obligations', function (request, response) {
  return response.render(version + '/obligations/index')
})

// Year select -> view obligations for the chosen year (future/current/past)
router.post('/obligations/year', function (request, response) {
  return response.redirect('/' + version + '/obligations/view')
})

// Render any obligations journey view (GET + linear form POSTs); 404 falls through
router.all(/^\/obligations\/(.+)$/, function (request, response, next) {
  const page = request.params[0].replace(/\.html$/, '')
  response.render(version + '/obligations/' + page, {}, function (err, html) {
    if (err) { return next() }
    response.send(html)
  })
})

// ---------------------------------------------------------------------------
// Subsidiaries (shared producer + CSO) — add a single subsidiary, or upload a CSV
// ---------------------------------------------------------------------------
router.get('/subsidiaries', function (request, response) {
  return response.render(version + '/subsidiaries/index')
})

// CSV upload result: Yes = upload again, No = back to list — both land on the page
router.post('/subsidiaries/warnings-answer', function (request, response) {
  return response.redirect('/' + version + '/subsidiaries')
})

// Render any subsidiaries journey view (GET and the linear form POSTs); 404 falls through
router.all(/^\/subsidiaries\/(.+)$/, function (request, response, next) {
  const page = request.params[0].replace(/\.html$/, '')
  response.render(version + '/subsidiaries/' + page, {}, function (err, html) {
    if (err) { return next() }
    response.send(html)
  })
})

// ---------------------------------------------------------------------------
// Compliance scheme — view and remove scheme members
// ---------------------------------------------------------------------------
const SCHEME_NAME = 'CS_GENERATED_8790392_England'   // scheme registration code (member detail)
const SCHEME_DISPLAY = 'COMPLIANCE LTD'               // friendly scheme name (list heading)
const SCHEME_MEMBERS = [
  { id: '153690', name: 'STRANGE LTD', orgId: '153 690', nation: 'England', ch: '13592471' },
  { id: '126675', name: 'GREENFIELD FOODS LTD', orgId: '126 675', nation: 'England', ch: '12894733' },
  { id: '118402', name: 'NORTHGATE RETAIL LTD', orgId: '118 402', nation: 'England', ch: '09823417' }
]
function activeMembers (request) {
  const removed = request.session.data['removed-members'] || []
  return SCHEME_MEMBERS.filter(function (m) { return removed.indexOf(m.id) === -1 })
}
function findMember (id) {
  return SCHEME_MEMBERS.find(function (m) { return m.id === id })
}

// Members list (with a basic name/ID search)
router.get('/compliance-scheme/members', function (request, response) {
  const q = (request.query.q || '').trim().toLowerCase()
  let members = activeMembers(request)
  if (q) {
    const qDigits = q.replace(/\s/g, '')
    members = members.filter(function (m) {
      return m.name.toLowerCase().indexOf(q) !== -1 ||
        m.orgId.replace(/\s/g, '').indexOf(qDigits) !== -1
    })
  }
  return response.render(version + '/compliance-scheme/members/list', {
    schemeName: SCHEME_DISPLAY,
    members: members,
    totalLinked: activeMembers(request).length,
    searchQuery: request.query.q || ''
  })
})

// Remove — confirm (GET) then apply (POST) — defined before :id so it is not shadowed
router.get('/compliance-scheme/members/:id/remove', function (request, response, next) {
  const m = findMember(request.params.id)
  if (!m) { return next() }
  return response.render(version + '/compliance-scheme/members/remove', { member: m, schemeName: SCHEME_NAME })
})

router.post('/compliance-scheme/members/:id/remove', function (request, response) {
  const removed = request.session.data['removed-members'] || []
  if (removed.indexOf(request.params.id) === -1) { removed.push(request.params.id) }
  request.session.data['removed-members'] = removed
  return response.redirect('/' + version + '/compliance-scheme/members/' + request.params.id + '/removed')
})

router.get('/compliance-scheme/members/:id/removed', function (request, response, next) {
  const m = findMember(request.params.id)
  if (!m) { return next() }
  return response.render(version + '/compliance-scheme/members/removed', {
    member: m,
    schemeName: SCHEME_NAME,
    schemeDisplay: SCHEME_DISPLAY
  })
})

// Member detail
router.get('/compliance-scheme/members/:id', function (request, response, next) {
  const m = findMember(request.params.id)
  if (!m) { return next() }
  return response.render(version + '/compliance-scheme/members/detail', { member: m, schemeName: SCHEME_NAME })
})

// ---------------------------------------------------------------------------
// Shared registration journey branch handlers (mirrors the v2 POST handlers)
// ---------------------------------------------------------------------------

// Screener questions after registration start (scheme-reg-details).
// Order: partnership → brand → ready-to-upload (skipped when both answers are no)
router.post('/registration/have-partners-answer', function (request, response) {
  const data = request.session.data
  const answer = request.body['have-partners']

  if (isValidationEnabled(request) && !answer) {
    data['error-have-partners'] = true
    return response.redirect('/' + version + '/registration/have-partners')
  }
  data['error-have-partners'] = false
  data['have-partners'] = answer

  return response.redirect('/' + version + '/registration/more-than-one-brand')
})

router.post('/registration/more-than-one-brand-answer', function (request, response) {
  const data = request.session.data
  const answer = request.body['more-than-one-brand']

  if (isValidationEnabled(request) && !answer) {
    data['error-more-than-one-brand'] = true
    return response.redirect('/' + version + '/registration/more-than-one-brand')
  }
  data['error-more-than-one-brand'] = false
  data['more-than-one-brand'] = answer

  // Only org details needed — skip the "are you ready" screen
  if (data['have-partners'] === 'no' && answer === 'no') {
    data['ready-to-upload'] = 'yes'
    return response.redirect('/' + version + '/registration/org-details')
  }

  return response.redirect('/' + version + '/registration/ready-to-upload')
})

router.post('/registration/ready-to-upload-answer', function (request, response) {
  const data = request.session.data
  const answer = request.body['ready-to-upload']

  if (isValidationEnabled(request) && !answer) {
    data['error-ready-to-upload'] = true
    return response.redirect('/' + version + '/registration/ready-to-upload')
  }
  data['error-ready-to-upload'] = false
  data['ready-to-upload'] = answer

  if (answer === 'no') {
    return response.redirect('/' + version + '/registration/not-ready-to-upload')
  }
  return response.redirect('/' + version + '/registration/org-details')
})

// Payment method selection (how-to-pay page)
router.post('/pay-form', function (request, response) {
  const howToPay = request.session.data['howToPay']

  if (isValidationEnabled(request) && !howToPay) {
    request.session.data['howToPayError'] = true
    return response.redirect('/' + version + '/registration/how-to-pay')
  }
  request.session.data['howToPayError'] = false

  if (howToPay === 'transfer') {
    request.session.data['howToPay'] = ''
    return response.redirect('/' + version + '/registration/pay-bank-transfer')
  }
  if (howToPay === 'online') {
    request.session.data['howToPay'] = ''
    return response.redirect('/' + version + '/registration/pay-online')
  }
  request.session.data['howToPay'] = ''
  return response.redirect('/' + version + '/registration/pay-by-phone')
})

// Submit uploaded organisation files (check-your-answers page)
// Continues to the fee screen, which asks whether to pay now.
router.post('/submit-org-files', function (request, response) {
  const data = request.session.data
  const confirmed = request.body['organisation-details-confirmation']

  if (isValidationEnabled(request) && !confirmed) {
    data['error-organisation-details-confirmation'] = true
    return response.redirect('/' + version + '/registration/check-your-answers')
  }
  data['error-organisation-details-confirmation'] = false
  data['organisation-details-confirmation'] = confirmed
  data['error-pay-now'] = false

  return response.redirect('/' + version + '/registration/reg-fee')
})

// Registration fee — do you want to pay now?
router.post('/registration/pay-now-answer', function (request, response) {
  const data = request.session.data
  const answer = request.body['pay-now']

  if (isValidationEnabled(request) && !answer) {
    data['error-pay-now'] = true
    return response.redirect('/' + version + '/registration/reg-fee')
  }
  data['error-pay-now'] = false

  if (answer === 'no') {
    data['registration-data-awaiting-payment'] = true
    return response.redirect('/' + version + '/registration/awaiting-payment')
  }

  data['registration-data-awaiting-payment'] = false
  return response.redirect('/' + version + '/registration/how-to-pay')
})

// ---------------------------------------------------------------------------
// Render any shared registration view, for GET and for the relative-action
// form POSTs the journey uses (e.g. action="task-list"). Falls through to the
// next handler if no matching view exists.
// ---------------------------------------------------------------------------
router.all(/^\/registration\/(.+)$/, function (request, response, next) {
  const page = request.params[0].replace(/\.html$/, '')
  response.render(version + '/registration/' + page, {}, function (err, html) {
    if (err) { return next() }
    response.send(html)
  })
})

module.exports = router
