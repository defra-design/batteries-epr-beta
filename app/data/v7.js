//
// Dummy data for version 7 of the regulator placed on the market (PoM)
// journey, the happy path. Prototype only: developers use the real data.
//
// A copy of version 6's data (app/data/v6.js), taken on 21 December 2026 when
// version 7 was ready for dev, so changes to version 6 never change version 7.
// It still has version 6's warnings, notes and new statuses, which version 7
// doesn't show. The notes below are version 6's.
//
// Version 6 needs things versions 3 to 5 don't have, so it has its own file,
// and the shared data (pom-submissions.js, pom-submission-details.js) stays
// exactly as it was for the tested versions:
//
// - A row per submission (agreed 16 December): when a scheme resubmits a
//   quarter, the new submission is a new row with its own date and status.
//   No version numbers: the dates show the order (Rich and Mak)
//   Version 7 no longer does this (22 December): see below
// - The legacy service's (NPWD) statuses, plus 3 new ones to try (agreed 18
//   December, to test in January): Started, Queried and Response received
// - Warnings, not flags (agreed 16 December): Variance, Irregularity and
//   Estimate. A member can have more than one (Brightcell has 2)
//

// Version 7, 22 December 2026: one submission per scheme per quarter. The
// data model the developers have built (Compliance Scheme POM Submission
// Target Data Model, Confluence) keeps one current submission per member per
// quarter, with each member's earlier figures behind it. It has no record of
// a whole submission, so an older submission can't be opened as itself. So the
// list shows each scheme once, with its latest date and status, and the older
// submissions below are only used for "First submitted" and "Original" or
// "Resubmission". Agreed with Phil, Mak and Steve on 22 December, for now:
// whether a quarter is one submission or many goes to the team in January.
// Version 6 still shows every submission

const pom = require('./pom-submissions')
const details = require('./pom-submission-details')
const { content } = require('../lib/content')

// Statuses and their tag colours (GOV UK tag colours only). No red: in GOV UK
// services red means an error, and Marie finds it shouty. Rejected is orange
// so it stands out from Started (Marie, 18 December). In workflow order, so
// sorting by Status follows it, not the alphabet
const STATUSES = {
  Started: 'govuk-tag--grey',
  'Awaiting review': '',
  Queried: 'govuk-tag--yellow',
  'Response received': 'govuk-tag--purple',
  Accepted: 'govuk-tag--green',
  Rejected: 'govuk-tag--orange'
}

// The latest quarter, July to September 2026: every case once, so research
// can see them all. Newest submission first for each scheme.
// by: who sent it (a person on the scheme's account, pom-submission-details.js)
const LATEST = {
  // Sent 3 times: rejected twice, then sent again (agreed 18 December: show
  // 3 BatteryBack rows, and 2 of another scheme)
  batteryback: [
    { submitted: '2026-11-20', status: 'Awaiting review', by: 'Tom Fielding' },
    { submitted: '2026-11-06', status: 'Rejected', by: 'Hannah Lee' },
    { submitted: '2026-10-16', status: 'Rejected', by: 'Tom Fielding' }
  ],
  // Version 7 (22 December, Marie): Valpak is an original, so there's one
  // with nothing resubmitted. Recycling Lives, at the top of the list, and
  // ERP UK, which is accepted, have resubmissions, so the first one a
  // regulator opens shows them
  valpak: [
    { submitted: '2026-11-12', status: 'Queried', by: 'Chris Doyle' }
  ],
  // Rejected twice, then sent again. Queried on 28 October, and the scheme
  // has replied (Notes and questions, version 6 only)
  'recycling-lives': [
    { submitted: '2026-10-23', status: 'Response received', by: 'Michael Osei' },
    { submitted: '2026-10-13', status: 'Rejected', by: 'Michael Osei' },
    { submitted: '2026-10-05', status: 'Rejected', by: 'Priya Shah' }
  ],
  // Rejected twice, then sent again and accepted
  'erp-uk': [
    { submitted: '2026-10-03', status: 'Accepted', by: 'James Patel' },
    { submitted: '2026-10-02', status: 'Rejected', by: 'James Patel' },
    { submitted: '2026-10-01', status: 'Rejected', by: 'Laura Byrne' }
  ]
}

