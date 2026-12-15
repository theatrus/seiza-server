import { useState } from 'react'

const manifest = 'https://downloads.seiza.fyi/models/v1/manifest.json'
const cliGuide = 'https://github.com/theatrus/seiza/blob/v0.72.5/seiza-cli/README.md#learned-models-experimental'
const exampleRoot = '/model-examples'

type ExampleView = { title: string; origin: string; zoom: number }
const fullField = { title: 'Wider field', origin: 'center', zoom: 1 }
const denoiseViews = [fullField,
  { title: 'Emission filaments', origin: '80% 77%', zoom: 2 },
  { title: 'Background grain', origin: '7% 82%', zoom: 2 },
]
const sharpenViews = [fullField,
  { title: 'Reflection nebulosity', origin: '48% 82%', zoom: 2 },
  { title: 'Fainter stars', origin: '95% 10%', zoom: 2 },
]
const starRemovalViews = [fullField,
  { title: 'Crescent rim', origin: '32% 41%', zoom: 2 },
  { title: 'Outer star field', origin: '94% 85%', zoom: 2 },
]

const denoiseExamples = [
  {
    id: 'sh2-230', title: 'Flaming Star field', target: 'the Flaming Star field', views: denoiseViews,
    description: 'In this Hα stack of the Flaming Star field (Sh2-230), fine-scale scatter in a fixed sky patch fell from 13.5 to 7.6 sample units. Inspect the emission filaments at the same stretch.',
  },
  {
    id: 'veil', title: 'Western Veil', target: 'the Western Veil',
    views: [fullField, { title: 'Bright filament', origin: '40% 18%', zoom: 2 },
      { title: 'Faint background', origin: '86% 82%', zoom: 2 }],
    description: 'In this Hα stack of the Western Veil (Caldwell 34), fine-scale scatter dropped by 40% in a fixed sky patch. Compare the grain surrounding the remnant and the thin filaments of its shell.',
  },
]
const sharpenExamples = [
  {
    id: 'm45', title: 'Pleiades', target: 'the Pleiades', views: sharpenViews,
    description: 'In this RGB Pleiades stack (M45), the median full width at half maximum of 49 matched, unsaturated stars fell from 4.33 to 2.97 pixels. The close views show smaller stars and the reflection nebulosity.',
  },
  {
    id: 'elephant', title: 'Elephant’s Trunk', target: 'the Elephant’s Trunk',
    views: [fullField, { title: 'Trunk detail', origin: '40% 51%', zoom: 2 },
      { title: 'Stars and emission', origin: '84% 18%', zoom: 2 }],
    description: 'The Elephant’s Trunk (IC 1396A) is an independent Hα stack. Compare the dust column’s silhouette and nearby star profiles at the same stretch.',
  },
]
const starRemovalExamples = [
  {
    id: 'crescent', title: 'Crescent Nebula', views: starRemovalViews,
    original: 'A calibrated Hα stack of the Crescent Nebula with its surrounding star field.',
    starless: 'The nebula’s bright rim and interior filaments remain visible after star removal. Some faint stellar points remain.',
    description: 'The Crescent Nebula (NGC 6888) uses a processed Hα master from the PSF Guard archive and 30,513 candidate positions from Gaia DR4 G≤20.',
  },
  {
    id: 'soul', title: 'Soul Nebula',
    views: [fullField, { title: 'Dark lanes', origin: '45% 59%', zoom: 2 },
      { title: 'Bright emission', origin: '85% 18%', zoom: 2 }],
    original: 'A calibrated Hα stack of the Heart of the Soul Nebula from PSF Guard.',
    starless: 'The ridges of emission and dark clouds remain visible after removal of the fitted stars.',
    description: 'The Heart of the Soul Nebula uses a separate Hα master from the PSF Guard archive and 13,321 candidate positions from Gaia DR4 G≤20.',
  },
]

const layers = [
  { id: 'original', title: 'Original' },
  { id: 'starless', title: 'Starless' },
  { id: 'stars', title: 'Stars' },
  { id: 'spikes', title: 'Diffraction spikes' },
] as const

