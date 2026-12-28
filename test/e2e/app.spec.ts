import { expect, type Locator, type Page, test } from '@playwright/test'
import pg from 'pg'

const PHONE = { width: 390, height: 844 }
const heading = (page: Page) => page.getByRole('heading', { level: 1 })
const searchBox = (page: Page) => page.getByRole('textbox', { name: 'Company name or number' })
const rows = (page: Page) => page.getByRole('main').getByRole('link', { name: /Company number/ })

/** Lets a test make the database slow or closed for a moment. */
async function withOwner(use: (owner: pg.Client) => Promise<void>) {
  const owner = new pg.Client(process.env.OWNER_URL)
  await owner.connect()
  try { await use(owner) } finally { await owner.end() }
}

/** Runs in the browser: text that is off the screen, cut off by its box or printed over other text. */
function badText() {
  const problems = document.documentElement.scrollWidth > innerWidth ? ['the page scrolls sideways'] : []
  const seen: { node: Node; text: string; box: DOMRect }[] = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    const text = node.textContent!.trim()
    const range = document.createRange()
    range.selectNodeContents(node)
    let boxes = text ? [...range.getClientRects()] : []
    for (let e = node.parentElement; e; e = e.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(e)
      const outer = e.getBoundingClientRect()
      if (outer.width === 1 || overflowX === 'auto') boxes = [] // only for screen readers, or a list that scrolls by itself
      if (overflowX === 'hidden' && boxes.some((b) => b.right > outer.right + 1)) problems.push(`cut off at the side: ${text}`)
      if (overflowY === 'hidden' && boxes.some((b) => b.bottom > outer.bottom + 4)) problems.push(`cut off below: ${text}`)
    }
    if (boxes.some((b) => b.left < 0 || b.right > innerWidth + 1)) problems.push(`off the screen: ${text}`)
    seen.push(...boxes.map((box) => ({ node, text, box })))
  }
  seen.forEach((a, i) => seen.slice(i + 1).forEach((b) => {
    const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left)
    const down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)
    if (a.node !== b.node && across > 2 && down > 6) problems.push(`"${a.text}" is printed over "${b.text}"`)
  }))
  return problems
}

