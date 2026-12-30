import { expect, test, type Locator } from '@playwright/test'
import { mockHealth } from './health'

test.beforeEach(async ({ page }) => {
  await mockHealth(page)
})

test('keeps primary navigation visible on a phone and opens downloads from a subpage', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/docs/api')

  const nav = page.getByRole('navigation', { name: 'Primary navigation' })
  const products = nav.getByRole('group', { name: 'Products' })
  await expect(products.getByRole('link')).toHaveText(['PSF Guard', 'PSF Studio', 'Seiza'])
  await expect(products.getByRole('link', { name: 'PSF Guard' })).toHaveAttribute('href', 'https://psf-guard.com/')
  await expect(products.getByRole('link', { name: 'PSF Studio' })).toHaveAttribute('href', 'https://psf.studio/')
  await expect(products.locator('[aria-current]')).toHaveText('Seiza')
  await expect(nav.getByRole('link', { name: 'About', exact: true })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'AI models', exact: true })).toHaveAttribute('href', '/models')
  await expect(nav.getByRole('link', { name: 'Data sources', exact: true })).toHaveAttribute('href', '/data-sources')
  await expect(nav.getByRole('link', { name: 'API', exact: true })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Plate-solve an image', exact: true })).toBeVisible()
  expect(await nav.getByRole('link').evaluateAll((links) => links.every((link) => {
    const { left, right } = link.getBoundingClientRect()
    return left >= 0 && right <= document.documentElement.clientWidth
  }))).toBe(true)

  await nav.getByRole('link', { name: 'Downloads', exact: true }).click()
  await expect(page).toHaveURL('/#downloads')
  await expect(page.getByRole('heading', { name: 'What to choose' })).toBeInViewport()
})

test('advertises desktop downloads, PSF Guard, Python, N.I.N.A., and Siril on the home page', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'What to choose' })).toBeVisible()
  await page.getByRole('link', { name: 'What to choose', exact: true }).click()
  await expect(page).toHaveURL('/#what-to-choose')
  await expect(page.getByRole('heading', { name: 'What to choose' })).toBeInViewport()
  await expect(page.getByRole('link', { name: 'Download for Mac' })).toHaveAttribute('href', 'https://github.com/theatrus/seiza-mac/releases/latest')
  await expect(page.getByRole('link', { name: 'Download for Windows' })).toHaveAttribute('href', 'https://github.com/theatrus/seiza-win/releases/latest')
  const downloads = page.locator('#downloads')
  const desktop = downloads.getByRole('article', { name: 'Browse frames in Seiza Desktop' })
  const studio = downloads.getByRole('article', { name: 'Edit a stack in PSF Studio' })
  const guard = downloads.getByRole('article', { name: 'Plan and grade in PSF Guard' })
  const photoshop = downloads.getByRole('article', { name: 'Open FITS and XISF in Photoshop' })
  await expect(studio.getByRole('link', { name: 'Get PSF Studio' })).toHaveAttribute('href', 'https://psf.studio/#download')
  await expect(studio.getByRole('link', { name: 'Watch a live stretch' })).toHaveAttribute('href', 'https://psf.studio/#live-stretch')
  await expect(guard.getByRole('link', { name: 'Get PSF Guard' })).toHaveAttribute('href', 'https://psf-guard.com/#install')
  await expect(photoshop.getByRole('link', { name: 'Download Photoshop plugins' })).toHaveAttribute('href', 'https://github.com/theatrus/xisf-photoshop/releases/latest')
  await desktop.getByRole('link', { name: 'parallax tool in Seiza Desktop' }).click()
  await expect(page.getByRole('heading', { name: 'Fly into your image.' })).toBeInViewport()
  await expect(page.getByRole('heading', { name: 'Use Seiza in the tools you already have.' })).toBeVisible()
  await expect(page.getByText('pip install seiza', { exact: true })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: 'PSF Guard', exact: true })).toHaveAttribute('href', 'https://github.com/theatrus/psf-guard')
  await expect(page.getByRole('link', { name: 'Python bindings' })).toHaveAttribute('href', 'https://github.com/theatrus/seiza/tree/main/seiza-py')
  await expect(page.getByRole('link', { name: 'Explore every integration' })).toHaveAttribute('href', '/docs/api#integrations')
})