function ExamplePicker({ name, examples, value, onChange }: {
  name: string
  examples: { id: string; title: string }[]
  value: number
  onChange: (index: number) => void
}) {
  return <div className="model-example-buttons" role="group" aria-label={`${name} examples`}>
    {examples.map((example, index) => <button key={example.id} type="button" aria-pressed={value === index}
      onClick={() => onChange(index)}>{example.title}</button>)}
  </div>
}

function ExampleViewPicker({ target, views, value, onChange }: {
  target: string
  views: ExampleView[]
  value: number
  onChange: (index: number) => void
}) {
  return <label className="model-view-picker">
    View
    <select aria-label={`Choose a view of ${target}`} value={value}
      onChange={event => onChange(Number(event.currentTarget.value))}>
      {views.map((view, index) => <option key={view.title} value={index}>{view.title}</option>)}
    </select>
  </label>
}

function Comparison({ target, result, before, after, views }: {
  target: string
  result: string
  before: string
  after: string
  views: ExampleView[]
}) {
  const [split, setSplit] = useState(50)
  const [viewIndex, setViewIndex] = useState(0)
  const view = views[viewIndex] ?? fullField
  const framing = { transform: `scale(${view.zoom})`, transformOrigin: view.origin }
  return <div className="model-comparison">
    <ExampleViewPicker target={target} views={views} value={viewIndex} onChange={setViewIndex} />
    <div className="model-image-viewport">
      <img src={before} alt={`${target}, original`} width="900" height="600" loading="lazy" style={framing} />
      <div className="model-comparison-overlay" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
        <img src={after} alt={`${target}, ${result.toLowerCase()}`} width="900" height="600" loading="lazy" style={framing} />
      </div>
      <span className="model-comparison-divider" style={{ left: `${split}%` }} aria-hidden="true" />
    </div>
    <div className="model-comparison-control">
      <span>Original</span>
      <input type="range" min="0" max="100" value={split}
        aria-label={`Compare original and ${result.toLowerCase()} views of ${target}`}
        aria-valuetext={`${split}% original, ${100 - split}% ${result.toLowerCase()}`}
        onChange={event => setSplit(Number(event.currentTarget.value))} />
      <span>{result}</span>
    </div>
  </div>
}

function LayerPreview({ example }: { example: (typeof starRemovalExamples)[number] }) {
  const [selection, setSelection] = useState<(typeof layers)[number]['id']>('starless')
  const [viewIndex, setViewIndex] = useState(0)
  const selected = layers.find(layer => layer.id === selection) ?? layers[0]
  const view = example.views[viewIndex] ?? fullField
  const descriptions = {
    original: example.original,
    starless: example.starless,
    stars: 'Stellar cores and wings, together with the halo signal moved out of the starless image.',
    spikes: 'The small amount of signal assigned to diffraction spikes is shown with its own stretch.',
  }
  return <figure className="model-layer-preview">
    <ExampleViewPicker target={`the ${example.title}`} views={example.views} value={viewIndex} onChange={setViewIndex} />
    <div className="model-layer-buttons" role="group" aria-label={`${example.title} layers`}>
      {layers.map(layer => <button key={layer.id} type="button" aria-pressed={selection === layer.id}
        onClick={() => setSelection(layer.id)}>{layer.title}</button>)}
    </div>
    <div className="model-image-viewport">
      <img src={`${exampleRoot}/${example.id}-layer-${selected.id}.webp`} alt={`${example.title}, ${selected.title.toLowerCase()} layer`}
        width="1620" height="1080" loading="lazy" style={{ transform: `scale(${view.zoom})`, transformOrigin: view.origin }} />
    </div>
    <figcaption aria-live="polite">{descriptions[selected.id]}</figcaption>
  </figure>
}

