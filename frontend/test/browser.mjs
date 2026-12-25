import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { randomUUID } from 'node:crypto'
mkdirSync('test-output', { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
})
let pages = []
const code = randomUUID().slice(0, 5),
  password = randomUUID(),
  room = 'project-' + code
async function signup(name, mobile) {
  const page = await browser.newPage({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1360, height: 830 },
  })
  pages.push(page)
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => console.log('page error', e.name))
  page.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), new URL(r.url()).pathname)
  })
  await page.goto(process.env.UI_URL || 'http://localhost:5173/')
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor()
  if (!mobile) await page.screenshot({ path: 'test-output/login.png' })
  await page.getByText('Create account').click()
  await page.getByLabel('Username').fill(name + '_' + code)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: /Create account/ }).click()
  await page.getByText('Add a room').click()
  if (mobile) await page.getByText('Join', { exact: true }).click()
  await page.getByLabel('Room name').fill(room)
  await page.getByText(mobile ? 'Join room' : 'Create room').click()
  await page.getByText('Connected', { exact: true }).waitFor()
  console.log(name, 'connected')
  return page
}
async function send(p, txt) {
  await p.getByRole('textbox', { name: 'Message' }).fill(txt)
  await p.getByRole('button', { name: 'Send message' }).click()
}
try {
  const a = await signup('rohit', false),
    b = await signup('asha', true)
  const first = 'The room is ready. Can you see this on mobile?',
    second = 'Yes! The messages are coming through.'
  await Promise.all([send(a, first), send(b, second)])
  for (const p of pages)
    for (const txt of [first, second])
      await p.getByText(txt, { exact: true }).waitFor()
  await send(
    a,
    'Great. Iâ€™ll check the message history after signing back in.',
  )
  await b.getByText(/Great\. I/).waitFor()
  for (const [i, p] of pages.entries()) {
    await p.screenshot({
      path: 'test-output/' + (i ? 'mobile' : 'desktop') + '.png',
    })
    await p.getByText('Sign out').click()
    await p.getByLabel('Username').fill((i ? 'asha' : 'rohit') + '_' + code)
    await p.getByLabel('Password').fill(password)
    await p.getByRole('button', { name: /Sign in/ }).click()
    await p.getByText(first, { exact: true }).waitFor()
    if ((await p.locator('article').count()) !== 3) throw Error('history')
  }
  console.log(
    'PASS concurrent chat, both viewports, sign out, login and persisted history',
  )
} catch (e) {
  console.log(e.message.split('\n').slice(0, 3))
  for (const p of pages)
    console.log((await p.locator('body').innerText()).slice(-230))
  process.exitCode = 1
} finally {
  await browser.close()
}
