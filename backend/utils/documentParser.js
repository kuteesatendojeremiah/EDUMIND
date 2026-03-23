const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const fs = require('fs');
const path = require('path');

/**
 * Extracts plain text from any supported file type
 */
async function extractText(filePath, mimeType) {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === '.pdf' || mimeType === 'application/pdf') {
    return extractFromPDF(filePath);
  }
  if (ext === '.docx' || mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return extractFromDOCX(filePath);
  }
  if (ext === '.txt' || mimeType === 'text/plain') {
    return extractFromTXT(filePath);
  }
  throw new Error(`Unsupported file type: ${ext}`);
}

async function extractFromPDF(filePath) {
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer);
  return {
    text: data.text,
    pageCount: data.numpages,
    wordCount: data.text.split(/\s+/).length,
    metadata: data.info
  };
}

async function extractFromDOCX(filePath) {
  const buffer = fs.readFileSync(filePath);
  const result = await mammoth.extractRawText({ buffer });
  return {
    text: result.value,
    pageCount: null,
    wordCount: result.value.split(/\s+/).length,
    metadata: {}
  };
}

function extractFromTXT(filePath) {
  const text = fs.readFileSync(filePath, 'utf-8');
  return {
    text,
    pageCount: null,
    wordCount: text.split(/\s+/).length,
    metadata: {}
  };
}

/**
 * Split large text into chunks for processing
 * (Handles books with 100s of pages)
 */
function splitIntoChunks(text, maxChunkWords = 2000) {
  const words = text.split(/\s+/);
  const chunks = [];
  for (let i = 0; i < words.length; i += maxChunkWords) {
    chunks.push(words.slice(i, i + maxChunkWords).join(' '));
  }
  return chunks;
}

/**
 * Estimate teaching time from word count
 */
function estimateTeachingMinutes(wordCount) {
  // Average teaching pace: ~130 words/min with pauses + examples
  return Math.ceil(wordCount / 130);
}

module.exports = { extractText, splitIntoChunks, estimateTeachingMinutes };