// A scheme that has started a submission but not sent it (agreed 18
// December): no date, and nothing to open yet. A real scheme name, as the
// prototype uses real names (Marie, 5 November)
const STARTED = [{ scheme: 'Ecosurety Ltd', schemeSlug: 'ecosurety' }]

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// "23 Oct 2026", with non-breaking spaces so a date never splits in a table
function shortDate (iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return d + '\u00a0' + MONTHS[m - 1] + '\u00a0' + y
}

// "23 October 2026"
function longDate (iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return d + ' ' + MONTHS_LONG[m - 1] + ' ' + y
}

function tag (status) {
  return { status, statusClasses: STATUSES[status], statusSort: String(Object.keys(STATUSES).indexOf(status)) }
}

// The submissions a scheme sent for one quarter, newest first. The latest
// quarter has the cases above; every earlier quarter has one, accepted
// (from the shared data)
function submissionsFor (slug, year, quarter) {
  if (String(year) === pom.LATEST_YEAR && String(quarter) === pom.LATEST_QUARTER) {
    return (LATEST[slug] || []).map(s => ({ ...s }))
  }
  const row = pom.all().find(r => r.schemeSlug === slug && r.year === String(year) && r.quarter === String(quarter))
  if (!row) return []
  const org = details.organisation(slug)
  return [{ submitted: row.submittedSort, status: 'Accepted', by: org && org.superUser ? org.superUser.name : '' }]
}

// Every row on the list for one quarter: a row per scheme, with its latest
// submission's date and status (22 December: one submission per quarter),
// then schemes that have started but not sent anything
function list (year, quarter) {
  const rows = []
  pom.SCHEMES.forEach(scheme => {
    const latest = submissionsFor(scheme.slug, year, quarter)[0]
    if (!latest) return
    rows.push({
      scheme: scheme.name,
      schemeSlug: scheme.slug,
      year: String(year),
      quarter: String(quarter),
      submittedText: shortDate(latest.submitted),
      submittedSort: latest.submitted,
      ...tag(latest.status)
    })
  })
  rows.sort((a, b) => b.submittedSort.localeCompare(a.submittedSort) || a.scheme.localeCompare(b.scheme))
  if (String(year) === pom.LATEST_YEAR && String(quarter) === pom.LATEST_QUARTER) {
    STARTED.forEach(s => rows.push({ ...s, year: String(year), quarter: String(quarter), submittedText: '', submittedSort: '', started: true, ...tag('Started') }))
  }
  return rows
}

// The warnings (agreed 16 December: "warnings", not "flags", the same word as
// on the scheme side), from app/content/regulator/v6/warnings.md, so content
// design can change them. Up to 10. Accepted submissions have none
function warnings () {
  const words = content('regulator/v6/warnings')
  const list = []
  for (let n = 1; n <= 10; n++) {
    const get = (name) => ('warning' + n + name in words) ? String(words['warning' + n + name]).trim() : ''
    const member = get('Member')
    const type = get('Type')
    if (!member || !type) continue
    list.push({ member, type, chemistry: get('Chemistry'), found: get('WhatWeFound'), reason: get('Reason') })
  }
  return list
}

// One submission: the scheme's latest for the quarter (22 December: there's
// only ever one to open). Its earlier ones give "First submitted", and
// whether it's an original or a resubmission
function submission (slug, year, quarter) {
  const base = details.submission(slug, year, quarter)
  const sent = submissionsFor(slug, year, quarter)
  if (!base || !sent.length) return null
  const s = sent[0]
  const first = sent[sent.length - 1]
  const open = !['Accepted', 'Rejected'].includes(s.status)
  return {
    ...base,
    ...tag(s.status),
    submittedLong: longDate(s.submitted),
    submittedText: shortDate(s.submitted),
    submittedIso: s.submitted,
    firstSubmittedLong: longDate(first.submitted),
    // "Original" or "Resubmission" (agreed 18 December: plain text in the
    // details, not a tag: the status is the only tag)
    resubmission: sent.length > 1,
    submittedByName: s.by,
    // Who's reviewing it (agreed 18 December, case management): Sam Patel
    // picked up the open ones. Nobody yet on BatteryBack's newest
    reviewer: s.status === 'Awaiting review' ? '' : 'Sam Patel',
    open,
    warnings: open || s.status === 'Rejected' ? warnings() : []
  }
}

