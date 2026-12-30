import { useState } from 'react'

const manifest = 'https://downloads.seiza.fyi/models/v1/manifest.json'
const cliGuide = 'https://github.com/theatrus/seiza/blob/v0.72.5/seiza-cli/README.md#learned-models-experimental'
const trainerStretch = 'https://github.com/theatrus/seiza/blob/v0.72.5/training/seiza_training/sheets.py#L307'
const exampleRoot = '/model-examples/trainer-mtf'

type ExampleView = { title: string; origin: string; zoom: number }
type Layer = { id: string; title: string; description?: string }
type Example = {
  id: string
  title: string
  views: ExampleView[]
  description: string
  layerDescriptions?: Record<string, string>
  layers?: Layer[]
}
const fullField = { title: 'Wide field', origin: 'center', zoom: 1 }
const sharpenViews = [
  { title: 'Reflection nebulosity', origin: '48% 82%', zoom: 2 },
  { title: 'Fainter stars', origin: '95% 10%', zoom: 2 },
  fullField,
]
const starRemovalViews = [fullField,
  { title: 'Crescent rim', origin: '32% 41%', zoom: 2 },
  { title: 'Outer star field', origin: '94% 85%', zoom: 2 },
]

const denoiseExamples: Example[] = [
  {
    id: 'flame-single', title: 'Flaming Star field',
    views: [{ title: 'Emission filaments', origin: '51% 32%', zoom: 2 },
      { title: 'Background grain', origin: '12% 68%', zoom: 2 }, fullField],
    description: 'One 300-second Hα exposure of the Flaming Star field (Sh2-230). Follow the bright filaments into the faint emission below them.',
  },
  {
    id: 'veil-single', title: 'Western Veil',
    views: [{ title: 'Bright filament', origin: '50% 15%', zoom: 2 },
      { title: 'Faint background', origin: '85% 71%', zoom: 2 }, fullField],
    description: 'One 300-second Hα exposure of the Western Veil. Look for the fine strands along the edge of the shock front.',
  },
  {
    id: 'iris-single', title: 'Iris Nebula',
    views: [{ title: 'Reflection core', origin: '45% 46%', zoom: 2 },
      { title: 'Dust and sky', origin: '15% 68%', zoom: 2 }, fullField],
    description: 'One 300-second luminance exposure of the Iris Nebula from the Ultracat131. Trace the dark lanes across the bright core and compare the grain in the surrounding dust.',
  },
  {
    id: 'ic1795-single', title: 'IC 1795',
    views: [{ title: 'Bright knot', origin: '66% 8%', zoom: 2 },
      { title: 'Dark lane', origin: '39% 43%', zoom: 2 }, fullField],
    description: 'One 600-second O III exposure of IC 1795 from the Ultracat131. Compare the faint emission with the grain in the surrounding sky.',
  },
]
const tulip: Example = {
  id: 'tulip-hso', title: 'Tulip Nebula',
  views: [{ title: 'Branching dust lanes', origin: '60% 65%', zoom: 2 },
    { title: 'Bright rim', origin: '27% 91%', zoom: 2 }, fullField],
  description: 'This Askar 107PHQ view of the Tulip Nebula (Sh2-101) maps Hα, S II, and O III to red, green, and blue. Follow the branching dust lanes across the glowing rim, then compare the small stars beside them.',
}

