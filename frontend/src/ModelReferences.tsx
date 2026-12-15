import { useState } from 'react'

const manifest = 'https://downloads.seiza.fyi/models/v1/manifest.json'
const cliGuide = 'https://github.com/theatrus/seiza/blob/v0.72.5/seiza-cli/README.md#learned-models-experimental'
const exampleRoot = '/model-examples'

type ExampleView = { title: string; origin: string; zoom: number }
type Layer = { id: string; title: string; description?: string }
type Example = {
  id: string
  title: string
  views: ExampleView[]
  description: string
  layerDescriptions?: Record<string, string>
}
const fullField = { title: 'Wide field', origin: 'center', zoom: 1 }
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

const denoiseExamples: Example[] = [
  {
    id: 'sh2-230', title: 'Flaming Star field', views: denoiseViews,
    description: 'In this Hα stack of the Flaming Star field (Sh2-230), fine-scale scatter in a fixed sky patch fell from 13.5 to 7.6 sample units. Inspect the emission filaments at the same stretch.',
  },
  {
    id: 'veil', title: 'Western Veil',
    views: [fullField, { title: 'Bright filament', origin: '40% 18%', zoom: 2 },
      { title: 'Faint background', origin: '86% 82%', zoom: 2 }],
    description: 'In this Hα stack of the Western Veil (Caldwell 34), fine-scale scatter dropped by 40% in a fixed sky patch. Compare the grain surrounding the remnant and the thin filaments of its shell.',
  },
]
const sharpenExamples: Example[] = [
  {
    id: 'm45', title: 'Pleiades', views: sharpenViews,
    description: 'In this RGB Pleiades stack (M45), the median full width at half maximum of 49 matched, unsaturated stars fell from 4.33 to 2.97 pixels. The close views show smaller stars and the reflection nebulosity.',
  },
  {
    id: 'elephant-c925', title: 'Elephant’s Trunk',
    views: [fullField, { title: 'Trunk detail', origin: '15% 53%', zoom: 2 },
      { title: 'Stars and emission', origin: '72% 57%', zoom: 2 }],
    description: 'This C925 Hα stack of the Elephant’s Trunk (IC 1396A) integrates 306 exposures totaling 25.5 hours. Compare the rim of the dust column and the nearby stars.',
  },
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
    id: 'soul-layer', title: 'Soul Nebula',
    views: [fullField, { title: 'Dark lanes', origin: '45% 59%', zoom: 2 },
      { title: 'Bright emission', origin: '85% 18%', zoom: 2 }],
    layerDescriptions: {
      starless: 'The ridges of emission and dark clouds remain visible after removal of the fitted stars.',
    },
    description: 'The Heart of the Soul Nebula uses a separate Hα master from the PSF Guard archive and 13,321 candidate positions from Gaia DR4 G≤20.',
  },
]

const original = { id: 'original', title: 'Original' }
const denoised = { id: 'denoised', title: 'Denoised' }
const sharpened = { id: 'sharpened', title: 'Sharpened' }
const starless = { id: 'starless', title: 'Starless' }
const starLayers: Layer[] = [
  { id: 'stars', title: 'Stars', description: 'Stellar cores and wings, together with the halo signal moved out of the starless image.' },
  { id: 'spikes', title: 'Diffraction spikes', description: 'The diffraction spikes are shown with their own stretch.' },
]

function ModelPicker({ label, options, value, onChange }: {
  label: string
  options: { title: string }[]
  value: number
  onChange: (index: number) => void
}) {
  return <label className="model-picker">
    <span>{label}</span>
    <select value={value} onChange={event => onChange(Number(event.currentTarget.value))}>
      {options.map((option, index) => <option key={option.title} value={index}>{option.title}</option>)}
    </select>
  </label>
}

