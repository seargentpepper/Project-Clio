pub mod assembler;
pub mod citations;
pub mod cleaner;
pub mod compilers;
pub mod styles;

use std::io::Write;
use std::path::Path;

use tempfile::NamedTempFile;
use unicode_segmentation::UnicodeSegmentation;

use crate::error::AppError;
use crate::models::export::{
    ExportFormat, ExportPreviewResult, ExportProgressEvent, ExportRequest, ExportWriteResult,
    HtmlMode,
};
use crate::services::export::assembler::{assemble_manuscript, AssembledManuscript};
use crate::services::export::citations::resolve_citations;
use crate::services::export::cleaner::clean_markdown_xl;
use crate::services::export::compilers::{
    compile_docx_openxml, compile_epub3_zip, compile_html, compile_pdf_native, compile_plain_text,
    compile_rtf, compile_textpack_zip, prepare_textbundle, write_textbundle_dir,
};
use crate::services::export::styles::{page_geometry_pt, style_spec};
use crate::services::workspace_service::WorkspaceService;

struct PreparedExport {
    manuscript: AssembledManuscript,
    combined_markdown: String,
    cleaned_sections: Vec<(String, String)>,
    word_count: u32,
    warnings: Vec<String>,
}

fn prepare_export(
    workspace: &WorkspaceService,
    request: &ExportRequest,
) -> Result<PreparedExport, AppError> {
    let root = request
        .scope_rel_paths
        .first()
        .and_then(|p| workspace.resolve_root_for_path(p))
        .map(|(r, _)| r)
        .or_else(|| workspace.active_root())
        .ok_or_else(|| AppError::not_found("No active workspace opened"))?;
    let manuscript = assemble_manuscript(workspace, request)?;
    let mut warnings = Vec::new();
    let mut cleaned_sections: Vec<(String, String)> = Vec::with_capacity(manuscript.sections.len());
    let mut combined_parts: Vec<String> = Vec::with_capacity(manuscript.sections.len());

    for section in &manuscript.sections {
        let mut section_md = String::new();
        if request.clean.include_sheet_titles
            && !section.body_markdown.trim_start().starts_with('#')
        {
            section_md.push_str(&format!("# {}\n\n", section.title));
        }
        if request.clean.include_synopsis {
            if let Some(ref syn) = section.metadata.synopsis {
                if !syn.trim().is_empty() {
                    section_md.push_str(&format!("> {}\n\n", syn.trim()));
                }
            }
        }
        section_md.push_str(&section.body_markdown);

        let cleaned = clean_markdown_xl(&section_md, &request.clean);
        cleaned_sections.push((section.title.clone(), cleaned.clone()));
        combined_parts.push(cleaned);
    }

    let joiner = if request.clean.chapter_breaks {
        "\n\n---\n\n"
    } else {
        "\n\n"
    };
    let joined = combined_parts.join(joiner);

    let citation_res = resolve_citations(
        &root,
        manuscript.bibliography_rel_path.as_deref(),
        &joined,
        request.style_id,
    );
    warnings.extend(citation_res.warnings);

    let mut combined_markdown = citation_res.markdown;
    if let Some(refs_md) = citation_res.references_markdown {
        combined_markdown.push_str("\n\n");
        combined_markdown.push_str(&refs_md);
        cleaned_sections.push(("Referencias".to_string(), refs_md));
    }

    let plain_for_count = compile_plain_text(&combined_markdown, false);
    let word_count = plain_for_count.unicode_words().count() as u32;

    Ok(PreparedExport {
        manuscript,
        combined_markdown,
        cleaned_sections,
        word_count,
        warnings,
    })
}

