import { FormEvent, ReactNode, useCallback, useEffect, useId, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { downloadBlob, renderOverlayPng } from '@seiza/astro-overlay/export'
import { AccountDetails, AccountSolve, Annotations, ApiError, Health, Job, OverlayObject, PixelCoordinates, SolveOptions, completeEmailSignIn, createApiKey, donateValidationImage, getAccount, getAccountSolves, getAnnotations, getHealth, getSolve, logout, registerPasskey, resolveSolve, revokeApiKey, revokePasskey, revokeSession, signInWithPasskey, startEmailSignIn, submitSolve } from './api'
import { ApiDocsPage } from './ApiDocs'
import { AstroOverlay, OverlayControls } from './AstroOverlay'
import { SkyPointer } from './SkyPointer'
import { useImageZoom, type ImageZoom } from './useImageZoom'
import { DataSourcesPage } from './DataSources'
import { ModelReferencesPage, ModelSpotlight } from './ModelReferences'
import { DesktopReleaseNotesPage } from './DesktopReleases'
import type { OverlayLayers } from './AstroOverlay'
import { labelFontSize, type SuggestedDeepSkyCatalogId as DeepSkyCatalogId } from '@seiza/astro-overlay'

const pending = new Set(['queued', 'solving'])
const defaultOverlayLayers: OverlayLayers = {
  deepSky: true,
  namedStars: true,
  starIdentifiers: false,
  fieldStars: false,
  transients: true,
  minorBodies: true,
  satelliteTracks: false,
  historicalTransients: false,
  grid: true,
  constellations: true,
  unsizedDeepSky: false,
}

type CaptureTimeZone = 'local' | 'utc'

interface ParsedCaptureTime {
  instant: Date
  /** The text carried its own Z or ±HH:MM offset, which wins over the time zone selector. */
  explicitOffset: boolean
}

const CAPTURE_TIME_EXAMPLE = '2026-07-16 21:45:30'
const CAPTURE_TIME_FORMAT_HINT = `Enter the date and time as YYYY-MM-DD HH:MM:SS, for example ${CAPTURE_TIME_EXAMPLE}. Seconds are optional.`

// Date, then T or a space, hours and minutes, optional seconds and fraction, optional Z or ±HH:MM.
const CAPTURE_TIME_PATTERN = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[Tt]|\s+)(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,3}))?)?\s*(?:([Zz])|([+-])(\d{2}):?(\d{2}))?$/

function numberOrUndefined(value: FormDataEntryValue | null): number | undefined {
  if (typeof value !== 'string' || value.trim() === '') return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function parseCaptureTime(text: string, timeZone: CaptureTimeZone): ParsedCaptureTime | null {
  const match = CAPTURE_TIME_PATTERN.exec(text.trim())
  if (!match) return null
  const [, year, month, day, hour, minute, second = '0', fraction = '', zulu, offsetSign, offsetHours, offsetMinutes] = match
  const [y, m, d, h, mi, sec, ms] = [Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second), Number(fraction.padEnd(3, '0'))]
  if (m < 0 || m > 11 || d < 1 || h > 23 || mi > 59 || sec > 59) return null

  if (zulu || offsetSign) {
    const offsetHoursValue = Number(offsetHours ?? 0)
    const offsetMinutesValue = Number(offsetMinutes ?? 0)
    if (offsetHoursValue > 23 || offsetMinutesValue > 59) return null
    const offsetMs = (offsetSign === '-' ? -1 : 1) * (offsetHoursValue * 60 + offsetMinutesValue) * 60_000
    const utc = new Date(Date.UTC(y, m, d, h, mi, sec, ms))
    if (utc.getUTCMonth() !== m || utc.getUTCDate() !== d) return null
    return { instant: new Date(utc.getTime() - offsetMs), explicitOffset: true }
  }
  if (timeZone === 'utc') {
    const utc = new Date(Date.UTC(y, m, d, h, mi, sec, ms))
    if (utc.getUTCMonth() !== m || utc.getUTCDate() !== d) return null
    return { instant: utc, explicitOffset: false }
  }
  const local = new Date(0)
  local.setFullYear(y, m, d)
  local.setHours(h, mi, sec, ms)
  if (local.getMonth() !== m || local.getDate() !== d) return null
  return { instant: local, explicitOffset: false }
}

function formatCaptureTime(date: Date, timeZone: CaptureTimeZone) {
  const pad = (value: number, width = 2) => String(value).padStart(width, '0')
  const [year, month, day, hours, minutes, seconds, millis] = timeZone === 'utc'
    ? [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds()]
    : [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()]
  const fraction = millis ? `.${pad(millis, 3)}` : ''
  return `${pad(year, 4)}-${pad(month)}-${pad(day)} ${pad(hours)}:${pad(minutes)}:${pad(seconds)}${fraction}`
}

function formatCaptureInstant(date: Date) {
  return `${formatCaptureTime(date, 'utc').replace(' ', 'T')}Z`
}

function solveOptionsFromForm(form: FormData, defaults?: SolveOptions): SolveOptions {
  const ra = numberOrUndefined(form.get('center_ra_deg'))
  const dec = numberOrUndefined(form.get('center_dec_deg'))
  const scale = numberOrUndefined(form.get('scale_arcsec_per_pixel'))
  if ([ra, dec, scale].some((value) => value !== undefined) && [ra, dec, scale].some((value) => value === undefined)) {
    throw new Error('A hinted solve needs RA, Dec, and pixel scale together. Leave all three blank for a blind solve.')
  }
  const options: SolveOptions = {
    center_ra_deg: ra,
    center_dec_deg: dec,
    scale_arcsec_per_pixel: scale,
    radius_deg: numberOrUndefined(form.get('radius_deg')),
    scale_tolerance: numberOrUndefined(form.get('scale_tolerance')),
    min_scale_arcsec_per_pixel: numberOrUndefined(form.get('min_scale')),
    max_scale_arcsec_per_pixel: numberOrUndefined(form.get('max_scale')),
    sigma: defaults?.sigma,
    ignore_border: defaults?.ignore_border,
    max_stars: defaults?.max_stars,
    sip_order: numberOrUndefined(form.get('sip_order')),
    exposure_seconds: numberOrUndefined(form.get('exposure_seconds')),
    observer_latitude_deg: numberOrUndefined(form.get('observer_latitude_deg')),
    observer_longitude_deg: numberOrUndefined(form.get('observer_longitude_deg')),
    observer_altitude_m: numberOrUndefined(form.get('observer_altitude_m')),
  }
  const hasLatitude = options.observer_latitude_deg !== undefined
  const hasLongitude = options.observer_longitude_deg !== undefined
  if (hasLatitude !== hasLongitude) {
    throw new Error('Satellite tracks need observer latitude and longitude together.')
  }
  if (options.observer_altitude_m !== undefined && !hasLatitude) {
    throw new Error('Observer altitude also needs latitude and longitude.')
  }
  const captureTime = form.get('capture_time')
  if (typeof captureTime === 'string' && captureTime !== '') {
    const captureTimeZone = form.get('capture_time_zone') ?? 'local'
    if (captureTimeZone !== 'local' && captureTimeZone !== 'utc') {
      throw new Error('Choose whether the acquisition time is local time or UTC.')
    }
    const parsed = parseCaptureTime(captureTime, captureTimeZone)
    if (!parsed) throw new Error(`The date and time was not understood. ${CAPTURE_TIME_FORMAT_HINT}`)
    options.capture_time = parsed.instant.toISOString()
  }
  return options
}

function hasAstronomyMetadata(filename: string) {
  return /\.(?:fits|fit|fts|xisf)$/i.test(filename)
}

function hasCompleteSatelliteMetadata(options: SolveOptions) {
  const hasObserver = options.observer_itrf_m != null
    || (options.observer_latitude_deg != null && options.observer_longitude_deg != null)
  return options.capture_time != null && options.exposure_seconds != null && hasObserver
}

function captureTimeInputValue(value: string | null | undefined, timeZone: CaptureTimeZone) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return formatCaptureTime(date, timeZone)
}

function localTimeZoneDescription(instant: Date | null) {
  const date = instant ?? new Date()
  const offsetMinutes = -date.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const hours = String(Math.floor(Math.abs(offsetMinutes) / 60)).padStart(2, '0')
  const minutes = String(Math.abs(offsetMinutes) % 60).padStart(2, '0')
  const zoneName = Intl.DateTimeFormat().resolvedOptions().timeZone || 'browser local time'
  return `${zoneName} (UTC${sign}${hours}:${minutes})`
}

function CaptureTimeNote({ id, text, timeZone, parsed }: { id: string, text: string, timeZone: CaptureTimeZone, parsed: ParsedCaptureTime | null }) {
  let reading: ReactNode
  if (text.trim() === '') {
    reading = timeZone === 'local'
      ? <><strong>Local entry:</strong> this browser will interpret the value as {localTimeZoneDescription(null)}. {CAPTURE_TIME_FORMAT_HINT}</>
      : <><strong>UTC entry:</strong> the value will be interpreted as Coordinated Universal Time, with no local offset. {CAPTURE_TIME_FORMAT_HINT}</>
  } else if (!parsed) {
    reading = <><strong>Still incomplete:</strong> {CAPTURE_TIME_FORMAT_HINT}</>
  } else if (parsed.explicitOffset) {
    reading = <><strong>Offset in the text:</strong> the trailing Z or offset wins over the time zone selector, so this reads as {formatCaptureInstant(parsed.instant)}.</>
  } else if (timeZone === 'local') {
    reading = <><strong>Local entry:</strong> {formatCaptureTime(parsed.instant, 'local')} in {localTimeZoneDescription(parsed.instant)}, which is {formatCaptureInstant(parsed.instant)}.</>
  } else {
    reading = <><strong>UTC entry:</strong> this reads as {formatCaptureInstant(parsed.instant)}.</>
  }
  return <p id={id} className="capture-time-note">{reading} Seiza submits and stores the instant in UTC.</p>
}