const sharpenExamples: Example[] = [
  {
    id: 'm45', title: 'Pleiades', views: sharpenViews,
    description: 'In this RGB Pleiades stack (M45), the median full width at half maximum of 49 matched, unsaturated stars fell from 4.33 to 2.97 pixels. The close views show smaller stars and the reflection nebulosity.',
  },
  {
    id: 'elephant-c925', title: 'Elephant’s Trunk',
    views: [{ title: 'Trunk detail', origin: '15% 53%', zoom: 2 },
      { title: 'Stars and emission', origin: '72% 57%', zoom: 2 }, fullField],
    description: 'This C925 Hα stack of the Elephant’s Trunk (IC 1396A) integrates 306 exposures totaling 25.5 hours. Compare the rim of the dust column and the nearby stars.',
  },
  {
    id: 'ngc6820', title: 'NGC 6820',
    views: [{ title: 'Pillar and rim', origin: '47% 50%', zoom: 2 },
      { title: 'Dust ridges', origin: '80% 75%', zoom: 2 }, fullField],
    description: 'A C925 Hα stack of NGC 6820 from the trainer’s validation set. Compare the narrow rim of the dark pillar and nearby stellar profiles.',
  },
  {
    id: 'california', title: 'California Nebula',
    views: [{ title: 'Emission ridge', origin: '48% 35%', zoom: 2 },
      { title: 'Dark globules', origin: '75% 67%', zoom: 2 }, fullField],
    description: 'An Ultracat Hα stack of the California Nebula (NGC 1499) from a night used in training. The close views show a bright emission ridge and the small dust structures around it.',
  },
  tulip,
]
const starRemovalExamples: Example[] = [
  {
    id: 'crescent-layer', title: 'Crescent Nebula', views: starRemovalViews,
    layerDescriptions: {
      starless: 'The bright rim and interior filaments remain visible. Some faint stellar points remain.',
    },
    description: 'The Crescent Nebula (NGC 6888) uses a processed Hα master from the PSF Guard archive and 30,513 candidate positions from Gaia DR4 G≤20.',
  },
  {
    id: 'soul-hoo', title: 'Soul Nebula',
    views: [fullField, { title: 'Dark lanes', origin: '45% 59%', zoom: 2 },
      { title: 'Bright emission', origin: '85% 18%', zoom: 2 }],
    layerDescriptions: {
      starless: 'The ridges of emission and dark clouds remain visible after removal of the fitted stars.',
    },
    description: 'This Ultracat131 HOO composition of the Heart of the Soul Nebula uses Hα and O III masters and 9,127 candidate positions from Gaia DR4 G≤20.',
  },
  {
    id: 'north-america', title: 'North America Nebula',
    views: [fullField, { title: 'Emission front', origin: '46% 42%', zoom: 2 },
      { title: 'Dust edge', origin: '63% 76%', zoom: 2 }],
    description: 'This Askar 107PHQ Hα stack of NGC 7000 shows a bright emission front beside an obscuring cloud. Gaia DR4 G≤20 supplies the stellar positions.',
  },
  {
    id: 'bubble', title: 'Bubble Nebula',
    views: [fullField, { title: 'Bubble rim', origin: '50% 46%', zoom: 2 },
      { title: 'Outer emission', origin: '69% 70%', zoom: 2 }],
    description: 'This Askar 107PHQ Hα stack of the Bubble Nebula (NGC 7635) shows its shell and surrounding emission. The run uses Gaia DR4 G≤20.',
  },
  {
    id: 'deer-lick-askar', title: 'Deer Lick Group',
    views: [fullField, { title: 'NGC 7331', origin: '50% 65%', zoom: 2 },
      { title: 'Background galaxies', origin: '50% 10%', zoom: 2 }],
    description: 'This Askar 107PHQ luminance stack shows NGC 7331 and four smaller galaxies above it. Starless keeps the galaxies. Some stars projected onto the spiral remain visible.',
    layers: [{
      id: 'galaxies',
      title: 'Galaxies',
      description: 'The extracted layer includes NGC 7331 and its four apparent neighbors NGC 7335, 7336, 7337, and 7340. It uses its own stretch. Fainter uncataloged galaxies can be missed.',
    }],
  },
]

const compare = { id: 'compare', title: 'Compare' }
const original = { id: 'original', title: 'Original' }
const denoised = { id: 'denoised', title: 'Denoised' }
const sharpened = { id: 'sharpened', title: 'Sharpened' }
const starless = { id: 'starless', title: 'Starless' }
const starLayers: Layer[] = [
  { id: 'stars', title: 'Stars', description: 'Stellar cores and wings, together with the halo signal moved out of the starless image.' },
]

