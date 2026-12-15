import { useState } from 'react'

const manifest = 'https://downloads.seiza.fyi/models/v1/manifest.json'
const cliGuide = 'https://github.com/theatrus/seiza/blob/v0.72.5/seiza-cli/README.md#learned-models-experimental'
const exampleRoot = '/model-examples'

const layers = [
  { id: 'original', title: 'Original', description: 'The Pinwheel Galaxy and its foreground stars in a dual-band stack.' },
  { id: 'starless', title: 'Starless', description: 'The image with stars removed and half the separated galaxy signal retained.' },
  { id: 'stars', title: 'Stars', description: 'Stellar cores and wings, together with the halo signal moved out of the starless image.' },
  { id: 'spikes', title: 'Diffraction spikes', description: 'This refractor image contains very little signal in the diffraction-spike layer.' },
  { id: 'galaxies', title: 'Galaxies', description: 'The share of the Pinwheel Galaxy and other cataloged galaxies assigned to this layer.' },
] as const

function Comparison({ target, result, before, after }: {
  target: string
  result: string
  before: string
  after: string
}) {
  const [split, setSplit] = useState(50)
  return <div className="model-comparison">
    <div className="model-comparison-image">
      <img src={before} alt={`${target}, original`} width="900" height="600" loading="lazy" />
      <img src={after} alt={`${target}, ${result.toLowerCase()}`} width="900" height="600" loading="lazy"
        style={{ clipPath: `inset(0 0 0 ${split}%)` }} />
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
  const [selection, setSelection] = useState<(typeof layers)[number]['id']>('original')
  const selected = layers.find(layer => layer.id === selection) ?? layers[0]
  return <figure className="model-layer-preview">
    <div className="model-layer-buttons" role="group" aria-label="Pinwheel Galaxy layers">
      {layers.map(layer => <button key={layer.id} type="button" aria-pressed={selection === layer.id}
        onClick={() => setSelection(layer.id)}>{layer.title}</button>)}
    </div>
    <img src={`${exampleRoot}/m101-layer-${selected.id}.webp`} alt={`Pinwheel Galaxy, ${selected.title.toLowerCase()} layer`}
      width="1200" height="800" loading="lazy" />
    <figcaption aria-live="polite">{selected.description}</figcaption>
  </figure>
}

export function ModelReferencesPage() {
  return <main className="sources-page models-page">
    <header className="sources-hero model-hero">
      <h1>Denoise, sharpen, and remove stars</h1>
      <p className="intro">Compare three Seiza models for linear FITS and XISF images on real stacks of the Flaming Star Nebula field, the Pleiades, and the Pinwheel Galaxy.</p>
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
      <Comparison target="the Flaming Star field" result="Denoised" before={`${exampleRoot}/sh2-230-original.webp`} after={`${exampleRoot}/sh2-230-denoised.webp`} />
    </section>

    <section className="source-section model-section" aria-labelledby="ai-sharpen">
      <div className="model-example-copy">
        <h2 id="ai-sharpen">Sharpen</h2>
        <p className="model-name"><code>sharpen-v1-s102</code></p>
        <p>The model measures star profiles across the image. Set separate target widths for stars and other structure. A smaller fraction asks for more sharpening. Run it while the linear image still has stars to measure.</p>
        <p>In this RGB Pleiades stack (M45), the median full width at half maximum dropped from 3.55 to 2.95 pixels across 31 matched, unsaturated stars. The comparison uses the same crop and stretch, with noise rolloff enabled for sharpening.</p>
        <pre><code>{'seiza model install sharpen-v1-s102\nseiza model sharpen stack.fits -o sharp.fits \\\n  --model sharpen-v1-s102 --stars 0.8 --rest 0.8 --rolloff 1'}</code></pre>
      </div>
      <Comparison target="the Pleiades" result="Sharpened" before={`${exampleRoot}/m45-original.webp`} after={`${exampleRoot}/m45-sharpened.webp`} />
    </section>

    <section className="source-section model-section" aria-labelledby="star-removal">
      <div className="model-example-copy">
        <h2 id="star-removal">Star Removal</h2>
        <p className="model-name"><code>starless-v1-x74</code></p>
        <p>Save four aligned linear FITS layers for the starless image, stars, diffraction spikes, and galaxies. Set how much halo and galaxy signal stays in the starless layer. For galaxy separation, plate-solve the input and install the catalogs with <code>seiza setup</code>.</p>
        <p>In the Pinwheel Galaxy (M101), the starless layer keeps half the separated galaxy signal and 15% of the halo signal. The original and starless views share a stretch. The other layers have separate stretches so their fainter signal is visible.</p>
        <pre><code>{'seiza model install starless-v1-x74\nseiza model starless stack.fits -o starless.fits \\\n  --model starless-v1-x74 --stars-output stars.fits \\\n  --spikes-output spikes.fits --galaxies-output galaxies.fits \\\n  --halos-kept 0.15 --galaxies-kept 0.5'}</code></pre>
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
