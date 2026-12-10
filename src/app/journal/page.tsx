"use client"

import { useState, useEffect, useMemo, useRef, useCallback } from "react"
import Link from "next/link"
import { Book, ChevronLeft, Download, FileText, Search, Trash2, Plus } from "lucide-react"
import { useEditor, EditorContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Placeholder from "@tiptap/extension-placeholder"

import { getJournalEntries, createJournalEntry, updateJournalEntry, deleteJournalEntry } from "@/utils/store";
import DOMPurify from "dompurify"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { LumoraLogo } from "@/components/lumora"
import { AllowGuest } from "@/components/require-auth"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { JournalToolbar } from "@/components/journal-toolbar"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"

// --------------------------------------------------
// IndexedDB and Type Definitions
// --------------------------------------------------

interface JournalEntry {
  id: string
  title: string
  date: string       // short display date
  createdAt: string  // full ISO timestamp
  updatedAt: string  // full ISO timestamp
  content: string // HTML content from Tiptap
}

interface ApiJournalEntry {
  id: string
  title: string
  created_at: string
  updated_at: string
  content: string
}

const formatTimestamp = (iso: string): string => {
  if (!iso) return ""
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string
  )

const stripHtml = (html: string): string => {
  if (typeof document === "undefined") return html.replace(/<[^>]*>/g, " ").trim()
  const div = document.createElement("div")
  div.innerHTML = html
  return (div.textContent || div.innerText || "").replace(/\s+/g, " ").trim()
}
// ------------------------------------------------------------------
// PDF Generation: Browser Print-Based with Clean Formatting
// ------------------------------------------------------------------

// PDF generation uses browser's print functionality with sanitized HTML content

/**
 * Generate PDF using browser's print functionality
 */
function generatePDF(content: string, title: string, date?: string): void {
  if (!content.trim()) {
    alert('Please add some content before generating PDF');
    return;
  }

  // Create a new window for PDF generation
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Please allow popups to generate PDF');
    return;
  }
  
  const pdfContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>${escapeHtml(title)}</title>
    <style>
        @page {
            margin: 1in;
            size: A4;
        }
        
        body {
            font-family: 'Times New Roman', serif;
            font-size: 12pt;
            line-height: 1.5;
            margin: 0;
            padding: 0;
            color: #000;
            background: white;
        }
        
        .content {
            max-width: 100%;
            word-wrap: break-word;
            overflow-wrap: break-word;
            hyphens: auto;
        }
        
        /* Prevent orphans and widows */
        p {
            orphans: 2;
            widows: 2;
            margin-bottom: 12pt;
            text-align: justify;
        }
        
        /* Bold text styling */
        .bold {
            font-weight: bold;
        }
        
        /* Italic text styling */
        .italic {
            font-style: italic;
        }
        
        /* Underline text styling */
        .underline {
            text-decoration: underline;
        }
        
        /* Ensure no breaking in middle of formatted text */
        .no-break {
            page-break-inside: avoid;
            break-inside: avoid;
        }
        
        /* Header styling */
        .header {
            text-align: center;
            margin-bottom: 24pt;
            padding-bottom: 12pt;
            border-bottom: 1px solid #ccc;
        }
        
        .entry {
            margin-bottom: 24pt;
            page-break-inside: avoid;
        }
        
        .entry-title {
            font-size: 14pt;
            font-weight: bold;
            margin-bottom: 6pt;
            border-bottom: 1pt solid #ccc;
            padding-bottom: 3pt;
        }
        
        .entry-date {
            font-size: 10pt;
            color: #666;
            margin-bottom: 12pt;
        }
        
        @media print {
            body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
            
            .no-break {
                page-break-inside: avoid;
                break-inside: avoid;
            }
        }
    </style>
</head>
<body>
    <div class="header">
        <h2>${escapeHtml(title)}</h2>
        ${date ? `<p>Date: ${date}</p>` : ''}
        <p>Generated on ${new Date().toLocaleDateString()}</p>
    </div>
    <div class="content">
        ${content}
    </div>
</body>
</html>`;

  printWindow.document.write(pdfContent);
  printWindow.document.close();
  
  // Wait for content to load then trigger print
  printWindow.onload = () => {
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };
}

/**
 * Generate PDF for multiple journal entries (book format)
 */
function generateJournalBookPDF(entries: JournalEntry[]): void {
  if (entries.length === 0) {
    alert('No entries to export');
    return;
  }

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Please allow popups to generate PDF');
    return;
  }
  
  const entriesHtml = entries
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map(entry => {
      const sanitizedContent = DOMPurify.sanitize(entry.content);
      return `
        <div class="entry">
          <div class="entry-title">${escapeHtml(entry.title)}</div>
          <div class="entry-date">${new Date(entry.date).toLocaleDateString()}</div>
          <div class="entry-content">${sanitizedContent}</div>
        </div>
      `;
    })
    .join('');
  
  const pdfContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>My Journal</title>
    <style>
        @page {
            margin: 1in;
            size: A4;
        }
        
        body {
            font-family: 'Times New Roman', serif;
            font-size: 12pt;
            line-height: 1.5;
            margin: 0;
            padding: 0;
            color: #000;
            background: white;
        }
        
        .header {
            text-align: center;
            margin-bottom: 24pt;
            padding-bottom: 12pt;
            border-bottom: 1px solid #ccc;
        }
        
        .entry {
            margin-bottom: 24pt;
            page-break-inside: avoid;
        }
        
        .entry-title {
            font-size: 14pt;
            font-weight: bold;
            margin-bottom: 6pt;
            border-bottom: 1pt solid #ccc;
            padding-bottom: 3pt;
        }
        
        .entry-date {
            font-size: 10pt;
            color: #666;
            margin-bottom: 12pt;
        }
        
        .entry-content {
            text-align: justify;
        }
        
        .entry-content p {
            margin-bottom: 12pt;
            orphans: 2;
            widows: 2;
        }
        
        @media print {
            body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>My Journal</h1>
        <p>Generated on ${new Date().toLocaleDateString()}</p>
        <p>Total Entries: ${entries.length}</p>
    </div>
    ${entriesHtml}
</body>
</html>`;

  printWindow.document.write(pdfContent);
  printWindow.document.close();
  
  // Wait for content to load then trigger print
  printWindow.onload = () => {
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };
}

