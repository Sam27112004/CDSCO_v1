"""Service layer for business logic, statutory validations, and file operations."""
from app.services.definition_service import (
    DefinitionService,
    definition_service,
)
from app.services.rules_engine import (
    RulesEngine,
    rules_engine,
    StatutoryConstraintError,
)
from app.services.storage import (
    StorageProvider,
    LocalStorageProvider,
    S3StorageProvider,
    StorageError,
    StorageFileNotFoundError,
    StorageInvalidPathError,
    ChecksumError,
    ChecksumMismatchError,
    HashingReader,
    calculate_sha256,
    verify_sha256,
)
from app.services.pdf_inspector import (
    PDFInspector,
    PdfInspectionResult,
    PdfPageGeometry,
    PdfInspectionError,
    PdfCorruptedError,
    PdfEncryptedError,
    PdfEmptyError,
)
from app.services.generator_service import (
    GeneratorService,
    generator_service,
    GenerationResult,
    GeneratorError,
    TemplateNotFoundError,
    ContextResolutionError,
    CompilationError,
    TEMPLATE_MAP,
)
from app.services.pdf_compressor import (
    PdfCompressor,
    pdf_compressor,
    CompressionResult,
    CompressionTier,
    CompressionError,
    CorruptedPdfError,
    CDSCO_PORTAL_MAX_BYTES,
    TARGET_CORE_DOSSIER_MAX_BYTES,
)

__all__ = [
    "DefinitionService",
    "definition_service",
    "RulesEngine",
    "rules_engine",
    "StatutoryConstraintError",
    "StorageProvider",
    "LocalStorageProvider",
    "S3StorageProvider",
    "StorageError",
    "StorageFileNotFoundError",
    "StorageInvalidPathError",
    "ChecksumError",
    "ChecksumMismatchError",
    "HashingReader",
    "calculate_sha256",
    "verify_sha256",
    "PDFInspector",
    "PdfInspectionResult",
    "PdfPageGeometry",
    "PdfInspectionError",
    "PdfCorruptedError",
    "PdfEncryptedError",
    "PdfEmptyError",
    "GeneratorService",
    "generator_service",
    "GenerationResult",
    "GeneratorError",
    "TemplateNotFoundError",
    "ContextResolutionError",
    "CompilationError",
    "TEMPLATE_MAP",
    "PdfCompressor",
    "pdf_compressor",
    "CompressionResult",
    "CompressionTier",
    "CompressionError",
    "CorruptedPdfError",
    "CDSCO_PORTAL_MAX_BYTES",
    "TARGET_CORE_DOSSIER_MAX_BYTES",
]



