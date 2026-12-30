import * as React from 'react';
import {
  FileText,
  UploadCloud,
  Search,
  CheckCircle2,
  Trash2,
  Sparkles,
  Loader2,
  Database
} from 'lucide-react';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Modal } from '../components/ui/modal';
import { toast } from '../components/ui/toast';
import { apiClient } from '../lib/apiClient';
import { INITIAL_DOCUMENTS, FixtureDocument } from '../lib/fixtures';

interface DocRecord {
  id: string;
  title: string;
  mimeType?: string;
  type: string;
  size: string;
  workspace: string;
  ragStatus: string;
  chunksCount: number;
  updatedAt: string;
}

interface SearchHit {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  chunkIndex: number;
  content: string;
  score: number;
}

interface DocumentSummary {
  documentId: string;
  title: string;
  chunksAnalyzed: number;
  totalTokens: number;
  model: string;
  isSimulated: boolean;
  executiveSummary: string;
  keyTakeaways: string[];
  actionItems: string[];
  topics: string[];
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function inferDocType(title: string, mime?: string): string {
  const lower = title.toLowerCase();
  if (lower.endsWith('.pdf') || mime?.includes('pdf')) return 'PDF';
  if (lower.endsWith('.docx') || lower.endsWith('.doc') || mime?.includes('word')) return 'DOCX';
  if (lower.endsWith('.md') || mime?.includes('markdown')) return 'MD';
  if (lower.endsWith('.json') || mime?.includes('json')) return 'JSON';
  if (lower.endsWith('.txt') || mime?.includes('text')) return 'TXT';
  return 'DOC';
}

export function DocumentsPage() {
  const [documents, setDocuments] = React.useState<DocRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [semanticResults, setSemanticResults] = React.useState<SearchHit[] | null>(null);
  const [searchingVector, setSearchingVector] = React.useState(false);

  // Upload state
  const [isUploadModalOpen, setIsUploadModalOpen] = React.useState(false);
  const [docTitle, setDocTitle] = React.useState('');
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [uploading, setUploading] = React.useState(false);

  // AI Summary state
  const [summaryModalOpen, setSummaryModalOpen] = React.useState(false);
  const [summaryLoading, setSummaryLoading] = React.useState(false);
  const [activeSummary, setActiveSummary] = React.useState<DocumentSummary | null>(null);

  const fetchDocuments = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/documents');
      const items = res.data?.data;
      if (Array.isArray(items)) {
        setDocuments(
          items.map((d: any) => ({
            id: d.id,
            title: d.title,
            mimeType: d.mimeType,
            type: inferDocType(d.title, d.mimeType),
            size: formatBytes(d.fileSize),
            workspace: d.workspace?.name || 'Active Workspace',
            ragStatus: d.status || 'INDEXED',
            chunksCount: d._count?.chunks ?? d.chunks?.length ?? 0,
            updatedAt: d.updatedAt ? new Date(d.updatedAt).toLocaleDateString() : '—'
          }))
        );
      }
    } catch {
      setDocuments(
        INITIAL_DOCUMENTS.map((d: FixtureDocument) => ({
          id: d.id,
          title: d.title,
          type: d.type,
          size: d.size,
          workspace: d.workspace,
          ragStatus: d.ragStatus,
          chunksCount: d.chunksCount,
          updatedAt: d.updatedAt
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const filteredDocs = documents.filter(
    (d) =>
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.workspace.toLowerCase().includes(search.toLowerCase())
  );

  const handleSemanticSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!search.trim()) {
      setSemanticResults(null);
      return;
    }

    setSearchingVector(true);
    try {
      const res = await apiClient.get('/documents/search', {
        params: { q: search.trim(), limit: 5 }
      });
      const hits = res.data?.data;
      setSemanticResults(Array.isArray(hits) ? hits : []);
    } catch {
      toast('Search Unavailable', 'Could not reach vector search endpoint.', 'error');
      setSemanticResults([]);
    } finally {
      setSearchingVector(false);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast('File Required', 'Please select a PDF, DOCX, TXT, MD, or JSON file.', 'error');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      if (docTitle.trim()) formData.append('title', docTitle.trim());

      const res = await apiClient.post('/documents/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const result = res.data?.data;
      toast(
        'Document Indexed into pgvector',
        `"${result?.document?.title || selectedFile.name}" parsed into ${result?.chunksCount || 0} vector chunks.`,
        'success'
      );
      setDocTitle('');
      setSelectedFile(null);
      setIsUploadModalOpen(false);
      fetchDocuments();
    } catch (err: any) {
      toast(
        'Upload Failed',
        err?.response?.data?.detail || 'Could not ingest document. Check file type and size (max 15 MB).',
        'error'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSummarize = async (doc: DocRecord) => {
    setSummaryModalOpen(true);
    setSummaryLoading(true);
    setActiveSummary(null);
    try {
      const res = await apiClient.post(`/documents/${encodeURIComponent(doc.id)}/summarize`);
      setActiveSummary(res.data?.data || null);
    } catch (err: any) {
      toast(
        'Summarization Failed',
        err?.response?.data?.detail || 'Could not summarize document.',
        'error'
      );
      setSummaryModalOpen(false);
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    try {
      await apiClient.delete(`/documents/${encodeURIComponent(id)}`);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      toast('Document Removed', `Deleted "${title}" and purged vector embeddings.`, 'success');
    } catch {
      toast('Delete Failed', `Could not delete "${title}".`, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/80">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Documents
            </h1>
            <Badge variant="outline" className="text-[11px] font-mono whitespace-nowrap">
              pgvector 768d
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Upload, search, and summarize workspace files.
          </p>
        </div>

        <Button onClick={() => setIsUploadModalOpen(true)} size="sm">
          <UploadCloud className="w-3.5 h-3.5 mr-1.5" /> Upload Document
        </Button>
      </div>

      {/* Search & Semantic Vector Query Bar */}
      <form onSubmit={handleSemanticSearch} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col xs:flex-row sm:flex-row items-stretch sm:items-center gap-2 w-full sm:max-w-lg">
          <div className="flex-1 min-w-0">
            <Input
              placeholder="Filter or run vector search..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (!e.target.value.trim()) setSemanticResults(null);
              }}
              leftIcon={<Search className="w-3.5 h-3.5" />}
            />
          </div>
          <Button type="submit" variant="outline" size="sm" disabled={searchingVector || !search.trim()} className="shrink-0">
            {searchingVector ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
            ) : (
              <Database className="w-3.5 h-3.5 mr-1" />
            )}
            Vector Search
          </Button>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
          <span className="flex items-center gap-1 font-mono text-emerald-500">
            <CheckCircle2 className="w-3.5 h-3.5" /> HNSW Indexed
          </span>
          <span>·</span>
          <span>{documents.reduce((acc, d) => acc + d.chunksCount, 0)} Vector Chunks</span>
        </div>
      </form>

      {/* Semantic Search Results */}
      {semanticResults !== null && (
        <Card className="p-4 space-y-3 border-primary/40 bg-accent/15">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              Semantic Matches for "{search}" ({semanticResults.length})
            </div>
            <button
              onClick={() => setSemanticResults(null)}
              className="text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Clear
            </button>
          </div>
          {semanticResults.length === 0 ? (
            <p className="text-xs text-muted-foreground">No matching document passages found.</p>
          ) : (
            <div className="space-y-2">
              {semanticResults.map((hit) => (
                <div key={hit.chunkId} className="p-3 rounded-lg bg-card border border-border text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">
                      {hit.documentTitle}{' '}
                      <span className="text-muted-foreground font-mono text-[10px]">
                        (Chunk #{hit.chunkIndex})
                      </span>
                    </span>
                    <Badge variant="success" className="text-[10px] font-mono">
                      {(hit.score * 100).toFixed(1)}% match
                    </Badge>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">{hit.content}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Mobile Card List */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <Card className="p-6 text-center text-xs text-muted-foreground">
            Loading knowledge base documents...
          </Card>
        ) : filteredDocs.length === 0 ? (
          <Card className="p-6 text-center text-xs text-muted-foreground">
            No documents found. Tap Upload Document to index a file.
          </Card>
        ) : (
          filteredDocs.map((doc) => (
            <Card key={doc.id} className="p-3.5 space-y-3">
              <div className="flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-foreground break-words">{doc.title}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{doc.workspace} · {doc.updatedAt}</div>
                </div>
              </div>

              <div className="flex items-center flex-wrap gap-1.5">
                <Badge variant="outline" className="text-[10px] font-mono">{doc.type}</Badge>
                <Badge variant={doc.ragStatus === 'INDEXED' ? 'success' : 'warning'} className="text-[10px]">
                  {doc.ragStatus}
                </Badge>
                <Badge variant="outline" className="text-[10px] font-mono">{doc.chunksCount} chunks</Badge>
                {doc.size !== '—' && <span className="text-[10px] font-mono text-muted-foreground">{doc.size}</span>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSummarize(doc)}
                  className="flex-1 h-8 text-xs text-primary"
                >
                  <Sparkles className="w-3.5 h-3.5 mr-1.5" /> Summarize
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(doc.id, doc.title)}
                  className="h-8 px-2.5 text-muted-foreground hover:text-destructive"
                  title="Delete document"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Desktop Documents Table */}
      <Card className="hidden md:block overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-accent/40 border-b border-border/70 text-muted-foreground font-semibold whitespace-nowrap">
              <tr>
                <th className="p-3 pl-4">Document Title</th>
                <th className="p-3">Format</th>
                <th className="p-3 hidden xl:table-cell">Size</th>
                <th className="p-3 hidden lg:table-cell">Workspace</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-center">Chunks</th>
                <th className="p-3 hidden md:table-cell">Updated</th>
                <th className="p-3 text-right pr-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-muted-foreground">
                    Loading knowledge base documents...
                  </td>
                </tr>
              ) : filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-muted-foreground">
                    No documents found. Upload a PDF, DOCX, TXT, or Markdown file to index it.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-accent/20 transition-colors">
                    <td className="p-3 pl-4 font-semibold text-foreground">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-primary shrink-0" />
                        <span className="truncate max-w-[180px] xl:max-w-[260px]" title={doc.title}>
                          {doc.title}
                        </span>
                      </div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <Badge variant="outline" className="text-[10px] font-mono">
                        {doc.type}
                      </Badge>
                    </td>
                    <td className="p-3 text-muted-foreground font-mono whitespace-nowrap hidden xl:table-cell">
                      {doc.size}
                    </td>
                    <td className="p-3 text-muted-foreground truncate max-w-[140px] hidden lg:table-cell">
                      {doc.workspace}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <Badge
                        variant={doc.ragStatus === 'INDEXED' ? 'success' : 'warning'}
                        className="text-[10px]"
                      >
                        {doc.ragStatus}
                      </Badge>
                    </td>
                    <td className="p-3 font-mono text-foreground text-center whitespace-nowrap">
                      {doc.chunksCount}
                    </td>
                    <td className="p-3 text-muted-foreground whitespace-nowrap hidden md:table-cell">
                      {doc.updatedAt}
                    </td>
                    <td className="p-3 text-right pr-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleSummarize(doc)}
                          className="h-7 px-2 text-[11px] text-primary"
                          title="Generate AI Document Summary"
                        >
                          <Sparkles className="w-3.5 h-3.5 mr-1" /> Summarize
                        </Button>
                        <button
                          onClick={() => handleDelete(doc.id, doc.title)}
                          className="text-muted-foreground hover:text-destructive p-1.5 rounded transition-colors cursor-pointer"
                          title="Delete document and vector embeddings"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal: Upload Document */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        title="Upload Document for RAG Indexing"
        description="Files are parsed, chunked via LangChain, and embedded into 768-dimensional vectors."
      >
        <form onSubmit={handleUpload} className="space-y-4 pt-2">
          <Input
            label="Custom Title (optional)"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            placeholder="Defaults to uploaded filename"
          />

          <label className="p-6 rounded-xl border border-dashed border-border flex flex-col items-center justify-center text-center bg-accent/10 hover:bg-accent/20 transition-colors cursor-pointer">
            <UploadCloud className="w-8 h-8 text-primary mb-2" />
            <div className="text-xs font-semibold text-foreground">
              {selectedFile ? selectedFile.name : 'Click to select PDF, DOCX, TXT, MD, or JSON'}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">
              {selectedFile ? formatBytes(selectedFile.size) : 'Maximum file size: 15 MB'}
            </p>
            <input
              type="file"
              accept=".pdf,.docx,.doc,.txt,.md,.json"
              className="hidden"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            />
          </label>

          <div className="sticky bottom-0 -mx-4 sm:-mx-6 px-4 sm:px-6 pt-3 pb-2 bg-card border-t border-border/80 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsUploadModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={!selectedFile || uploading}>
              {uploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> Indexing...
                </>
              ) : (
                'Upload & Vectorize'
              )}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: AI Summary */}
      <Modal
        isOpen={summaryModalOpen}
        onClose={() => setSummaryModalOpen(false)}
        title={activeSummary ? `AI Summary: ${activeSummary.title}` : 'Generating Document Intelligence...'}
        description={
          activeSummary
            ? `Analyzed ${activeSummary.chunksAnalyzed} chunks (${activeSummary.totalTokens} tokens) via ${activeSummary.model}`
            : 'Extracting executive summary, key takeaways, and action items.'
        }
      >
        {summaryLoading ? (
          <div className="py-10 flex flex-col items-center gap-3 text-xs text-muted-foreground">
            <Loader2 className="w-6 h-6 text-primary animate-spin" />
            <span>Synthesizing insights with Gemini...</span>
          </div>
        ) : activeSummary ? (
          <div className="space-y-4 text-xs pt-2">
            <div>
              <h4 className="font-bold text-foreground mb-1">Executive Summary</h4>
              <p className="text-muted-foreground leading-relaxed">{activeSummary.executiveSummary}</p>
            </div>

            {activeSummary.keyTakeaways.length > 0 && (
              <div>
                <h4 className="font-bold text-foreground mb-1.5">Key Takeaways</h4>
                <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                  {activeSummary.keyTakeaways.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {activeSummary.actionItems.length > 0 && (
              <div>
                <h4 className="font-bold text-foreground mb-1.5">Action Items</h4>
                <ul className="list-disc pl-5 space-y-1 text-emerald-600 dark:text-emerald-400">
                  {activeSummary.actionItems.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {activeSummary.topics.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {activeSummary.topics.map((t, i) => (
                  <Badge key={i} variant="outline" className="text-[10px]">
                    {t}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
