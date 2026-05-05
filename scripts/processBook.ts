import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import minimist from "minimist";
import { PDFParse } from "pdf-parse";
import Groq from "groq-sdk";
import mongoose from "mongoose";
import Tesseract from "tesseract.js";
import * as dotenv from "dotenv";

type CliArgs = {
  file?: string;
  class?: string | number;
  subject?: string;
  board?: string;
};

type ChapterPayload = {
  chapterNumber: number;
  chapterName: string;
  content: string;
  topics: string[];
};

const MAX_CHUNK_SIZE = 12000;
const currentFilePath = fileURLToPath(import.meta.url);
const currentDir = path.dirname(currentFilePath);
dotenv.config({
  path: path.resolve(currentDir, "../.env.local"),
});

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`${name} is not configured.`);
  }

  return value;
}

const groqApiKey = getRequiredEnv("GROQ_API_KEY");
const mongoDbUri = getRequiredEnv("MONGODB_URI");

const groq = new Groq({
  apiKey: groqApiKey,
});

const BookContentSchema = new mongoose.Schema({
  board: { type: String, required: true },
  class: { type: Number, required: true, enum: [9, 10, 11, 12] },
  subject: { type: String, required: true },
  chapterNumber: { type: Number, required: true },
  chapterName: { type: String, required: true },
  content: { type: String, required: true },
  topics: [{ type: String }],
  createdAt: { type: Date, default: Date.now },
});

BookContentSchema.index(
  { board: 1, class: 1, subject: 1, chapterNumber: 1 },
  { unique: true }
);

const BookContent = mongoose.models.BookContent || mongoose.model("BookContent", BookContentSchema);