function SolveOptionsFields({ defaults }: { defaults?: SolveOptions }) {
  const [captureTimeZone, setCaptureTimeZone] = useState<CaptureTimeZone>('local')
  const [captureTime, setCaptureTime] = useState(() => captureTimeInputValue(defaults?.capture_time, 'local'))
  const captureTimeHelpId = useId()
  const parsedCaptureTime = parseCaptureTime(captureTime, captureTimeZone)

  return <>
    <fieldset className="optional-fields">
      <legend>Position and scale <span className="optional-badge">Optional</span></legend>
      <p><strong>No coordinates are required.</strong> Compatible FITS and XISF headers supply position and scale automatically. Other images solve blind; a photo’s EXIF focal length narrows the scale search first. If you add a position hint, provide all three values.</p>
      <div className="form-grid">
        <label>RA (degrees)<input name="center_ra_deg" type="number" min="0" max="360" step="any" placeholder="Optional · 210.802" defaultValue={defaults?.center_ra_deg ?? ''} /></label>
        <label>Dec (degrees)<input name="center_dec_deg" type="number" min="-90" max="90" step="any" placeholder="Optional · 54.349" defaultValue={defaults?.center_dec_deg ?? ''} /></label>
        <label>Pixel scale (arcsec/px)<input name="scale_arcsec_per_pixel" type="number" min="0.01" step="any" placeholder="Optional · 1.24" defaultValue={defaults?.scale_arcsec_per_pixel ?? ''} /></label>
        <label>Search radius (degrees)<input name="radius_deg" type="number" min="0.1" step="any" placeholder="Optional · 2" defaultValue={defaults?.radius_deg ?? ''} /></label>
      </div>
    </fieldset>
    <fieldset className="optional-fields">
      <legend>Exposure and observing site <span className="optional-badge">Optional</span></legend>
      <p><strong>Compatible FITS and XISF timestamps, exposure length, and OBSGEO or site coordinates are used automatically.</strong> Photo EXIF supplies the capture time and GPS site but never the exposure, since a phone may merge several frames. For photos and other images, enter any missing fields, then opt in below the file selector to predict satellite tracks. The time alone also positions comets and asteroids and scopes transient events.</p>
      <div className="capture-time-grid">
        <label>Date and time<input name="capture_time" type="text" placeholder={`Optional · ${CAPTURE_TIME_EXAMPLE}`} autoComplete="off" spellCheck={false} value={captureTime} aria-describedby={captureTimeHelpId} onChange={(event) => setCaptureTime(event.target.value)} /></label>
        <label>Time zone<select name="capture_time_zone" value={captureTimeZone} aria-describedby={captureTimeHelpId} onChange={(event) => {
          const nextTimeZone = event.target.value as CaptureTimeZone
          setCaptureTimeZone(nextTimeZone)
          if (parsedCaptureTime && !parsedCaptureTime.explicitOffset) setCaptureTime(formatCaptureTime(parsedCaptureTime.instant, nextTimeZone))
        }}>
          <option value="local">Local · {localTimeZoneDescription(parsedCaptureTime?.instant ?? null)}</option>
          <option value="utc">UTC · Coordinated Universal Time</option>
        </select></label>
      </div>
      <CaptureTimeNote id={captureTimeHelpId} text={captureTime} timeZone={captureTimeZone} parsed={parsedCaptureTime} />
      <div className="form-grid satellite-metadata-grid">
        <label>Exposure (seconds)<input name="exposure_seconds" type="number" min="0.001" max="3600" step="any" placeholder="Optional · 30" defaultValue={defaults?.exposure_seconds ?? ''} /></label>
        <label>Observer latitude (° N)<input name="observer_latitude_deg" type="number" min="-90" max="90" step="any" placeholder="Optional · 37.3" defaultValue={defaults?.observer_latitude_deg ?? ''} /></label>
        <label>Observer longitude (° E)<input name="observer_longitude_deg" type="number" step="any" placeholder="Optional · -122.0" defaultValue={defaults?.observer_longitude_deg ?? ''} /></label>
        <label>Observer altitude (m)<input name="observer_altitude_m" type="number" step="any" placeholder="Optional · 50" defaultValue={defaults?.observer_altitude_m ?? ''} /></label>
      </div>
      <p className="solve-control-note">Satellite prediction is for one continuous exposure, not a stacked image’s total integration. Site coordinates remain in the solve record so the result can be reproduced.</p>
    </fieldset>
    <details>
      <summary>Advanced solve controls <span className="optional-badge">Optional</span></summary>
      <div className="form-grid">
        <label>Minimum scale (arcsec/px)<input name="min_scale" type="number" min="0.01" step="any" placeholder="Auto · EXIF or 0.1" defaultValue={defaults?.min_scale_arcsec_per_pixel ?? ''} /></label>
        <label>Maximum scale (arcsec/px)<input name="max_scale" type="number" min="0.01" step="any" placeholder="Auto · EXIF or 20" defaultValue={defaults?.max_scale_arcsec_per_pixel ?? ''} /></label>
        <label>Hint scale tolerance<input name="scale_tolerance" type="number" min="0.01" max="1" step="0.01" placeholder="0.2" defaultValue={defaults?.scale_tolerance ?? ''} /></label>
        <label>SIP distortion order<select name="sip_order" defaultValue={String(defaults?.sip_order ?? 0)}>
          <option value="0">Linear TAN only</option>
          <option value="2">Order 2</option>
          <option value="3">Order 3</option>
          <option value="4">Order 4</option>
          <option value="5">Order 5</option>
        </select></label>
      </div>
      <p className="solve-control-note">SIP orders 2–5 fit optical distortion after the linear solve. Seiza keeps the linear result unless the polynomial materially improves the residual.</p>
    </details>
  </>
}

function navigate(path: string) {
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function Link({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  return <a href={to} className={className} onClick={(event) => {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      event.preventDefault()
      navigate(to)
    }
  }}>{children}</a>
}

export default function App() {
  const [path, setPath] = useState(window.location.pathname)
  const [search, setSearch] = useState(window.location.search)
  const [authMode, setAuthMode] = useState<Health['auth_mode'] | null>(null)
  const [publicSolveAccess, setPublicSolveAccess] = useState<Health['public_solve_access'] | null>(null)
  const [account, setAccount] = useState<AccountDetails | null>(null)
  const [accountChecked, setAccountChecked] = useState(false)
  useEffect(() => {
    const updatePath = () => {
      setPath(window.location.pathname)
      setSearch(window.location.search)
    }
    window.addEventListener('popstate', updatePath)
    return () => window.removeEventListener('popstate', updatePath)
  }, [])
  const refreshAccount = useCallback(async () => {
    const current = await getAccount()
    setAccount(current)
    setAccountChecked(true)
    return current
  }, [])
  useEffect(() => {
    let active = true
    getHealth().then(async (health) => {
      if (!active) return
      setAuthMode(health.auth_mode)
      setPublicSolveAccess(health.public_solve_access)
      if (health.auth_mode === 'accounts') {
        const current = await getAccount()
        if (active) setAccount(current)
      }
      if (active) setAccountChecked(true)
    }).catch(() => {
      if (active) {
        setPublicSolveAccess({ ui: true, api: true })
        setAccountChecked(true)
      }
    })
    return () => { active = false }
  }, [])
  const solutionMatch = path.match(/^\/solutions\/((?:\d+-)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/)
  const publicUiSolves = authMode !== 'stub-api-key' && publicSolveAccess?.ui === true
  const publicApiSolves = authMode !== 'stub-api-key' && publicSolveAccess?.api === true
  const solveUiEnabled = account !== null || publicUiSolves

  return <div className="site-shell">
    <SiteHeader accountsEnabled={authMode === 'accounts'} account={account} solveEnabled={solveUiEnabled} />
    {path === '/' && <HomePage solveEnabled={solveUiEnabled} />}
    {path === '/solve' && <SolvePage accountsEnabled={authMode === 'accounts'} account={account} accessChecked={publicSolveAccess !== null} publicUiSolves={publicUiSolves} publicApiSolves={publicApiSolves} />}
    {path === '/docs/api' && <ApiDocsPage />}
    {path === '/data-sources' && <DataSourcesPage />}
    {path === '/models' && <ModelReferencesPage />}
    {path === '/releases' && <DesktopReleaseNotesPage />}
    {path === '/signin' && <SignInPage accountsEnabled={authMode === 'accounts'} account={account} solveEnabled={solveUiEnabled} publicApiSolves={publicApiSolves} onAuthenticated={refreshAccount} />}
    {path === '/account' && <AccountPage accountsEnabled={authMode === 'accounts'} account={account} accountChecked={accountChecked} onAccountChanged={refreshAccount} />}
    {solutionMatch && <SolutionPage
      key={`${solutionMatch[1]}:${search}`}
      jobId={solutionMatch[1]}
      satelliteTracksRequested={new URLSearchParams(search).get('satellite_tracks') === 'true'}
      requestedObjects={new URLSearchParams(search).get('include_objects') ?? ''}
    />}
    {path !== '/' && path !== '/solve' && path !== '/docs/api' && path !== '/data-sources' && path !== '/models' && path !== '/releases' && path !== '/signin' && path !== '/account' && !solutionMatch && <NotFoundPage solveEnabled={solveUiEnabled} />}
    <SiteFooter />
  </div>
}

function SiteHeader({ accountsEnabled, account, solveEnabled }: { accountsEnabled: boolean; account: AccountDetails | null; solveEnabled: boolean }) {
  return <nav className="site-nav" aria-label="Primary navigation">
    <div className="product-links" role="group" aria-label="Products">
      <a href="https://psf-guard.com/"><img src="/guard.svg" width="24" height="24" alt="" />PSF Guard</a>
      <a href="https://psf.studio/"><img src="/studio.svg" width="24" height="24" alt="" />PSF Studio</a>
      <a href="/" aria-current="true"><img src="/favicon.png" width="24" height="24" alt="" />Seiza</a>
    </div>
    <div className="nav-links">
      <Link to="/">About</Link>
      <a href="/#downloads">Downloads</a>
      <Link to="/models">AI models</Link>
      <Link to="/releases">Release notes</Link>
      <Link to="/data-sources">Data sources</Link>
      <Link to="/docs/api">API</Link>
      {accountsEnabled && <Link to={account ? '/account' : '/signin'}>{account ? 'Account' : 'Sign in'}</Link>}
      {solveEnabled && <Link to="/solve" className="button small">Plate-solve an image</Link>}
    </div>
  </nav>
}

function DownloadIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m0 0 4-4m-4 4-4-4M5 15v4h14v-4" /></svg>
}

function ImagePluginIcon() {
  return <svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="4" width="24" height="24" rx="2" /><circle cx="11" cy="11" r="2" /><path d="m4 23 7-7 5 5 5-8 7 10" /></svg>
}

/** The tour lives in the server's media directory, outside the build; without it the hero shows the Seiza mark. */
const parallaxTour = '/media/parallax-tour'

/** A solved example for the solve page, also from the media directory; the page hides it when missing. */
const solveExample = '/media/solve-example.webp'

type TourState = 'checking' | 'ready' | 'missing'

/** Asks the server whether it has the tour before the page plays it. */
function useParallaxTour() {
  const [tour, setTour] = useState<TourState>('checking')
  useEffect(() => {
    const controller = new AbortController()
    fetch(`${parallaxTour}.mp4`, { method: 'HEAD', signal: controller.signal })
      .then((response) => setTour(response.ok && response.headers.get('content-type')?.startsWith('video/') ? 'ready' : 'missing'))
      .catch(() => { if (!controller.signal.aborted) setTour('missing') })
    return () => controller.abort()
  }, [])
  return tour
}

/** Visitors who ask for less motion or less data get the poster and a play button instead of autoplay. */
function prefersStill() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || connection?.saveData === true
}