for (const width of [320, 360, 375, 390, 768, 1024, 1440]) {
  test(`nothing is cut off and nothing scrolls sideways at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const address of [
      '/',
      '/?q=kaveriya', // groups, every status, a previous name
      '/?q=orchidale electricals', // the longest name
      '/?q=harbourly electricals', // long previous names
      '/?q=kaveriya&state=Delhi&status=Under Liquidation',
      '/?q=U16488TG1997PTC100686', // two numbers to compare
      `/?q=${'x'.repeat(200)}`, // one word that cannot wrap by itself
      '/company/U16488TG1997PTC100685',
      '/company/U24342WB1990PLC180556', // Under Liquidation
    ]) {
      await page.goto(address)
      await expect(heading(page)).toBeVisible()
      expect.soft(await page.evaluate(badText), address).toEqual([])
    }
  })
}

test('keyboard only: search, open a company, go back to the results', async ({ page }) => {
  const tabTo = async (target: Locator) => {
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab')
      if (await target.evaluate((e) => e === document.activeElement)) return
    }
    throw new Error(`30 presses of Tab did not reach ${target}`)
  }
  await page.goto('/')
  await tabTo(searchBox(page))
  await page.keyboard.type('manthan logistics 2012')
  await page.keyboard.press('Enter')
  await expect(heading(page)).toContainText('7 companies')
  await expect(rows(page).first()).toContainText('U36240MH2012PTC125756')

  await tabTo(rows(page).first())
  await page.keyboard.press('Enter')
  await expect(heading(page)).toHaveText('Manthan Logistics Private Limited')

  await tabTo(page.getByRole('link', { name: 'Back to results for “manthan logistics 2012”' }))
  await page.keyboard.press('Enter')
  await expect(heading(page)).toContainText('7 companies')
  await expect(searchBox(page)).toHaveValue('manthan logistics 2012')
})

test('a search that is too long says so and keeps the text', async ({ page }) => {
  for (const long of ['manthan '.repeat(21).trim(), 'x'.repeat(201)]) { // 21 words, then 201 characters
    await page.goto('/')
    await searchBox(page).fill(long)
    await searchBox(page).press('Enter')
    await expect(page.getByRole('main')).toContainText('Use a shorter search')
    await expect(page.getByRole('main')).toContainText(/up to 20 words and 200 characters/i)
    await expect(searchBox(page)).toHaveValue(long)
  }
})

test('filters on a laptop: a choice without results is disabled, a chosen one can always be cleared', async ({ page }) => {
  await page.goto('/?q=kaveriya')
  await page.getByLabel('State').selectOption({ label: 'Kerala (1)' })
  await expect(heading(page)).toContainText('1 of 28 companies')
  await expect(rows(page)).toHaveCount(1)
  await expect(page.getByLabel('Status').getByRole('option', { name: 'Active (0)' })).toBeDisabled()
  await page.getByRole('link', { name: 'Remove filter: Kerala' }).click()
  await expect(rows(page)).toHaveCount(28)

  await page.goto('/?q=jaldhara trading&state=Kerala') // its only match is in West Bengal
  await expect(heading(page)).toHaveText('1 matching company is hidden by your filters')
  await expect(page.getByLabel('State').getByRole('option', { name: 'Kerala (0)' })).toBeEnabled()
  await page.getByRole('link', { name: 'Clear filters' }).click()
  await expect(rows(page)).toHaveCount(1)
})

test('filters on a phone: the sheet shows exactly as many companies as its button promises', async ({ page }) => {
  await page.setViewportSize(PHONE)
  await page.goto('/?q=kaveriya')
  await page.getByRole('button', { name: 'Filters' }).click()
  const sheet = page.getByRole('dialog', { name: 'Filters' })
  await sheet.getByRole('radio', { name: 'Uttar Pradesh' }).check()
  await expect(sheet.getByRole('radio', { name: 'Strike Off 0' })).toBeDisabled()
  await sheet.getByRole('radio', { name: 'Active' }).check()
  await sheet.getByRole('button', { name: 'Show 4 companies' }).click()
  await expect(sheet).toBeHidden()
  await expect(heading(page)).toContainText('4 of 28 companies')
  await expect(rows(page)).toHaveCount(4)

  await page.getByRole('button', { name: 'Filters (2)' }).click()
  await sheet.getByRole('button', { name: 'Clear' }).click()
  await sheet.getByRole('button', { name: 'Show 28 companies' }).click()
  await expect(rows(page)).toHaveCount(28)
})

test('a typed state or year that does not fit is explained, for one company and for several', async ({ page }) => {
  await page.goto('/?q=jaldhara trading 2012 kerala')
  await expect(page.getByText('This company is not in Kerala.')).toBeVisible()
  await expect(page.getByText('This company was not incorporated in 2012.')).toBeVisible()
  await page.goto('/?q=manthan logistics 1950')
  await expect(page.getByText('None of them was incorporated in 1950.')).toBeVisible()
})

test('a match on a previous name says so, after the companies that have the name today', async ({ page }) => {
  await page.goto('/?q=harbourly electricals')
  await expect(page.getByText('4 current-name matches · 3 previous-name matches')).toBeVisible()
  await expect(rows(page)).toHaveCount(7)
  await expect(rows(page).nth(3)).not.toContainText('previous name')
  await expect(rows(page).nth(5)).toContainText('Manthan Logistics Private Limited')
  await expect(rows(page).nth(5)).toContainText('Your search matches its previous name')
  await expect(rows(page).nth(5)).toContainText('Harbourly Electricals Private Limited')
})

test('company numbers: exact, close and unknown', async ({ page }) => {
  await page.goto('/?q=U16488TG1997PTC100685')
  await expect(page.getByRole('heading', { name: 'Exact company number match' })).toBeVisible()
  await expect(rows(page)).toHaveCount(1)

  await page.goto('/?q=U16488TG1997PTC100686')
  await expect(heading(page)).toHaveText('No exact match found for this company number')
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page)).toContainText('U16488TG1997PTC100685')

  await page.goto('/?q=CIN: U16488TG1997PTC100686') // the label is not part of the number
  await expect(page.getByRole('main').getByRole('img', { name: 'U16488TG1997PTC100686', exact: true })).toBeVisible()

  await page.goto('/?q=U99999ZZ2099PTC999999')
  await expect(heading(page)).toHaveText('No match found for this company number')
  await expect(rows(page)).toHaveCount(0)
})

test('only ending words, such as "pvt ltd", ask for a word from the name', async ({ page }) => {
  await page.goto('/?q=pvt ltd')
  await expect(heading(page)).toHaveText("Add a word from the company's name")
  await page.goto('/?q=asdfgh')
  await expect(heading(page)).toHaveText('No company found for “asdfgh”')
})

test('copying a company number is confirmed, and nothing on the page moves', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.setViewportSize(PHONE)
  await page.goto('/company/U16488TG1997PTC100685')
  const below = page.getByRole('heading', { name: 'Previous name' })
  const before = await below.boundingBox()
  await page.getByRole('button', { name: 'Copy company number' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Company number copied' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('U16488TG1997PTC100685')
  expect(await below.boundingBox()).toEqual(before)
})

test('a slow search shows that it is running, and keeps the old results until the new ones arrive', async ({ page }) => {
  await withOwner(async (owner) => {
    const hold = () => owner.query('begin; lock table company in access exclusive mode') // searches wait until "rollback"
    await hold()
    await page.goto('/?q=manthan logistics', { waitUntil: 'commit' })
    await expect(page.getByRole('main').getByText('Searching…')).toBeVisible()
    await owner.query('rollback')
    await expect(rows(page)).toHaveCount(7)

    await hold()
    await searchBox(page).fill('kaveriya')
    await searchBox(page).press('Enter')
    await expect(page.getByRole('button', { name: 'Searching…' })).toBeVisible()
    await expect(rows(page)).toHaveCount(7)
    await owner.query('rollback')
    await expect(rows(page)).toHaveCount(28)
  })
})

test('text typed while a slow search is loading is kept', async ({ page }) => {
  // From the start page its search box is replaced by the one in the header, so the focus must move along too.
  for (const [from, typed, firstResults] of [['/', 'kaveriya', 28], ['/?q=kaveriya', 'manthan', 33]] as const) {
    await page.goto(from)
    await withOwner(async (owner) => {
      await owner.query('begin; lock table company in access exclusive mode')
      await searchBox(page).fill(typed)
      await page.keyboard.press('Enter')
      await expect(page.getByText('Searching…').first()).toBeAttached()
      await page.keyboard.type(' steels')
      await owner.query('rollback')
    })
    await expect(rows(page)).toHaveCount(firstResults)
    await expect(searchBox(page)).toHaveValue(`${typed} steels`)
    await expect(searchBox(page)).toBeFocused()
  }
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/q=manthan\+steels/)
  await page.goBack()
  await expect(searchBox(page)).toHaveValue('manthan')
})

test('"Try again" works on the first click, also when the address has a space instead of "+"', async ({ page }) => {
  await withOwner(async (owner) => {
    await owner.query('revoke select on company from app_reader') // every search fails at once
    try {
      await page.goto('/?q=manthan%20logistics')
      await expect(heading(page)).toHaveText('The search did not work')
    } finally { await owner.query('grant select on company to app_reader') }
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(rows(page)).toHaveCount(7)
  })
})

test('without a database both pages say what happened, and the search text stays', async ({ page }) => {
  await page.goto(`${process.env.APP_WITHOUT_DATABASE}/?q=manthan logistics 2012`)
  await expect(heading(page)).toHaveText('The search did not work')
  await expect(searchBox(page)).toHaveValue('manthan logistics 2012')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()

  await page.goto(`${process.env.APP_WITHOUT_DATABASE}/company/U16488TG1997PTC100685`)
  await expect(heading(page)).toHaveText('This page did not load')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('no other site may show ours inside a frame', async ({ request }) => {
  const headers = (await request.get('/')).headers()
  expect(headers['content-security-policy']).toBe("frame-ancestors 'none'")
  expect(headers['x-powered-by']).toBeUndefined()
})