function showUsage(): void {
  console.log('Usage: npm run process-book -- --file="../books/biology9.pdf" --class=9 --subject="Biology" --board="Punjab Board"');
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hasMeaningfulPdfText(text: string): boolean {
  const withoutPageMarkers = text.replace(/--\s*\d+\s+of\s+\d+\s*--/gi, " ");
  const compact = withoutPageMarkers.replace(/\s+/g, "").trim();

  return compact.length > 500;
}

async function extractPdfTextWithFallback(fileBuffer: Buffer): Promise<{ text: string; total: number }> {
  const parser = new PDFParse({ data: fileBuffer });

  try {
    const textResult = await parser.getText();
    const extractedText = textResult.text?.trim() ?? "";

    if (hasMeaningfulPdfText(extractedText)) {
      return {
        text: extractedText,
        total: textResult.total,
      };
    }

    console.log("PDF text layer is empty. Running OCR fallback...");

    const ocrPages: string[] = [];

    for (let pageNumber = 1; pageNumber <= textResult.total; pageNumber += 1) {
      console.log(`OCR page ${pageNumber}/${textResult.total}...`);

      const screenshot = await parser.getScreenshot({
        partial: [pageNumber],
        scale: 1.5,
        imageDataUrl: false,
      });

      const pageImage = screenshot.pages[0]?.data;
      if (!pageImage) {
        continue;
      }

      const ocrBuffer = Buffer.from(pageImage);
      const ocrResult = await Tesseract.recognize(ocrBuffer, "eng");
      const pageText = ocrResult.data.text?.trim() ?? "";

      if (pageText) {
        ocrPages.push(pageText);
      }
    }

    return {
      text: ocrPages.join("\n\n").trim(),
      total: textResult.total,
    };
  } finally {
    await parser.destroy();
  }
}

function splitTextIntoChunks(text: string, chunkSize: number): string[] {
  const normalizedText = text.trim();

  if (!normalizedText) {
    return [];
  }

  const chunks: string[] = [];

  for (let i = 0; i < normalizedText.length; i += chunkSize) {
    chunks.push(normalizedText.slice(i, i + chunkSize).trim());
  }

  return chunks.filter(Boolean);
}

function buildPrompt(subject: string, classLevel: number, board: string, pdfText: string, chunkIndex: number): string {
  return `
This is part ${chunkIndex + 1} of a Pakistani ${subject}
textbook for Class ${classLevel} (${board}).

Extract ALL text content from this chunk.
Identify chapter headings and their content.

Return ONLY a JSON array. No markdown.
No backticks. Raw JSON only.

Each object must have:
{
  "chapterNumber": (actual number from text),
  "chapterName": (actual name from text),
  "content": (ALL the actual text content
              from this section, word for word,
              do not summarize, copy exact text),
  "topics": (array of heading/subheadings found)
}

If no clear chapter break found in this chunk,
return the content as part of previous chapter.
If chunk has no meaningful content return [].

Text:
${pdfText}
`.trim();
}

function normalizeChapter(rawChapter: unknown): ChapterPayload {
  const chapter = rawChapter as Partial<ChapterPayload>;
  const chapterNumber = Number(chapter.chapterNumber);
  const chapterName = typeof chapter.chapterName === "string" ? chapter.chapterName.trim() : "";
  const content = typeof chapter.content === "string" ? chapter.content.trim() : "";
  const topics = Array.isArray(chapter.topics)
    ? chapter.topics
        .filter((topic): topic is string => typeof topic === "string")
        .map((topic) => topic.trim())
        .filter(Boolean)
    : [];

  if (!Number.isFinite(chapterNumber) || !chapterName || !content) {
    throw new Error(`Invalid chapter data: ${JSON.stringify(rawChapter)}`);
  }

  return {
    chapterNumber,
    chapterName,
    content,
    topics,
  };
}

function mergeChapters(chapters: ChapterPayload[]): ChapterPayload[] {
  const chapterMap = new Map<number, ChapterPayload>();

  for (const chapter of chapters) {
    const existing = chapterMap.get(chapter.chapterNumber);

    if (!existing) {
      chapterMap.set(chapter.chapterNumber, {
        ...chapter,
        topics: [...new Set(chapter.topics)],
      });
      continue;
    }

    existing.chapterName = existing.chapterName || chapter.chapterName;
    existing.content = [existing.content, chapter.content].filter(Boolean).join("\n\n").trim();
    existing.topics = [...new Set([...existing.topics, ...chapter.topics])];
  }

  return [...chapterMap.values()].sort((a, b) => a.chapterNumber - b.chapterNumber);
}

async function requestGemini(prompt: string): Promise<string> {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const completion = await groq.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.3,
        max_tokens: 8000,
      });
      const text = completion.choices[0]?.message?.content?.trim() ?? "";
      console.log("Raw Groq response:", text);
      console.log("Response length:", text.length);

      if (!text) {
        throw new Error("Gemini returned an empty response.");
      }

      return text;
    } catch (error) {
      if (attempt === 1) {
        console.log("⚠️ Attempt 1 failed, retrying...");
        await delay(3000);
        continue;
      }

      throw error;
    }
  }

  throw new Error("Gemini request failed.");
}

