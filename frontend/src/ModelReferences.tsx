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

const layers = [
  { id: 'original', title: 'Original', description: 'A calibrated Hα stack of the Crescent Nebula with its surrounding star field.' },
  { id: 'starless', title: 'Starless', description: 'The nebula’s bright rim and interior filaments remain visible after star removal. Some faint stellar points remain.' },
  { id: 'shallow', title: 'Starless with G≤15', description: 'The same stack and model settings with the shallower catalog. Faint stars remain visible around the nebula.' },
  { id: 'stars', title: 'Stars', description: 'Stellar cores and wings, together with the halo signal moved out of the starless image.' },
  { id: 'spikes', title: 'Diffraction spikes', description: 'This refractor image contains very little signal in the diffraction-spike layer.' },
] as const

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

function LayerPreview() {
  const [selection, setSelection] = useState<(typeof layers)[number]['id']>('starless')
  const [viewIndex, setViewIndex] = useState(0)
  const selected = layers.find(layer => layer.id === selection) ?? layers[0]
  const view = starRemovalViews[viewIndex] ?? fullField
  return <figure className="model-layer-preview">
    <ExampleViewPicker target="the Crescent Nebula" views={starRemovalViews} value={viewIndex} onChange={setViewIndex} />
    <div className="model-layer-buttons" role="group" aria-label="Crescent Nebula layers">
      {layers.map(layer => <button key={layer.id} type="button" aria-pressed={selection === layer.id}
        onClick={() => setSelection(layer.id)}>{layer.title}</button>)}
    </div>
    <div className="model-image-viewport">
      <img src={`${exampleRoot}/crescent-layer-${selected.id}.webp`} alt={`Crescent Nebula, ${selected.title.toLowerCase()} layer`}
        width="1620" height="1080" loading="lazy" style={{ transform: `scale(${view.zoom})`, transformOrigin: view.origin }} />
    </div>
    <figcaption aria-live="polite">{selected.description}</figcaption>
  </figure>
}

export function ModelReferencesPage() {
  return <main className="sources-page models-page">
    <header className="sources-hero model-hero">
      <h1>Denoise, sharpen, and remove stars</h1>
      <p className="intro">Compare three Seiza models for linear FITS and XISF images on real stacks of the Flaming Star Nebula field, the Pleiades, and the Crescent Nebula.</p>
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
        <p>In this Hα stack of the Flaming Star Nebula field (Sh2-230), the model softened fine grain while leaving the emission filaments visible. In one fixed sky patch, fine-scale scatter fell from 13.5 to 7.6 sample units. Both views use the same stretch.</p>
        <pre><code>{'seiza model denoise stack.fits -o clean.fits \\\n  --high-amount 0.45 --low-amount 0.25'}</code></pre>
      </div>
      <Comparison target="the Flaming Star field" result="Denoised" views={denoiseViews} before={`${exampleRoot}/sh2-230-original.webp`} after={`${exampleRoot}/sh2-230-denoised.webp`} />
    </section>

    <section className="source-section model-section" aria-labelledby="ai-sharpen">
      <div className="model-example-copy">
        <h2 id="ai-sharpen">Sharpen</h2>
        <p className="model-name"><code>sharpen-v1-s102</code></p>
        <p>The model measures star profiles across the image. Set separate target widths for stars and other structure. A smaller fraction asks for more sharpening. Run it while the linear image still has stars to measure.</p>
        <p>The RGB Pleiades stack (M45) uses target widths of 0.50 for stars and 0.45 for other detail, with noise rolloff. The median full width at half maximum of 49 matched, unsaturated stars fell from 4.33 to 2.97 pixels. Use the closer views to inspect smaller stars and reflection nebulosity at the same stretch.</p>
        <pre><code>{'seiza model install sharpen-v1-s102\nseiza model sharpen stack.fits -o sharp.fits \\\n  --model sharpen-v1-s102 --stars 0.50 --rest 0.45 --rolloff 1'}</code></pre>
      </div>
      <Comparison target="the Pleiades" result="Sharpened" views={sharpenViews} before={`${exampleRoot}/m45-original.webp`} after={`${exampleRoot}/m45-sharpened.webp`} />
    </section>

    <section className="source-section model-section" aria-labelledby="star-removal">
      <div className="model-example-copy">
        <h2 id="star-removal">Star Removal</h2>
        <p className="model-name"><code>starless-v1-x74</code></p>
        <p>Save aligned linear FITS layers for the starless image, stars, and diffraction spikes. A plate solution and the catalogs installed by <code>seiza setup</code> help distinguish foreground stars projected onto a galaxy from sources that belong to it.</p>
        <p>The Crescent Nebula (NGC 6888) example uses a processed Hα master from the PSF Guard archive. Gaia DR4 G≤20 supplies 30,513 candidate positions in this field, compared with 930 from the G≤15 catalog. Compare both starless results at the same stretch.</p>
        <pre><code>{'seiza model install starless-v1-x74\nseiza model starless stack.fits -o starless.fits \\\n  --model starless-v1-x74 --data data/stars-deep-dr4-gaia20.bin \\\n  --stars-output stars.fits --spikes-output spikes.fits \\\n  --halos-kept 0.10 --galaxies-kept 1'}</code></pre>
        <p>Choose the Gaia DR4 Solver G≤20 set in Seiza Desktop’s catalog settings. With the CLI, pass the deeper catalog file explicitly with <code>--data</code>.</p>
        <p>In galaxy fields, <code>--galaxies-kept 1</code> keeps galaxy light in the starless image. To extract some of it as a fourth layer, use <code>--galaxies-output galaxies.fits</code> and set <code>--galaxies-kept</code> below 1.</p>
      </div>
      <LayerPreview />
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
