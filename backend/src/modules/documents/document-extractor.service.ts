import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import mammoth from 'mammoth';

// Dynamic import or fallback for pdf-parse to handle various export configurations
let pdfParseModule: any = null;
try {
  pdfParseModule = require('pdf-parse');
} catch {
  // handled safely
}

export interface ExtractedDocumentContent {
  rawText: string;
  pageCount?: number;
  wordCount: number;
  chunks: Array<{
    chunkIndex: number;
    content: string;
    tokenCount: number;
    metadata: Record<string, any>;
  }>;
}

export class DocumentExtractorService {
  private textSplitter: RecursiveCharacterTextSplitter;

  constructor() {
    this.textSplitter = new RecursiveCharacterTextSplitter({
      chunkSize: 600,
      chunkOverlap: 80,
      separators: ['\n\n', '\n', '. ', '; ', ', ', ' ', '']
    });
  }

  /**
   * Extracts text from buffer based on MIME type or filename.
   */
  async extractText(buffer: Buffer, mimeType: string, filename?: string): Promise<{ text: string; pageCount?: number }> {
    const lowerMime = mimeType?.toLowerCase() || '';
    const lowerName = filename?.toLowerCase() || '';

    // 1. PDF Documents
    if (lowerMime.includes('pdf') || lowerName.endsWith('.pdf')) {
      try {
        if (pdfParseModule) {
          if (typeof pdfParseModule === 'function') {
            const data = await pdfParseModule(buffer);
            return { text: data.text || '', pageCount: data.numpages || 1 };
          } else if (pdfParseModule.PDFParse) {
            const parser = new pdfParseModule.PDFParse(buffer);
            if (typeof parser.load === 'function') {
              await parser.load();
            }
            if (typeof parser.getText === 'function') {
              const textResult = await parser.getText();
              const text = typeof textResult === 'string' ? textResult : (textResult?.text || '');
              return { text, pageCount: 1 };
            }
          }
        }
      } catch (err: any) {
        // Fallback for simple/uncompressed PDF text streams
        const rawStr = buffer.toString('latin1');
        const textBlocks: string[] = [];
        const matches = rawStr.match(/\(([^()]*)\)\s*Tj/g);
        if (matches && matches.length > 0) {
          matches.forEach((m) => {
            const matchContent = m.slice(1, -3);
            if (matchContent.length > 2) textBlocks.push(matchContent);
          });
          if (textBlocks.length > 0) {
            return { text: textBlocks.join(' '), pageCount: 1 };
          }
        }
      }
      // If parser failed, extract printable ascii text
      const fallbackText = buffer.toString('utf-8').replace(/[^\x20-\x7E\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim();
      return { text: fallbackText || 'PDF document with embedded content.', pageCount: 1 };
    }

    // 2. DOCX Documents (Microsoft Word OpenXML)
    if (
      lowerMime.includes('wordprocessingml') ||
      lowerMime.includes('msword') ||
      lowerName.endsWith('.docx') ||
      lowerName.endsWith('.doc')
    ) {
      try {
        const result = await mammoth.extractRawText({ buffer });
        return { text: result.value || '', pageCount: 1 };
      } catch (docxErr: any) {
        // Fallback plain string decode
        const raw = buffer.toString('utf-8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        return { text: raw || 'DOCX document text content', pageCount: 1 };
      }
    }

    // 3. Plain Text / Markdown / Code / JSON
    return {
      text: buffer.toString('utf-8'),
      pageCount: 1
    };
  }

  /**
   * Processes buffer: extracts text, chunks it, and prepares metadata.
   */
  async processAndChunkDocument(
    buffer: Buffer,
    mimeType: string,
    filename: string,
    extraMetadata: Record<string, any> = {}
  ): Promise<ExtractedDocumentContent> {
    const { text, pageCount } = await this.extractText(buffer, mimeType, filename);
    const cleanedText = text.trim();

    if (!cleanedText) {
      return {
        rawText: '',
        pageCount: pageCount || 1,
        wordCount: 0,
        chunks: []
      };
    }

    const rawChunks = await this.textSplitter.splitText(cleanedText);
    const words = cleanedText.split(/\s+/).filter(Boolean);

    const chunks = rawChunks.map((chunkContent, idx) => {
      const approxTokens = Math.ceil(chunkContent.length / 4);
      return {
        chunkIndex: idx,
        content: chunkContent.trim(),
        tokenCount: approxTokens,
        metadata: {
          ...extraMetadata,
          filename,
          mimeType,
          chunkIndex: idx,
          totalChunks: rawChunks.length,
          characterCount: chunkContent.length,
          wordCount: chunkContent.split(/\s+/).length
        }
      };
    });

    return {
      rawText: cleanedText,
      pageCount: pageCount || 1,
      wordCount: words.length,
      chunks
    };
  }
}

export const documentExtractorService = new DocumentExtractorService();