test('opens the parallax guide from a link on the Studio site', async ({ page }) => {
  await page.route('**/media/parallax-tour.mp4', route => route.fulfill({ status: 404, body: '' }))
  await page.goto('/#parallax-video')
  await expect(page.getByRole('heading', { name: 'Fly into your image.' })).toBeInViewport()
})

test('plays the parallax tour behind the hero, with Solve and Download on top', async ({ page }) => {
  await page.route('**/media/parallax-tour.mp4', (route) => route.fulfill({ contentType: 'video/mp4', body: '' }))
  await page.goto('/')

  const hero = page.locator('.hero')
  await expect(hero.getByRole('link', { name: 'Plate-solve an image' })).toHaveAttribute('href', '/solve')
  await expect(hero.getByText('measure its sky position, scale and rotation', { exact: false })).toBeVisible()
  await expect(hero.getByText('fly through a finished image in a parallax video', { exact: false })).toBeVisible()
  await expect(hero.getByRole('link', { name: 'Download Seiza Desktop' })).toHaveAttribute('href', '#desktop-downloads')
  const tour = hero.locator('video.hero-backdrop')
  await expect(tour).toHaveAttribute('src', '/media/parallax-tour.mp4')
  await expect(tour).toHaveAttribute('poster', '/media/parallax-tour.jpg')
  await expect(tour).toHaveJSProperty('loop', true)
  await expect(tour).toHaveJSProperty('muted', true)
  await expect(tour).toHaveJSProperty('playsInline', true)
  await expect(hero.getByRole('button', { name: /the tour$/ })).toBeEnabled()
  await expect(hero.locator('.hero-mark')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Fly into your image.' })).toBeVisible()
  const parallax = page.locator('#parallax-video')
  await expect(parallax.getByText('More options → Parallax video…', { exact: true })).toBeVisible()
  await expect(parallax.getByRole('link', { name: 'Seiza Desktop for Windows' })).toHaveAttribute('href', 'https://github.com/theatrus/seiza-win/releases/latest')
  await expect(page.getByRole('link', { name: 'Command-line guide' })).toHaveAttribute('href', 'https://github.com/theatrus/seiza/tree/main/seiza-cli#parallax-fly-through-videos')
})

test('keeps the plain hero and the parallax text when the server has no tour', async ({ page }) => {
  await page.route('**/media/parallax-tour.mp4', (route) => route.fulfill({ status: 404, body: '' }))
  await page.goto('/')

  await expect(page.locator('.hero-mark')).toBeVisible()
  await expect(page.locator('video')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Download Seiza Desktop' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Fly into your image.' })).toBeVisible()
})

test('advertises optional satellite lookup with separate pixel evidence', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Catalog the field—and predict satellite crossings.' })).toBeVisible()
  await expect(page.getByText('Satellite lookup is optional and off by default', { exact: false })).toBeVisible()
  await expect(page.getByText('checks predicted corridors for matching trail pixels', { exact: false })).toBeVisible()
  await expect(page.getByText('does not prove the candidate satellite identity', { exact: false })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Read the annotation contract' })).toHaveAttribute('href', '/docs/api#responses')
})

test('links the data-source acknowledgments from the home hero and about section', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('link', { name: 'See our data sources' })).toHaveAttribute('href', '/data-sources')
  await expect(page.getByRole('link', { name: 'Data sources & acknowledgments' })).toHaveAttribute('href', '/data-sources')
})

