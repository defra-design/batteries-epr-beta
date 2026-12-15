//
// EB-327 (30 November 2026): choose a year and a compliance scheme, then see
// its indicative obligation (version 3, Jen's content).
//
//   GET  /regulator/indicative-obligation/choose        > regulator/indicative-obligation/choose.html
//   POST /regulator/indicative-obligation/choose        no year or scheme: the same page, with errors
//                                                       otherwise: the indicative obligation page
//   GET  /regulator/indicative-obligation/jens-content  > regulator/indicative-obligation/jens-content.html
//   GET  /regulator/indicative-obligation/obligation    > regulator/indicative-obligation/obligation.html
//
// 15 December 2026 (still version 3): the button now goes to the obligation page,
// lined up with the live service (3 decimal places, how many quarters were
// reported). The earlier page with Jen's content stays at its own address.
//
// The answers are kept in the kit's own data (req.session.data), so Back
// comes back to them, and Clear data, in the footer, clears them.
//
// The indicative obligation page shows the scheme and year you chose at the
// top: the scheme in the caption, the year in the heading (Marie, 30 November).
// Prototype only: everything else (the figures, and the year in the
// sentence under the figure) stays as Jen's dummy content.
//

const pom = require('../data/pom-submissions')
const { content } = require('../lib/content')

// Dummy data: 3 years, newest first (Marie, 30 November: 3 to begin with,
// how many is still to confirm). None is selected to start with
const YEARS = ['2026', '2025', '2024']

const CHOOSE = '/regulator/indicative-obligation/choose'
const OBLIGATION = '/regulator/indicative-obligation/jens-content'
const OBLIGATION_V4 = '/regulator/indicative-obligation/obligation'

// The dummy figures on this page are for 2025, like the live service. When a
// regulator chooses another year, every year in the words moves along by the
// same amount (2026 chosen: 2023 becomes 2024, 2025 becomes 2026), so the
// heading, the sentence and the table all match the year chosen. The figures
// stay the same
const V4_YEAR = 2025
function wordsForYear (words, year) {
  const shift = Number(year) - V4_YEAR
  if (!shift) return words
  const moved = {}
  for (const [name, text] of Object.entries(words)) {
    moved[name] = typeof text === 'string'
      ? text.replace(/\b(20\d\d)\b/g, y => String(Number(y) + shift))
      : text
  }
  return moved
}

function answersFrom (req) {
  req.session.data = req.session.data || {}
  return req.session.data.indicativeObligation || {}
}

// The radios, with your answers selected
function radios (answers) {
  return {
    yearItems: YEARS.map(year => ({ value: year, text: year, checked: answers.year === year })),
    schemeItems: pom.SCHEMES.map(s => ({ value: s.slug, text: s.name, checked: answers.scheme === s.slug }))
  }
}

module.exports = function (router) {
  router.get(CHOOSE, (req, res) => {
    res.render('regulator/indicative-obligation/choose', {
      ...radios(answersFrom(req)), err: {}, errorList: []
    })
  })

  router.post(CHOOSE, (req, res) => {
    const year = YEARS.includes(req.body.year) ? req.body.year : ''
    const scheme = pom.SCHEMES.some(s => s.slug === req.body.scheme) ? req.body.scheme : ''
    req.session.data.indicativeObligation = { year, scheme }

    // An error for each question not answered, in the order they're on the page
    if (!year || !scheme) {
      const words = content('regulator/indicative-obligation-choose')
      const errorList = []
      if (!year) errorList.push({ text: words.errorYear, href: '#year' })
      if (!scheme) errorList.push({ text: words.errorScheme, href: '#scheme' })
      return res.render('regulator/indicative-obligation/choose', {
        ...radios({ year, scheme }),
        err: { year: !year, scheme: !scheme },
        errorList
      })
    }
    res.redirect(OBLIGATION_V4)
  })

  // The scheme you chose goes in the caption, and the year you chose
  // replaces the year at the start of Jen's heading ("2026 indicative
  // obligation"), so her words file doesn't change. Visited straight from the
  // Regulators page, nothing is chosen, so it shows Jen's dummy name and year,
  // as before
  router.get(OBLIGATION, (req, res) => {
    const answers = answersFrom(req)
    const scheme = pom.SCHEMES.find(s => s.slug === answers.scheme)
    const words = content('regulator/indicative-obligation-v3')
    res.render('regulator/indicative-obligation/jens-content', {
      chosenScheme: scheme ? scheme.name : null,
      chosenHeading: scheme ? words.heading.replace(/^\d{4}/, answers.year) : null,
      backHref: CHOOSE
    })
  })

  // Lined up with the live service (15 December 2026). Visited straight from the
  // Regulators page, nothing is chosen, so it shows the dummy scheme and 2025
  router.get(OBLIGATION_V4, (req, res) => {
    const answers = answersFrom(req)
    const scheme = pom.SCHEMES.find(s => s.slug === answers.scheme)
    const words = content('regulator/indicative-obligation-v4')
    res.render('regulator/indicative-obligation/obligation', {
      chosenScheme: scheme ? scheme.name : null,
      shiftedWords: scheme ? wordsForYear(words, answers.year) : null,
      backHref: CHOOSE
    })
  })
}