/** The tour plays behind the hero. It pauses off screen, and once the visitor pauses it, it stays paused. */
function TourBackdrop({ ready }: { ready: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  const [still] = useState(prefersStill)
  const [playing, setPlaying] = useState(false)
  const held = useRef(false)
  useEffect(() => {
    const element = video.current
    if (!element || !ready || still) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !held.current) element.play().catch(() => {})
      else if (!entry.isIntersecting) element.pause()
    }, { threshold: 0.25 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [ready, still])
  const toggle = () => {
    const element = video.current
    if (!element) return
    held.current = !element.paused
    if (element.paused) element.play().catch(() => {})
    else element.pause()
  }

  return <>
    <video
      ref={video}
      className="hero-backdrop"
      src={`${parallaxTour}.mp4`}
      poster={`${parallaxTour}.jpg`}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      onPlay={() => setPlaying(true)}
      onPause={() => setPlaying(false)}
    />
    <div className="hero-tour-caption">
      <a href="#parallax-video">Made with <code>seiza parallax-video</code> <span aria-hidden="true">↓</span></a>
      <button type="button" className="button secondary small" disabled={!ready} onClick={toggle} aria-label={playing ? 'Pause the tour' : 'Play the tour'}>{playing ? 'Pause' : 'Play'}</button>
    </div>
  </>
}

function HomePage({ solveEnabled }: { solveEnabled: boolean }) {
  const tour = useParallaxTour()
  const backdrop = tour !== 'missing'
  useEffect(() => {
    if (tour !== 'checking' && window.location.hash) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' })
    }
  }, [tour])

  return <main>
    <section className={backdrop ? 'hero hero-tour' : 'hero'}>
      {backdrop && <TourBackdrop ready={tour === 'ready'} />}
      <div className="hero-copy">
        <p className="eyebrow">OPEN-SOURCE ASTROMETRY</p>
        <h1>Map your image to the sky.</h1>
        <p className="intro">Find the stars, galaxies and nebulae in a sky photo. With Seiza Desktop, browse a night’s captures, stack the frames or fly through a finished image in a parallax video.</p>
        <div className="actions">
          {solveEnabled && <Link to="/solve" className="button">Plate-solve an image</Link>}
          <a href="#desktop-downloads" className="button secondary desktop-download"><DownloadIcon />Download Seiza Desktop</a>
          <a href="#what-to-choose">What to choose</a>
        </div>
        {solveEnabled && <p className="hero-hint">Upload a sky photo or FITS file to measure its sky position, scale and rotation.</p>}
        <div className="text-links hero-links">
          <a href="https://github.com/theatrus/seiza">Explore the source <span aria-hidden="true">↗</span></a>
          <Link to="/data-sources">See our data sources <span aria-hidden="true">→</span></Link>
          <a href="/models">AI model comparisons <span aria-hidden="true">→</span></a>
        </div>
      </div>
      {!backdrop && <div className="hero-mark" aria-hidden="true">
        <img src="/seiza-mark.png" alt="" />
        <span className="kanji">星座</span>
        <span className="hiragana">せいざ · constellation</span>
      </div>}
    </section>

    <section className="desktop-apps" id="downloads" aria-labelledby="desktop-apps-heading">
      <div className="desktop-apps-intro" id="what-to-choose">
        <p className="eyebrow">DESKTOP APPS &amp; PLUGINS</p>
        <h2 id="desktop-apps-heading">What to choose</h2>
      </div>
      <div className="desktop-app-grid">
        <article className="desktop-app-card" id="desktop-downloads" aria-labelledby="desktop-choice">
          <img src="/favicon.png" width="40" height="40" alt="" />
          <div>
            <h3 id="desktop-choice">Browse frames in Seiza Desktop</h3>
            <p>Review a night’s FITS and XISF frames, measure star quality, and plate-solve locally. Build calibrated stacks and expanded mosaics, then denoise, sharpen, or separate stars from the linear image.</p>
            <p>Making a video? Use the <a href="#parallax-video">parallax tool in Seiza Desktop</a> to fly through a finished image.</p>
            <div className="text-links"><a href="/docs/api#desktop">Desktop features</a><Link to="/releases">Desktop release notes</Link></div>
          </div>
          <div className="platform-downloads">
            <div><a className="button secondary desktop-download" href="https://github.com/theatrus/seiza-mac/releases/latest"><DownloadIcon />Download for Mac</a><small>macOS 15+ · Apple silicon and Intel. AI models require Apple silicon. Install with Homebrew using <code>brew install --cask theatrus/seiza/seiza-mac</code>.</small></div>
            <div><a className="button secondary desktop-download" href="https://github.com/theatrus/seiza-win/releases/latest"><DownloadIcon />Download for Windows</a><small>Windows 11 24H2+ · x64 MSI</small></div>
          </div>
        </article>
        <article className="desktop-app-card" aria-labelledby="studio-choice">
          <img src="/studio.svg" width="40" height="40" alt="" />
          <div>
            <h3 id="studio-choice">Edit a stack in PSF Studio</h3>
            <p>Combine your stacked channels into a color image. Stretch the faint nebula and adjust the stars on their own layer. Each edit updates the final picture on the GPU. Export in SDR or HDR.</p>
            <p><a href="https://psf.studio/#live-stretch">Watch a live stretch</a></p>
          </div>
          <a className="button secondary desktop-download" href="https://psf.studio/#download"><DownloadIcon />Get PSF Studio</a>
          <small>Windows, macOS and Linux</small>
        </article>
        <article className="desktop-app-card" aria-labelledby="guard-choice">
          <img src="/guard.svg" width="40" height="40" alt="" />
          <div>
            <h3 id="guard-choice">Plan and grade in PSF Guard</h3>
            <p>Plan targets across your rigs and keep a catalog of your exposures. Review frames by target and filter, check for clouds or drift, and stack the frames you accept.</p>
          </div>
          <a className="button secondary desktop-download" href="https://psf-guard.com/#install"><DownloadIcon />Get PSF Guard</a>
          <small>Windows, macOS and Linux</small>
        </article>
        <article className="desktop-app-card" aria-labelledby="photoshop-choice">
          <span className="desktop-app-icon"><ImagePluginIcon /></span>
          <div>
            <h3 id="photoshop-choice">Open FITS and XISF in Photoshop</h3>
            <p>Already edit in Adobe Photoshop? Install the file-format plugins to open frames as 32-bit float or rescaled 16-bit images. Debayer to RGB if needed. Save in the original format to keep the source metadata.</p>
          </div>
          <a className="button secondary desktop-download" href="https://github.com/theatrus/xisf-photoshop/releases/latest"><DownloadIcon />Download Photoshop plugins</a>
          <small>Photoshop for macOS or Windows x64</small>
        </article>
      </div>
    </section>

    <ModelSpotlight />

    <section className="about-card parallax-card" id="parallax-video" aria-labelledby="parallax-heading">
      <div>
        <p className="eyebrow">PARALLAX VIDEO</p>
        <h2 id="parallax-heading">Fly into your image.</h2>
      </div>
      <div className="about-copy">
        <p>Seiza solves a finished image, places each star at its Gaia distance and the nebula at its own, and flies a camera through the scene. Near stars slide past far ones as it moves.</p>
        <p>Set your own stops and titles, or let Seiza choose them. In Seiza Desktop on Mac, choose <strong>File → Parallax Video…</strong>. On Windows, choose <strong>More options → Parallax video…</strong> in the toolbar. From the command line, run <code>seiza parallax-video</code>.</p>
        <div className="text-links">
          <a href="https://github.com/theatrus/seiza-mac/releases/latest">Seiza Desktop for Mac <span aria-hidden="true">↗</span></a>
          <a href="https://github.com/theatrus/seiza-win/releases/latest">Seiza Desktop for Windows <span aria-hidden="true">↗</span></a>
          <a href="https://github.com/theatrus/seiza/tree/main/seiza-cli#parallax-fly-through-videos">Command-line guide <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </section>

    <section className="story-grid" aria-labelledby="how-it-works">
      <div>
        <p className="eyebrow">HOW IT WORKS</p>
        <h2 id="how-it-works">Geometry, not guesswork.</h2>
      </div>
      <ol className="steps">
        <li><span>01</span><div><strong>Detect</strong><p>Seiza finds reliable star centroids in FITS, XISF, and common image formats.</p></div></li>
        <li><span>02</span><div><strong>Match</strong><p>Geometric star patterns are compared with a compact sky catalog, blind or with an optional hint.</p></div></li>
        <li><span>03</span><div><strong>Calibrate</strong><p>A tangent-plane WCS maps every pixel to ICRS sky coordinates and enables a catalog overlay.</p></div></li>
      </ol>
    </section>

    <section className="about-card" aria-labelledby="optional-sky-context">
      <div>
        <p className="eyebrow">OPTIONAL SKY CONTEXT</p>
        <h2 id="optional-sky-context">Catalog the field—and predict satellite crossings.</h2>
      </div>
      <div className="about-copy">
        <p>A solved WCS lets Seiza overlay stars, deep-sky objects, transients, comets, asteroids, and satellite tracks. Satellite lookup is optional and off by default. While the image remains on the server, Seiza checks predicted corridors for matching trail pixels. Pixel evidence helps check the geometry but does not prove the candidate satellite identity. Missing sky data or pixel evidence never makes the plate solve fail.</p>
        <div className="text-links">
          {solveEnabled && <Link to="/solve">Solve with optional sky context <span aria-hidden="true">→</span></Link>}
          <a href="/docs/api#responses">Read the annotation contract <span aria-hidden="true">→</span></a>
        </div>
      </div>
    </section>

    <section className="about-card" aria-labelledby="developers">
      <div>
        <p className="eyebrow">RUST AND PYTHON</p>
        <h2 id="developers">Build with Seiza</h2>
      </div>
      <div className="about-copy">
        <p><strong>Rust.</strong> Embed plate solving in a viewer, or use the individual crates to build an imaging pipeline. Read a FITS or XISF frame, measure its stars and match them to a catalog. The resulting WCS converts a click on the image into a position on the sky.</p>
        <p><strong>Python.</strong> Install the <code>seiza</code> wheel to run the Rust routines locally. Solve a file or detect stars in a NumPy array. Analyze a folder of exposures to see how noise changes as you add frames.</p>
        <p>The toolkit also calibrates and stacks frames, fits gradients, combines narrowband channels and renders parallax tours. Choose the crates for the steps your application needs.</p>
        <div className="text-links">
          <a href="/docs/api#rust-api">Rust example</a>
          <a href="/docs/api#python-api">Python examples</a>
          <a href="/docs/api#crates">Browse the crates</a>
          <a href="https://docs.rs/seiza/">Rustdoc</a>
          <a href="/docs/python/seiza.html">Python API reference</a>
          <a href="https://pypi.org/project/seiza/">Seiza on PyPI</a>
        </div>
      </div>
    </section>

    <section className="about-card integration-card" aria-labelledby="application-integrations">
      <div>
        <p className="eyebrow">APPLICATION INTEGRATIONS</p>
        <h2 id="application-integrations">Use Seiza in the tools you already have.</h2>
      </div>
      <div className="about-copy">
        <p><strong>PSF Guard</strong> uses Seiza for image grading, plate solving, WCS overlays, and astrometric checks across N.I.N.A. sequences. In N.I.N.A., use the <a href="https://github.com/theatrus/seiza-nina">Seiza plate solver plugin</a>. In Siril, use the Seiza CLI. For Python, run <code>pip install seiza</code>. To install the CLI with Homebrew, run <code>brew install theatrus/seiza/seiza</code>.</p>
        <p><a href="https://bortle.com/">Bortle.com</a> also uses Seiza in its astrophotography tools. Explore its <a href="https://bortle.com/platesolve">wide-field plate solver</a> or use its planner to choose targets for a night’s observing.</p>
        <div className="text-links">
          <a href="https://github.com/theatrus/psf-guard">PSF Guard <span aria-hidden="true">↗</span></a>
          <a href="https://github.com/theatrus/seiza/tree/main/seiza-py">Python bindings <span aria-hidden="true">↗</span></a>
          <a href="/docs/api#integrations">Explore every integration <span aria-hidden="true">→</span></a>
        </div>
      </div>
    </section>

    <section className="about-card">
      <div>
        <p className="eyebrow">ABOUT SEIZA</p>
        <h2>A small, inspectable engine for astronomical software.</h2>
      </div>
      <div className="about-copy">
        <p>Seiza (星座, せいざ) is Japanese for “constellation.” The library and this service were created by <strong><a href="https://theatr.us">Yann Ramin</a></strong> to provide a modern, embeddable plate solver for observatories, imaging tools, and curious skywatchers.</p>
        <p>The project is released under the Apache License 2.0. Use the Rust crate directly, integrate the HTTP API, or run this server on your own infrastructure.</p>
        <h3 id="contributors">Contributors</h3>
        <p><a href="https://github.com/theatrus">Yann Ramin (@theatrus)</a> created Seiza. Other contributors helped bring these tools to photographers.</p>
        <ul>
          <li><a href="https://github.com/ppicazo">Paul Picazo (@ppicazo)</a> contributed to stacking, photometry and <a href="https://github.com/theatrus/seiza/pull/508">sensor tilt analysis across exposures</a>.</li>
          <li><a href="https://github.com/huxulm">@huxulm</a> added <a href="https://github.com/theatrus/seiza/pull/165">CLI commands to read and edit FITS headers</a>.</li>
          <li><a href="https://github.com/sparkcyf">@sparkcyf</a> added <a href="https://github.com/theatrus/seiza/pull/210">smartphone JPEG metadata support for wide-field solving</a>.</li>
        </ul>
        <p>Dependabot contributes automated dependency updates.</p>
        <p>Browse the contributor histories for <a href="https://github.com/theatrus/seiza/graphs/contributors">Seiza core</a>, <a href="https://github.com/theatrus/seiza-server/graphs/contributors">Seiza Server</a>, <a href="https://github.com/theatrus/seiza-mac/graphs/contributors">Mac</a> and <a href="https://github.com/theatrus/seiza-win/graphs/contributors">Windows</a>.</p>
        <div className="text-links">
          <a href="https://crates.io/crates/seiza">seiza on crates.io <span aria-hidden="true">↗</span></a>
          <a href="https://github.com/theatrus/seiza-server">server on GitHub <span aria-hidden="true">↗</span></a>
          <Link to="/data-sources">Data sources &amp; acknowledgments <span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </section>
  </main>
}

