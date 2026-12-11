//
// Compliance scheme (external) view: dummy results of checking an uploaded
// file (7 December 2026, EB-453). The first upload has errors; uploading
// again (after "fixing" the file) has no errors, only figures to check.
//
// Errors: must be fixed in the file and uploaded again (Mak and Jen, 3 December).
// Figures to check (warnings): the same checks the regulator sees as flags:
// variance, estimate, whole tonnes, nil return. Each compares this quarter
// with last quarter and the same quarter last year (regulator research).
//

const ERRORS = [
  { member: 'Halton Power Ltd', row: 14, problem: 'BPRN-2021-0442 is not a registered battery producer number. Check the number in your file is correct.' },
  { member: 'Northgate Tools Ltd', row: 61, problem: "Companies House number 0912344 does not match this member's registration. Check the number in your file is correct." }
]

// thisQuarter, lastQuarter and lastYear are tonnes
const WARNINGS = [
  { id: '1', member: 'Brightline Retail Ltd', bprn: 'BPRN142001', chemistry: 'Lithium-ion', type: 'variance', thisQuarter: 12.45, lastQuarter: 4.1, lastYear: 3.98 },
  { id: '2', member: 'Carrow & Sons Ltd', bprn: 'BPRN139415', chemistry: 'Alkaline', type: 'nil', thisQuarter: 0, lastQuarter: 2.31, lastYear: 2.1 },
  { id: '3', member: 'Denholm Lighting Ltd', bprn: 'BPRN140772', chemistry: 'Nickel-cadmium', type: 'wholeTonnes', thisQuarter: 1, lastQuarter: 0.642, lastYear: 0.618 },
  { id: '4', member: 'Northpower Batteries Ltd', bprn: 'BPRN142037', chemistry: 'Other', type: 'variance', thisQuarter: 17, lastQuarter: 1.7, lastYear: 1.65 },
  { id: '5', member: 'Northpower Batteries Ltd', bprn: 'BPRN142037', chemistry: 'Lead-acid', type: 'estimate', thisQuarter: 0.32, lastQuarter: 0.31, lastYear: 0.3 }
]

// Version 2 (Marie, 7 December): more warnings for some members (Northpower
// has 4, Brightline 2), to show why they're grouped in a summary card per
// member. Version 1 keeps WARNINGS above
const WARNINGS_V2 = [
  { id: '1', member: 'Brightline Retail Ltd', bprn: 'BPRN142001', chemistry: 'Lithium-ion', type: 'variance', thisQuarter: 12.45, lastQuarter: 4.1, lastYear: 3.98 },
  { id: '2', member: 'Brightline Retail Ltd', bprn: 'BPRN142001', chemistry: 'Alkaline', type: 'estimate', thisQuarter: 3.2, lastQuarter: 3.05, lastYear: 2.96 },
  { id: '3', member: 'Carrow & Sons Ltd', bprn: 'BPRN139415', chemistry: 'Alkaline', type: 'nil', thisQuarter: 0, lastQuarter: 2.31, lastYear: 2.1 },
  { id: '4', member: 'Denholm Lighting Ltd', bprn: 'BPRN140772', chemistry: 'Nickel-cadmium', type: 'wholeTonnes', thisQuarter: 1, lastQuarter: 0.642, lastYear: 0.618 },
  { id: '5', member: 'Northpower Batteries Ltd', bprn: 'BPRN142037', chemistry: 'Other', type: 'variance', thisQuarter: 17, lastQuarter: 1.7, lastYear: 1.65 },
  { id: '6', member: 'Northpower Batteries Ltd', bprn: 'BPRN142037', chemistry: 'Lead-acid', type: 'estimate', thisQuarter: 0.32, lastQuarter: 0.31, lastYear: 0.3 },
  { id: '7', member: 'Northpower Batteries Ltd', bprn: 'BPRN142037', chemistry: 'Lithium-ion', type: 'nil', thisQuarter: 0, lastQuarter: 5.84, lastYear: 5.6 },
  { id: '8', member: 'Northpower Batteries Ltd', bprn: 'BPRN142037', chemistry: 'Nickel-metal hydride', type: 'wholeTonnes', thisQuarter: 2, lastQuarter: 1.873, lastYear: 1.91 }
]

function tonnes (n) {
  return n.toLocaleString('en-GB', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
}

// "up 8.350 tonnes (204%)", "down 2.310 tonnes (100%)", "no change"
function change (now, before) {
  const diff = Math.round((now - before) * 1000) / 1000
  if (diff === 0) return { direction: 'same', tonnes: tonnes(0), percent: '0' }
  const percent = before === 0 ? null : String(Math.round(Math.abs(diff / before) * 100))
  return { direction: diff > 0 ? 'up' : 'down', tonnes: tonnes(Math.abs(diff)), percent }
}

// warnings('v2') for version 2's set
function warnings (version) {
  return (version === 'v2' ? WARNINGS_V2 : WARNINGS).map((w, i) => ({
    ...w,
    number: i + 1,
    thisQuarterText: tonnes(w.thisQuarter),
    lastQuarterText: tonnes(w.lastQuarter),
    lastYearText: tonnes(w.lastYear),
    vsLastQuarter: change(w.thisQuarter, w.lastQuarter),
    vsLastYear: change(w.thisQuarter, w.lastYear)
  }))
}

// One summary card per member, in the order they first appear
function byMember (list) {
  const members = []
  list.forEach(w => {
    let m = members.find(x => x.member === w.member)
    if (!m) {
      m = { member: w.member, bprn: w.bprn, warnings: [] }
      members.push(m)
    }
    m.warnings.push(w)
  })
  return members
}

// The file's totals, for Check and submit (dummy, from Rich's K5)
const TOTALS = { members: '127', placedOnMarket: '312.450' }

module.exports = { ERRORS, TOTALS, warnings, byMember }