function ModelChoices({ label, options, value, onChange }: {
  label: string
  options: { title: string }[]
  value: number
  onChange: (index: number) => void
}) {
  return <div className="model-choice-row" role="group" aria-label={label}>
    <span className="model-choice-label" aria-hidden="true">{label}</span>
    <div className="model-choices">
      {options.map((option, index) => <button key={option.title} type="button" aria-pressed={index === value}
        onClick={() => onChange(index)}>{option.title}</button>)}
    </div>
  </div>
}

function ExampleImage({ example, layer, view }: { example: Example; layer: Layer; view: ExampleView }) {
  const asset = `${example.id}-${layer.id}`
  return <img key={asset} src={`${exampleRoot}/${asset}.webp`}
    alt={`${example.title}, ${layer.title.toLowerCase()}`}
    width="900" height="600" loading="lazy"
    style={{ transform: `scale(${view.zoom})`, transformOrigin: view.origin }} />
}

function Comparison({ example, view, result, display, split, setSplit }: {
  example: Example
  view: ExampleView
  result: Layer
  display: Layer
  split: number
  setSplit: (value: number) => void
}) {
  const comparing = display.id === 'compare'
  const resultName = result.title.toLowerCase()
  return <>
    <div className="model-image-viewport">
      {comparing ? <>
        <ExampleImage example={example} layer={original} view={view} />
        <div className="model-comparison-overlay" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
          <ExampleImage example={example} layer={result} view={view} />
        </div>
        {split > 0 && split < 100 && <span className="model-comparison-divider" style={{ left: `${split}%` }} />}
        {split >= 38 && <span className="model-image-label model-result-label" aria-hidden="true">{result.title}</span>}
        {split <= 62 && <span className="model-image-label model-original-label" aria-hidden="true">Original</span>}
      </> : <>
        <ExampleImage example={example} layer={display} view={view} />
        <span className="model-image-label model-result-label" aria-hidden="true">{display.title}</span>
      </>}
    </div>
    {comparing && <div className="model-comparison-control">
      <span className="model-comparison-amount" aria-hidden="true">
        <span>{result.title}</span><span>{split}%</span>
      </span>
      <input type="range" min="0" max="100" value={split}
        aria-label={`Compare original and ${resultName} views of ${example.title}`}
        aria-valuetext={`${100 - split}% original, ${split}% ${resultName}`}
        onChange={event => setSplit(Number(event.currentTarget.value))} />
    </div>}
  </>
}

export function ModelSpotlight() {
  const [split, setSplit] = useState(50)
  return <section className="story-grid model-spotlight" id="ai-models" aria-labelledby="models-heading">
    <div className="about-copy">
      <p className="eyebrow">SEIZA AI MODELS</p>
      <h2 id="models-heading">Sharpen the Tulip Nebula.</h2>
      <p>Move the slider across the small stars and branching dust lanes. Both views use the same stretch. Sharpen adjusts the stars and nebula separately.</p>
      <p>In Seiza Desktop, you can also use Denoise to reduce grain or Star Removal to separate stars from the nebula. All three models run locally.</p>
      <p>You can also run <a href="/docs/api#pixinsight">Sharpen and Denoise in PixInsight</a> before you stretch the image.</p>
      <div className="text-links"><a href="/models">Compare all three models <span aria-hidden="true">→</span></a></div>
    </div>
    <figure className="model-gallery">
      <Comparison example={tulip} view={tulip.views[0]} result={sharpened} display={compare} split={split} setSplit={setSplit} />
      <figcaption>Tulip Nebula · Sh2-101 · Askar 107PHQ · Hα, S II and O III</figcaption>
    </figure>
  </section>
}

