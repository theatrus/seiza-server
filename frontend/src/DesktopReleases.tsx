const windowsReleases = 'https://github.com/theatrus/seiza-win/releases'
const macReleases = 'https://github.com/theatrus/seiza-mac/releases'

const desktopFeatures = [
  ['Image viewing and folder review', 'Browse FITS, XISF, and common raster images with cached thumbnails, live stretches, headers, and image statistics.'],
  ['Frame analysis', 'Measure star quality and sensor tilt. Review selected lights before stacking and choose which exposures to exclude. Run an HTML analysis report on an open collection to compare frames, noise, and integration depth.'],
  ['Plate solving and sky overlays', 'Solve locally, draw WCS grids and catalog labels, and export WCS. Choose a Gaia DR4 solver catalog and download offline parallax distances in Settings.'],
  ['Calibrated stacking and mosaics', 'Build or reuse calibration masters, stack a folder or watch it live, and combine expanded mosaics. Match backgrounds across overlapping panels and optionally correct broad edge gradients.'],
  ['Linear image processing', 'Reduce fine grain and broad mottling, sharpen stars and detail with separate controls, and split a starless image, stars, diffraction spikes, and galaxies into aligned FITS files.'],
  ['Color Tools', 'Compose HOO or SHO color, review continuum fits, and extract or restore RGB stars.'],
  ['Parallax videos and tours', 'Build an editable camera tour from aligned starless and stars images. Use offline distances and export H.264 or HEVC video with a supported encoder.'],
  ['Image export and file previews', 'Export full-size images and overlays. Preview FITS and XISF in Finder on Mac or File Explorer on Windows.'],
]

export function DesktopFeatureList() {
  return <ul className="desktop-features">
    {desktopFeatures.map(([name, description]) => <li key={name}><strong>{name}</strong><span>{description}</span></li>)}
  </ul>
}

const desktopReleases = [
  {
    version: '0.11.2',
    headline: 'Review your lights before stacking',
    date: '2026-12-16',
    dateLabel: 'December 16, 2026',
    notes: <>
      <p>In <strong>Stack → Light Frames</strong>, select the raw exposures you want to compare and choose <strong>Review frame quality</strong>. Seiza puts flagged lights first. Check each warning alongside the star count, FWHM, brightness difference between the outer field and center, and comparison group size. Lights that could not be scored appear separately.</p>
      <p>If the untagged lights share a filter, enter it as a fallback. With sky grouping enabled, Seiza uses solved panels to compare repeat pointings even when coordinates are missing. Solve a changed file again to refresh its panel assignment.</p>
      <p>Check individual lights or choose <strong>Select flagged</strong>, then confirm which to exclude. Closing or canceling leaves your selection unchanged. Excluded files stay on disk. Choose <strong>Select All</strong> to restore the lights.</p>
      <p>Both apps use Seiza Core and C ABI 0.72.8 with seiza-analysis 0.32.0 for frame review.</p>
    </>,
  },
  {
    version: '0.11.1',
    headline: 'Match panel backgrounds in expanded mosaics',
    date: '2026-12-15',
    dateLabel: 'December 15, 2026',
    notes: <>
      <p>On the <strong>Stack</strong> tab, choose <strong>Expanded Mosaic</strong>. <strong>Match panel backgrounds in overlaps</strong> reduces brightness steps where panels meet. <strong>Correct broad edge gradients</strong> can also correct a brightness slope across a panel boundary. Both controls start on in a new stack window, and their settings survive a change of stack mode.</p>
      <p>Use <strong>Global</strong> or <strong>Local background</strong> normalization and enable <strong>Remove transients after stacking</strong>. If the broad correction changes faint nebulosity more than you want, turn it off and keep the overlap matching.</p>
      <p>Both apps ship Seiza Core and C ABI 0.72.5 with stacking 0.84.0.</p>
    </>,
  },
  {
    version: '0.11.0',
    headline: 'Sharpen and split a linear image into layers',
    date: '2026-12-15',
    dateLabel: 'December 15, 2026',
    notes: <>
      <p>Open a linear FITS or XISF image and choose <strong>Processing → AI Sharpen and Star Removal</strong>. <strong>Sharpen</strong> measures the image’s star profiles and gives you separate target widths for stars and detail. Preview the full result and save it as a separate linear FITS.</p>
      <p><strong>Star Removal → Split Layers</strong> produces four aligned FITS files for the starless image, stars, diffraction spikes, and galaxies. <strong>Keep halos</strong> and <strong>Keep galaxies</strong> start at zero for a full split. Raise them to retain more of that signal in the starless image. Galaxy separation uses the object catalog and the image’s sky coordinates when available.</p>
      <p>The models download on first use and run locally on Windows x64 and Apple silicon Macs. The universal Mac app also supports viewing and stacking on Intel. <a href="/models">Compare the models on real images</a>.</p>
    </>,
  },
]

export function DesktopReleaseNotesPage() {
  return <main className="sources-page desktop-release-page">
    <header className="sources-hero">
      <h1>Seiza Desktop release notes</h1>
      <p className="intro">What changed in Seiza Desktop for Windows and macOS.</p>
      <nav className="text-links" aria-label="Desktop releases">
        {desktopReleases.map(release => <a key={release.version} href={`#v${release.version}`}>{release.version}</a>)}
        <a href="/docs/api#desktop">Desktop features</a>
        <a href="/#desktop-downloads">Download Seiza Desktop</a>
      </nav>
    </header>
    {desktopReleases.map(({ version, headline, date, dateLabel, notes }) =>
      <section key={version} className="source-section desktop-release" id={`v${version}`} aria-labelledby={`release-${version}`}>
        <div className="desktop-release-heading">
          <time dateTime={date}>{dateLabel}</time>
          <h2 id={`release-${version}`}>{version}</h2>
          <div className="text-links">
            <a href={`${windowsReleases}/tag/v${version}`}>Windows {version}</a>
            <a href={`${macReleases}/tag/v${version}`}>macOS {version}</a>
          </div>
        </div>
        <div className="desktop-release-notes">
          <h3>{headline}</h3>
          {notes}
        </div>
      </section>)}
    <section className="source-section desktop-release-archive" aria-labelledby="release-archive">
      <h2 id="release-archive">Earlier releases</h2>
      <div className="text-links">
        <a href={windowsReleases}>Windows release archive</a>
        <a href={macReleases}>macOS release archive</a>
      </div>
    </section>
  </main>
}