export function ModelReferencesPage() {
  const [denoiseIndex, setDenoiseIndex] = useState(0)
  const [sharpenIndex, setSharpenIndex] = useState(0)
  const [starRemovalIndex, setStarRemovalIndex] = useState(0)
  const denoise = denoiseExamples[denoiseIndex]
  const sharpen = sharpenExamples[sharpenIndex]
  const starRemoval = starRemovalExamples[starRemovalIndex]
  return <main className="sources-page models-page">
    <header className="sources-hero model-hero">
      <h1>Denoise, sharpen, and remove stars</h1>
      <p className="intro">Compare three Seiza models for linear FITS and XISF images. Each model has two examples from independent stacks, with a wider field and close views.</p>
      <p>Images from the Seiza imaging archive, processed with Seiza 0.72.5 on CPU.</p>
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
        <p>Adjust fine grain and broader mottling independently. Start with a calibrated linear stack and inspect the background and faint structure at the same stretch.</p>
        <ExamplePicker name="Denoise" examples={denoiseExamples} value={denoiseIndex} onChange={setDenoiseIndex} />
        <p>{denoise.description}</p>
        <pre><code>{'seiza model denoise stack.fits -o clean.fits \\\n  --high-amount 0.45 --low-amount 0.25'}</code></pre>
      </div>
      <Comparison key={denoise.id} target={denoise.target} result="Denoised" views={denoise.views}
        before={`${exampleRoot}/${denoise.id}-original.webp`} after={`${exampleRoot}/${denoise.id}-denoised.webp`} />
    </section>

    <section className="source-section model-section" aria-labelledby="ai-sharpen">
      <div className="model-example-copy">
        <h2 id="ai-sharpen">Sharpen</h2>
        <p className="model-name"><code>sharpen-v1-s102</code></p>
        <p>The model measures star profiles across the image. Set separate target widths for stars and other structure. A smaller fraction asks for more sharpening. Run it while the linear image still has stars to measure.</p>
        <ExamplePicker name="Sharpen" examples={sharpenExamples} value={sharpenIndex} onChange={setSharpenIndex} />
        <p>{sharpen.description}</p>
        <pre><code>{'seiza model install sharpen-v1-s102\nseiza model sharpen stack.fits -o sharp.fits \\\n  --model sharpen-v1-s102 --stars 0.50 --rest 0.45 --rolloff 1'}</code></pre>
      </div>
      <Comparison key={sharpen.id} target={sharpen.target} result="Sharpened" views={sharpen.views}
        before={`${exampleRoot}/${sharpen.id}-original.webp`} after={`${exampleRoot}/${sharpen.id}-sharpened.webp`} />
    </section>

    <section className="source-section model-section" aria-labelledby="star-removal">
      <div className="model-example-copy">
        <h2 id="star-removal">Star Removal</h2>
        <p className="model-name"><code>starless-v1-x74</code></p>
        <p>Save aligned linear FITS layers for the starless image, stars, and diffraction spikes. A plate solution and the catalogs installed by <code>seiza setup</code> help distinguish foreground stars projected onto a galaxy from sources that belong to it.</p>
        <ExamplePicker name="Star Removal" examples={starRemovalExamples} value={starRemovalIndex} onChange={setStarRemovalIndex} />
        <p>{starRemoval.description} The original and starless views share the same stretch at every framing.</p>
        <pre><code>{'seiza model install starless-v1-x74\nseiza model starless stack.fits -o starless.fits \\\n  --model starless-v1-x74 --data data/stars-deep-dr4-gaia20.bin \\\n  --stars-output stars.fits --spikes-output spikes.fits \\\n  --halos-kept 0.10 --galaxies-kept 1'}</code></pre>
        <p>Choose the Gaia DR4 Solver G≤20 set in Seiza Desktop’s catalog settings. With the CLI, pass the deeper catalog file explicitly with <code>--data</code>.</p>
        <p>In galaxy fields, <code>--galaxies-kept 1</code> keeps galaxy light in the starless image. To extract some of it as a fourth layer, use <code>--galaxies-output galaxies.fits</code> and set <code>--galaxies-kept</code> below 1.</p>
      </div>
      <LayerPreview key={starRemoval.id} example={starRemoval} />
    </section>

    <section className="source-section model-run" aria-labelledby="run-models">
      <h2 id="run-models">Where to run them</h2>
      <div className="source-grid three-up">
        <article className="source-card">
          <h3>Seiza Desktop</h3>
          <div className="source-copy"><p>Open <strong>Processing</strong> for AI Noise Reduction, Sharpen, and Star Removal. Preview and save the four layers as a set. AI tools run on Windows and Apple silicon Macs.</p></div>
          <div className="source-links">
            <a href="https://github.com/theatrus/seiza-win/releases/latest">Windows</a>
            <a href="https://github.com/theatrus/seiza-mac/releases/latest">Mac</a>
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