// What changed in each resubmission, by member (Resubmissions tab, agreed 18
// December: "Members whose figures changed"). by: who sent it. Members are
// named, and their BPRN looked up, as each scheme has its own numbers
const CHANGED = {
  'batteryback/2026/3': [
    { date: '2026-11-20', by: 'Tom Fielding', member: 'Acorn Hill Electrical Ltd', chemistries: ['Lead-acid'] },
    { date: '2026-11-20', by: 'Tom Fielding', member: 'Acorn Point Electrical Ltd', chemistries: ['Other'] },
    { date: '2026-11-20', by: 'Tom Fielding', member: 'Northpower Batteries Ltd', chemistries: ['Other'] },
    { date: '2026-11-06', by: 'Hannah Lee', member: 'Acorn Hill Electrical Ltd', chemistries: ['Lead-acid', 'Other'] },
    { date: '2026-11-06', by: 'Hannah Lee', member: 'Acorn Gate Batteries Ltd', chemistries: ['Nickel-cadmium'] }
  ],
  'recycling-lives/2026/3': [
    { date: '2026-10-23', by: 'Michael Osei', member: 'Cedar Park Trading Ltd', chemistries: ['Lead-acid'] },
    { date: '2026-10-23', by: 'Michael Osei', member: 'Harbour Field Retail Ltd', chemistries: ['Other'] },
    { date: '2026-10-13', by: 'Michael Osei', member: 'Maple Field Cells Ltd', chemistries: ['Nickel-cadmium'] },
    { date: '2026-10-13', by: 'Michael Osei', member: 'Orchard Works Trading Ltd', chemistries: ['Lead-acid', 'Other'] }
  ],
  'erp-uk/2026/3': [
    { date: '2026-10-03', by: 'James Patel', member: 'Falcon Cross Electrical Ltd', chemistries: ['Other'] },
    { date: '2026-10-02', by: 'James Patel', member: 'Thistle Field Energy Ltd', chemistries: ['Lead-acid'] },
    { date: '2026-10-02', by: 'James Patel', member: 'Zenith Cross Supplies Ltd', chemistries: ['Other'] }
  ]
}

function changed (slug, year, quarter) {
  const members = details.members(slug, year, quarter) || []
  return (CHANGED[slug + '/' + year + '/' + quarter] || []).map(c => {
    const m = members.find(x => x.name === c.member)
    return { ...c, bprn: m ? m.bprn : '', dateText: shortDate(c.date) }
  })
}

// The resubmitted figures for one member: each figure that changed, before
// and after. The "before" figures are made up from the "after" ones (as
// version 5 did), so they always differ
function resubmittedFigures (slug, year, quarter, member, figuresNow) {
  const now = { ...figuresNow }
  const rows = []
  let turn = 0
  changed(slug, year, quarter).filter(c => c.member === member.name).forEach(c => {
    c.chemistries.forEach(chemistry => {
      const after = now[chemistry]
      let before = [Math.round(after * 1000) / 100, 0, Math.round((after + 0.2) * 100) / 100][turn % 3]
      if (before === after) before = Math.round((after + 0.2) * 100) / 100
      rows.push({ dateText: c.date ? shortDate(c.date) : '', chemistry, by: c.by, beforeText: before.toFixed(3), afterText: after.toFixed(3) })
      now[chemistry] = before
      turn++
    })
  })
  return rows
}

