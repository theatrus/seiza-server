export function ModelReferencesPage() {
  return <main className="sources-page models-page">
    <header className="sources-hero">
      <h1>AI denoise and sharpen</h1>
      <p className="intro">Seiza’s experimental image restoration models run on your computer. Start with a calibrated, stacked linear FITS or XISF image, in monochrome or RGB.</p>
    </header>

    <div className="source-grid two-up model-grid">
      <section className="source-card" aria-labelledby="ai-denoise">
        <p className="source-role">Published model · noise-v1-d33</p>
        <h2 id="ai-denoise">AI denoise</h2>
        <div className="source-copy">
          <p>Reduce fine-grained noise and broader background mottling independently with <code>--high-amount</code> and <code>--low-amount</code>.</p>
          <p>When no denoise model is installed, the CLI downloads and verifies the published bundle on first use. Later runs use the local copy.</p>
          <pre><code>seiza model denoise stack.fits -o clean.fits</code></pre>
        </div>
        <div className="source-links">
          <a href="https://downloads.seiza.fyi/models/v1/manifest.json">Published model manifest <span aria-hidden="true">↗</span></a>
          <a href="https://github.com/theatrus/seiza/blob/bf45270e46aef9a4ff15c2f6ab3e7d840d734820/seiza-cli/README.md#learned-models-experimental">Denoise CLI guide <span aria-hidden="true">↗</span></a>
        </div>
      </section>

      <section className="source-card" aria-labelledby="ai-sharpen">
        <p className="source-role">Published model · sharpen-v1-s102</p>
        <h2 id="ai-sharpen">AI sharpen</h2>
        <div className="source-copy">
          <p>Seiza measures star shapes across the image. Use <code>--stars</code> and <code>--rest</code> to set separate target widths for stars and other detail. A value of 1 keeps the measured width. Smaller values sharpen the image.</p>
          <p>Install the sharpening model once. Then run it on a linear stack and write the result to a new file.</p>
          <pre><code>{'seiza model install sharpen-v1-s102\nseiza model sharpen stack.fits -o sharp.fits --model sharpen-v1-s102'}</code></pre>
        </div>
        <div className="source-links">
          <a href="https://downloads.seiza.fyi/models/v1/manifest.json">Published model manifest <span aria-hidden="true">↗</span></a>
          <a href="https://github.com/theatrus/seiza/releases/latest">Download the Seiza CLI <span aria-hidden="true">↗</span></a>
        </div>
      </section>
    </div>
  </main>
}