fn write_export_bytes_atomic(output_path: &Path, bytes: &[u8]) -> Result<(), AppError> {
    let parent = output_path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or_else(|| Path::new("."));
    if !parent.exists() {
        std::fs::create_dir_all(parent).map_err(|e| {
            if e.kind() == std::io::ErrorKind::PermissionDenied {
                AppError::permission_denied(format!("Cannot create export directory: {e}"))
            } else {
                AppError::atomic_write_failed(format!("Cannot create export directory: {e}"))
            }
        })?;
    }

    let mut tmp = NamedTempFile::new_in(parent).map_err(|e| {
        if e.kind() == std::io::ErrorKind::PermissionDenied {
            AppError::permission_denied(format!("Cannot create temp export file: {e}"))
        } else {
            AppError::atomic_write_failed(format!("Cannot create temp export file: {e}"))
        }
    })?;
    tmp.write_all(bytes)
        .map_err(|e| AppError::atomic_write_failed(format!("Failed writing export: {e}")))?;
    tmp.as_file()
        .sync_all()
        .map_err(|e| AppError::atomic_write_failed(format!("Failed syncing export: {e}")))?;
    tmp.persist(output_path).map_err(|e| {
        if e.error.kind() == std::io::ErrorKind::PermissionDenied {
            AppError::permission_denied(format!("Permission denied writing export: {}", e.error))
        } else {
            AppError::atomic_write_failed(format!("Failed persisting export: {}", e.error))
        }
    })?;
    Ok(())
}

pub fn render_preview(
    workspace: &WorkspaceService,
    request: &ExportRequest,
) -> Result<ExportPreviewResult, AppError> {
    let prepared = prepare_export(workspace, request)?;
    let style = style_spec(request.style_id);
    let geom = page_geometry_pt(request.paper_size, request.orientation);

    let words_per_page = if style.double_spaced { 250 } else { 320 };
    let estimated_pages = if prepared.word_count == 0 {
        1
    } else {
        prepared.word_count.div_ceil(words_per_page).max(1)
    };

    let (preview_html, copy_text) = match request.format {
        ExportFormat::PlainText => {
            let txt = compile_plain_text(
                &prepared.combined_markdown,
                request.clean.plain_text_keep_markdown,
            );
            let html = format!(
                "<pre style=\"white-space:pre-wrap;font-family:'IBM Plex Mono',monospace;font-size:12px;line-height:1.6;\">{}</pre>",
                txt.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;")
            );
            (html, txt)
        }
        ExportFormat::Markdown | ExportFormat::TextBundle | ExportFormat::TextPack => {
            let md = prepared.combined_markdown.clone();
            let html = format!(
                "<pre style=\"white-space:pre-wrap;font-family:'IBM Plex Mono',monospace;font-size:12px;line-height:1.6;\">{}</pre>",
                md.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;")
            );
            (html, md)
        }
        ExportFormat::Rtf => {
            let rtf = compile_rtf(&prepared.manuscript.title, &prepared.combined_markdown);
            let html = compile_html(
                &prepared.manuscript.title,
                &prepared.manuscript.language,
                &prepared.combined_markdown,
                style,
                geom,
                HtmlMode::FullDocument,
            );
            (html, rtf)
        }
        ExportFormat::Html => {
            let html = compile_html(
                &prepared.manuscript.title,
                &prepared.manuscript.language,
                &prepared.combined_markdown,
                style,
                geom,
                request.html_mode,
            );
            let visual = compile_html(
                &prepared.manuscript.title,
                &prepared.manuscript.language,
                &prepared.combined_markdown,
                style,
                geom,
                HtmlMode::FullDocument,
            );
            (visual, html)
        }
        ExportFormat::Pdf | ExportFormat::Epub | ExportFormat::Docx => {
            let html = compile_html(
                &prepared.manuscript.title,
                &prepared.manuscript.language,
                &prepared.combined_markdown,
                style,
                geom,
                HtmlMode::FullDocument,
            );
            let copy = compile_plain_text(&prepared.combined_markdown, false);
            (html, copy)
        }
    };

    Ok(ExportPreviewResult {
        preview_html,
        copy_text,
        word_count: prepared.word_count,
        estimated_pages,
        warnings: prepared.warnings,
    })
}