function SolvePage({
  accountsEnabled,
  account,
  accessChecked,
  publicUiSolves,
  publicApiSolves,
}: {
  accountsEnabled: boolean
  account: AccountDetails | null
  accessChecked: boolean
  publicUiSolves: boolean
  publicApiSolves: boolean
}) {
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [example, setExample] = useState(true)

  if (!account && !accessChecked) {
    return <main className="narrow-page solve-page"><p className="intro">Loading solve access…</p></main>
  }
  if (!account && !publicUiSolves) {
    return <main className="narrow-page solve-page">
      <section className="empty-state">
        <p className="eyebrow">PLATE SOLVER</p>
        <h1>Public browser solves are disabled.</h1>
        <p className="intro">{accountsEnabled
          ? publicApiSolves
            ? 'Sign in to submit from the browser and keep the solve in your account history. This deployment still accepts public API submissions.'
            : 'Sign in to submit from the browser and keep the solve in your account history.'
          : publicApiSolves
            ? 'This deployment accepts public API submissions, but its browser upload form is disabled.'
            : 'This deployment is not accepting public solve submissions.'}</p>
        {accountsEnabled && <Link to="/signin" className="button">Sign in</Link>}
        {publicApiSolves && <Link to="/docs/api" className="button secondary">Use the API</Link>}
      </section>
    </main>
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const file = form.get('file')
    const satelliteTracksOptedIn = form.get('show_satellite_tracks') === 'on'
    if (!(file instanceof File) || file.size === 0) {
      setError('Choose an image to solve.')
      return
    }
    let options: SolveOptions
    try {
      options = solveOptionsFromForm(form)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
      return
    }
    setSubmitting(true)
    setUploadProgress(0)
    setError(null)
    try {
      const job = await submitSolve(file, options, setUploadProgress)
      const showSatelliteTracks = satelliteTracksOptedIn
        || (hasAstronomyMetadata(job.original_filename) && hasCompleteSatelliteMetadata(job.options))
      navigate(`/solutions/${job.id}${showSatelliteTracks ? '?satellite_tracks=true' : ''}`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Upload failed')
      setSubmitting(false)
    }
  }

  return <main className="solve-page">
    <header className={example ? 'page-heading with-example' : 'page-heading'}>
      <div>
        <p className="eyebrow">PLATE SOLVER</p>
        <h1>Plate-solve an image.</h1>
        <p className="intro">Upload a sky photo or FITS file. Seiza works out where it points and labels the stars and objects in it.</p>
      </div>
      {example && <figure className="solve-example">
        <img src={solveExample} width={630} height={420} alt="A solved sky image with its nebulae outlined and named" onError={() => setExample(false)} />
        <figcaption>Example: each nebula outlined and named.</figcaption>
      </figure>}
    </header>
    <section className="panel">
      <form onSubmit={onSubmit}>
        <div className="upload-controls">
          <div className="file-submit-row">
            <label className="file-input"><span>FITS, XISF, or image file</span><input name="file" type="file" accept=".fits,.fit,.fts,.xisf,image/png,image/jpeg,image/tiff,image/webp" required /></label>
            <button className="button solve-submit-button" disabled={submitting}>{submitting ? `Uploading · ${uploadProgress}%` : <><span>Solve</span><span className="go-arrow" aria-hidden="true">→</span></>}</button>
          </div>
          <div className="upload-notes">
            <p>Large uploads are resumable, and solving happens in the background. Your result receives an unguessable link; the uploaded image and preview are deleted after about a day.</p>
            <p className="ownership-note">Your image remains yours. Seiza does not claim ownership and stores it only temporarily to provide the solve unless you explicitly allow Seiza to use it for validation afterward.{accountsEnabled && (account
            ? <><br />This solve will be added to your account history.</>
            : <><br />Public solves remain available and use the normal queue. <Link to="/signin">Sign in</Link> first if you want this solve recorded in your account history.</>)}</p>
          </div>
          <fieldset className="optional-fields satellite-trail-option">
            <legend>Satellite trails <span className="optional-badge">Optional</span></legend>
            <label className="satellite-trail-opt-in"><input name="show_satellite_tracks" type="checkbox" /><span>Show predicted satellite trails</span></label>
            <p className="satellite-trail-requirements">Requires FITS or XISF observer and time metadata, or photo EXIF time and GPS plus an exposure, or the optional fields below.</p>
          </fieldset>
        </div>
        {submitting && <div className="upload-progress" aria-live="polite">
          <progress max="100" value={uploadProgress} />
          <span>Uploading · {uploadProgress}%</span>
        </div>}
        <SolveOptionsFields />
      </form>
    </section>
    {error && <p className="error" role="alert">{error}</p>}
  </main>
}

function SolutionPage({ jobId, satelliteTracksRequested, requestedObjects }: { jobId: string; satelliteTracksRequested: boolean; requestedObjects: string }) {
  const [job, setJob] = useState<Job | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pollVersion, setPollVersion] = useState(0)
  useEffect(() => {
    let active = true
    let timer: number | undefined
    const refresh = async () => {
      try {
        const next = await getSolve(jobId)
        if (!active) return
        setJob(next)
        setError(null)
        if (pending.has(next.status)) timer = window.setTimeout(refresh, 1_500)
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : String(reason))
      }
    }
    void refresh()
    return () => { active = false; if (timer) window.clearTimeout(timer) }
  }, [jobId, pollVersion])

  const isSettled = job != null && !pending.has(job.status)

  return <main className={`solution-page${isSettled ? ' solution-page-settled' : ''}`}>
    {isSettled && job ? <div className="settled-topbar">
      <SolutionHeading job={job} />
      <ValidationDonationPanel job={job} onDonated={setJob} />
    </div> : <SolutionHeading job={job} />}
    {error && <p className="error" role="alert">{error}</p>}
    {job && <SolutionContent job={job} satelliteTracksRequested={satelliteTracksRequested} requestedObjects={requestedObjects} onRetried={(retried) => {
      setJob(retried)
      setPollVersion((version) => version + 1)
      navigate(`/solutions/${retried.id}${satelliteTracksRequested ? '?satellite_tracks=true' : ''}`)
    }} />}
  </main>
}

function SolutionHeading({ job }: { job: Job | null }) {
  return <header className="solution-heading">
    <div><p className="eyebrow">SOLUTION</p><h1>{job ? titleForStatus(job.status) : 'Loading solution…'}</h1></div>
    {job && <span className={`status ${job.status}`}>{job.status}</span>}
  </header>
}

function titleForStatus(status: Job['status']) {
  if (status === 'queued') return 'Waiting in the queue.'
  if (status === 'solving') return 'Reading the stars.'
  if (status === 'failed') return 'The solve did not converge.'
  return 'The field is solved.'
}