function ExampleImage({ example, layer, view }: { example: Example; layer: Layer; view: ExampleView }) {
  return <img src={`${exampleRoot}/${example.id}-${layer.id}.webp`}
    alt={`${example.title}, ${layer.title.toLowerCase()}`}
    width="900" height="600" loading="lazy"
    style={{ transform: `scale(${view.zoom})`, transformOrigin: view.origin }} />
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
  const displays: Layer[] = [{ id: 'compare', title: 'Compare' }, original, result, ...extraLayers]
  const display = displays[displayIndex]
  const comparing = display.id === 'compare'
  const resultName = result.title.toLowerCase()
  const note = example.layerDescriptions?.[comparing ? result.id : display.id] ?? display.description

  function changeExample(index: number) {
    setExampleIndex(index)
    setViewIndex(0)
    setSplit(50)
  }

  return <figure className="model-gallery">
    <div className="model-picker-row">
      <ModelPicker label="Example" options={examples} value={exampleIndex} onChange={changeExample} />
      <ModelPicker label="Framing" options={example.views} value={viewIndex} onChange={setViewIndex} />
      <ModelPicker label="Display" options={displays} value={displayIndex} onChange={setDisplayIndex} />
    </div>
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
    <figcaption>
      <p>{example.description}</p>
      {note && <p>{note}</p>}
    </figcaption>
  </figure>
}

export function ModelReferencesPage() {
  return <main className="sources-page models-page">
    <header className="sources-hero model-hero">
      <h1>Denoise, sharpen, and remove stars</h1>
      <p className="intro">Compare three Seiza models for linear FITS and XISF images. Each model has two examples from independent stacks, with a wider field and close views.</p>
      <p>The original and processed sides share the same stretch. Examples were processed with Seiza 0.72.5 on CPU.</p>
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
        <pre><code>{'seiza model denoise stack.fits -o clean.fits \\\n  --high-amount 0.45 --low-amount 0.25'}</code></pre>
      </div>
      <ModelGallery examples={denoiseExamples} result={denoised} />
    </section>

    <section className="source-section model-section" aria-labelledby="ai-sharpen">
      <div className="model-example-copy">
        <h2 id="ai-sharpen">Sharpen</h2>
        <p className="model-name"><code>sharpen-v1-s102</code></p>
        <p>The model measures star profiles across the image. Set separate target widths for stars and other structure. A smaller fraction asks for more sharpening. Run it while the linear image still has stars to measure.</p>
        <pre><code>{'seiza model install sharpen-v1-s102\nseiza model sharpen stack.fits -o sharp.fits \\\n  --model sharpen-v1-s102 --stars 0.50 --rest 0.45 --rolloff 1'}</code></pre>
      </div>
      <ModelGallery examples={sharpenExamples} result={sharpened} />
    </section>

    <section className="source-section model-section" aria-labelledby="star-removal">
      <div className="model-example-copy">
        <h2 id="star-removal">Star Removal</h2>
        <p className="model-name"><code>starless-v1-x74</code></p>
        <p>Save aligned linear FITS layers for the starless image, stars, and diffraction spikes. A plate solution and the catalogs installed by <code>seiza setup</code> help distinguish foreground stars projected onto a galaxy from sources that belong to it.</p>
        <pre><code>{'seiza model install starless-v1-x74\nseiza model starless stack.fits -o starless.fits \\\n  --model starless-v1-x74 --data data/stars-deep-dr4-gaia20.bin \\\n  --stars-output stars.fits --spikes-output spikes.fits \\\n  --halos-kept 0.10 --galaxies-kept 1'}</code></pre>
        <p>Choose the Gaia DR4 Solver G≤20 set in Seiza Desktop’s catalog settings. With the CLI, pass the deeper catalog file explicitly with <code>--data</code>.</p>
        <p>In galaxy fields, <code>--galaxies-kept 1</code> keeps galaxy light in the starless image. To extract some of it as a fourth layer, use <code>--galaxies-output galaxies.fits</code> and set <code>--galaxies-kept</code> below 1.</p>
      </div>
      <ModelGallery examples={starRemovalExamples} result={starless} extraLayers={starLayers} />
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