test('compares the Tulip Nebula on the home page', async ({ page }) => {
  await page.goto('/#ai-models')
  const feature = page.getByRole('region', { name: 'Sharpen the Tulip Nebula.' })
  const slider = feature.getByRole('slider')
  await slider.scrollIntoViewIfNeeded()
  for (const layer of ['original', 'sharpened']) {
    await expect(feature.getByRole('img', { name: `Tulip Nebula, ${layer}` })).toHaveJSProperty('naturalWidth', 1800)
  }
  await slider.press('ArrowRight')
  await expect(slider).toHaveAttribute('aria-valuetext', '49% original, 51% sharpened')
  await expect(feature.getByRole('link', { name: 'Compare all three models' })).toHaveAttribute('href', '/models')
  await expect(feature.getByRole('link', { name: 'Sharpen and Denoise in PixInsight' })).toHaveAttribute('href', '/docs/api#pixinsight')
})

test('links the two PixInsight processes to a copyable update URL on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/models')
  const card = page.getByRole('article', { name: 'PixInsight' })
  await expect(card).toContainText('Apple silicon Macs, Windows x64 and Linux x64')
  await expect(card).not.toContainText('Star Removal')
  await card.getByRole('link', { name: 'PixInsight process guide' }).click()
  await expect(page).toHaveURL('/docs/api#pixinsight')
  await expect(page.getByRole('heading', { name: 'Seiza for PixInsight' })).toBeInViewport()
  await expect(page.getByText('PixInsight 1.9.6', { exact: false })).toContainText('shared ONNX Runtime')
  const repository = page.locator('figure').filter({ hasText: 'PixInsight update repository' })
  await expect(repository.locator('code')).toHaveText('https://downloads.seiza.fyi/pixinsight/')
  const copy = repository.getByRole('button')
  await copy.click()
  await expect(copy).toHaveText(/^(Copied|Selected)$/)
  await expect(page.getByText('Process → Seiza', { exact: true })).toBeVisible()
  const steps = page.getByRole('list', { name: 'PixInsight processes' })
  await expect(steps.locator('strong')).toHaveText(['SeizaSharpen', 'SeizaDenoise'])
})