function SolutionContent({ job, satelliteTracksRequested, requestedObjects, onRetried }: { job: Job; satelliteTracksRequested: boolean; requestedObjects: string; onRetried: (job: Job) => void }) {
  const [annotations, setAnnotations] = useState<Annotations | null>(null)
  const [annotationError, setAnnotationError] = useState<string | null>(null)
  const [layers, setLayers] = useState({ ...defaultOverlayLayers, satelliteTracks: satelliteTracksRequested })
  const [hiddenCatalogs, setHiddenCatalogs] = useState<DeepSkyCatalogId[]>([])
  const [showCatalogOutlines, setShowCatalogOutlines] = useState(true)
  const [expanded, setExpanded] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const imageZoom = useImageZoom(stageRef, imageRef, job.solution?.image_width ?? 1, expanded)
  const [previewWidth, setPreviewWidth] = useState(0)
  const fullResolution = useFullResolution(job.preview_url, job.solution?.image_width, imageZoom, previewWidth)
  useEffect(() => {
    let active = true
    if (!job.annotations_url) {
      return () => { active = false }
    }
    const requested = requestedObjects.split(',').map((name) => name.trim()).filter(Boolean)
    getAnnotations(job.annotations_url, satelliteTracksRequested, requested)
      .then((result) => {
        if (active) {
          setAnnotations(result)
          setAnnotationError(null)
        }
      })
      .catch((reason) => {
        if (active) setAnnotationError(reason instanceof Error ? reason.message : String(reason))
      })
    return () => { active = false }
  }, [job.annotations_url, satelliteTracksRequested, requestedObjects])
  const solution = job.solution
  const currentAnnotations = annotations?.job_id === job.id ? annotations : null
  const overlayObjects = currentAnnotations?.objects ?? solution?.objects ?? []
  const overlayCounts = currentAnnotations?.counts ?? countObjects(overlayObjects)
  const overlayAvailability = currentAnnotations?.available
  const minorBodiesNeedCaptureTime = overlayAvailability?.minor_bodies === false
    && currentAnnotations?.capture_time == null
    && currentAnnotations?.catalog_version.split(';').some((version) => version.startsWith('minor-bodies:')) === true
  const satelliteUnavailableReason = satelliteTracksRequested
    ? currentAnnotations?.unavailable_reasons?.satellite_tracks
    : undefined
  const unavailableLayers = overlayAvailability && [
    ['deep_sky', 'Deep sky'],
    ['named_stars', 'Named stars'],
    ['star_identifiers', 'Star identifiers'],
    ['transients', 'Transients'],
    ['minor_bodies', 'Solar system'],
    ['satellite_tracks', 'Satellite tracks'],
  ].filter(([key]) => overlayAvailability[key] === false
    && !(key === 'minor_bodies' && minorBodiesNeedCaptureTime)
    && !(key === 'satellite_tracks' && !satelliteTracksRequested)
    && !(key === 'satellite_tracks' && satelliteUnavailableReason)).map(([, label]) => label)
  const controlAvailability = satelliteTracksRequested
    ? overlayAvailability
    : { ...overlayAvailability, satellite_tracks: false }
  const disabledReasons = {
    ...(minorBodiesNeedCaptureTime ? { minor_bodies: 'Solar system positions require an acquisition time for this image' } : {}),
    ...(!satelliteTracksRequested ? { satellite_tracks: 'Satellite trails were not requested for this solve view' } : {}),
    ...(satelliteUnavailableReason ? { satellite_tracks: satelliteUnavailableReason } : {}),
  }
  // CC BY 4.0 requires the figure data's credit wherever the figures show.
  const constellationCredit = layers.constellations && (currentAnnotations?.constellations?.length ?? 0) > 0
    ? currentAnnotations?.constellation_attribution
    : undefined
  const downloadPng = async () => {
    if (!job.preview_url || !solution || !frameRef.current) return
    setDownloading(true)
    setExportError(null)
    try {
      await downloadRenderedPng(job.preview_url, frameRef.current, solution, job.id, constellationCredit)
    } catch (reason) {
      setExportError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setDownloading(false)
    }
  }
  return <>
    {!solution && <JobMeta job={job} />}
    {job.error && <p className="error">{job.error}</p>}
    {job.status === 'failed' && job.input_available && <RetrySolveForm job={job} onRetried={onRetried} />}
    {job.status === 'failed' && !job.input_available && <p className="expired-note">This image can no longer be retried because its one-day upload retention period has ended. Upload it again to start a new solve.</p>}
    {pending.has(job.status) && <section className="panel waiting"><div className="orbit" aria-hidden="true"><span /></div><p>This durable page refreshes automatically. You can bookmark it or come back later.</p></section>}
    {solution && <>
      {job.preview_url ? <section className="overlay-card">
        <div className="section-heading"><p className="eyebrow">SKY OVERLAY</p></div>
        <OverlayControls
          layers={layers}
          counts={overlayCounts}
          totals={currentAnnotations?.totals}
          available={controlAvailability}
          disabledReasons={disabledReasons}
          objects={overlayObjects}
          hiddenCatalogs={hiddenCatalogs}
          showCatalogOutlines={showCatalogOutlines}
          onChange={setLayers}
          onHiddenCatalogsChange={setHiddenCatalogs}
          onShowCatalogOutlinesChange={setShowCatalogOutlines}
        />
        {unavailableLayers && unavailableLayers.length > 0 && <p className="overlay-warning">Catalog data unavailable for this solution: {unavailableLayers.join(', ')}.</p>}
        {minorBodiesNeedCaptureTime && <p className="overlay-warning">Solar system positions require an acquisition time for this image. The minor-body catalog is installed.</p>}
        {satelliteUnavailableReason && <p className="overlay-warning">{satelliteUnavailableReason}</p>}
        {annotationError && <p className="overlay-warning">Live catalogs could not be refreshed: {annotationError}</p>}
        {exportError && <p className="overlay-warning">PNG rendering failed: {exportError}</p>}
        <div
          ref={stageRef}
          className={`image-stage${expanded ? ' expanded' : ''}`}
          role={expanded ? 'dialog' : 'button'}
          tabIndex={expanded ? undefined : 0}
          aria-modal={expanded || undefined}
          aria-label={expanded ? 'Expanded astronomical image overlay' : 'Expand image'}
          onClick={() => { if (!expanded) setExpanded(true) }}
          onKeyDown={(event) => {
            if (!expanded && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault()
              setExpanded(true)
            }
          }}
        >
          {expanded && <button className="overlay-close" type="button" onClick={() => setExpanded(false)}>Close</button>}
          {expanded && <ZoomControls zoom={imageZoom} />}
          <div
            className={`sky-frame${imageZoom.zoom > 1 ? ' zoomed' : ''}`}
            ref={frameRef}
            style={imageZoom.zoom > 1 ? {
              position: 'absolute',
              left: '50%',
              top: '50%',
              maxWidth: 'none',
              transform: `translate(calc(-50% + ${imageZoom.offset.x}px), calc(-50% + ${imageZoom.offset.y}px))`,
            } : undefined}
          >
            <img
              ref={imageRef}
              src={fullResolution ?? job.preview_url}
              alt="Uploaded astronomical image"
              draggable={false}
              onLoad={(event) => { if (!fullResolution) setPreviewWidth(event.currentTarget.naturalWidth) }}
              style={imageZoom.zoom > 1 && imageZoom.fitted ? {
                width: imageZoom.fitted.width * imageZoom.zoom,
                height: imageZoom.fitted.height * imageZoom.zoom,
                maxWidth: 'none',
                maxHeight: 'none',
              } : undefined}
            />
            <AstroOverlay solution={solution} objects={overlayObjects} satelliteTracks={currentAnnotations?.satellite_tracks ?? []} constellations={currentAnnotations?.constellations ?? []} constellationAttribution={currentAnnotations?.constellation_attribution} layers={layers} hiddenCatalogs={hiddenCatalogs} showCatalogOutlines={showCatalogOutlines} zoom={overlayZoom(imageZoom, solution.image_width)} />
            <SkyPointer key={expanded ? 'expanded' : 'framed'} solution={solution} frameRef={frameRef} pinnable={expanded} tapsFrom={stageRef} />
          </div>
        </div>
        {(currentAnnotations?.satellite_tracks?.length ?? 0) > 0 && <SatelliteTrackDetails annotations={currentAnnotations!} />}
        <div className="overlay-footer">
          <div>
            <p className="retention-note">The SVG annotations are rendered interactively over the image. {job.validation_donation ? 'This contributed image is retained in Seiza’s long-term validation set.' : 'The temporary image expires after one day; WCS and catalog metadata remain available.'}</p>
            {constellationCredit && <p className="constellation-credit">Constellation figures: {constellationCredit}</p>}
          </div>
          <div className="overlay-actions overlay-actions-below"><button className="button small" type="button" disabled={downloading} onClick={() => void downloadPng()}>{downloading ? 'Rendering…' : 'Download rendered PNG'}</button></div>
        </div>
      </section> : !job.input_available && <p className="expired-note">The uploaded image and visual overlay have been deleted after their one-day retention period. The complete WCS solution remains below.</p>}
      <JobMeta job={job} />
      <section className="metric-grid">
        <Metric label="Center RA" value={`${solution.center_ra_deg.toFixed(8)}°`} />
        <Metric label="Center Dec" value={`${solution.center_dec_deg.toFixed(8)}°`} />
        <Metric label="Pixel scale" value={`${solution.pixel_scale_arcsec_per_pixel.toFixed(5)}″/px`} />
        <Metric label="Fit quality" value={`${solution.matched_stars} stars · ${solution.rms_arcsec.toFixed(4)}″ RMS`} />
      </section>
      {solution.statistics && <SolverStatistics job={job} />}
      <WcsDetails job={job} />
      <ValidationDonationReminder job={job} />
      {job.status === 'succeeded' && job.input_available && <details className="resolve-again-details">
        <summary>Re-solve this retained image with different settings</summary>
        <RetrySolveForm job={job} onRetried={onRetried} />
      </details>}
    </>}
  </>
}

/** Screen pixels labels grow to while zooming, before they hold their size. */
const ZOOMED_LABEL_PX = 12

/**
 * The zoom to tell the overlay, so its labels stay beside their objects as
 * the image grows: they grow with it until they are ZOOMED_LABEL_PX tall on
 * screen (or keep their fitted size, if that is larger), then hold.
 */
function overlayZoom(zoom: ImageZoom, imageWidth: number) {
  if (zoom.zoom <= 1 || !zoom.fitted) return 1
  const fittedLabelPx = labelFontSize(imageWidth) * zoom.fitted.width / imageWidth
  const grown = fittedLabelPx * zoom.zoom
  return grown / Math.min(grown, Math.max(fittedLabelPx, ZOOMED_LABEL_PX))
}

/** Zoom buttons for the expanded image: out, the magnification, in, and fit. */
function ZoomControls({ zoom }: { zoom: ImageZoom }) {
  const stop = (event: ReactMouseEvent) => event.stopPropagation()
  return <div className="zoom-controls" role="group" aria-label="Zoom" onClick={stop}>
    <button type="button" aria-label="Zoom out" disabled={zoom.zoom <= 1} onClick={() => zoom.zoomBy(1 / 1.5)}>−</button>
    <output aria-label="Magnification">{zoom.zoom < 10 ? zoom.zoom.toFixed(1) : Math.round(zoom.zoom)}×</output>
    <button type="button" aria-label="Zoom in" disabled={zoom.zoom >= zoom.maxZoom} onClick={() => zoom.zoomBy(1.5)}>+</button>
    <button type="button" className="zoom-fit" disabled={zoom.zoom <= 1} onClick={zoom.reset}>Fit</button>
  </div>
}

/**
 * The full-resolution image, once zooming has magnified the preview past
 * its own pixels: the preview is at most 1,800 pixels across. Until it
 * loads, and for images no larger than their preview, the preview serves.
 */
function useFullResolution(
  previewUrl: string | null | undefined,
  imageWidth: number | undefined,
  zoom: ImageZoom,
  preview: number,
) {
  const [loaded, setLoaded] = useState<{ preview: string, url: string } | null>(null)
  const needed = Boolean(previewUrl && imageWidth && zoom.fitted && preview > 0
    && imageWidth > preview && zoom.fitted.width * zoom.zoom > preview * 1.1)
  useEffect(() => {
    if (!needed || !previewUrl || loaded?.preview === previewUrl) return
    const separator = previewUrl.includes('?') ? '&' : '?'
    const url = `${previewUrl}${separator}full=true`
    const image = new Image()
    let active = true
    image.onload = () => { if (active) setLoaded({ preview: previewUrl, url }) }
    image.src = url
    return () => { active = false }
  }, [needed, previewUrl, loaded])
  return loaded && loaded.preview === previewUrl ? loaded.url : null
}

function JobMeta({ job }: { job: Job }) {
  return <section className="job-meta">
    <div><span>File</span><strong>{job.original_filename}</strong></div>
    <div><span>Submitted</span><strong>{new Date(job.created_at).toLocaleString()}</strong></div>
    <div><span>Total solve time</span><strong>{job.solve_time_ms != null ? formatDurationMs(job.solve_time_ms) : job.status === 'solving' ? 'Timing…' : job.status === 'queued' ? 'Waiting for worker' : 'Not recorded'}</strong></div>
    <div><span>Image retention</span><strong>{job.validation_donation ? 'contributed for long-term validation' : job.input_available ? `until ${new Date(job.input_expires_at).toLocaleString()}` : 'expired and deleted'}</strong></div>
  </section>
}

function SolverStatistics({ job }: { job: Job }) {
  const solution = job.solution!
  const stats = solution.statistics!
  const matchYield = stats.detected_stars > 0
    ? `${solution.matched_stars}/${stats.detected_stars} · ${(solution.matched_stars / stats.detected_stars * 100).toFixed(1)}%`
    : 'No detections'
  const indexDetail = stats.blind_index_patterns != null
    ? ` · ${stats.blind_index_patterns.toLocaleString()} blind-index patterns`
    : ''
  const scaleRange = stats.blind_scale_range
    ? ` · scale ${stats.blind_scale_range.map((bound) => bound.toPrecision(3)).join('–')}″/px`
    : ''
  const strategy = stats.mode === 'blind'
    ? stats.hint_source === 'exif'
      ? `Blind solve · EXIF ${stats.hint_keywords?.join(', ') ?? 'focal length'}`
      : 'Blind solve'
    : stats.hint_source === 'fits_header'
      ? `Hinted · FITS ${stats.hint_keywords?.join(', ') ?? 'headers'}`
      : stats.hint_source === 'xisf_header'
        ? `Hinted · XISF ${stats.hint_keywords?.join(', ') ?? 'headers'}`
        : 'Hinted solve'
  return <section className="solver-stats">
    <div className="section-heading"><div><p className="eyebrow">SOLVER TELEMETRY</p><h2>Nerd stats</h2></div></div>
    <div className="metric-grid">
      <Metric label="Solver pipeline" value={formatDurationMs(stats.total_ms)} />
      <Metric label="Strategy" value={strategy} />
      <Metric label="Detected stars" value={stats.detected_stars.toLocaleString()} />
      <Metric label="Match yield" value={matchYield} />
    </div>
    <p className="solver-phase-breakdown">
      Decode {formatDurationMs(stats.decode_ms)} · detect {formatDurationMs(stats.detection_ms)} · search and fit {formatDurationMs(stats.search_ms)} · {solution.image_width.toLocaleString()}×{solution.image_height.toLocaleString()} px · {stats.catalog_stars.toLocaleString()} catalog stars{indexDetail}{scaleRange}
    </p>
  </section>
}