/**
 * Prepares and downloads a single journal entry.
 */
function downloadSingleEntryPDF(entry: JournalEntry): void {
  const sanitizedContent = DOMPurify.sanitize(entry.content);
  generatePDF(sanitizedContent, entry.title, new Date(entry.date).toLocaleDateString());
}

/**
 * Prepares and downloads the entire journal as a book.
 */
function downloadJournalBookPDF(entries: JournalEntry[]): void {
  generateJournalBookPDF(entries);
}


function SaveIndicator({ state }: { state: "idle" | "saving" | "saved" | "error" }) {
  if (state === "idle") return null
  const label = state === "saving" ? "Saving…" : state === "saved" ? "Saved" : "Not saved"
  return (
    <span
      aria-live="polite"
      className={`shrink-0 text-xs ${state === "error" ? "text-[var(--destructive)]" : "text-[var(--muted-foreground)]"}`}
    >
      {label}
    </span>
  )
}

// ------------------------------------------------------------------
// The Full Journal Page Component
// ------------------------------------------------------------------
function JournalPage() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [entriesLoaded, setEntriesLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedEntry = entries.find(e => e.id === selectedId);
  const [isDownloading, setIsDownloading] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [words, setWords] = useState(0);

  const visibleEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.title.toLowerCase().includes(q) || stripHtml(e.content).toLowerCase().includes(q)
    );
  }, [entries, query]);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<{ title?: string; content?: string }>({});
  const editorFocusedRef = useRef(false);
  const loadedEntryIdRef = useRef<string | null>(null);
  const queueSaveRef = useRef<((f: { title?: string; content?: string }) => void) | null>(null);

  // Load from backend on mount
  useEffect(() => {
    async function load() {
      try {
        const backendEntries = await getJournalEntries();
        // Safely cast the response to ApiJournalEntry[]
        const apiEntries = backendEntries as unknown as ApiJournalEntry[];
        const journalEntries: JournalEntry[] = apiEntries
          .map(e => ({
            id: e.id,
            title: e.title,
            date: e.created_at ? new Date(e.created_at).toISOString().split("T")[0] : "",
            createdAt: e.created_at || "",
            updatedAt: e.updated_at || e.created_at || "",
            content: e.content,
          }))
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        setEntries(journalEntries);        if (apiEntries.length) setSelectedId(apiEntries[0].id);
      } catch (error) {
        console.error("Failed to load journal entries:", error);
        setEntries([]);
        toast.error("Couldn't load your journal. Reload the page to try again.");
      } finally {
        setEntriesLoaded(true);
      }
    }
    load();
  }, []);

  // Editor instance setup
  const editor = useEditor({
    extensions: [StarterKit, Placeholder.configure({ placeholder: "Start writing…" })],
    immediatelyRender: false, // Prevents SSR issues
    content: selectedEntry?.content || "",
    editable: true,
    onFocus: () => { editorFocusedRef.current = true },
    onBlur: () => { editorFocusedRef.current = false },
    onUpdate: ({ editor: instance }) => {
      const text = instance.getText().trim();
      setWords(text ? text.split(/\s+/).length : 0);
      if (!instance.isFocused) return;
      queueSaveRef.current?.({ content: instance.getHTML() });
    },
  });

  // Load content only when the selection actually changes, and never mid-typing.
  useEffect(() => {
    if (!editor || selectedId === null) return;
    if (loadedEntryIdRef.current === selectedId) return;
    if (editorFocusedRef.current) return;
    const entry = entries.find(e => e.id === selectedId);
    if (!entry) return;
    loadedEntryIdRef.current = selectedId;
    editor.commands.setContent(entry.content || "");
    const text = editor.getText().trim();
    setWords(text ? text.split(/\s+/).length : 0);
  }, [selectedId, editor, entries]);

  // CRUD operations
  const createEntry = async () => {
    try {
      const newEntry = await createJournalEntry("Untitled Entry", "");
      // Safely cast the response to ApiJournalEntry
      const apiEntry = newEntry as unknown as ApiJournalEntry;
      const newJournalEntry: JournalEntry = {
        id: apiEntry.id,
        title: apiEntry.title,
        date: apiEntry.created_at ? new Date(apiEntry.created_at).toISOString().split("T")[0] : "",
        createdAt: apiEntry.created_at || "",
        updatedAt: apiEntry.updated_at || apiEntry.created_at || "",
        content: apiEntry.content,
      };      
      setEntries(prev => [...prev, newJournalEntry]);
      loadedEntryIdRef.current = null;
      setSelectedId(apiEntry.id);
      toast.success("New entry created");
    } catch (error) {
      console.error('Failed to create journal entry:', error);
      toast.error("Couldn't create the entry.");
    }
  };

  const flushSave = useCallback(async (entryId: string) => {
    const patch = pendingRef.current;
    pendingRef.current = {};
    if (patch.title === undefined && patch.content === undefined) return;

    setSaveState("saving");
    try {
      const updated = (await updateJournalEntry(entryId, patch)) as unknown as ApiJournalEntry;
      setEntries(prev =>
        prev.map(e =>
          e.id === entryId
            ? { ...e, updatedAt: updated.updated_at || new Date().toISOString() }
            : e
        )
      );
      setSaveState("saved");
    } catch (error) {
      console.error("Failed to update journal entry:", error);
      setSaveState("error");
      toast.error("Couldn't save your changes. They're still here — try again.");
    }
  }, []);

  // Coalesces keystrokes into one request per entry.
  const queueSave = useCallback(
    (fields: { title?: string; content?: string }) => {
      if (!selectedId) return;
      const entryId = selectedId;

      setEntries(prev => prev.map(e => (e.id === entryId ? { ...e, ...fields } : e)));
      pendingRef.current = { ...pendingRef.current, ...fields };
      setSaveState("saving");

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => flushSave(entryId), 700);
    },
    [selectedId, flushSave]
  );

  queueSaveRef.current = queueSave;

  // Save what's pending before leaving the entry or the page.
  useEffect(() => {
    const entryId = selectedId;
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (entryId) void flushSave(entryId);
    };
  }, [selectedId, flushSave]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (pendingRef.current.title === undefined && pendingRef.current.content === undefined) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const deleteEntryHandler = async (id: string) => {
    try {
      await deleteJournalEntry(id);
      setEntries(prev => {
        const updatedEntries = prev.filter(entry => entry.id !== id);
        if (id === selectedId) {
          loadedEntryIdRef.current = null;
          setSelectedId(updatedEntries[0]?.id ?? null);
        }
        return updatedEntries;
      });
      toast.success("Entry deleted");
    } catch (error) {
      console.error('Failed to delete journal entry:', error);
      toast.error("Couldn't delete the entry.");
    }
  };

  // Download handlers with loading state
  const handleDownloadSingle = () => {
    if (selectedEntry && !isDownloading) {
      setIsDownloading(true);
      try {
        downloadSingleEntryPDF(selectedEntry);
      } catch (error) {
        console.error('Error generating PDF:', error);
      } finally {
        // Reset loading state after a short delay to account for popup opening
        setTimeout(() => setIsDownloading(false), 1000);
      }
    }
  };

  const handleDownloadBook = () => {
    if (entries.length > 0 && !isDownloading) {
      setIsDownloading(true);
      try {
        downloadJournalBookPDF(entries);
      } catch (error) {
        console.error('Error generating PDF:', error);
      } finally {
        // Reset loading state after a short delay to account for popup opening
        setTimeout(() => setIsDownloading(false), 1000);
      }
    }
  };

  // Render the full UI
  return (
    <div className="flex h-screen flex-col bg-[var(--background)] text-[var(--foreground)]">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--card)] px-6">
        <div className="flex items-center gap-2">
          <Link href="/dashboard"><Button variant="ghost" size="icon"><ChevronLeft className="h-5 w-5" /></Button></Link>
          <LumoraLogo />
          <h1 className="text-xl font-semibold">My Journal</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={createEntry} variant="outline" className="gap-2" disabled={isDownloading}><Plus className="h-4 w-4" /> New</Button>
          <Button onClick={handleDownloadBook} variant="outline" className="gap-2" disabled={isDownloading}><Book className="h-4 w-4" /> {isDownloading ? "Downloading..." : "Download Book"}</Button>
        </div>
      </header>

      <main className="grid flex-1 grid-cols-1 gap-6 p-6 md:grid-cols-4">
        <aside className="flex flex-col gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] p-2 md:col-span-1">
          <div className="relative px-1 pt-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search entries…"
              className="pl-9"
              aria-label="Search journal entries"
            />
          </div>
          {!entriesLoaded && (
            <div className="space-y-2 p-1" aria-label="Loading entries">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-2 rounded-lg p-3">
                  <Skeleton className="h-4 w-3/5" />
                  <Skeleton className="h-3 w-2/5" />
                </div>
              ))}
            </div>
          )}
          {entriesLoaded && entries.length === 0 && (<div className="p-4 text-center text-sm text-[var(--muted-foreground)]">No entries yet. Press New to write your first one.</div>)}
          {entries.length > 0 && visibleEntries.length === 0 && (<div className="p-4 text-center text-sm text-[var(--muted-foreground)]">Nothing matches &ldquo;{query}&rdquo;.</div>)}
          {visibleEntries.map(entry => {
            const plainText = stripHtml(entry.content)
            const teaser = plainText.slice(0, 80)
            const wasEdited = entry.updatedAt && entry.createdAt && entry.updatedAt !== entry.createdAt
            return (
              <button key={entry.id} onClick={() => { loadedEntryIdRef.current = null; setSelectedId(entry.id) }} className={`w-full rounded-md border border-[var(--border)] p-3 text-left text-sm transition-colors ${selectedId === entry.id ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "hover:bg-[var(--accent)]"}`}>
                <h3 className="font-semibold">{entry.title}</h3>
                {teaser && (
                  <p className={`mt-1 line-clamp-2 text-xs ${selectedId === entry.id ? "text-[var(--primary-foreground)]/80" : "text-[var(--muted-foreground)]"}`}>
                    {teaser}{plainText.length > 80 ? "…" : ""}
                  </p>
                )}
                <div className="mt-2 flex flex-col gap-0.5">
                  <span className={`text-[10px] ${selectedId === entry.id ? "text-[var(--primary-foreground)]/70" : "text-[var(--muted-foreground)]"}`}>{formatTimestamp(entry.createdAt)}</span>
                  {wasEdited && (
                    <span className={`text-[10px] italic ${selectedId === entry.id ? "text-[var(--primary-foreground)]/70" : "text-[var(--muted-foreground)]"}`}>Modified {formatTimestamp(entry.updatedAt)}</span>
                  )}
                </div>
              </button>
            )
          })}
        </aside>
        
        {selectedEntry ? (
          <section className="flex flex-col rounded-lg border border-[var(--border)] bg-[var(--card)] md:col-span-3">
            <div className="flex items-center gap-2 border-b border-[var(--border)] p-4">
              <input
                value={selectedEntry.title}
                onChange={e => queueSave({ title: e.target.value })}
                placeholder="Untitled Entry"
                maxLength={200}
                className="flex-1 bg-transparent text-lg font-bold outline-none placeholder:text-[var(--muted-foreground)]"
                disabled={isDownloading}
              />
              <SaveIndicator state={saveState} />
              <Button onClick={handleDownloadSingle} variant="ghost" size="icon" title="Download PDF" disabled={isDownloading}><Download className="h-5 w-5" /></Button>
              <Button variant="ghost" size="icon" onClick={() => setPendingDelete(selectedEntry.id)} title="Delete" disabled={isDownloading}><Trash2 className="h-5 w-5" /></Button>
            </div>
            <JournalToolbar editor={editor} words={words} />
            <div
              className="flex-1 overflow-y-auto p-4 cursor-text"
              onClick={() => editor?.commands.focus()}
            >
              <EditorContent
                editor={editor}
                className="prose prose-sm max-w-none h-full min-h-[400px] text-[var(--foreground)] [&_.ProseMirror]:h-full [&_.ProseMirror]:min-h-[400px] [&_.ProseMirror]:outline-none [&_p.is-editor-empty:first-child::before]:text-[var(--muted-foreground)] [&_p.is-editor-empty:first-child::before]:opacity-70"
              />
            </div>          </section>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--card)] md:col-span-3">
            <FileText className="h-12 w-12 text-[var(--muted-foreground)]" />
            <p className="mt-2 text-sm text-[var(--muted-foreground)]">Select an entry or create a new one</p>
          </div>
        )}
      </main>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Delete this entry?"
        description="This permanently removes the entry and everything written in it. This cannot be undone."
        confirmLabel="Delete entry"
        destructive
        onConfirm={async () => {
          if (pendingDelete) await deleteEntryHandler(pendingDelete)
          setPendingDelete(null)
        }}
      />
    </div>
  )
}

export default function JournalPageRoute() {
  return (
    <AllowGuest>
      <JournalPage />
    </AllowGuest>
  )
}