test('documents the three models and displays their real-image results', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'AI model comparisons' }).click()

  await expect(page).toHaveURL('/models')
  await expect(page.getByRole('heading', { name: 'Denoise, sharpen, and remove stars', level: 1 })).toBeVisible()
  const choice = (region: Locator, group: string, name: string) =>
    region.getByRole('group', { name: group, exact: true }).getByRole('button', { name, exact: true })
  await expect(page.getByRole('combobox')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'See the Seiza trainer’s midtones stretch' })).toBeVisible()
  const denoise = page.getByRole('region', { name: 'Denoise', exact: true })
  await expect(denoise.getByText('noise-v1-d33', { exact: true })).toBeVisible()
  await expect(choice(denoise, 'Framing', 'Emission filaments')).toHaveAttribute('aria-pressed', 'true')
  await expect(denoise.locator('pre')).toContainText('--high-amount 0.75 --low-amount 0.35')
  const comparison = denoise.getByRole('slider', { name: 'Compare original and denoised views of Flaming Star field' })
  const overlay = denoise.locator('.model-comparison-overlay')
  const labels = denoise.locator('.model-image-label')
  await expect(labels).toHaveText(['Denoised', 'Original'])
  await comparison.press('ArrowRight')
  await expect(comparison).toHaveAttribute('aria-valuetext', '49% original, 51% denoised')
  await expect(overlay).toHaveCSS('clip-path', 'inset(0px 49% 0px 0px)')
  await comparison.fill('0')
  await expect(comparison).toHaveAttribute('aria-valuetext', '100% original, 0% denoised')
  await expect(overlay).toHaveCSS('clip-path', 'inset(0px 100% 0px 0px)')
  await expect(labels).toHaveText(['Original'])
  await comparison.fill('100')
  await expect(comparison).toHaveAttribute('aria-valuetext', '0% original, 100% denoised')
  await expect(overlay).toHaveCSS('clip-path', 'inset(0px 0% 0px 0px)')
  await expect(labels).toHaveText(['Denoised'])
  await expect(denoise.getByRole('img', { name: 'Flaming Star field, denoised' })).toHaveJSProperty('naturalWidth', 1200)
  await choice(denoise, 'Framing', 'Wide field').click()
  await expect(choice(denoise, 'Framing', 'Wide field')).toHaveAttribute('aria-pressed', 'true')
  await choice(denoise, 'Framing', 'Background grain').click()
  await expect(denoise.getByRole('img', { name: 'Flaming Star field, original' })).toHaveCSS('transform', 'matrix(2, 0, 0, 2, 0, 0)')
  await expect(denoise.getByRole('img', { name: 'Flaming Star field, denoised' })).toHaveCSS('transform', 'matrix(2, 0, 0, 2, 0, 0)')
  await choice(denoise, 'Example', 'Western Veil').click()
  await expect(choice(denoise, 'Framing', 'Bright filament')).toHaveAttribute('aria-pressed', 'true')
  await expect(denoise.getByRole('slider')).toHaveAttribute('aria-valuetext', '50% original, 50% denoised')
  await expect(denoise.getByRole('img', { name: 'Western Veil, original' })).toHaveJSProperty('naturalWidth', 1200)
  await expect(denoise.getByRole('img', { name: 'Western Veil, denoised' })).toHaveJSProperty('naturalWidth', 1200)
  await choice(denoise, 'Display', 'Original').click()
  await expect(denoise.getByRole('img')).toHaveAttribute('alt', 'Western Veil, original')
  await choice(denoise, 'Display', 'Denoised').click()
  await expect(denoise.getByRole('img')).toHaveAttribute('alt', 'Western Veil, denoised')

  const sharpen = page.getByRole('region', { name: 'Sharpen', exact: true })
  await expect(sharpen.getByText('sharpen-v1-s102', { exact: true })).toBeVisible()
  await expect(sharpen.locator('pre')).toContainText('seiza model install sharpen-v1-s102')
  const sharpened = sharpen.getByRole('img', { name: 'Pleiades, sharpened' })
  await expect(choice(sharpen, 'Framing', 'Reflection nebulosity')).toHaveAttribute('aria-pressed', 'true')
  await sharpened.scrollIntoViewIfNeeded()
  await expect(sharpened).toHaveJSProperty('naturalWidth', 1440)
  await expect(sharpen.locator('pre')).toContainText('--stars 0.50 --rest 0.45')
  await choice(sharpen, 'Framing', 'Fainter stars').click()
  await expect(sharpened).toHaveCSS('transform', 'matrix(2, 0, 0, 2, 0, 0)')
  await choice(sharpen, 'Example', 'Elephant’s Trunk').click()
  await expect(choice(sharpen, 'Framing', 'Trunk detail')).toHaveAttribute('aria-pressed', 'true')
  await expect(sharpen.locator('figcaption')).toContainText('C925 Hα stack')
  for (const layer of ['original', 'sharpened']) {
    const image = sharpen.getByRole('img', { name: `Elephant’s Trunk, ${layer}` })
    await expect(image).toHaveAttribute('src', `/model-examples/trainer-mtf/elephant-c925-${layer}.webp`)
    await expect(image).toHaveJSProperty('naturalWidth', 1800)
  }

  const starRemoval = page.getByRole('region', { name: 'Star Removal', exact: true })
  await expect(starRemoval.getByText('starless-v1-x74', { exact: true })).toBeVisible()
  await expect(starRemoval.getByRole('slider')).toHaveAttribute('aria-valuetext', '50% original, 50% starless')
  await choice(starRemoval, 'Framing', 'Outer star field').click()
  for (const name of ['Starless', 'Original', 'Stars']) {
    await choice(starRemoval, 'Display', name).click()
    const image = starRemoval.getByRole('img', { name: `Crescent Nebula, ${name.toLowerCase()}` })
    await image.scrollIntoViewIfNeeded()
    await expect(image).toHaveJSProperty('naturalWidth', 1620)
    await expect(image).toHaveCSS('transform', 'matrix(2, 0, 0, 2, 0, 0)')
  }
  await expect(starRemoval.locator('pre')).toContainText('--data data/stars-deep-dr4-gaia20.bin')
  await expect(starRemoval.locator('pre')).toContainText('--galaxies-kept 1')
  await expect(starRemoval.getByText('--galaxies-output galaxies.fits --galaxies-kept 0', { exact: true })).toBeVisible()
  await expect(starRemoval.getByRole('button', { name: 'Diffraction spikes' })).toHaveCount(0)
  await expect(choice(starRemoval, 'Display', 'Galaxies')).toHaveCount(0)
  await choice(starRemoval, 'Example', 'Soul Nebula').click()
  await expect(choice(starRemoval, 'Framing', 'Wide field')).toHaveAttribute('aria-pressed', 'true')
  await expect(starRemoval.getByRole('img', { name: 'Soul Nebula, stars' })).toBeVisible()
  for (const name of ['Starless', 'Original', 'Stars']) {
    await choice(starRemoval, 'Display', name).click()
    await expect(starRemoval.getByRole('img', { name: `Soul Nebula, ${name.toLowerCase()}` })).toHaveJSProperty('naturalWidth', 1620)
  }
  for (const [section, targets, result] of [
    [denoise, ['Iris Nebula', 'IC 1795'], 'denoised'],
    [sharpen, ['NGC 6820', 'California Nebula', 'Tulip Nebula'], 'sharpened'],
    [starRemoval, ['North America Nebula', 'Bubble Nebula', 'Deer Lick Group'], 'starless'],
  ] as const) {
    await choice(section, 'Display', 'Compare').click()
    for (const target of targets) {
      await choice(section, 'Example', target).click()
      await expect(choice(section, 'Example', target)).toHaveAttribute('aria-pressed', 'true')
      for (const layer of ['original', result]) {
        const image = section.getByRole('img', { name: `${target}, ${layer}` })
        await expect(image).toHaveCSS('transform', section === starRemoval ? 'matrix(1, 0, 0, 1, 0, 0)' : 'matrix(2, 0, 0, 2, 0, 0)')
        await image.scrollIntoViewIfNeeded()
        await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
      }
    }
  }

  await choice(starRemoval, 'Framing', 'Background galaxies').click()
  await choice(starRemoval, 'Display', 'Galaxies').click()
  const galaxies = starRemoval.getByRole('img', { name: 'Deer Lick Group, galaxies' })
  await galaxies.scrollIntoViewIfNeeded()
  await expect(galaxies).toHaveJSProperty('naturalWidth', 1440)
  await expect(galaxies).toHaveCSS('transform', 'matrix(2, 0, 0, 2, 0, 0)')
  await expect(starRemoval.locator('figcaption')).toContainText('NGC 7335, 7336, 7337, and 7340')
  await choice(starRemoval, 'Example', 'Crescent Nebula').click()
  await expect(choice(starRemoval, 'Display', 'Compare')).toHaveAttribute('aria-pressed', 'true')
  await expect(choice(starRemoval, 'Display', 'Galaxies')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Published model manifest' })).toHaveAttribute('href', 'https://downloads.seiza.fyi/models/v1/manifest.json')
  await expect(page.getByRole('link', { name: 'Get PSF Studio', exact: true })).toHaveAttribute('href', 'https://psf.studio/#download')
})