function ValidationDonationPanel({ job, onDonated }: { job: Job; onDonated: (job: Job) => void }) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (job.validation_donation) {
    return <section className="donation-cta donated-cta" id="validation-donation">
      <details className="donation-details">
        <summary><span className="donation-cta-copy"><span className="eyebrow">VALIDATION SET</span><strong>Contributed to Seiza’s validation set</strong></span><span className="donation-cta-action">View details</span></summary>
        <div className="donation-form">
          <p>Seiza will retain this image under the grant accepted on {new Date(job.validation_donation.donated_at).toLocaleString()}. You still own it.</p>
          {job.validation_donation.solve_is_invalid && <p className="donation-invalid"><strong>Invalid solve</strong>This result was marked invalid for validation.</p>}
          {job.validation_donation.comment && <p className="donation-comment"><strong>Your note</strong>{job.validation_donation.comment}</p>}
        </div>
      </details>
    </section>
  }

  if (!job.input_available) {
    return <section className="donation-cta unavailable-cta" id="validation-donation">
      <span className="donation-cta-copy"><span className="eyebrow">VALIDATION SET</span><strong>Image no longer available to contribute</strong></span>
    </section>
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSubmitting(true)
    setError(null)
    try {
      onDonated(await donateValidationImage(
        job.id,
        String(form.get('validation_comment') ?? ''),
        form.get('validation_solve_is_invalid') === 'on',
        form.get('validation_license_agreed') === 'on',
      ))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Image contribution failed')
      setSubmitting(false)
    }
  }

  return <section className="donation-cta" id="validation-donation">
    <details className="donation-details">
      <summary><span className="donation-cta-copy"><span className="eyebrow">VALIDATION SET</span><strong>Help improve Seiza with this image</strong></span><span className="donation-cta-action">Review contribution</span></summary>
      <div className="donation-form">
        <p className="donation-intro">Ordinary uploads remain yours and are deleted after about one day. If you opt in here, Seiza will keep this image for its long-term validation and training set. A note about why the solve succeeded or failed is optional.</p>
        <form onSubmit={onSubmit}>
          <label>Optional comment<textarea name="validation_comment" maxLength={2000} rows={4} placeholder="What makes this image useful for solver validation?" /></label>
          <label className="validation-quality">
            <input name="validation_solve_is_invalid" type="checkbox" />
            <span><strong>Mark this solve result as invalid</strong><small>Use this for an incorrect WCS, a false positive, or a failed solve that should have succeeded.</small></span>
          </label>
          <label className="license-consent">
            <input name="validation_license_agreed" type="checkbox" required />
            <span><strong>I attest that I own this image or have authority to contribute it.</strong><small>I keep ownership and give Seiza and its maintainers permission to retain, copy, and process this image as part of Seiza’s validation set, only to test, validate, debug, and improve the Seiza plate solver, including training and evaluating solver-related models. Seiza will not make the validation set public, sell the image, or use it for unrelated purposes.</small></span>
          </label>
          <button className="button" disabled={submitting}>{submitting ? 'Contributing image…' : 'Contribute image for validation'}</button>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
      </div>
    </details>
  </section>
}

function ValidationDonationReminder({ job }: { job: Job }) {
  if (job.validation_donation) {
    return <aside className="donation-reminder"><span>Thank you—this solved image is part of Seiza’s long-term validation set.</span><a href="#validation-donation">View contribution details ↑</a></aside>
  }
  if (!job.input_available) return null
  return <aside className="donation-reminder"><span>Help improve future solves by contributing this field to Seiza’s validation set.</span><a href="#validation-donation">Contribute this solved image ↑</a></aside>
}

function RetrySolveForm({ job, onRetried }: { job: Job; onRetried: (job: Job) => void }) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    let options: SolveOptions
    try {
      options = solveOptionsFromForm(new FormData(event.currentTarget), job.options)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      onRetried(await resolveSolve(job.id, options))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Retry failed')
      setSubmitting(false)
    }
  }

  return <section className="panel retry-panel">
    <div className="section-heading">
      <div><p className="eyebrow">TRY AGAIN</p><h2>Re-solve the retained image</h2></div>
      <span className="no-upload-badge">No re-upload</span>
    </div>
    <p className="retry-intro">Add a position or scale hint to queue a retained copy of this image. The original result stays unchanged and the new solve receives its own private URL. {job.validation_donation ? 'The contributed validation copy remains available as the source image.' : 'The copied image receives a fresh one-day retention window.'}</p>
    <form onSubmit={onSubmit}>
      <SolveOptionsFields defaults={job.options} />
      <button className="button" disabled={submitting}>{submitting ? 'Starting re-solve…' : 'Re-solve retained image'}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  </section>
}

async function downloadRenderedPng(
  previewUrl: string,
  frame: HTMLDivElement,
  solution: NonNullable<Job['solution']>,
  jobId: string,
  constellationCredit?: string,
) {
  const separator = previewUrl.includes('?') ? '&' : '?'
  const response = await fetch(`${previewUrl}${separator}full=true`)
  if (!response.ok) throw new Error(`Full-resolution image request failed (${response.status})`)
  const overlay = frame.querySelector('svg')
  if (!overlay) throw new Error('The overlay is not ready.')
  const seizaMark = await loadImage('/seiza-mark.png?watermark=1')
  const png = await renderOverlayPng({
    background: await response.blob(),
    // The overlay's CSS clip to the picture inside any bands carries into
    // the serialized SVG.
    overlay,
    width: solution.image_width,
    height: solution.image_height,
    decorate: (context, size) => {
      const plaque = drawSeizaWatermark(context, seizaMark, size.width, size.height)
      if (constellationCredit) drawCredit(context, constellationCredit, size.width, size.height, plaque)
    },
  })
  downloadBlob(png, `seiza-solution-${jobId}.png`)
}

/**
 * Draw a licence credit along the bottom left of an exported PNG, readable at
 * the image's size and clear of the watermark plaque: beside it when it fits,
 * otherwise above it.
 */
function drawCredit(
  context: CanvasRenderingContext2D,
  text: string,
  width: number,
  height: number,
  plaque: { x: number, y: number, margin: number },
) {
  const fontSize = Math.max(11, Math.round(Math.min(width, height) * 0.014))
  context.save()
  context.font = `500 ${fontSize}px ui-sans-serif, system-ui, sans-serif`
  const padding = fontSize * 0.45
  const textWidth = context.measureText(text).width
  const besidePlaque = plaque.margin + textWidth + padding * 2 <= plaque.x - plaque.margin
  const bottom = besidePlaque ? height - plaque.margin : plaque.y - plaque.margin
  const lines = textWidth + padding * 2 <= width - plaque.margin * 2
    ? [text]
    : splitInTwo(text)
  const lineHeight = fontSize * 1.3
  const boxWidth = Math.max(...lines.map((line) => context.measureText(line).width)) + padding * 2
  const boxHeight = lineHeight * lines.length + padding
  const x = plaque.margin
  const y = bottom - boxHeight
  context.fillStyle = 'rgba(4, 12, 18, .78)'
  context.fillRect(x, y, boxWidth, boxHeight)
  context.fillStyle = '#d7e3ea'
  context.textBaseline = 'alphabetic'
  lines.forEach((line, index) => {
    context.fillText(line, x + padding, y + padding / 2 + lineHeight * (index + 1) - fontSize * 0.3)
  })
  context.restore()
}

function splitInTwo(text: string) {
  const middle = text.length / 2
  const breaks = [...text.matchAll(/, /g)].map((match) => match.index! + 1)
  if (breaks.length === 0) return [text]
  const at = breaks.reduce((best, index) => Math.abs(index - middle) < Math.abs(best - middle) ? index : best)
  return [text.slice(0, at), text.slice(at + 1)]
}

function drawSeizaWatermark(
  context: CanvasRenderingContext2D,
  logo: HTMLImageElement,
  width: number,
  height: number,
): { x: number, y: number, margin: number } {
  let scale = Math.max(0.4, Math.min(width / 1_600, height / 1_200, 3.5))
  const measure = () => {
    context.font = `700 ${Math.round(27 * scale)}px ui-sans-serif, system-ui, sans-serif`
    const titleWidth = context.measureText('Solved with Seiza').width
    context.font = `600 ${Math.round(20 * scale)}px ui-sans-serif, system-ui, sans-serif`
    const urlWidth = context.measureText('seiza.fyi').width
    return Math.max(titleWidth, urlWidth)
  }
  const naturalWidth = () => 22 * scale + 64 * scale + 18 * scale + measure() + 24 * scale
  if (naturalWidth() > width * 0.92) scale *= width * 0.92 / naturalWidth()

  const padding = 18 * scale
  const logoSize = 64 * scale
  const gap = 16 * scale
  const textWidth = measure()
  const plaqueWidth = padding + logoSize + gap + textWidth + padding
  const plaqueHeight = Math.max(logoSize + padding * 1.2, 94 * scale)
  const margin = Math.max(8, Math.min(width, height) * 0.018)
  const x = width - plaqueWidth - margin
  const y = height - plaqueHeight - margin
  const radius = 13 * scale

  context.save()
  context.beginPath()
  context.roundRect(x, y, plaqueWidth, plaqueHeight, radius)
  context.fillStyle = 'rgba(4, 12, 18, .84)'
  context.fill()
  context.strokeStyle = 'rgba(125, 219, 232, .72)'
  context.lineWidth = Math.max(1, 1.5 * scale)
  context.stroke()
  context.drawImage(logo, x + padding, y + (plaqueHeight - logoSize) / 2, logoSize, logoSize)

  const textX = x + padding + logoSize + gap
  context.textBaseline = 'alphabetic'
  context.font = `700 ${Math.round(27 * scale)}px ui-sans-serif, system-ui, sans-serif`
  context.fillStyle = '#f5f8f7'
  context.fillText('Solved with Seiza', textX, y + plaqueHeight * 0.48)
  context.font = `600 ${Math.round(20 * scale)}px ui-sans-serif, system-ui, sans-serif`
  context.fillStyle = '#f2c66d'
  context.fillText('seiza.fyi', textX, y + plaqueHeight * 0.75)
  context.restore()
  return { x, y, margin }
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('The browser could not decode a rendered image layer.'))
    image.src = url
  })
}

function countObjects(objects: OverlayObject[]) {
  const counts: Record<string, number> = {}
  for (const object of objects) {
    const layer = object.kind === 'field-star'
      ? 'field_stars'
      : object.kind === 'identified-star'
        ? 'star_identifiers'
      : object.kind === 'star' || object.kind === 'double-star'
        ? 'named_stars'
        : object.kind === 'transient'
          ? 'transients'
          : object.kind === 'comet' || object.kind === 'asteroid'
            ? 'minor_bodies'
            : 'deep_sky'
    counts[layer] = (counts[layer] ?? 0) + 1
  }
  counts.historical_transients = objects.filter((object) => object.kind === 'transient' && object.near_capture === false).length
  return counts
}

function SatelliteTrackDetails({ annotations }: { annotations: Annotations }) {
  const tracks = annotations.satellite_tracks ?? []
  const search = annotations.satellite_search
  const pixelAligned = search?.pixel_aligned ?? tracks.filter((track) => track.pixel_alignment?.status === 'detected').length
  return <details className="satellite-track-details">
    <summary>Predicted satellite crossings · {tracks.length}</summary>
    <p className="solve-control-note">Orbital paths remain predictions. A pixel match means the image supports a nearby trail; satellite identity remains a candidate association.</p>
    <div className="satellite-track-list">
      {tracks.map((track) => {
        const alignment = track.pixel_alignment
        const evidence = alignment?.status === 'detected'
          ? 'pixel match'
          : alignment?.status === 'not_evaluated'
            ? 'pixel check unavailable'
            : 'prediction only'
        return <div key={track.stable_id}>
          <div>{track.norad_id == null
            ? <strong>{track.label}</strong>
            : <a className="satellite-info-link" href={`https://www.n2yo.com/satellite/?s=${encodeURIComponent(track.norad_id)}`} target="_blank" rel="noopener noreferrer" title={`View NORAD ${track.norad_id} satellite information`}><strong>{track.label}</strong><span aria-hidden="true"> ↗</span></a>}
            <span>{track.cospar_id ? `${track.cospar_id} · ` : ''}elements {formatSignedAge(track.element_age_seconds)} from exposure</span></div>
          <div className="satellite-track-metrics">
            <span className={`satellite-evidence ${alignment?.status ?? 'not_evaluated'}`}>{evidence}</span>
            <span className={`satellite-risk ${track.risk.level}`}>{track.risk.level} trail risk</span>
            {alignment?.status === 'detected' && <span>{alignment.contrast_sigma.toFixed(1)}σ contrast · {Math.round(alignment.continuity * 100)}% continuity</span>}
            <span>{Math.round(track.risk.maximum_sunlight_fraction * 100)}% sunlit</span>
            <span>{track.risk.maximum_elevation_deg.toFixed(1)}° peak elevation</span>
            <span>{track.risk.minimum_range_km.toLocaleString(undefined, { maximumFractionDigits: 0 })} km nearest range</span>
          </div>
        </div>
      })}
    </div>
    {search?.pixel_alignment_attempted && <p className="satellite-search-note">{pixelAligned > 0 ? `Pixel evidence supports ${pixelAligned} of ${tracks.length} predicted crossing${tracks.length === 1 ? '' : 's'}.` : 'The pixel corridor check found no matching trails.'}</p>}
    {search?.pixel_alignment_error && <p className="satellite-search-note satellite-alignment-warning">{search.pixel_alignment_error}</p>}
    {search && <p className="satellite-search-note">Checked {search.elements_considered.toLocaleString()} orbital records{search.stale_elements > 0 ? ` · ${search.stale_elements.toLocaleString()} outside the seven-day propagation window` : ''}{search.propagation_failures > 0 ? ` · ${search.propagation_failures.toLocaleString()} propagation failures` : ''}.</p>}
  </details>
}

