import fs from "node:fs/promises";
import path from "node:path";
import { PDFParse } from "pdf-parse";

const laborLawPdfPath = path.resolve(process.cwd(), "docs", "\uadfc\ub85c\uae30\uc900\ubc95.pdf");
const laborLawCachePath = path.resolve(process.cwd(), "runtime", "labor-law-cache.json");

let laborLawCache = null;
let laborLawLoadPromise = null;

function normalizeWhitespace(value) {
  return value.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function splitIntoSections(text) {
  const articlePattern = /(^|\n)(\uc81c\d+\uc870(?:\uc758\d+)?)\s*(\([^)]+\))?/g;
  const articleMatches = [...text.matchAll(articlePattern)];

  if (!articleMatches.length) {
    return text
      .split(/\n{2,}/)
      .map((chunk, index) => ({
        id: `chunk-${index + 1}`,
        text: chunk.trim(),
      }))
      .filter((chunk) => chunk.text.length >= 80);
  }

  return articleMatches
    .map((match, index) => {
      const start = match.index + (match[1] ? match[1].length : 0);
      const end = index + 1 < articleMatches.length ? articleMatches[index + 1].index : text.length;

      return {
        id: match[2]?.trim() || `chunk-${index + 1}`,
        title: match[3]?.trim() || "",
        text: text.slice(start, end).trim(),
      };
    })
    .filter((chunk) => chunk.text.length >= 80);
}

function tokenize(text) {
  return (text.toLowerCase().match(/[a-z0-9\uac00-\ud7a3]{2,}/g) || []).filter((token) => token.length >= 2);
}

function scoreSection(section, terms) {
  const haystack = section.text.toLowerCase();
  let score = 0;

  for (const term of terms) {
    if (haystack.includes(term)) {
      score += term.length >= 4 ? 3 : 1;
    }
  }

  return score;
}

async function extractLaborLawPdf() {
  const data = await fs.readFile(laborLawPdfPath);
  const parser = new PDFParse({ data });

  try {
    const result = await parser.getText();
    const text = normalizeWhitespace(result.text || "");

    return {
      path: laborLawPdfPath,
      text,
      sections: splitIntoSections(text),
    };
  } finally {
    await parser.destroy();
  }
}

async function readLaborLawCache() {
  try {
    const [pdfStat, cacheStat] = await Promise.all([fs.stat(laborLawPdfPath), fs.stat(laborLawCachePath)]);
    if (cacheStat.mtimeMs < pdfStat.mtimeMs) {
      return null;
    }

    const cached = JSON.parse(await fs.readFile(laborLawCachePath, "utf8"));
    if (!cached?.text || !Array.isArray(cached?.sections)) {
      return null;
    }

    return cached;
  } catch {
    return null;
  }
}

async function writeLaborLawCache(document) {
  await fs.mkdir(path.dirname(laborLawCachePath), { recursive: true });
  await fs.writeFile(
    laborLawCachePath,
    JSON.stringify({
      path: document.path,
      text: document.text,
      sections: document.sections,
    }),
    "utf8",
  );
}

async function loadLaborLawDocument() {
  if (laborLawCache) {
    return laborLawCache;
  }

  if (!laborLawLoadPromise) {
    laborLawLoadPromise = (async () => {
      const cached = await readLaborLawCache();
      if (cached) {
        return cached;
      }

      const extracted = await extractLaborLawPdf();
      await writeLaborLawCache(extracted);
      return extracted;
    })()
      .then((result) => {
        laborLawCache = result;
        return result;
      })
      .finally(() => {
        laborLawLoadPromise = null;
      });
  }

  return laborLawLoadPromise;
}

export function getLaborLawConfig() {
  return {
    laborLawPdfPath,
    laborLawCachePath,
  };
}

export async function getLaborLawContext(queryParts = []) {
  try {
    const document = await loadLaborLawDocument();
    const terms = tokenize(queryParts.filter(Boolean).join("\n"));
    const rankedSections = document.sections
      .map((section) => ({
        ...section,
        score: scoreSection(section, terms),
      }))
      .sort((left, right) => right.score - left.score || left.text.length - right.text.length);
    const matchedSections = rankedSections.filter((section) => section.score > 0);
    const excerpts = matchedSections.slice(0, 3).map((section) => {
        const excerpt = section.text.length > 900 ? `${section.text.slice(0, 900)}...` : section.text;
        return `${section.id}${section.title ? ` ${section.title}` : ""}\n${excerpt}`;
      });

    return {
      available: true,
      path: document.path,
      excerpts,
      matchedCount: matchedSections.length,
      maxScore: matchedSections[0]?.score || 0,
    };
  } catch {
    return {
      available: false,
      path: laborLawPdfPath,
      excerpts: [],
      matchedCount: 0,
      maxScore: 0,
    };
  }
}
