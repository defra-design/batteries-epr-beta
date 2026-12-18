//
// Version 6 (18 December 2026): asking the scheme a question about a member,
// and making a decision (accept, query or reject). A copy of version 5
// (app/routes/v5-decision.js), changed after the 16 December session and the
// page by page review on 18 December.
//
// Every address starts with the submission's, for example
// /regulator/pom-submissions/v6/batteryback/2026/3
//
// The journey (Marie, 18 December):
//
//   1. On a member's figures (v6/member.html), tick "Ask the scheme a
//      question about this member" and write the question in the box that
//      shows, with the figures still on screen (Marie, 18 December). One
//      question per member, not one per warning. Make a decision or Review
//      other members both save it
//      POST .../members/BPRN101037/ask
//   2. (was a page of its own, .../question: taken out on 18 December)
//   3. .../decision                                            > v6/decision.html
//      Accept, Query or Reject, in that order. If you've written questions,
//      a line says you'll check them before anything is sent
//   4. .../decision/accept, /query or /reject                  > v6/decision-accept.html,
//      A page for each choice, with only what goes with it        decision-query.html,
//      (Jen's stickies), then Continue                           decision-reject.html
//   5. .../decision/check                                      > v6/decision-check.html
//      Check before you send: the decision, and the questions about members,
//      played back once. Questions go to the scheme whatever you decide
//   6. .../decision/done                                       > v6/decision-done.html
//      Submission accepted, queried or rejected, and Back to all submissions
//
//   Make a decision, at the bottom of every tab: POST .../decision/start
//
// Why (18 December): questions go to the scheme with any decision, so they're
// played back once, at the end, with the decision. Version 5 showed them only
// before Query, and P2 wasn't sure her queries went with a return
//

const pom = require('../data/pom-submissions')
const details = require('../data/pom-submission-details')
const v6 = require('../data/v6')

const V6 = '/regulator/pom-submissions/v6'
const SUBMISSION = V6 + '/:scheme/:year/:quarter'
const CHOICES = ['accept', 'query', 'reject']

function submissionUrl (scheme, year, quarter) {
  return V6 + '/' + scheme + '/' + year + '/' + quarter
}

// Only go back to a page in this prototype
function safeBack (url, fallback) {
  return /^\/(?![/\\])/.test(String(url || '')) ? url : fallback
}

// This submission's decision so far, kept in the kit's own data, so Clear
// data, in the footer, clears it between research sessions
function decisionFor (req, scheme, year, quarter) {
  const key = scheme + '/' + year + '/' + quarter
  req.session.data = req.session.data || {}
  req.session.data.v6Decisions = req.session.data.v6Decisions || {}
  req.session.data.v6Decisions[key] = req.session.data.v6Decisions[key] || { questions: {}, order: [], answers: {}, from: null }
  return req.session.data.v6Decisions[key]
}

// Everything a decision page needs, or null if there's no such submission
function load (req) {
  const { scheme, year, quarter } = req.params
  const submission = v6.submission(scheme, year, quarter)
  const members = details.members(scheme, year, quarter)
  if (!submission || !members) return null
  const here = submissionUrl(scheme, year, quarter)
  const decision = decisionFor(req, scheme, year, quarter)
  const warnings = {}
  submission.warnings.forEach(w => { (warnings[w.member] = warnings[w.member] || []).push(w) })
  return {
    scheme,
    year,
    quarter,
    submission,
    members,
    here,
    decision,
    // The questions written so far, in the order they were written
    questions: decision.order
      .map(bprn => members.find(m => m.bprn === bprn))
      .filter(m => m && decision.questions[m.bprn])
      .map(m => ({
        name: m.name,
        bprn: m.bprn,
        warnings: warnings[m.name] || [],
        question: decision.questions[m.bprn],
        changeHref: here + '/members/' + m.bprn + '?from=check#ask',
        removeHref: here + '/members/' + m.bprn + '/remove'
      })),
    urls: {
      decision: here + '/decision',
      check: here + '/decision/check',
      done: here + '/decision/done',
      members: (req.session.v6MembersBack || {})[scheme + '/' + year + '/' + quarter] || here + '/members',
      details: here
    }
  }
}

// "7 December 2026"
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
function longDate (iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return d + ' ' + MONTHS[m - 1] + ' ' + y
}

// The date someone typed, checked: { iso } or { error: 'missing' | 'invalid' | 'past' }
function checkDate (day, month, year) {
  const d = String(day || '').trim()
  const m = String(month || '').trim()
  const y = String(year || '').trim()
  if (!d && !m && !y) return { error: 'missing' }
  if (!/^\d{1,2}$/.test(d) || !/^\d{1,2}$/.test(m) || !/^\d{4}$/.test(y)) return { error: 'invalid' }
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)))
  if (date.getUTCDate() !== Number(d) || date.getUTCMonth() !== Number(m) - 1) return { error: 'invalid' }
  const iso = date.toISOString().slice(0, 10)
  // The prototype's "today" is fixed (app/data/pom-submissions.js)
  if (iso <= pom.TODAY) return { error: 'past' }
  return { iso }
}