function formatSignedAge(seconds: number) {
  const absoluteHours = Math.abs(seconds) / 3600
  const amount = absoluteHours >= 48
    ? `${(absoluteHours / 24).toFixed(1)} days`
    : `${absoluteHours.toFixed(1)} hours`
  return seconds < 0 ? `${amount} after exposure` : `${amount} before exposure`
}

function formatOrientation(coordinates: PixelCoordinates | undefined) {
  if (!coordinates || coordinates.orientation_applied === 1) return ''
  const [width, height] = coordinates.original_dimensions
  return ` · upright from ${width} × ${height} px stored (EXIF orientation ${coordinates.orientation_applied})`
}

function formatObserver(options: SolveOptions) {
  if (options.observer_latitude_deg != null && options.observer_longitude_deg != null) {
    const altitude = options.observer_altitude_m == null ? '' : ` · ${options.observer_altitude_m.toLocaleString()} m`
    return `${options.observer_latitude_deg.toFixed(5)}°, ${options.observer_longitude_deg.toFixed(5)}°${altitude}`
  }
  if (options.observer_itrf_m) {
    return `ITRF ${options.observer_itrf_m.map((coordinate) => coordinate.toFixed(1)).join(', ')} m`
  }
  return 'Not recorded'
}

function WcsDetails({ job }: { job: Job }) {
  const solution = job.solution!
  const wcs = solution.wcs
  const sip = wcs.sip
  const forwardTerms = sip ? sip.a.length + sip.b.length : 0
  const inverseTerms = sip ? sip.ap.length + sip.bp.length : 0
  return <section className="wcs-card">
    <div className="section-heading"><div><p className="eyebrow">WORLD COORDINATE SYSTEM</p><h2>Complete WCS calibration</h2></div>{job.wcs_url && <a className="button small" href={job.wcs_url}>Download .wcs</a>}</div>
    <div className="wcs-grid">
      <DataPair label="Projection" value={`${wcs.ctype[0]} / ${wcs.ctype[1]}`} />
      <DataPair label="Reference frame" value={`${wcs.radesys} · equinox ${wcs.equinox.toFixed(1)}`} />
      <DataPair label="CRVAL" value={`${format(wcs.crval[0])}, ${format(wcs.crval[1])} deg`} />
      <DataPair label="CRPIX (zero-indexed)" value={`${format(wcs.crpix[0])}, ${format(wcs.crpix[1])} px`} />
      <DataPair label="Image dimensions" value={`${solution.image_width} × ${solution.image_height} px${formatOrientation(solution.pixel_coordinates)}`} />
      <DataPair label="Units" value={`${wcs.cunit[0]} / ${wcs.cunit[1]}`} />
      <DataPair label="Distortion model" value={sip ? `SIP order ${sip.order} · ${forwardTerms} forward + ${inverseTerms} inverse coefficients` : 'Linear TAN · no SIP distortion'} />
      <DataPair label="Capture time" value={solution.capture_time ? new Date(solution.capture_time).toLocaleString() : 'Not recorded'} />
      <DataPair label="Exposure" value={job.options.exposure_seconds != null ? `${job.options.exposure_seconds.toLocaleString()} seconds` : 'Not recorded'} />
      <DataPair label="Observer" value={formatObserver(job.options)} />
      <DataPair label="Annotation catalog" value={solution.catalog_version ?? 'Not configured'} />
    </div>
    <div className="matrix-wrap">
      <h3>CD matrix <small>degrees per pixel</small></h3>
      <code>{formatScientific(wcs.cd[0][0])} &nbsp; {formatScientific(wcs.cd[0][1])}<br />{formatScientific(wcs.cd[1][0])} &nbsp; {formatScientific(wcs.cd[1][1])}</code>
    </div>
    {sip && <details className="sip-records">
      <summary>SIP coefficient records <span>{sip.a.length + sip.b.length + sip.ap.length + sip.bp.length} values</span></summary>
      <p>Forward <code>A/B</code> terms correct pixel offsets before the CD matrix. Inverse <code>AP/BP</code> terms map tangent-plane offsets back to pixels.</p>
      <div className="sip-record-grid">
        <SipCoefficientSet name="A" values={sip.a} />
        <SipCoefficientSet name="B" values={sip.b} />
        <SipCoefficientSet name="AP" values={sip.ap} />
        <SipCoefficientSet name="BP" values={sip.bp} />
      </div>
    </details>}
    <div className="footprint-wrap">
      <h3>ICRS footprint <small>RA, Dec in degrees</small></h3>
      <ol>{solution.footprint.map(([ra, dec], index) => <li key={index}><span>Corner {index + 1}</span><code>{format(ra)}, {format(dec)}</code></li>)}</ol>
    </div>
    {solution.objects.length > 0 && <details className="object-list"><summary>{solution.objects.length} catalog objects in field</summary><ul>{solution.objects.map((object, index) => <li key={`${object.name}-${index}`}><strong>{object.common_name || object.name}</strong><span>{object.name} · {object.kind}{object.mag == null ? '' : ` · mag ${object.mag.toFixed(1)}`}</span></li>)}</ul></details>}
  </section>
}

function SipCoefficientSet({ name, values }: { name: string; values: Array<[number, number, number]> }) {
  return <section><h4>{name}</h4><code>{values.map(([p, q, value]) => `${name}_${p}_${q} = ${formatScientific(value)}`).join('\n')}</code></section>
}

function format(value: number) { return value.toFixed(10) }
function formatScientific(value: number) { return value.toExponential(12) }
function formatDurationMs(value: number) {
  if (value < 1) return `${value.toFixed(2)} ms`
  if (value < 1_000) return `${value.toFixed(value < 10 ? 2 : 1)} ms`
  if (value < 60_000) return `${(value / 1_000).toFixed(value < 10_000 ? 2 : 1)} s`
  const minutes = Math.floor(value / 60_000)
  return `${minutes}m ${((value % 60_000) / 1_000).toFixed(1)}s`
}
function Metric({ label, value }: { label: string; value: string }) { return <div><span>{label}</span><strong>{value}</strong></div> }
function DataPair({ label, value }: { label: string; value: string }) { return <div><dt>{label}</dt><dd>{value}</dd></div> }

function SignInPage({
  accountsEnabled,
  account,
  solveEnabled,
  publicApiSolves,
  onAuthenticated,
}: {
  accountsEnabled: boolean
  account: AccountDetails | null
  solveEnabled: boolean
  publicApiSolves: boolean
  onAuthenticated: () => Promise<AccountDetails | null>
}) {
  const linkToken = new URLSearchParams(window.location.search).get('token')
  const [email, setEmail] = useState('')
  const [challengeId, setChallengeId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [resendAt, setResendAt] = useState<number | null>(null)
  const [resendClock, setResendClock] = useState(() => Date.now())
  const resendSeconds = resendAt === null ? 0 : Math.max(0, Math.ceil((resendAt - resendClock) / 1_000))

  useEffect(() => {
    if (resendAt === null || resendAt <= Date.now()) return
    const timer = window.setInterval(() => {
      const now = Date.now()
      setResendClock(now)
      if (now >= resendAt) window.clearInterval(timer)
    }, 1_000)
    return () => window.clearInterval(timer)
  }, [resendAt])

  async function finish(request: Parameters<typeof completeEmailSignIn>[0]) {
    setSubmitting(true)
    setError(null)
    try {
      await completeEmailSignIn(request)
      await onAuthenticated()
      window.history.replaceState({}, '', '/account')
      window.dispatchEvent(new PopStateEvent('popstate'))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Sign-in failed')
      setSubmitting(false)
    }
  }

  async function requestEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const started = await startEmailSignIn(email)
      setChallengeId(started.challenge_id)
      const parsedResendAt = Date.parse(started.resend_at)
      setResendAt(Number.isNaN(parsedResendAt) ? Date.now() + 60_000 : parsedResendAt)
      setResendClock(Date.now())
      setNotice('Check your email for a sign-in link or enter the eight-digit code below.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Email sign-in is unavailable')
    } finally {
      setSubmitting(false)
    }
  }

  async function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const code = String(new FormData(event.currentTarget).get('code') ?? '').replaceAll(' ', '')
    if (!challengeId) return
    await finish({ email, challenge_id: challengeId, code })
  }

  async function authenticateWithPasskey() {
    setSubmitting(true)
    setError(null)
    try {
      await signInWithPasskey()
      await onAuthenticated()
      window.history.replaceState({}, '', '/account')
      window.dispatchEvent(new PopStateEvent('popstate'))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Passkey sign-in failed')
      setSubmitting(false)
    }
  }

  if (!accountsEnabled) {
    return <main className="narrow-page auth-page"><section className="empty-state"><p className="eyebrow">ACCOUNTS</p><h1>Sign-in is not enabled here.</h1><p className="intro">{solveEnabled ? 'This Seiza deployment currently accepts browser solves without an account.' : publicApiSolves ? 'This Seiza deployment accepts public API solves, but not browser uploads.' : 'This Seiza deployment is not accepting public solve submissions.'}</p>{solveEnabled && <Link to="/solve" className="button">Plate-solve an image</Link>}{publicApiSolves && !solveEnabled && <Link to="/docs/api" className="button">Use the API</Link>}</section></main>
  }
  if (account) {
    return <main className="narrow-page auth-page"><section className="empty-state"><p className="eyebrow">SIGNED IN</p><h1>You are already signed in.</h1><p className="intro">Signed in as {account.account.email}.</p><Link to="/account" className="button">Open your account</Link></section></main>
  }
  if (linkToken) {
    return <main className="narrow-page auth-page"><header className="page-heading"><p className="eyebrow">EMAIL VERIFIED</p><h1>Finish signing in.</h1><p className="intro">The link is valid for one sign-in. Continue only if you requested it.</p></header><section className="panel auth-panel"><button className="button" disabled={submitting} onClick={() => void finish({ link_token: linkToken })}>{submitting ? 'Signing in…' : 'Continue sign-in'}</button>{error && <p className="error" role="alert">{error}</p>}</section></main>
  }

  return <main className="narrow-page auth-page">
    <header className="page-heading"><p className="eyebrow">YOUR SEIZA ACCOUNT</p><h1>Sign in to Seiza.</h1><p className="intro">Use a passkey when one is already connected to your account, or verify your email to sign in and set one up.</p></header>
    <div className="auth-grid">
      <section className="panel auth-panel passkey-first">
        <p className="eyebrow">RECOMMENDED</p><h2>Use a passkey</h2>
        <p>Passkeys are phishing-resistant and do not require a password. Your device can offer a passkey already connected to this Seiza account.</p>
        <button className="button" disabled={submitting} onClick={() => void authenticateWithPasskey()}>{submitting ? 'Waiting for passkey…' : 'Use a passkey'}</button>
        {error && <p className="error" role="alert">{error}</p>}
      </section>
      <section className="panel auth-panel">
        <p className="eyebrow">EMAIL VERIFICATION</p><h2>Send a link and code</h2>
        <form onSubmit={requestEmail}>
          <label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <button className="button secondary" disabled={submitting || resendSeconds > 0}>{submitting ? 'Sending…' : resendSeconds > 0 ? `Send another email (${resendSeconds}s)` : challengeId ? 'Send another email' : 'Email me a sign-in link'}</button>
        </form>
        {notice && <p className="success-note" role="status">{notice}</p>}
        {challengeId && <form className="code-form" onSubmit={submitCode}>
          <label>Eight-digit code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{8,15}" required placeholder="12345678" /></label>
          <button className="button" disabled={submitting}>{submitting ? 'Verifying…' : 'Verify and sign in'}</button>
        </form>}
        {error && <p className="error" role="alert">{error}</p>}
      </section>
    </div>
  </main>
}

