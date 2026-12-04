//
// Compliance scheme (external) view: dummy data for one scheme (4 December 2026).
// The scheme reports its members' battery data each quarter (EB-453).
// IronWave Compliance is the scheme in Rich's wireframes.
//

const QUARTERS = [
  { number: '1', name: 'January to March', deadline: '30 April' },
  { number: '2', name: 'April to June', deadline: '31 July' },
  { number: '3', name: 'July to September', deadline: '31 October' },
  { number: '4', name: 'October to December', deadline: '31 January' }
]

// Statuses (4 December 2026). Before a file is uploaded: Not started and
// Cannot start yet, the same words and colours as Submit (EPR for packaging).
// After that: the statuses from Mak's business rules, which schemes and
// regulators already know (2 December). The colours are a first go: to agree
// with Submit, and the same on the regulator side.
const STATUSES = {
  'Cannot start yet': 'govuk-tag--grey',
  'Not started': 'govuk-tag--blue',
  Started: 'govuk-tag--light-blue',
  'Failed validation': 'govuk-tag--orange',
  Submitted: 'govuk-tag--turquoise',
  'Awaiting review': 'govuk-tag--yellow',
  Rejected: 'govuk-tag--red',
  Accepted: 'govuk-tag--green'
}

// 3 years back (Marie, 4 December)
const YEARS = ['2026', '2025', '2024']
const LATEST_YEAR = '2026'

// Each year's 4 quarters. "Today" in the prototype is December 2026.
const RETURNS = {
  2024: ['Accepted', 'Accepted', 'Accepted', 'Accepted'],
  2025: ['Accepted', 'Accepted', 'Accepted', 'Accepted'],
  2026: ['Accepted', 'Rejected', 'Not started', 'Cannot start yet']
}

const scheme = {
  name: 'IronWave Compliance Ltd',
  address: ['14 Foundry Court', 'Wakefield', 'WF1 2QJ'],
  companiesHouseNumber: '09123447',
  bcsNumber: 'BCS 00871',
  complianceCategory: 'Portable batteries',
  approvedPerson: { name: 'Grace Okafor', email: 'grace.okafor@example.com' },
  delegatedPeople: [
    { name: 'Tony Jackson', email: 'tony.jackson@example.com' },
    { name: 'Aisha Khan', email: 'aisha.khan@example.com' }
  ],
  lastUpdated: '14 August 2026'
}

// Indicative obligation (4 December 2026). Worked out the same way as the
// regulator's page (EB-327, Jen's content): 45% of the average weight placed
// on the market over the year and the 2 years before. For the year in
// progress, that year's weight is an estimate from the quarters reported so
// far. Progress (from Rich's K0): evidence accepted so far, and what's left.
// Dummy figures, in tonnes.
const COLLECTION_TARGET = 0.45
const PLACED_ON_MARKET = { 2022: 325.1, 2023: 322.8, 2024: 330.9, 2025: 334.2 }
const IN_PROGRESS = { year: '2026', reportedSoFar: 84.3, estimate: 337.2 }
const EVIDENCE_ACCEPTED = { 2024: 147.1, 2025: 149.3, 2026: 96.4 }

// 3 decimal places with commas, "tonnes" written out by the page (UN-033)
function tonnes (n) {
  return n.toLocaleString('en-GB', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
}

function round3 (n) {
  return Math.round(n * 1000) / 1000
}

function obligationFor (year) {
  const y = Number(year)
  const inProgress = year === IN_PROGRESS.year
  // The quarters accepted so far this year, for the label "2026 (Q1 reported)"
  const reportedQuarters = (RETURNS[year] || [])
    .map((status, i) => (status === 'Accepted' ? 'Q' + (i + 1) : null))
    .filter(Boolean)

  const rows = [y - 2, y - 1].map(yr => ({ year: String(yr), weight: PLACED_ON_MARKET[yr] }))
  if (inProgress) {
    rows.push({ year, reported: reportedQuarters.join(', '), weight: IN_PROGRESS.reportedSoFar, reportedRow: true })
    rows.push({ year, weight: IN_PROGRESS.estimate, estimated: true })
  } else {
    rows.push({ year, weight: PLACED_ON_MARKET[y] })
  }
  const counted = rows.filter(r => !r.reportedRow).map(r => r.weight)
  const average = round3(counted.reduce((a, b) => a + b, 0) / counted.length)
  const target = round3(average * COLLECTION_TARGET)
  const evidence = EVIDENCE_ACCEPTED[y] || 0
  const outstanding = Math.max(0, round3(target - evidence))

  return {
    year,
    inProgress,
    target: tonnes(target),
    rows: rows.map(r => ({ ...r, weightText: tonnes(r.weight) })),
    averageSum: '(' + counted.map(tonnes).join(' + ') + ') ÷ 3 = ' + tonnes(average),
    obligationSum: tonnes(average) + ' × ' + Math.round(COLLECTION_TARGET * 100) + '% = ' + tonnes(target),
    evidenceAccepted: tonnes(evidence),
    evidencePercent: String(Math.min(100, Math.floor((evidence / target) * 100))),
    outstanding: tonnes(outstanding)
  }
}

// "July to September (Q3) 2026": the months, then the quarter in brackets
// (research), then the year (Marie, 4 December: the Q reads oddly after the year)
function quarterLabel (year, number) {
  return QUARTERS[number - 1].name + ' (Q' + number + ') ' + year
}

// The deadline is the month after the quarter ends, so Q4's is next year
function deadline (year, number) {
  return QUARTERS[number - 1].deadline + ' ' + (number === '4' ? String(Number(year) + 1) : year)
}

function returnsFor (year) {
  return (RETURNS[year] || []).map((status, i) => {
    const number = String(i + 1)
    return {
      year,
      number,
      label: quarterLabel(year, number),
      deadline: deadline(year, number),
      status,
      statusClasses: STATUSES[status]
    }
  })
}

module.exports = { QUARTERS, STATUSES, YEARS, LATEST_YEAR, scheme, obligationFor, quarterLabel, returnsFor }
