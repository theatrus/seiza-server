const groups = [
  {
    title: 'Read frames and find stars',
    crates: [
      ['seiza-image-io', 'Open an image by path. Use one interface for FITS, XISF, PNG, JPEG and TIFF.'],
      ['seiza-fits', 'Read FITS pixels and header cards, measure statistics and compute a preview stretch.'],
      ['seiza-xisf', 'Read or write an XISF image and its metadata.'],
      ['seiza-image-ser', 'Seek to individual frames in a raw SER video sequence.'],
      ['seiza-stars', 'Detect stars, fit their point spread functions and measure how star shape changes across the sensor.'],
      ['seiza-stats', 'Compute robust statistics for measurements that include outliers.'],
      ['seiza-imgproc', 'Filter pixels, find connected regions or separate detail by scale with wavelets.'],
    ],
  },
  {
    title: 'Solve a field and identify objects',
    crates: [
      ['seiza', 'Match detected stars to a catalog and fit a world coordinate system (WCS). Use a position hint or search a blind index.'],
      ['seiza-core', 'Share WCS transforms, pointing hints from image headers and cancellation signals between crates.'],
      ['seiza-download', 'Fetch and cache published catalog bundles for a local solver.'],
      ['seiza-sources', 'Acquire upstream astronomy catalogs when building datasets.'],
      ['seiza-satellites', 'Predict where a satellite could cross a solved image using the exposure time and observer location. Compare the prediction with the pixels.'],
      ['seiza-draw', 'Draw object outlines, lines and labels into an image.'],
    ],
  },
  {
    title: 'Calibrate, register and stack exposures',
    crates: [
      ['seiza-calibration', 'Match calibration frames to lights and measure how a flat or pedestal changes the response.'],
      ['seiza-stacking', 'Calibrate, align and normalize exposures before integration. Also supports a live stack as frames arrive.'],
      ['seiza-pipeline', 'Build partial stacks on workers. Save, resume and combine compatible results by key.'],
      ['seiza-analysis', 'Sample a night of frames to compare quality by group and estimate how noise changes with integration depth.'],
    ],
  },
  {
    title: 'Develop a stack and export a picture',
    crates: [
      ['seiza-background', 'Fit the sky background and remove gradients from linear data.'],
      ['seiza-deconvolution', 'Restore detail in a linear image using a point spread function.'],
      ['seiza-model', 'Run learned restoration in tiles using ONNX Runtime.'],
      ['seiza-stretch', 'Apply a parameterized display stretch to make faint structure visible.'],
      ['seiza-compose', 'Map mono channels into color, mix luminance, calibrate color and blend stars into the nebula.'],
      ['seiza-parallax', 'Use stellar distances to turn a still image into a camera tour.'],
    ],
  },
  {
    title: 'Call Seiza from another program',
    crates: [
      ['seiza-cli', 'Run detection, plate solving and catalog setup from a terminal or script.'],
      ['seiza-cabi', 'Call Seiza from a native host through its C ABI.'],
      ['seiza-py', 'Import the Rust-backed Python bindings as seiza. Install the wheel from PyPI.'],
    ],
  },
] as const

export function CrateGuide() {
  return groups.map(({ title, crates }) => <div key={title}>
    <h3>{title}</h3>
    <dl className="crate-list">{crates.map(([name, description]) => <div key={name}>
      <dt><a href={name === 'seiza-py' ? 'https://pypi.org/project/seiza/' : `https://docs.rs/${name}`}><code>{name}</code></a></dt>
      <dd>{description}</dd>
    </div>)}</dl>
  </div>)
}