function ModelGallery({ examples, result, extraLayers = [] }: {
  examples: Example[]
  result: Layer
  extraLayers?: Layer[]
}) {
  const [exampleIndex, setExampleIndex] = useState(0)
  const [viewIndex, setViewIndex] = useState(0)
  const [displayIndex, setDisplayIndex] = useState(0)
  const [split, setSplit] = useState(50)
  const example = examples[exampleIndex]
  const view = example.views[viewIndex]
  const sharedDisplays: Layer[] = [compare, original, result, ...extraLayers]
  const displays = [...sharedDisplays, ...(example.layers ?? [])]
  const display = displays[displayIndex]
  const note = example.layerDescriptions?.[display.id === compare.id ? result.id : display.id] ?? display.description

  function changeExample(index: number) {
    if (index === exampleIndex) return
    setExampleIndex(index)
    setViewIndex(0)
    setSplit(50)
    if (displayIndex >= sharedDisplays.length) setDisplayIndex(0)
  }

  return <figure className="model-gallery">
    <ModelChoices label="Example" options={examples} value={exampleIndex} onChange={changeExample} />
    <Comparison example={example} view={view} result={result} display={display} split={split} setSplit={setSplit} />
    <div className="model-view-controls">
      <ModelChoices label="Framing" options={example.views} value={viewIndex} onChange={setViewIndex} />
      <ModelChoices label="Display" options={displays} value={displayIndex} onChange={setDisplayIndex} />
    </div>
    <figcaption>
      <p>{example.description}</p>
      {note && <p>{note}</p>}
    </figcaption>
  </figure>
}

