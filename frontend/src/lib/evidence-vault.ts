import {
  ChapterManifestItem,
  EvidenceDocument,
  SubmissionEntity,
} from "@/types/regulatory";

export interface VaultSlotReference {
  linkId: string;
  entityId: string;
  slotId: string;
  slotTitle: string;
  dossierChapter?: string;
}

export interface VaultDocumentEntry {
  documentId: string;
  documentTitle: string;
  originalFilename: string;
  fileSizeBytes: number;
  pageCount: number;
  sha256?: string;
  engineUsed?: string;
  links: VaultSlotReference[];
}

/**
 * Collects unique documents linked across checklist slots (plus any submission-level docs)
 * and tracks every slot referencing each document.
 */
export function extractVaultDocuments(
  entities: SubmissionEntity[],
  submissionDocs?: EvidenceDocument[]
): VaultDocumentEntry[] {
  const byDocId = new Map<string, VaultDocumentEntry>();

  for (const entity of entities) {
    for (const link of entity.evidence_links || []) {
      const doc = link.evidence_document;
      const existing = byDocId.get(link.evidence_document_id);
      const ref: VaultSlotReference = {
        linkId: link.id,
        entityId: entity.id,
        slotId: entity.slot_id,
        slotTitle: entity.slot_title,
        dossierChapter: link.dossier_chapter || entity.chapter,
      };

      if (existing) {
        if (!existing.links.some((l) => l.linkId === link.id)) {
          existing.links.push(ref);
        }
      } else {
        byDocId.set(link.evidence_document_id, {
          documentId: link.evidence_document_id,
          documentTitle:
            link.document_title || doc?.document_title || "Statutory Evidence",
          originalFilename:
            link.original_filename || doc?.original_filename || "document.pdf",
          fileSizeBytes: link.file_size_bytes || doc?.file_size_bytes || 0,
          pageCount: link.page_count || doc?.page_count || 1,
          sha256:
            (link.extracted_metadata?.sha256 as string) ||
            (doc?.extracted_metadata?.sha256 as string),
          engineUsed:
            (link.extracted_metadata?.engine_used as string) ||
            (doc?.extracted_metadata?.engine_used as string),
          links: [ref],
        });
      }
    }
  }

  for (const doc of submissionDocs || []) {
    if (!byDocId.has(doc.id)) {
      byDocId.set(doc.id, {
        documentId: doc.id,
        documentTitle: doc.document_title || "Uploaded Evidence",
        originalFilename: doc.original_filename || "document.pdf",
        fileSizeBytes: doc.file_size_bytes || 0,
        pageCount: doc.page_count || 1,
        sha256: doc.extracted_metadata?.sha256 as string | undefined,
        engineUsed: doc.extracted_metadata?.engine_used as string | undefined,
        links: [],
      });
    }
  }

  return Array.from(byDocId.values()).sort((a, b) =>
    a.documentTitle.localeCompare(b.documentTitle)
  );
}

/**
 * Formats byte size into human-readable KB or MB string.
 */
export function formatFileSize(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Matches a Fourth Schedule manifest chapter to the corresponding checklist entity slot, if present.
 */
export function findMatchingEntityForChapter(
  chapter: ChapterManifestItem,
  entities: SubmissionEntity[]
): SubmissionEntity | undefined {
  const codeNorm = chapter.code.toLowerCase();
  const parentNorm = (chapter.parent_code || "").toLowerCase();
  const numNorm = chapter.chapter_number.toLowerCase();
  const titleNorm = chapter.title.toLowerCase();
  const dossierTag = chapter.dossier_type.toLowerCase();

  return (
    entities.find((e) => (e.chapter || "").toLowerCase() === codeNorm) ||
    (parentNorm
      ? entities.find((e) => (e.chapter || "").toLowerCase() === parentNorm)
      : undefined) ||
    (codeNorm.startsWith("pmf_")
      ? entities.find((e) => (e.chapter || "").toLowerCase() === "pmf_all")
      : undefined) ||
    entities.find((e) => (e.chapter || "").toLowerCase() === numNorm) ||
    entities.find((e) => e.slot_id.toLowerCase() === numNorm) ||
    entities.find((e) =>
      e.slot_title.toLowerCase().includes(titleNorm.slice(0, 18))
    ) ||
    entities.find((e) =>
      (e.category || "").toLowerCase().includes(dossierTag)
    )
  );
}