test('publishes desktop release notes and links to the shipped builds', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/')
  const desktop = page.locator('#desktop-downloads')
  await desktop.getByRole('link', { name: 'Desktop release notes' }).click()
  await expect(page).toHaveURL('/releases')
  await expect(page.getByRole('heading', { name: 'Seiza Desktop release notes', level: 1 })).toBeVisible()

  const review = page.getByRole('region', { name: '0.11.2', exact: true })
  await expect(review.getByText('Review frame quality', { exact: true })).toBeVisible()
  await expect(review.getByRole('link', { name: 'Windows 0.11.2' })).toHaveAttribute('href', 'https://github.com/theatrus/seiza-win/releases/tag/v0.11.2')
  await expect(review.getByRole('link', { name: 'macOS 0.11.2' })).toHaveAttribute('href', 'https://github.com/theatrus/seiza-mac/releases/tag/v0.11.2')

  const current = page.getByRole('region', { name: '0.11.1', exact: true })
  await expect(current.getByRole('heading', { name: 'Match panel backgrounds in expanded mosaics' })).toBeVisible()
  await expect(current.getByText('Correct broad edge gradients', { exact: true })).toBeVisible()
  await expect(current.getByRole('link', { name: 'Windows 0.11.1', exact: true })).toHaveAttribute('href', 'https://github.com/theatrus/seiza-win/releases/tag/v0.11.1')
  await expect(current.getByRole('link', { name: 'macOS 0.11.1', exact: true })).toHaveAttribute('href', 'https://github.com/theatrus/seiza-mac/releases/tag/v0.11.1')
  await page.getByRole('navigation', { name: 'Desktop releases' }).getByRole('link', { name: '0.11.0', exact: true }).click()
  await expect(page).toHaveURL('/releases#v0.11.0')
  await expect(page.getByRole('heading', { name: 'Sharpen and split a linear image into layers' })).toBeVisible()
  await page.getByRole('link', { name: 'Desktop features', exact: true }).click()
  await expect(page).toHaveURL('/docs/api#desktop')
  await expect(page.getByRole('heading', { name: 'Seiza Desktop for Windows and macOS' })).toBeVisible()
  await expect(page.getByText('Frame analysis', { exact: true })).toBeVisible()
  await expect(page.getByText('Calibrated stacking and mosaics', { exact: true })).toBeVisible()
})