export function ModelReferencesPage() {
  const exampleCount = denoiseExamples.length + sharpenExamples.length + starRemovalExamples.length
  return <main className="sources-page models-page">
    <header className="sources-hero model-hero">
      <h1>Denoise, sharpen, and remove stars</h1>
      <p className="intro">Compare three Seiza models on {exampleCount} real images, from single exposures to deep stacks.</p>
      <p>Each original and processed pair shares a display stretch. Color examples use the curve on luminance. The Tulip and Soul composites use the same Seiza compositor as PSF Studio. <a href={trainerStretch}>See the Seiza trainer’s midtones stretch</a>.</p>
      <nav className="text-links" aria-label="Model guide">
        <a href="#ai-denoise">Denoise</a>
        <a href="#ai-sharpen">Sharpen</a>
        <a href="#star-removal">Star Removal</a>
        <a href="#run-models">Where to run them</a>
      </nav>
    </header>

    <section className="source-section model-section" aria-labelledby="ai-denoise">
      <div className="model-example-copy">
        <h2 id="ai-denoise">Denoise</h2>
        <p className="model-name"><code>noise-v1-d33</code></p>
        <p>Each comparison starts with a single calibrated exposure. Move the slider across the fine detail to see how much grain the model removes. High controls fine grain and Low controls broader mottling.</p>
      </div>
      <ModelGallery examples={denoiseExamples} result={denoised} />
      <div className="model-example-copy model-example-instructions">
        <pre><code>{'seiza model denoise single.fits -o clean.fits \\\n  --high-amount 0.75 --low-amount 0.35'}</code></pre>
      </div>
    </section>

    <section className="source-section model-section" aria-labelledby="ai-sharpen">
      <div className="model-example-copy">
        <h2 id="ai-sharpen">Sharpen</h2>
        <p className="model-name"><code>sharpen-v1-s102</code></p>
        <p>The model measures star profiles across the image. Set separate target widths for stars and other structure. A smaller fraction asks for more sharpening. Run it while the linear image still has stars to measure.</p>
      </div>
      <ModelGallery examples={sharpenExamples} result={sharpened} />
      <div className="model-example-copy model-example-instructions">
        <pre><code>{'seiza model install sharpen-v1-s102\nseiza model sharpen stack.fits -o sharp.fits \\\n  --model sharpen-v1-s102 --stars 0.50 --rest 0.45 --rolloff 1'}</code></pre>
      </div>
    </section>

    <section className="source-section model-section" aria-labelledby="star-removal">
      <div className="model-example-copy">
        <h2 id="star-removal">Star Removal</h2>
        <p className="model-name"><code>starless-v1-x74</code></p>
        <p>Save aligned linear FITS layers for the starless image and the extracted stars. A plate solution and the catalogs installed by <code>seiza setup</code> help distinguish foreground stars projected onto a galaxy from sources that belong to it.</p>
      </div>
      <ModelGallery examples={starRemovalExamples} result={starless} extraLayers={starLayers} />
      <div className="model-example-copy model-example-instructions">
        <pre><code>{'seiza model install starless-v1-x74\nseiza model starless stack.fits -o starless.fits \\\n  --model starless-v1-x74 --data data/stars-deep-dr4-gaia20.bin \\\n  --stars-output stars.fits \\\n  --halos-kept 0.10 --galaxies-kept 1'}</code></pre>
        <p>Choose the Gaia DR4 Solver G≤20 set in Seiza Desktop’s catalog settings. With the CLI, pass the deeper catalog file explicitly with <code>--data</code>.</p>
        <p>In the Deer Lick Group example, <strong>Starless</strong> shows <code>--galaxies-kept 1</code>. To isolate the cataloged galaxies, as in <strong>Galaxies</strong>, use <code>--galaxies-output galaxies.fits --galaxies-kept 0</code>.</p>
      </div>
    </section>

    <section className="source-section model-run" aria-labelledby="run-models">
      <h2 id="run-models">Where to run them</h2>
      <div className="source-grid two-up">
        <article className="source-card">
          <h3>Seiza Desktop</h3>
          <div className="source-copy"><p>Open <strong>Processing</strong> for AI Noise Reduction, Sharpen, and Star Removal. Preview and save the four layers as a set. AI tools run on Windows and Apple silicon Macs.</p></div>
          <div className="source-links">
            <a href="https://github.com/theatrus/seiza-win/releases/latest">Windows</a>
            <a href="https://github.com/theatrus/seiza-mac/releases/latest">Mac</a>
          </div>
        </article>
        <article className="source-card" aria-labelledby="pixinsight-models">
          <h3 id="pixinsight-models">PixInsight</h3>
          <div className="source-copy"><p>Use <strong>SeizaSharpen</strong> and <strong>SeizaDenoise</strong> on linear grayscale or RGB images. The native module runs locally on Apple silicon Macs, Windows x64 and Linux x64.</p></div>
          <div className="source-links">
            <a href="/docs/api#pixinsight">PixInsight process guide</a>
          </div>
        </article>
        <article className="source-card">
          <h3>PSF Studio</h3>
          <div className="source-copy"><p>PSF Studio offers Seiza Denoise and Sharpen in its editing workflow. The Studio development branch also includes Seiza Star Removal as a step before stretching. Install models and ONNX Runtime in Studio’s settings.</p></div>
          <div className="source-links">
            <a href="https://psf.studio/#download">Get PSF Studio</a>
            <a href="https://github.com/theatrus/psf-guard/blob/73cb342f6e5b0a551c19dee58e393193d19133f6/studio/README.md#remove-stars-with-the-seiza-star-removal-model">Studio Star Removal guide</a>
          </div>
        </article>
        <article className="source-card">
          <h3>CLI and Python</h3>
          <div className="source-copy"><p>Run the models locally with Seiza’s CLI or Python package. The model manager verifies bundle files and reuses the installed copy.</p></div>
          <div className="source-links">
            <a href="https://github.com/theatrus/seiza/releases/latest">Download the Seiza CLI</a>
            <a href={cliGuide}>CLI guide</a>
            <a href={manifest}>Published model manifest</a>
          </div>
        </article>
      </div>
    </section>
  </main>
}