function AccountPage({
  accountsEnabled,
  account,
  accountChecked,
  onAccountChanged,
}: {
  accountsEnabled: boolean
  account: AccountDetails | null
  accountChecked: boolean
  onAccountChanged: () => Promise<AccountDetails | null>
}) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reauthRequired, setReauthRequired] = useState(false)
  const [passkeyLabel, setPasskeyLabel] = useState('This device')
  const [apiKeyName, setApiKeyName] = useState('Observatory')
  const [apiKeyRead, setApiKeyRead] = useState(true)
  const [apiKeySubmit, setApiKeySubmit] = useState(true)
  const [createdApiToken, setCreatedApiToken] = useState<string | null>(null)
  const [solveHistory, setSolveHistory] = useState<{
    accountId: string
    solves: AccountSolve[] | null
    error: string | null
  } | null>(null)
  const accountId = account?.account.id
  const currentHistory = solveHistory?.accountId === accountId ? solveHistory : null
  const solves = currentHistory?.solves ?? null
  const historyError = currentHistory?.error ?? null

  useEffect(() => {
    if (!accountsEnabled || !accountId) return
    let active = true
    getAccountSolves().then((history) => {
      if (active) setSolveHistory({ accountId, solves: history, error: null })
    }).catch((reason) => {
      if (active) setSolveHistory({ accountId, solves: null, error: reason instanceof Error ? reason.message : 'Solve history failed to load' })
    })
    return () => { active = false }
  }, [accountsEnabled, accountId])

  async function signOut(all: boolean) {
    setSubmitting(true)
    setError(null)
    try {
      await logout(all)
      await onAccountChanged()
      navigate('/signin')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Sign-out failed')
      setSubmitting(false)
    }
  }

  // Passkey and API-key changes require a session verified within the last
  // ten minutes; the server refuses older sessions with 403.
  function reportSecurityError(reason: unknown, fallback: string) {
    if (reason instanceof ApiError && reason.status === 403) {
      setReauthRequired(true)
      return
    }
    setError(reason instanceof Error ? reason.message : fallback)
  }

  async function addPasskey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    setReauthRequired(false)
    try {
      await registerPasskey(passkeyLabel)
      await onAccountChanged()
    } catch (reason) {
      reportSecurityError(reason, 'Passkey setup failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function removePasskey(passkeyId: string) {
    setSubmitting(true)
    setError(null)
    setReauthRequired(false)
    try {
      await revokePasskey(passkeyId)
      await onAccountChanged()
    } catch (reason) {
      reportSecurityError(reason, 'Passkey removal failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function addApiKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    setReauthRequired(false)
    setCreatedApiToken(null)
    try {
      const scopes = [apiKeyRead && 'solve:read', apiKeySubmit && 'solve:submit'].filter((scope): scope is string => Boolean(scope))
      const created = await createApiKey(apiKeyName, scopes)
      setCreatedApiToken(created.token)
      await onAccountChanged()
    } catch (reason) {
      reportSecurityError(reason, 'API key creation failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function removeApiKey(keyId: string) {
    setSubmitting(true)
    setError(null)
    setReauthRequired(false)
    try {
      await revokeApiKey(keyId)
      await onAccountChanged()
    } catch (reason) {
      reportSecurityError(reason, 'API key revocation failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function removeSession(sessionId: string) {
    setSubmitting(true)
    setError(null)
    try {
      await revokeSession(sessionId)
      await onAccountChanged()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Session revocation failed')
    } finally {
      setSubmitting(false)
    }
  }

  if (!accountChecked) return <main className="narrow-page auth-page"><p className="intro">Loading account…</p></main>
  if (!accountsEnabled || !account) {
    return <main className="narrow-page auth-page"><section className="empty-state"><p className="eyebrow">ACCOUNT</p><h1>Sign in to continue.</h1><p className="intro">Manage your browser sessions, passkeys, API keys, and recent solves from your account.</p><Link to="/signin" className="button">Sign in</Link></section></main>
  }

  return <main className="account-page">
    <header className="page-heading"><p className="eyebrow">ACCOUNT</p><h1>{account.account.email}</h1><p className="intro">Verified {new Date(account.account.email_verified_at).toLocaleString()}.</p></header>
    {reauthRequired && <section className="account-callout" role="alert"><div><p className="eyebrow">RECENT SIGN-IN REQUIRED</p><h2>Sign in again to change security settings</h2><p>Adding or removing passkeys and API keys requires a session verified within the last ten minutes. Sign in again, then retry the change.</p></div><Link to="/signin" className="button">Sign in again</Link></section>}
    <section className="panel account-section">
      <div className="section-heading"><div><p className="eyebrow">SOLVES</p><h2>Your recent fields</h2></div><Link to="/solve" className="button secondary small">Solve another image</Link></div>
      <p className="section-intro">Signed-in browser, API-key, and Astrometry submissions appear here. Solve metadata remains in your account history; uploaded images and previews still follow the normal retention window.</p>
      {solves === null && !historyError && <p className="section-intro">Loading solve history…</p>}
      {historyError && <p className="error" role="alert">{historyError}</p>}
      {solves?.length === 0 && <p className="section-intro">No signed-in solves yet. Public solves submitted before signing in are not attached retroactively.</p>}
      {solves && solves.length > 0 && <div className="session-list">{solves.map((solve) => <div key={solve.id}><div><strong>{solve.original_filename}</strong><span>{solve.status.charAt(0).toUpperCase() + solve.status.slice(1)} · submitted {new Date(solve.created_at).toLocaleString()}{solve.solve_time_ms !== null ? ` · ${(solve.solve_time_ms / 1000).toFixed(1)} s` : ''}</span></div><Link to={`/solutions/${solve.id}`} className="text-button">{pending.has(solve.status) ? 'View progress' : 'View result'}</Link></div>)}</div>}
    </section>
    {account.passkey_setup_required && <section className="account-callout"><div><p className="eyebrow">RECOMMENDED NEXT STEP</p><h2>Add a passkey</h2><p>Your email is verified. Add a phishing-resistant passkey for faster sign-in; email remains available for recovery.</p></div><form className="passkey-create-form" onSubmit={addPasskey}><label>Passkey name<input value={passkeyLabel} maxLength={80} required onChange={(event) => setPasskeyLabel(event.target.value)} /></label><button className="button" disabled={submitting}>{submitting ? 'Waiting for device…' : 'Add a passkey'}</button></form></section>}
    {!account.passkey_setup_required && <section className="panel account-section">
      <div className="section-heading"><div><p className="eyebrow">PASSKEYS</p><h2>Phishing-resistant sign-in</h2></div></div>
      <div className="session-list">{account.passkeys.map((passkey) => <div key={passkey.id}><div><strong>{passkey.label}</strong><span>Added {new Date(passkey.created_at).toLocaleString()}{passkey.last_used_at ? ` · last used ${new Date(passkey.last_used_at).toLocaleString()}` : ''}</span></div><button className="text-button" disabled={submitting} onClick={() => void removePasskey(passkey.id)}>Remove</button></div>)}</div>
      <details className="add-security-item"><summary>Add another passkey</summary><form className="passkey-create-form" onSubmit={addPasskey}><label>Passkey name<input value={passkeyLabel} maxLength={80} required onChange={(event) => setPasskeyLabel(event.target.value)} /></label><button className="button small" disabled={submitting}>Add passkey</button></form></details>
    </section>}
    <section className="panel account-section">
      <div className="section-heading"><div><p className="eyebrow">API KEYS</p><h2>Programmatic access</h2></div></div>
      <p className="section-intro">Use account API keys with <code>X-API-Key</code> or <code>Authorization: Bearer</code>. Every key shares this account’s queue identity.</p>
      {createdApiToken && <div className="secret-once" role="status"><strong>Copy this key now—it will not be shown again.</strong><code>{createdApiToken}</code><div className="secret-actions"><button className="button secondary small" onClick={() => void navigator.clipboard.writeText(createdApiToken)}>Copy key</button><button className="text-button" onClick={() => setCreatedApiToken(null)}>I’ve saved it</button></div></div>}
      <div className="session-list">{account.api_keys.map((key) => <div key={key.id}><div><strong>{key.name}</strong><span>{key.display_prefix} · {key.scopes.join(', ')}{key.last_used_at ? ` · last used ${new Date(key.last_used_at).toLocaleString()}` : ''}</span></div><button className="text-button" disabled={submitting} onClick={() => void removeApiKey(key.id)}>Revoke</button></div>)}</div>
      <details className="add-security-item"><summary>Create an API key</summary><form className="api-key-form" onSubmit={addApiKey}><label>Key name<input value={apiKeyName} maxLength={80} required onChange={(event) => setApiKeyName(event.target.value)} /></label><fieldset><legend>Scopes</legend><label className="inline-check"><input type="checkbox" checked={apiKeyRead} onChange={(event) => setApiKeyRead(event.target.checked)} /> Read solve results</label><label className="inline-check"><input type="checkbox" checked={apiKeySubmit} onChange={(event) => setApiKeySubmit(event.target.checked)} /> Submit and re-solve images</label></fieldset><button className="button small" disabled={submitting || (!apiKeyRead && !apiKeySubmit)}>Create key</button></form></details>
    </section>
    <section className="panel account-section">
      <div className="section-heading"><div><p className="eyebrow">SECURITY</p><h2>Signed-in sessions</h2></div><button className="button secondary small" disabled={submitting} onClick={() => void signOut(true)}>Sign out everywhere</button></div>
      <div className="session-list">{account.sessions.map((session) => <div key={session.id}><div><strong>{session.current ? 'This browser' : session.kind === 'browser' ? 'Browser session' : session.api_key_id ? 'Astrometry (API key)' : 'Astrometry session'}</strong><span>Last used {new Date(session.last_seen_at).toLocaleString()} · expires {new Date(session.expires_at).toLocaleString()}</span></div><button className="text-button" disabled={submitting} onClick={() => session.current ? void signOut(false) : void removeSession(session.id)}>{session.current ? 'Sign out' : 'Revoke'}</button></div>)}</div>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  </main>
}

function NotFoundPage({ solveEnabled }: { solveEnabled: boolean }) {
  return <main className="narrow-page"><section className="empty-state"><p className="eyebrow">404</p><h1>This point is off the chart.</h1><p className="intro">The page does not exist{solveEnabled ? ', but the solver is ready for another field.' : '.'}</p>{solveEnabled && <Link to="/solve" className="button">Plate-solve an image</Link>}</section></main>
}

function SiteFooter() {
  const [versions, setVersions] = useState<Health['versions'] | null>(null)
  useEffect(() => {
    let active = true
    getHealth().then((health) => {
      if (active) setVersions(health.versions)
    }).catch(() => undefined)
    return () => { active = false }
  }, [])

  return <footer>
    <div className="footer-product">
      <span>Seiza · 星座 · せいざ</span>
      {versions && <span className="footer-versions" aria-label="Software versions">Seiza Server v{versions.seiza_server} · Seiza v{versions.seiza}</span>}
    </div>
    <nav className="footer-links" aria-label="Project links">
      <span>Apache-2.0</span>
      <Link to="/data-sources">Data sources</Link>
      <a href="/models">AI models</a>
      <a href="https://theatr.us">Built by Yann Ramin</a>
      <a href="https://github.com/theatrus/seiza">Seiza GitHub <span aria-hidden="true">↗</span></a>
      <a href="https://github.com/theatrus/seiza-server">Server GitHub <span aria-hidden="true">↗</span></a>
    </nav>
  </footer>
}