test('publishes only indexable public pages in the sitemap', async ({ request }) => {
  const response = await request.get('/sitemap.xml')
  expect(response.ok()).toBe(true)
  const sitemap = await response.text()

  expect(sitemap).toContain('<loc>https://seiza.fyi/</loc>')
  expect(sitemap).toContain('<loc>https://seiza.fyi/solve</loc>')
  expect(sitemap).toContain('<loc>https://seiza.fyi/docs/api</loc>')
  expect(sitemap).toContain('<loc>https://seiza.fyi/data-sources</loc>')
  expect(sitemap).toContain('<loc>https://seiza.fyi/models</loc>')
  expect(sitemap).toContain('<loc>https://seiza.fyi/releases</loc>')
  expect(sitemap).not.toContain('/solutions/')
})

test('credits the upstream catalogs and links their primary sources', async ({ page }) => {
  await page.goto('/solve')
  await page.locator('footer').getByRole('link', { name: 'Data sources' }).click()

  await expect(page).toHaveURL('/data-sources')
  await expect(page.getByRole('heading', { name: 'Built on generations of sky surveys.' })).toBeVisible()
  await expect(page.getByText('Credit: ESA/Gaia/DPAC.')).toBeVisible()
  await expect(page.getByRole('link', { name: /Gaia DR4 documentation/ })).toHaveAttribute('href', 'https://gea.esac.esa.int/archive/documentation/GDR4/')
  await expect(page.getByRole('link', { name: /Tycho-2 · CDS I\/259/ })).toHaveAttribute('href', 'https://cdsarc.cds.unistra.fr/viz-bin/cat/I/259')
  await expect(page.getByRole('link', { name: /OpenNGC project/ })).toHaveAttribute('href', 'https://github.com/mattiaverga/OpenNGC')
  await expect(page.getByRole('link', { name: /General Catalogue of Variable Stars/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Washington Double Star Catalog/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Galactic supernova remnants/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Latest Supernovae/ })).toHaveAttribute('href', 'https://www.rochesterastronomy.org/snimages/snactive.html')
  await expect(page.getByRole('link', { name: /Minor Planet Center/ }).first()).toHaveAttribute('href', 'https://www.minorplanetcenter.net/')
  await expect(page.getByRole('link', { name: /Small-body orbits/ })).toHaveAttribute('href', 'https://ssd.jpl.nasa.gov/sb/orbits.html')
  await expect(page.getByRole('link', { name: 'IAU SatChecker' })).toHaveAttribute('href', 'https://satchecker.cps.iau.org/')
  await expect(page.getByRole('link', { name: 'Seiza rolling mirror' })).toHaveAttribute('href', 'https://downloads.seiza.fyi/satellites/v1/manifest.json')
  await expect(page.getByText(/Seiza’s Apache-2.0 license covers Seiza software, not third-party catalog data/)).toBeVisible()
})

