/**
 * A very small PDF writer that embeds JPEG pages.
 *
 * PDF lets a JPEG be dropped in untouched (DCTDecode), so the file is built from
 * the header, one object per page, content stream, image stream and xref table.
 * No dependency, no canvas, and the output opens in every reader.
 */
import { PAGE_SIZES } from "./ops.js";

const encoder = new TextEncoder();

export function pageBox(pageSize, imageWidth, imageHeight, margin = 18, orientation = "auto") {
  const size = PAGE_SIZES[pageSize] || PAGE_SIZES.a4;
  let width = size.width;
  let height = size.height;
  const landscape = imageWidth > imageHeight;
  if (orientation === "landscape" || (orientation === "auto" && landscape)) {
    [width, height] = [height, width];
  }
  return { width, height, margin };
}

/** Scale the image into the printable box and centre it. */
export function placeImage(imageWidth, imageHeight, box) {
  const available = {
    width: box.width - box.margin * 2,
    height: box.height - box.margin * 2,
  };
  const scale = Math.min(available.width / imageWidth, available.height / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  return {
    width,
    height,
    x: (box.width - width) / 2,
    y: (box.height - height) / 2,
  };
}

/**
 * @param {{pages: Array<{jpeg: Uint8Array, width: number, height: number}>,
 *          pageSize?: string, margin?: number, orientation?: string,
 *          title?: string, author?: string}} input
 * @returns {Uint8Array}
 */
export function buildPdf({ pages, pageSize = "a4", margin = 18, orientation = "auto", title = "Document", author = "RAJU369 Media Studio" }) {
  if (!pages || !pages.length) throw new Error("A PDF needs at least one page");
  const chunks = [];
  const offsets = [];
  let length = 0;

  const push = (value) => {
    const bytes = typeof value === "string" ? encoder.encode(value) : value;
    chunks.push(bytes);
    length += bytes.length;
  };

  const startObject = (number) => {
    offsets[number] = length;
    push(`${number} 0 obj\n`);
  };

  push("%PDF-1.4\n");
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  startObject(1);
  push("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  const pageNumbers = pages.map((_, index) => 3 + index * 3);
  startObject(2);
  push(`<< /Type /Pages /Count ${pages.length} /Kids [${pageNumbers.map((n) => `${n} 0 R`).join(" ")}] >>\nendobj\n`);

  pages.forEach((page, index) => {
    const pageNumber = 3 + index * 3;
    const contentNumber = pageNumber + 1;
    const imageNumber = pageNumber + 2;
    const box = pageBox(pageSize, page.width, page.height, margin, orientation);
    const placed = placeImage(page.width, page.height, box);
    const content = `q\n${placed.width.toFixed(2)} 0 0 ${placed.height.toFixed(2)} ${placed.x.toFixed(2)} ${placed.y.toFixed(2)} cm\n/Im0 Do\nQ\n`;
    const contentBytes = encoder.encode(content);

    startObject(pageNumber);
    push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${box.width.toFixed(2)} ${box.height.toFixed(
        2,
      )}] /Resources << /XObject << /Im0 ${imageNumber} 0 R >> >> /Contents ${contentNumber} 0 R >>\nendobj\n`,
    );

    startObject(contentNumber);
    push(`<< /Length ${contentBytes.length} >>\nstream\n`);
    push(contentBytes);
    push("endstream\nendobj\n");

    startObject(imageNumber);
    push(
      `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`,
    );
    push(page.jpeg);
    push("\nendstream\nendobj\n");
  });

  const infoNumber = 3 + pages.length * 3;
  startObject(infoNumber);
  push(`<< /Title (${escapeText(title)}) /Author (${escapeText(author)}) /Producer (${escapeText(author)}) >>\nendobj\n`);

  const xrefOffset = length;
  const total = infoNumber + 1;
  push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let number = 1; number < total; number += 1) {
    push(`${String(offsets[number]).padStart(10, "0")} 00000 n \n`);
  }
  push(`trailer\n<< /Size ${total} /Root 1 0 R /Info ${infoNumber} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

function escapeText(value) {
  return String(value).replace(/[\\()]/g, (c) => `\\${c}`).replace(/[\r\n]+/g, " ");
}
