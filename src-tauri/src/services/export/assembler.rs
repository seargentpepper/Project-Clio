use std::path::Path;

use crate::error::AppError;
use crate::models::export::{ExportMetadata, ExportRequest};
use crate::models::workspace::SheetMetadata;
use crate::services::path_guard::parse_scoped_rel_path;
use crate::services::workspace_service::WorkspaceService;

#[derive(Debug, Clone)]
pub struct AssembledSection {
    pub rel_path: String,
    pub title: String,
    pub body_markdown: String,
    pub metadata: SheetMetadata,
}

#[derive(Debug, Clone)]
pub struct AssembledManuscript {
    pub title: String,
    pub author: String,
    pub publisher: String,
    pub language: String,
    pub copyright: String,
    pub isbn: String,
    pub bibliography_rel_path: Option<String>,
    pub cover_rel_path: Option<String>,
    pub sections: Vec<AssembledSection>,
}

pub fn assemble_manuscript(
    workspace: &WorkspaceService,
    request: &ExportRequest,
) -> Result<AssembledManuscript, AppError> {
    if request.scope_rel_paths.is_empty() {
        return Err(AppError::export_compile_failed(
            "No sheets selected for export",
        ));
    }

    let mut sections = Vec::with_capacity(request.scope_rel_paths.len());
    let mut detected_bib: Option<String> = request.metadata.bibliography_rel_path.clone();

    for rel_path in &request.scope_rel_paths {
        let doc = workspace.read_sheet(rel_path)?;
        if detected_bib.is_none() {
            if let Some(ref bib) = doc.summary.metadata.bibliography {
                if !bib.trim().is_empty() {
                    detected_bib = Some(bib.trim().to_string());
                }
            }
        }
        sections.push(AssembledSection {
            rel_path: doc.summary.rel_path.clone(),
            title: doc.summary.title.clone(),
            body_markdown: doc.body_markdown,
            metadata: doc.summary.metadata,
        });
    }

    let fallback_title = sections
        .first()
        .map(|s| s.title.clone())
        .filter(|t| !t.trim().is_empty())
        .unwrap_or_else(|| "Untitled Manuscript".to_string());

    let meta: &ExportMetadata = &request.metadata;
    let pick = |opt: &Option<String>, default: &str| {
        opt.as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(default)
            .to_string()
    };

    Ok(AssembledManuscript {
        title: pick(&meta.title, &fallback_title),
        author: pick(&meta.author, "Clio Author"),
        publisher: pick(&meta.publisher, ""),
        language: pick(&meta.language, "es"),
        copyright: pick(&meta.copyright, ""),
        isbn: pick(&meta.isbn, ""),
        bibliography_rel_path: detected_bib,
        cover_rel_path: meta
            .cover_rel_path
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(ToOwned::to_owned),
        sections,
    })
}

pub fn resolve_asset_path(
    workspace_root: &Path,
    sheet_rel_path: &str,
    asset_href: &str,
) -> Option<std::path::PathBuf> {
    let trimmed = asset_href.trim();
    if trimmed.is_empty()
        || trimmed.starts_with("http://")
        || trimmed.starts_with("https://")
        || trimmed.starts_with("data:")
    {
        return None;
    }
    let inner_rel = parse_scoped_rel_path(sheet_rel_path)
        .map(|(_, inner)| inner)
        .unwrap_or(sheet_rel_path);
    let sheet_parent = Path::new(inner_rel).parent().unwrap_or(Path::new(""));
    let joined = workspace_root.join(sheet_parent).join(trimmed);
    let canon_root = std::fs::canonicalize(workspace_root).ok()?;
    let canon_target = std::fs::canonicalize(&joined).ok()?;
    if canon_target.starts_with(&canon_root) && canon_target.is_file() {
        Some(canon_target)
    } else {
        None
    }
}
