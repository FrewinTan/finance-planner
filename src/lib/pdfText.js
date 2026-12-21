// Extracts positioned text lines from a PDF entirely in the browser.
import * as pdfjsLib from 'pdfjs-dist';
import { itemsToLines } from './textLines.js';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export class PasswordNeededError extends Error {
  constructor(incorrect) {
    super(incorrect ? 'Incorrect password' : 'Password required');
    this.incorrect = incorrect;
  }
}

export async function extractLines(file, password) {
  const data = new Uint8Array(await file.arrayBuffer());
  let pdf;
  try {
    pdf = await pdfjsLib.getDocument({ data, password }).promise;
  } catch (err) {
    if (err?.name === 'PasswordException') throw new PasswordNeededError(err.code === 2);
    throw err;
  }

  const lines = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    lines.push(...itemsToLines(content.items, p));
  }
  return lines;
}