test('keeps the data-source credits readable on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/data-sources')

  await expect(page.getByRole('heading', { name: 'Transient and Solar System data.' })).toBeVisible()
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth,
  }))
  expect(dimensions.page).toBeLessThanOrEqual(dimensions.viewport)
})

test('documents the public, catalog, compatibility, and worker APIs', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'API', exact: true }).click()

  await expect(page).toHaveURL('/docs/api')
  await expect(page.getByRole('heading', { name: 'Plate solving for software, scripts, and observatories.' })).toBeVisible()
  await expect(page.getByText('/api/v1/solves/{public_id}', { exact: true })).toBeVisible()
  await expect(page.getByText('/api/v1/solves/{public_id}/validation-donation', { exact: true })).toBeVisible()
  await expect(page.getByText('"solve_is_invalid":true', { exact: false })).toBeVisible()
  await expect(page.getByText('/api/v1/catalog/objects/search', { exact: true })).toBeVisible()
  await expect(page.getByText('/api/v1/catalog/objects/details/{canonical_id}', { exact: true })).toBeVisible()
  await expect(page.getByText('/api/v1/catalog/stars/search', { exact: true })).toBeVisible()
  await expect(page.getByText('Predicted satellite tracks')).toBeVisible()
  await expect(page.getByText('/api/v1/auth/logout-all', { exact: true })).toBeVisible()
  await expect(page.getByText('/api/v1/account/api-keys', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('/api/jobs/{job_id}/calibration', { exact: true })).toBeVisible()
  await expect(page.getByText('/api/v1/internal/worker/claim', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Use Seiza in apps and scripts' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Seiza Desktop on macOS' })).toBeVisible()
  await expect(page.getByText('Apple silicon and Intel on macOS 15 or later', { exact: false })).toBeVisible()
  await expect(page.getByRole('link', { name: 'latest signed universal DMG' })).toHaveAttribute('href', 'https://github.com/theatrus/seiza-mac/releases/latest')
  await expect(page.getByRole('heading', { name: 'Seiza Desktop on Windows' })).toBeVisible()
  await expect(page.getByText('export H.264 or HEVC MP4 through Windows Media Foundation', { exact: false })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Seiza Desktop for Windows', exact: true })).toHaveAttribute('href', 'https://github.com/theatrus/seiza-win')
  await expect(page.getByRole('link', { name: 'Download the latest x64 MSI' })).toHaveAttribute('href', 'https://github.com/theatrus/seiza-win/releases/latest')
  await expect(page.getByRole('heading', { name: 'PSF Guard: solve, overlay, and grade imaging sequences' })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: 'PSF Guard' })).toHaveAttribute('href', 'https://github.com/theatrus/psf-guard')
  await expect(page.getByText('find off-target frames, pointing jumps, and drift', { exact: false })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Python: install the Seiza engine with pip' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'pip install seiza' })).toHaveAttribute('href', 'https://pypi.org/project/seiza/')
  await expect(page.getByText('Binary ABI3 wheels support CPython 3.11 and newer', { exact: false })).toBeVisible()
  await expect(page.getByRole('link', { name: 'seiza-py guide and source' })).toHaveAttribute('href', 'https://github.com/theatrus/seiza/tree/main/seiza-py')
  await expect(page.getByText('seiza-cli-…-windows-x86_64.msi', { exact: true })).toBeVisible()
  await expect(page.getByText('Start → Seiza → Seiza Catalog Setup', { exact: false })).toBeVisible()
  await expect(page.getByText('seiza setup', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('C:\\Seiza\\seiza.exe download-data prebuilt --output C:\\seiza-data', { exact: false })).toBeVisible()
  await expect(page.getByText('setx SEIZA_CATALOG_DIR C:\\seiza-data', { exact: false })).toBeVisible()
  await expect(page.getByText('ASTAP-compatible and solve-field-compatible modes select the appropriate available star catalog and blind index automatically.', { exact: false })).toBeVisible()
  await expect(page.getByText('seiza install-solve-field --dir <directory>', { exact: true })).toBeVisible()
  await expect(page.getByText('$sirilDir = "$env:LOCALAPPDATA\\Seiza\\siril-asnet"', { exact: false })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Siril’s local Astrometry.net documentation' })).toHaveAttribute('href', 'https://siril.readthedocs.io/en/stable/astrometry/platesolving.html')
  await expect(page.getByText('seiza worker --server https://seiza.fyi', { exact: true })).toBeVisible()
  await expect(page.getByText('ASTAP path: C:\\Program Files\\Seiza\\seiza.exe', { exact: false })).toBeVisible()
  await expect(page.getByText('Your images remain yours.')).toBeVisible()
  await expect(page.getByText('seiza-validation-image-grant-v2')).toBeVisible()
  await expect(page.getByText(/only to test, validate, debug, and improve the Seiza plate solver/)).toBeVisible()
  const copyButton = page.locator('[data-copy-example]').first()
  await expect(copyButton).toBeVisible()
  await copyButton.click()
  await expect(copyButton).not.toHaveText('Copy')
  expect(['Copied', 'Selected']).toContain(await copyButton.textContent())
})

test('keeps the API reference readable on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/docs/api')

  await expect(page.getByRole('heading', { name: 'Multipart upload, then poll.' })).toBeVisible()
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth,
  }))
  expect(dimensions.page).toBeLessThanOrEqual(dimensions.viewport)
})

