/**
 * Pixel filters. Each function takes and returns a plain {data, width, height}
 * object with RGBA bytes, so the same code runs on a canvas ImageData in the
 * browser and on a hand-built array in the tests.
 */

function clone(img) {
  return { width: img.width, height: img.height, data: new Uint8ClampedArray(img.data) };
}

function clamp(value) {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

export function toGrayscale(img) {
  const out = clone(img);
  const { data } = out;
  for (let i = 0; i < data.length; i += 4) {
    const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    data[i] = data[i + 1] = data[i + 2] = luma;
  }
  return out;
}

/** Histogram stretch, ignoring `clipPercent` of the darkest and brightest pixels. */
export function autoLevels(img, clipPercent = 0.5) {
  const out = clone(img);
  const { data } = out;
  const histogram = new Uint32Array(256);
  let counted = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    histogram[Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2])] += 1;
    counted += 1;
  }
  if (!counted) return out;
  const clip = Math.floor((counted * clipPercent) / 100);
  let low = 0;
  let high = 255;
  let seen = 0;
  for (let value = 0; value < 256; value += 1) {
    seen += histogram[value];
    if (seen > clip) {
      low = value;
      break;
    }
  }
  seen = 0;
  for (let value = 255; value >= 0; value -= 1) {
    seen += histogram[value];
    if (seen > clip) {
      high = value;
      break;
    }
  }
  if (high <= low) return out;
  const scale = 255 / (high - low);
  const lookup = new Uint8ClampedArray(256);
  for (let value = 0; value < 256; value += 1) lookup[value] = clamp((value - low) * scale);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = lookup[data[i]];
    data[i + 1] = lookup[data[i + 1]];
    data[i + 2] = lookup[data[i + 2]];
  }
  return out;
}

/** brightness -100..100, contrast -100..100, saturation -100..100. */
export function adjust(img, { brightness = 0, contrast = 0, saturation = 0 } = {}) {
  const out = clone(img);
  const { data } = out;
  const bright = brightness * 2.55;
  const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));
  const sat = 1 + saturation / 100;
  for (let i = 0; i < data.length; i += 4) {
    let r = factor * (data[i] + bright - 128) + 128;
    let g = factor * (data[i + 1] + bright - 128) + 128;
    let b = factor * (data[i + 2] + bright - 128) + 128;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = luma + (r - luma) * sat;
    g = luma + (g - luma) * sat;
    b = luma + (b - luma) * sat;
    data[i] = clamp(r);
    data[i + 1] = clamp(g);
    data[i + 2] = clamp(b);
  }
  return out;
}

/** Unsharp mask: the source minus a blurred copy, added back at `amount`. */
export function sharpen(img, amount = 0.6) {
  const { width, height, data } = img;
  if (width < 3 || height < 3 || amount <= 0) return clone(img);
  const out = new Uint8ClampedArray(data.length);
  const kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        let sum = 0;
        let k = 0;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const px = Math.min(width - 1, Math.max(0, x + dx));
            const py = Math.min(height - 1, Math.max(0, y + dy));
            sum += data[(py * width + px) * 4 + channel] * kernel[k];
            k += 1;
          }
        }
        const sharpened = sum;
        out[index + channel] = clamp(data[index + channel] + (sharpened - data[index + channel]) * amount);
      }
      out[index + 3] = data[index + 3];
    }
  }
  return { width, height, data: out };
}

/** Small median filter: removes speckle from a phone photo without smearing edges. */
export function denoise(img, radius = 1) {
  const { width, height, data } = img;
  if (width < 3 || height < 3 || radius < 1) return clone(img);
  const out = new Uint8ClampedArray(data.length);
  const window = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        window.length = 0;
        for (let dy = -radius; dy <= radius; dy += 1) {
          for (let dx = -radius; dx <= radius; dx += 1) {
            const px = Math.min(width - 1, Math.max(0, x + dx));
            const py = Math.min(height - 1, Math.max(0, y + dy));
            window.push(data[(py * width + px) * 4 + channel]);
          }
        }
        window.sort((a, b) => a - b);
        out[index + channel] = window[window.length >> 1];
      }
      out[index + 3] = data[index + 3];
    }
  }
  return { width, height, data: out };
}

/** Grey + stretch + hard threshold: the flat, high-contrast look of a scan. */
export function scanLook(img, { level = 160, keepColour = false } = {}) {
  const levelled = autoLevels(keepColour ? img : toGrayscale(img), 0.5);
  const sharpened = sharpen(levelled, 0.5);
  const { data } = sharpened;
  for (let i = 0; i < data.length; i += 4) {
    if (keepColour) {
      const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      const gain = luma > level ? 255 / (luma || 1) : 0;
      data[i] = clamp(data[i] * gain);
      data[i + 1] = clamp(data[i + 1] * gain);
      data[i + 2] = clamp(data[i + 2] * gain);
    } else {
      const value = data[i] > level ? 255 : 0;
      data[i] = data[i + 1] = data[i + 2] = value;
    }
  }
  return sharpened;
}

/** Warm or cool a photo by scaling each channel, 0.5 = no change. */
export function whiteBalance(img, { red = 1, green = 1, blue = 1 } = {}) {
  const out = clone(img);
  const { data } = out;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = clamp(data[i] * red);
    data[i + 1] = clamp(data[i + 1] * green);
    data[i + 2] = clamp(data[i + 2] * blue);
  }
  return out;
}