// A page's errors, as the GOV UK error summary and each field want them
function errorsFor (errors, words, fields) {
  const err = {}
  const errorList = []
  fields.forEach(([name, href]) => {
    if (!errors || !errors[name]) return
    err[name] = { text: words[errors[name]] }
    errorList.push({ text: words[errors[name]], href })
  })
  return { err, errorList }
}

const { content } = require('../lib/content')

module.exports = (router) => {
  // A member's page: the tick, and the question in the box it reveals.
  // Ticked: save the question (or show an error if the box is empty).
  // Not ticked: take any question off. Then Make a decision, back to
  // Members, or back to Check before you send (from Change there)
  router.post(SUBMISSION + '/members/:bprn/ask', (req, res, next) => {
    const s = load(req)
    const member = s && s.members.find(m => m.bprn === req.params.bprn)
    if (!member) return next()
    const from = req.body.from === 'check' ? 'check' : null
    const memberPage = s.here + '/members/' + member.bprn + (from ? '?from=check' : '')
    // A list, not a string: the kit adds a hidden "_unchecked" value to every checkbox
    if ([].concat(req.body.ask || []).includes('yes')) {
      const question = String(req.body.question || '').trim().slice(0, 1000)
      if (!question) {
        s.decision.askError = member.bprn
        return res.redirect(memberPage + '#ask')
      }
      s.decision.questions[member.bprn] = question
      if (!s.decision.order.includes(member.bprn)) s.decision.order.push(member.bprn)
    } else {
      delete s.decision.questions[member.bprn]
      s.decision.order = s.decision.order.filter(b => b !== member.bprn)
    }
    const goTo = { decision: s.urls.decision, members: s.urls.members, check: s.urls.check }[req.body.next]
    res.redirect(goTo || s.urls.decision)
  })

  // The old question page (taken out on 18 December): go to the member's page
  router.get(SUBMISSION + '/members/:bprn/question', (req, res) => {
    res.redirect(submissionUrl(req.params.scheme, req.params.year, req.params.quarter) + '/members/' + req.params.bprn + '#ask')
  })

  // Remove, on Check before you send: a link in the question's card, next to
  // Change (Marie, 18 December). A link is a GET, which is fine in a
  // prototype. In the real service, removing should be a POST (or go to a
  // page that asks "Are you sure?"), as a GET shouldn't change anything
  router.get(SUBMISSION + '/members/:bprn/remove', (req, res, next) => {
    const s = load(req)
    if (!s) return next()
    delete s.decision.questions[req.params.bprn]
    s.decision.order = s.decision.order.filter(b => b !== req.params.bprn)
    res.redirect(s.urls.check)
  })

  // Make a decision, at the bottom of every tab
  router.post(SUBMISSION + '/decision/start', (req, res, next) => {
    const s = load(req)
    if (!s) return next()
    s.decision.from = safeBack(req.body.from, s.urls.details)
    res.redirect(s.urls.decision)
  })

  // Make a decision: Accept, Query or Reject (in that order, Marie, 18 December)
  function renderDecision (req, res, s, error) {
    const words = content('regulator/v6/decision')
    const { err, errorList } = errorsFor(error ? { decision: 'errorDecision' } : null, words, [['decision', '#decision']])
    res.render('regulator/v6/decision', {
      submission: s.submission,
      count: s.questions.length,
      choice: s.decision.answers.decision || '',
      err,
      errorList,
      formAction: s.urls.decision,
      backHref: s.decision.from || s.urls.details
    })
  }
  router.get(SUBMISSION + '/decision', (req, res, next) => {
    const s = load(req)
    if (!s) return next()
    renderDecision(req, res, s)
  })
  router.post(SUBMISSION + '/decision', (req, res, next) => {
    const s = load(req)
    if (!s) return next()
    const choice = CHOICES.includes(req.body.decision) ? req.body.decision : ''
    if (!choice) return renderDecision(req, res, s, true)
    // A new choice starts its page clear
    if (s.decision.answers.decision !== choice) s.decision.answers = { decision: choice }
    res.redirect(s.urls.decision + '/' + choice)
  })

  // The page for each choice (Jen's stickies): only what goes with it.
  // Accept: an internal note. Query: a message, the reply-by date, a file and
  // a note. Reject: a message (required: it says why), a file and a note
  const FIELDS = {
    accept: [],
    query: [['respondBy', '#respondBy-day']],
    reject: [['message', '#message']]
  }
  function renderChoice (req, res, s, choice, errors) {
    const words = content('regulator/v6/decision-' + choice)
    const { err, errorList } = errorsFor(errors, words, FIELDS[choice])
    res.render('regulator/v6/decision-' + choice, {
      submission: s.submission,
      answers: s.decision.answers,
      err,
      errorList,
      formAction: req.path,
      backHref: s.urls.decision
    })
  }
  CHOICES.forEach(choice => {
    router.get(SUBMISSION + '/decision/' + choice, (req, res, next) => {
      const s = load(req)
      if (!s) return next()
      s.decision.answers.decision = choice
      renderChoice(req, res, s, choice)
    })
    router.post(SUBMISSION + '/decision/' + choice, (req, res, next) => {
      const s = load(req)
      if (!s) return next()
      const b = req.body
      const answers = {
        decision: choice,
        message: String(b.message || '').trim().slice(0, 1000),
        respondByDay: String(b['respondBy-day'] || '').trim(),
        respondByMonth: String(b['respondBy-month'] || '').trim(),
        respondByYear: String(b['respondBy-year'] || '').trim(),
        // Prototype only: without a file upload service, only the file's name comes through
        file: String(b.file || '').trim(),
        // For regulators only: never sent to the scheme (UN-061)
        note: String(b.note || '').trim().slice(0, 1000)
      }
      s.decision.answers = answers
      const errors = {}
      if (choice === 'query') {
        const date = checkDate(answers.respondByDay, answers.respondByMonth, answers.respondByYear)
        if (date.error) errors.respondBy = { missing: 'errorRespondByMissing', invalid: 'errorRespondByInvalid', past: 'errorRespondByPast' }[date.error]
        else answers.respondByIso = date.iso
      }
      if (choice === 'reject' && !answers.message) errors.message = 'errorMessage'
      if (Object.keys(errors).length) return renderChoice(req, res, s, choice, errors)
      res.redirect(s.urls.check)
    })
  })

  // Check before you send (agreed 18 December): the decision and the
  // questions about members, played back once, with Change and Remove.
  // Questions go to the scheme whatever you decide
  router.get(SUBMISSION + '/decision/check', (req, res, next) => {
    const s = load(req)
    if (!s) return next()
    const choice = s.decision.answers.decision
    if (!CHOICES.includes(choice)) return res.redirect(s.urls.decision)
    res.render('regulator/v6/decision-check', {
      submission: s.submission,
      answers: s.decision.answers,
      respondByLong: s.decision.answers.respondByIso ? longDate(s.decision.answers.respondByIso) : '',
      questions: s.questions,
      decisionHref: s.urls.decision,
      choiceHref: s.urls.decision + '/' + choice,
      addHref: s.urls.members,
      formAction: s.urls.check,
      backHref: s.urls.decision + '/' + choice
    })
  })

  // Send: the decision and questions are added to Notes and questions, and
  // the status changes on the list (Queried, Accepted or Rejected), so
  // Back to all submissions shows it. Then everything's cleared, so the next
  // decision starts fresh
  router.post(SUBMISSION + '/decision/check', (req, res, next) => {
    const s = load(req)
    if (!s) return next()
    const a = s.decision.answers
    if (!CHOICES.includes(a.decision)) return res.redirect(s.urls.decision)
    const key = s.scheme + '/' + s.year + '/' + s.quarter
    req.session.data.v6 = req.session.data.v6 || {}
    const saved = req.session.data.v6[key] = req.session.data.v6[key] || { timeline: [], status: '' }
    const added = []
    if (s.questions.length || a.decision === 'query') {
      added.push({ date: pom.TODAY, kind: 'questions', by: 'Sam Patel', respondBy: a.respondByIso || '', message: a.message, questions: s.questions.map(q => ({ member: q.name, question: q.question })) })
    }
    if (a.decision === 'reject') added.push({ date: pom.TODAY, kind: 'rejected', by: 'Sam Patel', message: a.message })
    if (a.decision === 'accept') added.push({ date: pom.TODAY, kind: 'accepted', by: 'Sam Patel', message: '' })
    if (a.note) added.push({ date: pom.TODAY, kind: 'note', by: 'Sam Patel', message: a.note })
    saved.timeline = added.concat(saved.timeline)
    saved.status = { accept: 'Accepted', query: 'Queried', reject: 'Rejected' }[a.decision]
    s.decision.done = { decision: a.decision }
    s.decision.questions = {}
    s.decision.order = []
    s.decision.answers = {}
    res.redirect(s.urls.done)
  })

  // The confirmation: a panel that follows the decision, and Back to all
  // submissions, where the new status shows. Nothing else (Marie, 18 December)
  router.get(SUBMISSION + '/decision/done', (req, res, next) => {
    const s = load(req)
    if (!s) return next()
    if (!s.decision.done) return res.redirect(s.urls.decision)
    res.render('regulator/v6/decision-done', {
      submission: s.submission,
      done: s.decision.done,
      listHref: (req.session && req.session.v6ListBack) || V6
    })
  })
}