test('links the author and both source repositories from the footer', async ({ page }) => {
  await page.goto('/solve')
  await expect(page.getByText('Your image remains yours.')).toBeVisible()
  const footer = page.locator('footer')

  await expect(footer.getByRole('link', { name: 'Built by Yann Ramin' })).toHaveAttribute('href', 'https://theatr.us')
  await expect(footer.getByRole('link', { name: 'Data sources' })).toHaveAttribute('href', '/data-sources')
  await expect(footer.getByRole('link', { name: 'Seiza GitHub' })).toHaveAttribute('href', 'https://github.com/theatrus/seiza')
  await expect(footer.getByRole('link', { name: 'Server GitHub' })).toHaveAttribute('href', 'https://github.com/theatrus/seiza-server')
  await expect(footer.getByLabel('Software versions')).toHaveText('Seiza Server v0.5.0 · Seiza v0.8.1')
})

test('links to Rust, Python and crate documentation and credits contributors', async ({ page }) => {
  await page.goto('/')
  const developers = page.getByRole('region', { name: 'Build with Seiza' })
  await expect(developers.getByRole('link', { name: 'Rust example' })).toHaveAttribute('href', '/docs/api#rust-api')
  await expect(developers.getByRole('link', { name: 'Python examples' })).toHaveAttribute('href', '/docs/api#python-api')
  await expect(page.getByRole('link', { name: 'Bortle.com' })).toHaveAttribute('href', 'https://bortle.com/')
  await expect(page.getByRole('link', { name: '@ppicazo' })).toHaveAttribute('href', 'https://github.com/ppicazo')
  await expect(developers.getByRole('link', { name: 'Rustdoc' })).toHaveAttribute('href', 'https://docs.rs/seiza/')
  await expect(developers.getByRole('link', { name: 'Seiza on PyPI' })).toHaveAttribute('href', 'https://pypi.org/project/seiza/')
  await developers.getByRole('link', { name: 'Browse the crates' }).click()
  await expect(page).toHaveURL('/docs/api#crates')
  await expect(page.getByRole('heading', { name: 'Choose a crate for the job' })).toBeInViewport()
  await expect(page.locator('#crates dt a')).toHaveCount(26)
})

test('serves the generated Python reference with signatures and class members', async ({ page }) => {
  await page.goto('/docs/python/seiza.html#solve_image')
  await expect(page.locator('[id="solve_image"]')).toContainText('catalog_dir')
  await expect(page.locator('[id="Wcs.pixel_to_world"]')).toHaveCount(1)
  await expect(page.getByRole('link', { name: 'Python examples', exact: true })).toHaveAttribute('href', '/docs/api#python-api')
})