async function main(): Promise<number> {
  const args = minimist(process.argv.slice(2)) as CliArgs;
  const filePathArg = typeof args.file === "string" ? args.file.trim() : "";
  const classValue = Number(args.class);
  const subject = typeof args.subject === "string" ? args.subject.trim() : "";
  const board = typeof args.board === "string" ? args.board.trim() : "";
  const allowedClasses = new Set([9, 10, 11, 12]);

  if (!filePathArg || !allowedClasses.has(classValue) || !subject || !board) {
    showUsage();
    return 1;
  }

  const resolvedPdfPath = path.resolve(process.cwd(), filePathArg);

  if (!fs.existsSync(resolvedPdfPath)) {
    console.error(`❌ PDF not found: ${resolvedPdfPath}`);
    return 1;
  }

  let pdfData: { text: string; total: number };

  try {
    console.log("Reading PDF...");
    const fileBuffer = fs.readFileSync(resolvedPdfPath);
    pdfData = await extractPdfTextWithFallback(fileBuffer);
    console.log(`✅ PDF read successfully (${pdfData.total} pages)`);
  } catch (error) {
    console.error(`❌ Cannot read PDF: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }

  const pdfText = pdfData.text?.trim();

  if (!pdfText) {
    console.error("❌ Cannot read PDF: Extracted text is empty.");
    return 1;
  }

  const chunks = splitTextIntoChunks(pdfText, MAX_CHUNK_SIZE);

  if (chunks.length === 0) {
    console.error("❌ Cannot read PDF: Extracted text is empty.");
    return 1;
  }

  let parsedChapters: ChapterPayload[] = [];

  try {
    console.log("Sending to Gemini API...");
    const allChapters: ChapterPayload[] = [];

    for (let i = 0; i < chunks.length; i += 1) {
      console.log(`Processing chunk ${i + 1}/${chunks.length}...`);

      try {
        const response = await requestGemini(buildPrompt(subject, classValue, board, chunks[i], i));
        const raw = response.trim();
        const cleaned = raw
          .replace(/```json/g, "")
          .replace(/```/g, "")
          .trim();
        const startIndex = cleaned.indexOf("[");
        const endIndex = cleaned.lastIndexOf("]");

        if (startIndex === -1 || endIndex === -1) {
          console.log("No JSON array found!");
          console.log("Raw response:", cleaned);
          continue;
        }

        const jsonString = cleaned.slice(startIndex, endIndex + 1);
        const chapters = JSON.parse(jsonString);

        if (!Array.isArray(chapters)) {
          console.log("Parsed response is not an array.");
          continue;
        }

        console.log("Parsed chapters:", chapters.length);
        console.log("First chapter:", (chapters[0] as { chapterName?: string } | undefined)?.chapterName);

        for (const chapter of chapters) {
          const normalizedChapter = normalizeChapter(chapter);

          if (
            normalizedChapter.content &&
            normalizedChapter.content !== "No content available" &&
            normalizedChapter.content.length > 100
          ) {
            allChapters.push(normalizedChapter);
          }
        }

        if (i < chunks.length - 1) {
          console.log("Waiting 3 seconds...");
          await delay(3000);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.log(`Chunk ${i + 1} failed:`, message);
        continue;
      }
    }

    console.log(`Total chapters found: ${allChapters.length}`);
    parsedChapters = mergeChapters(allChapters);
    console.log(`Found ${parsedChapters.length} chapters`);
  } catch (error) {
    console.error(`❌ Gemini failed: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }

  try {
    await mongoose.connect(mongoDbUri);

    let savedCount = 0;
    let failedCount = 0;

    for (const chapter of parsedChapters) {
      try {
        console.log(`Saving Chapter ${chapter.chapterNumber}: ${chapter.chapterName}...`);

        await BookContent.findOneAndUpdate(
          {
            board,
            class: classValue,
            subject,
            chapterNumber: chapter.chapterNumber,
          },
          {
            board,
            class: classValue,
            subject,
            chapterNumber: chapter.chapterNumber,
            chapterName: chapter.chapterName,
            content: chapter.content,
            topics: chapter.topics,
          },
          { upsert: true, new: true }
        );

        savedCount += 1;
      } catch (error) {
        failedCount += 1;
        console.error(`❌ Failed Chapter ${chapter.chapterNumber}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    console.log("================================");
    console.log("✅ Processing Complete!");
    console.log(`Book: ${subject} Class ${classValue}`);
    console.log(`Board: ${board}`);
    console.log(`Chapters saved: ${savedCount}/${parsedChapters.length}`);
    console.log(`Failed: ${failedCount}`);
    console.log("================================");
  } catch (error) {
    console.error(`❌ MongoDB connection failed: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }

  return 0;
}

void main().then((code) => {
  process.exit(code);
});
