//
// Compliance scheme (external) view: report members' battery data (EB-453).
// Started 4 December 2026. Pages are in app/views/scheme/, the words in
// app/content/scheme/, the dummy data in app/data/scheme.js.
// Everything works without JavaScript: the year filter is a plain form (GET).
//

const data = require('../data/scheme')

// Only keep a value we offer: anything else falls back to the default
function pick (value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback
}

// "Not built yet" page for schemes, coming back to this address
function notBuilt (back) {
  return '/scheme/not-built?back=' + encodeURIComponent(back)
}

// The sub navigation on every scheme page (Marie, 4 December). Members isn't
// built yet: its page keeps the sub navigation and says so under the heading.
function subNavigation (current) {
  return [
    { key: 'scheme-details', href: '/scheme/scheme-details' },
    { key: 'submissions', href: '/scheme/submissions' },
    { key: 'members', href: '/scheme/members' },
    { key: 'indicative-obligation', href: '/scheme/indicative-obligation' }
  ].map(item => ({ ...item, active: item.key === current }))
}

module.exports = function (router) {
  router.get('/scheme', (req, res) => {
    res.redirect('/scheme/scheme-details')
  })

  router.get('/scheme/scheme-details', (req, res) => {
    res.render('scheme/scheme-details', {
      scheme: data.scheme,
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

  router.get('/scheme/members', (req, res) => {
    res.render('scheme/members', { scheme: data.scheme, subNav: subNavigation('members') })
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
      backLink: '/scheme/submissions?year=' + year,
      apiHref: notBuilt(req.originalUrl)
    })
  })

  // Checking the file (errors and warnings) is the next page to build
  router.post('/scheme/upload', (req, res) => {
    res.redirect(notBuilt('/scheme/upload?year=' + (req.query.year || '') + '&quarter=' + (req.query.quarter || '')))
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