pub fn write_export_file<F>(
    workspace: &WorkspaceService,
    request: &ExportRequest,
    output_path: &Path,
    mut on_progress: F,
) -> Result<ExportWriteResult, AppError>
where
    F: FnMut(ExportProgressEvent),
{
    let (root, resolved_primary_rel) = request
        .scope_rel_paths
        .first()
        .and_then(|p| workspace.resolve_root_for_path(p))
        .or_else(|| workspace.active_root().map(|r| (r, String::new())))
        .ok_or_else(|| AppError::not_found("No active workspace opened"))?;

    on_progress(ExportProgressEvent {
        stage: "assemble".to_string(),
        percent: 15,
        detail: "Assembling manuscript sections".to_string(),
    });
    let mut prepared = prepare_export(workspace, request)?;
    let style = style_spec(request.style_id);
    let geom = page_geometry_pt(request.paper_size, request.orientation);

    on_progress(ExportProgressEvent {
        stage: "compile".to_string(),
        percent: 55,
        detail: "Compiling editorial output".to_string(),
    });

    let mut used_pandoc = false;
    let mut page_count = prepared.word_count.div_ceil(300).max(1);
    let primary_rel = resolved_primary_rel.as_str();

    let bytes_written: u32 = match request.format {
        ExportFormat::PlainText => {
            let txt = compile_plain_text(
                &prepared.combined_markdown,
                request.clean.plain_text_keep_markdown,
            );
            write_export_bytes_atomic(output_path, txt.as_bytes())?;
            txt.len() as u32
        }
        ExportFormat::Markdown => {
            write_export_bytes_atomic(output_path, prepared.combined_markdown.as_bytes())?;
            prepared.combined_markdown.len() as u32
        }
        ExportFormat::TextBundle => {
            let bundle = prepare_textbundle(&root, primary_rel, &prepared.combined_markdown);
            prepared.warnings.extend(bundle.warnings.clone());
            write_textbundle_dir(output_path, &bundle)?
        }
        ExportFormat::TextPack => {
            let bundle = prepare_textbundle(&root, primary_rel, &prepared.combined_markdown);
            prepared.warnings.extend(bundle.warnings.clone());
            let zip_bytes = compile_textpack_zip(&bundle)?;
            write_export_bytes_atomic(output_path, &zip_bytes)?;
            zip_bytes.len() as u32
        }
        ExportFormat::Html => {
            let html = compile_html(
                &prepared.manuscript.title,
                &prepared.manuscript.language,
                &prepared.combined_markdown,
                style,
                geom,
                request.html_mode,
            );
            write_export_bytes_atomic(output_path, html.as_bytes())?;
            html.len() as u32
        }
        ExportFormat::Rtf => {
            let rtf = compile_rtf(&prepared.manuscript.title, &prepared.combined_markdown);
            write_export_bytes_atomic(output_path, rtf.as_bytes())?;
            rtf.len() as u32
        }
        ExportFormat::Epub => {
            let (epub_bytes, epub_warnings) = compile_epub3_zip(
                &root,
                &prepared.manuscript,
                &prepared.cleaned_sections,
                style,
                geom,
            )?;
            prepared.warnings.extend(epub_warnings);
            write_export_bytes_atomic(output_path, &epub_bytes)?;
            epub_bytes.len() as u32
        }
        ExportFormat::Docx => {
            let (docx_bytes, pandoc_used) =
                compile_docx_openxml(&prepared.manuscript, &prepared.combined_markdown, style)?;
            used_pandoc = pandoc_used;
            write_export_bytes_atomic(output_path, &docx_bytes)?;
            docx_bytes.len() as u32
        }
        ExportFormat::Pdf => {
            let (pdf_bytes, pages) = compile_pdf_native(
                &prepared.manuscript,
                &prepared.combined_markdown,
                style,
                geom,
            );
            page_count = pages;
            write_export_bytes_atomic(output_path, &pdf_bytes)?;
            pdf_bytes.len() as u32
        }
    };

    on_progress(ExportProgressEvent {
        stage: "done".to_string(),
        percent: 100,
        detail: "Export complete".to_string(),
    });

    Ok(ExportWriteResult {
        output_path: output_path.to_string_lossy().into_owned(),
        bytes_written,
        word_count: prepared.word_count,
        page_count,
        used_pandoc,
        warnings: prepared.warnings,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::export::{
        ExportCleanOptions, ExportMetadata, ExportStyleId, PageOrientation, PaperSize,
    };
    use std::fs;
    use tempfile::tempdir;
    use zip::{CompressionMethod, ZipArchive};

    fn seed_workspace() -> (tempfile::TempDir, WorkspaceService) {
        let dir = tempdir().expect("tempdir");
        fs::write(
            dir.path().join("referencias.bib"),
            "@book{garcia2024,\n  author = {García, Elena},\n  title = {Escritura Modular},\n  year = {2024},\n  publisher = {Editorial Clio}\n}\n",
        )
        .expect("seed bib");
        fs::write(
            dir.path().join("01-cap.md"),
            "---\nbibliography: referencias.bib\nkeywords: [acto1]\n---\n\n# Capítulo Uno\n\nTexto con *cursiva*, **negrita**, acentos ñáéíóú y cita [@garcia2024]. %%comentario privado%% {++nota interna++}\n\n***\n\nSegunda escena con clave faltante [@desconocido].\n",
        )
        .expect("seed 01");
        fs::write(
            dir.path().join("02-cap.md"),
            "# Capítulo Dos\n\nCierre con `código` y raya — larga.\n",
        )
        .expect("seed 02");
        fs::write(dir.path().join("mapa.png"), b"\x89PNG\r\n\x1a\nFAKE").expect("seed img");
        fs::write(
            dir.path().join("03-img.md"),
            "# Con Imagen\n\n![Mapa](mapa.png)\n",
        )
        .expect("seed 03");

        let ws = WorkspaceService::default();
        ws.open_workspace(dir.path()).expect("open ws");
        (dir, ws)
    }

    fn base_request(format: ExportFormat, paths: Vec<&str>) -> ExportRequest {
        ExportRequest {
            scope_rel_paths: paths.into_iter().map(ToOwned::to_owned).collect(),
            format,
            style_id: ExportStyleId::AcademicApa7,
            paper_size: PaperSize::Kdp6x9,
            orientation: PageOrientation::Portrait,
            html_mode: HtmlMode::FullDocument,
            clean: ExportCleanOptions::default(),
            metadata: ExportMetadata {
                title: Some("Mi Novela".to_string()),
                author: Some("Autora Clio".to_string()),
                language: Some("es".to_string()),
                ..Default::default()
            },
        }
    }

    #[test]
    fn export_assembler_and_cleaner_join_ordered_sheets_and_strip_markdown_xl() {
        let (_dir, ws) = seed_workspace();
        let req = base_request(ExportFormat::PlainText, vec!["01-cap.md", "02-cap.md"]);
        let preview = render_preview(&ws, &req).expect("preview");

        assert!(!preview.copy_text.contains("comentario privado"));
        assert!(!preview.copy_text.contains("nota interna"));
        assert!(preview.copy_text.contains("(García, 2024)"));
        assert!(preview.copy_text.contains("Referencias"));
        assert!(preview.copy_text.contains("[?desconocido]"));
        assert!(preview.warnings.iter().any(|w| w.contains("@desconocido")));
    }

    #[test]
    fn export_compiles_txt_rtf_html_markdown_textbundle_and_textpack() {
        let (_dir, ws) = seed_workspace();
        let out_dir = tempdir().expect("out");

        // RTF
        let rtf_path = out_dir.path().join("doc.rtf");
        write_export_file(
            &ws,
            &base_request(ExportFormat::Rtf, vec!["01-cap.md"]),
            &rtf_path,
            |_| {},
        )
        .expect("rtf");
        let rtf_text = fs::read_to_string(&rtf_path).expect("read rtf");
        assert!(rtf_text.starts_with("{\\rtf1"));
        assert!(rtf_text.contains("\\u241?")); // ñ

        // HTML Fragment vs Full
        let mut html_req = base_request(ExportFormat::Html, vec!["01-cap.md"]);
        html_req.html_mode = HtmlMode::Fragment;
        let frag_path = out_dir.path().join("frag.html");
        write_export_file(&ws, &html_req, &frag_path, |_| {}).expect("html frag");
        let frag = fs::read_to_string(&frag_path).expect("read frag");
        assert!(!frag.contains("<!DOCTYPE html>"));
        assert!(frag.contains("<h1>"));

        // TextPack ZIP with assets/
        let tp_path = out_dir.path().join("bundle.textpack");
        write_export_file(
            &ws,
            &base_request(ExportFormat::TextPack, vec!["03-img.md"]),
            &tp_path,
            |_| {},
        )
        .expect("textpack");
        let tp_file = fs::File::open(&tp_path).expect("open tp");
        let mut archive = ZipArchive::new(tp_file).expect("zip tp");
        assert!(archive.by_name("info.json").is_ok());
        assert!(archive.by_name("text.markdown").is_ok());
        assert!(archive.by_name("assets/mapa.png").is_ok());

        // TextBundle directory
        let tb_path = out_dir.path().join("doc.textbundle");
        write_export_file(
            &ws,
            &base_request(ExportFormat::TextBundle, vec!["03-img.md"]),
            &tb_path,
            |_| {},
        )
        .expect("textbundle");
        assert!(tb_path.join("info.json").is_file());
        assert!(tb_path.join("assets/mapa.png").is_file());
    }

    #[test]
    fn export_compiles_valid_epub3_with_uncompressed_mimetype_and_toc() {
        let (_dir, ws) = seed_workspace();
        let out_dir = tempdir().expect("out");
        let epub_path = out_dir.path().join("novela.epub");

        let mut req = base_request(ExportFormat::Epub, vec!["01-cap.md", "02-cap.md"]);
        req.style_id = ExportStyleId::EpubClassic;
        write_export_file(&ws, &req, &epub_path, |_| {}).expect("epub");

        let file = fs::File::open(&epub_path).expect("open epub");
        let mut archive = ZipArchive::new(file).expect("zip epub");
        {
            let first = archive.by_index(0).expect("first entry");
            assert_eq!(first.name(), "mimetype");
            assert_eq!(first.compression(), CompressionMethod::Stored);
        }
        assert!(archive.by_name("META-INF/container.xml").is_ok());
        assert!(archive.by_name("OEBPS/content.opf").is_ok());
        assert!(archive.by_name("OEBPS/nav.xhtml").is_ok());
        assert!(archive.by_name("OEBPS/chapter-1.xhtml").is_ok());
        assert!(archive.by_name("OEBPS/chapter-2.xhtml").is_ok());
    }

    #[test]
    fn export_compiles_native_pdf_with_paper_sizes_and_apa7_bib_citations() {
        let (_dir, ws) = seed_workspace();
        let out_dir = tempdir().expect("out");
        let pdf_path = out_dir.path().join("paper.pdf");

        let mut progress_stages = Vec::new();
        let res = write_export_file(
            &ws,
            &base_request(ExportFormat::Pdf, vec!["01-cap.md", "02-cap.md"]),
            &pdf_path,
            |ev| progress_stages.push(ev.stage),
        )
        .expect("pdf");

        assert!(res.page_count >= 1);
        assert_eq!(progress_stages, vec!["assemble", "compile", "done"]);
        let bytes = fs::read(&pdf_path).expect("read pdf");
        assert!(bytes.starts_with(b"%PDF-1.4"));
        let raw_lossy = String::from_utf8_lossy(&bytes);
        assert!(raw_lossy.contains("/MediaBox [0 0 432.00 648.00]")); // KDP 6x9
        assert!(raw_lossy.contains("%%EOF"));
    }

    #[test]
    fn export_compiles_valid_native_docx_openxml_container() {
        let (_dir, ws) = seed_workspace();
        let out_dir = tempdir().expect("out");
        let docx_path = out_dir.path().join("manuscrito.docx");

        write_export_file(
            &ws,
            &base_request(ExportFormat::Docx, vec!["01-cap.md", "02-cap.md"]),
            &docx_path,
            |_| {},
        )
        .expect("docx");

        let file = fs::File::open(&docx_path).expect("open docx");
        let mut archive = ZipArchive::new(file).expect("zip docx");
        assert!(archive.by_name("[Content_Types].xml").is_ok());
        assert!(archive.by_name("word/document.xml").is_ok());
        assert!(archive.by_name("word/styles.xml").is_ok());
    }

    #[test]
    fn export_request_json_deserializes_all_ts_style_and_paper_enum_variants() {
        let (_dir, ws) = seed_workspace();

        let styles = [
            "academic_apa_7",
            "academic_mla",
            "academic_chicago",
            "novel_print_6x_9",
            "manuscript_shunn",
            "minimalist_essay",
            "epub_classic",
            "epub_swiss",
            "epub_modern",
        ];
        for s in styles {
            let parsed: Result<ExportStyleId, _> = serde_json::from_str(&format!("\"{s}\""));
            assert!(
                parsed.is_ok(),
                "failed deserializing ExportStyleId '{s}': {:?}",
                parsed.err()
            );
        }

        let papers = [
            "a4",
            "letter",
            "legal",
            "executive",
            "kdp_5x_8",
            "kdp_52_5x_8",
            "kdp_5_5x_85",
            "kdp_6x_9",
        ];
        for p in papers {
            let parsed: Result<PaperSize, _> = serde_json::from_str(&format!("\"{p}\""));
            assert!(
                parsed.is_ok(),
                "failed deserializing PaperSize '{p}': {:?}",
                parsed.err()
            );
        }

        let formats = [
            "pdf",
            "epub",
            "docx",
            "html",
            "rtf",
            "markdown",
            "text_bundle",
            "text_pack",
            "plain_text",
        ];
        for fmt in formats {
            let style = if fmt == "epub" {
                "epub_classic"
            } else {
                "academic_apa_7"
            };
            let raw_json = format!(
                r#"{{
                    "scope_rel_paths": ["01-cap.md"],
                    "format": "{fmt}",
                    "style_id": "{style}",
                    "paper_size": "a4",
                    "orientation": "portrait",
                    "html_mode": "full_document"
                }}"#
            );
            let req: ExportRequest = serde_json::from_str(&raw_json)
                .unwrap_or_else(|e| panic!("failed deserializing ExportRequest for {fmt}: {e}"));
            let preview = render_preview(&ws, &req)
                .unwrap_or_else(|e| panic!("render_preview failed for {fmt}: {}", e.message));
            assert!(!preview.preview_html.is_empty(), "empty preview for {fmt}");
            assert!(preview.word_count > 0, "zero words for {fmt}");
        }

        // Verify novel_print_6x_9 + kdp_6x_9 end-to-end JSON payload (matches TS exportStore)
        let novel_json = r#"{
            "scope_rel_paths": ["01-cap.md", "02-cap.md"],
            "format": "pdf",
            "style_id": "novel_print_6x_9",
            "paper_size": "kdp_6x_9",
            "orientation": "portrait",
            "html_mode": "full_document"
        }"#;
        let novel_req: ExportRequest =
            serde_json::from_str(novel_json).expect("must deserialize novel_print_6x_9 + kdp_6x_9");
        let novel_preview = render_preview(&ws, &novel_req).expect("novel preview must succeed");
        assert!(novel_preview.word_count > 0);
    }
}