// Notes and questions (agreed 18 December): one timeline, newest first.
// kind: questions (sent to the scheme), reply (from the scheme), rejected
// (the reason, sent to the scheme), note (internal: only regulators see it)
const TIMELINE = {
  'batteryback/2026/3': [
    { date: '2026-11-10', kind: 'rejected', by: 'Sam Patel', message: 'Acorn Hill Electrical Ltd\'s lead-acid figure is 10 times last quarter\'s. Please check it and send the submission again.' },
    { date: '2026-11-10', kind: 'note', by: 'Sam Patel', message: 'Second time Acorn Hill\'s figures have changed. Worth a closer look next time.' },
    { date: '2026-10-21', kind: 'rejected', by: 'Sam Patel', message: 'The file is missing the nickel-cadmium figures for 12 members. Please send the submission again.' }
  ],
  'recycling-lives/2026/3': [
    { date: '2026-11-06', kind: 'reply', by: 'Michael Osei', message: 'We\'ve answered your questions in the attached template.', file: { name: 'query-reply-july-to-september-2026.csv', type: 'CSV', size: '12 KB', href: '/public/files/query-reply-july-to-september-2026.csv' } },
    { date: '2026-10-28', kind: 'questions', by: 'Sam Patel', respondBy: '2026-11-11', message: 'Please answer the questions below by the date shown.', questions: [
      { member: 'Northpower Batteries Ltd', question: 'Please confirm the new range explains the rise in other batteries.' },
      { member: 'Brightcell Ltd', question: 'When will you have the actual figures, and why has lead-acid gone down?' }
    ] },
    { date: '2026-10-28', kind: 'note', by: 'Sam Patel', message: 'Northpower looks like a typo, 17 for 1.7. The scheme usually corrects these quickly.' },
    { date: '2026-10-26', kind: 'note', by: 'Sam Patel', message: 'Picked this up. Checking it against last quarter first.' }
  ],
  'valpak/2026/3': [
    { date: '2026-11-16', kind: 'questions', by: 'Sam Patel', respondBy: '2026-11-30', message: 'Please answer the question below by the date shown.', questions: [
      { member: 'Cellwise Trading Ltd', question: 'Are these actual figures, or rounded by your supplier?' }
    ] },
    { date: '2026-10-20', kind: 'rejected', by: 'Sam Patel', message: 'The file has last quarter\'s figures in it. Please send this quarter\'s.' }
  ]
}

// The timeline for one quarter, with anything added in this session (a note,
// or a decision sent), newest first
function timeline (slug, year, quarter, added) {
  const key = slug + '/' + year + '/' + quarter
  const warningsByMember = {}
  warnings().forEach(w => { (warningsByMember[w.member] = warningsByMember[w.member] || []).push(w.type) })
  return (added || []).concat(TIMELINE[key] || [])
    .map((e, i) => ({
      ...e,
      i,
      dateLong: longDate(e.date),
      respondByLong: e.respondBy ? longDate(e.respondBy) : '',
      questions: (e.questions || []).map(q => ({ ...q, warnings: (warningsByMember[q.member] || []).join(', ') }))
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.i - b.i)
}

// The line on Submission details (agreed 18 December): "Questions sent 28
// October. BatteryBack replied 6 November. 2 internal notes."
function timelineSummary (entries, scheme) {
  const day = (iso) => longDate(iso).split(' ').slice(0, 2).join(' ')
  const sent = entries.find(e => e.kind === 'questions')
  const reply = entries.find(e => e.kind === 'reply')
  const notes = entries.filter(e => e.kind === 'note').length
  const rejected = entries.find(e => e.kind === 'rejected')
  const parts = []
  if (rejected) parts.push('Rejected ' + day(rejected.date) + ', reason sent to ' + scheme + '.')
  if (sent) parts.push('Questions sent ' + day(sent.date) + '.')
  if (reply) parts.push(scheme + ' replied ' + day(reply.date) + '.')
  if (notes) parts.push(notes + (notes === 1 ? ' internal note.' : ' internal notes.'))
  return parts.join(' ')
}

module.exports = { STATUSES: Object.keys(STATUSES), STATUS_CLASSES: STATUSES, list, submission, submissionsFor, warnings, changed, resubmittedFigures, timeline, timelineSummary, shortDate, longDate }

