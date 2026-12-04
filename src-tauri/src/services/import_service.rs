use std::collections::HashMap;
use std::fs;
use std::io::{Cursor, Read, Write};
use std::path::{Path, PathBuf};

use quick_xml::events::Event as XmlEvent;
use quick_xml::Reader;
use serde::Deserialize;
use tempfile::NamedTempFile;
use zip::ZipArchive;

use crate::error::AppError;
use crate::models::stage6::{ImportProgressEvent, ImportResult};
use crate::services::darlings_service::stash_darling;
use crate::services::notes_service::save_sheet_notes;
use crate::services::order_resolver::write_order_manifest_atomic;
use crate::services::path_guard::resolve_contained_path;
use crate::services::workspace_service::WorkspaceService;

fn write_text_atomic(path: &Path, content: &str) -> Result<(), AppError> {
    let parent = path
        .parent()
        .ok_or_else(|| AppError::invalid_path("Invalid import target path"))?;
    fs::create_dir_all(parent).map_err(|e| {
        AppError::atomic_write_failed(format!("Cannot create import directory: {e}"))
    })?;
    let mut tmp = NamedTempFile::new_in(parent).map_err(|e| {
        AppError::atomic_write_failed(format!("Cannot create temp import file: {e}"))
    })?;
    tmp.write_all(content.as_bytes())
        .map_err(|e| AppError::atomic_write_failed(format!("Failed writing imported file: {e}")))?;
    tmp.as_file()
        .sync_all()
        .map_err(|e| AppError::atomic_write_failed(format!("Failed syncing imported file: {e}")))?;
    tmp.persist(path).map_err(|e| {
        AppError::atomic_write_failed(format!("Failed persisting imported file: {}", e.error))
    })?;
    Ok(())
}

fn sanitize_filename(raw: &str, fallback: &str) -> String {
    let cleaned: String = raw
        .trim()
        .chars()
        .map(|c| match c {
            '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '-',
            '\n' | '\r' | '\t' => ' ',
            _ => c,
        })
        .collect();
    let collapsed = cleaned.split_whitespace().collect::<Vec<_>>().join(" ");
    let trimmed = collapsed.trim_matches(|c| c == '.' || c == ' ');
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed.chars().take(80).collect()
    }
}

fn unique_file_path(dir: &Path, base_stem: &str, ext: &str) -> (PathBuf, String) {
    let mut name = format!("{base_stem}.{ext}");
    let mut candidate = dir.join(&name);
    let mut n = 2u32;
    while candidate.exists() {
        name = format!("{base_stem} ({n}).{ext}");
        candidate = dir.join(&name);
        n += 1;
    }
    (candidate, name)
}

fn unique_dir_path(parent: &Path, base_name: &str) -> (PathBuf, String) {
    let mut name = base_name.to_string();
    let mut candidate = parent.join(&name);
    let mut n = 2u32;
    while candidate.exists() {
        name = format!("{base_name} ({n})");
        candidate = parent.join(&name);
        n += 1;
    }
    (candidate, name)
}

fn decode_html_entities(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let bytes = raw.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'&' {
            if let Some(semi) = raw[i..].find(';') {
                let entity = &raw[i + 1..i + semi];
                let decoded = match entity {
                    "amp" => Some("&".to_string()),
                    "lt" => Some("<".to_string()),
                    "gt" => Some(">".to_string()),
                    "quot" => Some("\"".to_string()),
                    "apos" | "#39" => Some("'".to_string()),
                    "nbsp" => Some(" ".to_string()),
                    "mdash" => Some("\u{2014}".to_string()),
                    "ndash" => Some("\u{2013}".to_string()),
                    "hellip" => Some("\u{2026}".to_string()),
                    "ldquo" => Some("\u{201C}".to_string()),
                    "rdquo" => Some("\u{201D}".to_string()),
                    "lsquo" => Some("\u{2018}".to_string()),
                    "rsquo" => Some("\u{2019}".to_string()),
                    _ if entity.starts_with("#x") || entity.starts_with("#X") => {
                        u32::from_str_radix(&entity[2..], 16)
                            .ok()
                            .and_then(char::from_u32)
                            .map(|c| c.to_string())
                    }
                    _ if entity.starts_with('#') => entity[1..]
                        .parse::<u32>()
                        .ok()
                        .and_then(char::from_u32)
                        .map(|c| c.to_string()),
                    _ => None,
                };
                if let Some(rep) = decoded {
                    out.push_str(&rep);
                    i += semi + 1;
                    continue;
                }
            }
        }
        let ch = raw[i..].chars().next().unwrap_or(' ');
        out.push(ch);
        i += ch.len_utf8();
    }
    out
}

pub fn neo_html_to_markdown(html: &str) -> String {
    let mut out = String::new();
    let mut i = 0usize;
    let len = html.len();
    let mut in_pre = false;

    while i < len {
        if html[i..].starts_with('<') {
            if let Some(close) = html[i..].find('>') {
                let tag_raw = html[i + 1..i + close].trim();
                let lower = tag_raw.to_lowercase();
                let is_closing = lower.starts_with('/');
                let name = lower
                    .trim_start_matches('/')
                    .split_whitespace()
                    .next()
                    .unwrap_or("")
                    .trim_end_matches('/');

                match name {
                    "p" if !is_closing => {
                        if lower.contains("scene-break") {
                            if !out.ends_with("\n\n") && !out.is_empty() {
                                out.push_str("\n\n");
                            }
                            out.push_str("* * *");
                        } else if lower.contains("litrpg") {
                            if !out.ends_with("\n\n") && !out.is_empty() {
                                out.push_str("\n\n");
                            }
                            out.push_str("```\n");
                            in_pre = true;
                        } else if !out.is_empty() && !out.ends_with("\n\n") {
                            out.push_str("\n\n");
                        }
                    }
                    "p" if is_closing => {
                        if in_pre {
                            out.push_str("\n```\n\n");
                            in_pre = false;
                        } else if !out.ends_with("\n\n") {
                            out.push_str("\n\n");
                        }
                    }
                    "div" if !is_closing && lower.contains("litrpg") => {
                        if !out.is_empty() && !out.ends_with("\n\n") {
                            out.push_str("\n\n");
                        }
                        out.push_str("```\n");
                        in_pre = true;
                    }
                    "div" if is_closing && in_pre => {
                        out.push_str("\n```\n\n");
                        in_pre = false;
                    }
                    "pre" if !is_closing => {
                        if !out.is_empty() && !out.ends_with("\n\n") {
                            out.push_str("\n\n");
                        }
                        out.push_str("```\n");
                        in_pre = true;
                    }
                    "pre" if is_closing => {
                        out.push_str("\n```\n\n");
                        in_pre = false;
                    }
                    "h1" if !is_closing => out.push_str("\n\n# "),
                    "h2" if !is_closing => out.push_str("\n\n## "),
                    "h3" if !is_closing => out.push_str("\n\n### "),
                    "h1" | "h2" | "h3" if is_closing => out.push_str("\n\n"),
                    "blockquote" if !is_closing => out.push_str("\n\n> "),
                    "blockquote" if is_closing => out.push_str("\n\n"),
                    "br" => out.push('\n'),
                    "hr" => out.push_str("\n\n* * *\n\n"),
                    "em" | "i" => out.push('*'),
                    "strong" | "b" => out.push_str("**"),
                    "sup" if !is_closing && lower.contains("fn") => out.push_str("[^"),
                    "sup"
                        if is_closing
                            && out.ends_with(|c: char| c.is_ascii_digit())
                            && out.contains("[^") =>
                    {
                        out.push(']');
                    }
                    _ => {}
                }
                i += close + 1;
                continue;
            }
        }

        let next_tag = html[i..].find('<').map(|o| i + o).unwrap_or(len);
        let chunk = decode_html_entities(&html[i..next_tag]);
        out.push_str(&chunk);
        i = next_tag;
    }

    // Normalize excessive blank lines
    let mut normalized = String::new();
    let mut blank_run = 0usize;
    for line in out.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            blank_run += 1;
            if blank_run <= 1 && !normalized.is_empty() {
                normalized.push('\n');
            }
        } else {
            blank_run = 0;
            if !normalized.is_empty() {
                normalized.push('\n');
            }
            normalized.push_str(line.trim_end());
        }
    }
    normalized.trim().to_string()
}

#[derive(Debug, Deserialize, Default)]
struct NeoChapterMeta {
    #[serde(default)]
    id: String,
    #[serde(default)]
    title: String,
    #[serde(default)]
    synopsis: Option<String>,
    #[serde(default)]
    role: Option<String>,
    #[serde(default)]
    kind: Option<String>,
    #[serde(default)]
    notes: Option<String>,
}

#[derive(Debug, Deserialize, Default)]
struct NeoBookJson {
    #[serde(default)]
    title: String,
    #[serde(default)]
    chapters: Vec<NeoChapterMeta>,
}

#[derive(Debug, Deserialize)]
#[serde(untagged)]
enum NeoDarlingRaw {
    Text(String),
    Obj {
        #[serde(default)]
        text: Option<String>,
        #[serde(default)]
        html: Option<String>,
        #[serde(default)]
        markdown: Option<String>,
        #[serde(default)]
        chapter: Option<String>,
    },
}

pub fn import_neo_library<F: FnMut(ImportProgressEvent)>(
    source_neo_dir: &Path,
    target_clio_dir: &Path,
    mut on_progress: F,
) -> Result<ImportResult, AppError> {
    if !source_neo_dir.is_dir() {
        return Err(AppError::not_found(
            "Source NEO library directory does not exist",
        ));
    }

    let src_canon = fs::canonicalize(source_neo_dir)
        .map_err(|e| AppError::invalid_path(format!("Cannot resolve source NEO directory: {e}")))?;
    if target_clio_dir.exists() {
        if let Ok(dst_canon) = fs::canonicalize(target_clio_dir) {
            if dst_canon == src_canon || dst_canon.starts_with(&src_canon) {
                return Err(AppError::invalid_path(
                    "Target Clio folder must be separate from the original NEO library",
                ));
            }
        }
    } else if target_clio_dir.starts_with(source_neo_dir) {
        return Err(AppError::invalid_path(
            "Target Clio folder cannot be inside the original NEO library",
        ));
    }

    fs::create_dir_all(target_clio_dir).map_err(|e| {
        AppError::atomic_write_failed(format!("Cannot create target Clio directory: {e}"))
    })?;

    on_progress(ImportProgressEvent {
        stage: "scanning".to_string(),
        percent: 15,
        detail: "Scanning NEO library…".to_string(),
    });

    let mut book_dirs: Vec<PathBuf> = Vec::new();
    if source_neo_dir.join("book.json").is_file() {
        book_dirs.push(source_neo_dir.to_path_buf());
    } else {
        for entry in fs::read_dir(source_neo_dir)
            .map_err(|e| AppError::internal(format!("Cannot read NEO library: {e}")))?
            .flatten()
        {
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().into_owned();
            if path.is_dir() && (name.starts_with("book-") || path.join("book.json").is_file()) {
                book_dirs.push(path);
            }
        }
    }
    book_dirs.sort();

    let mut created_sheets = Vec::new();
    let mut warnings = Vec::new();
    let mut darlings_imported = 0u32;
    let mut book_folder_names = Vec::new();
    let total_books = book_dirs.len().max(1);

    for (idx, book_dir) in book_dirs.iter().enumerate() {
        let book_json_path = book_dir.join("book.json");
        let book_meta: NeoBookJson = fs::read_to_string(&book_json_path)
            .ok()
            .and_then(|raw| serde_json::from_str(&raw).ok())
            .unwrap_or_default();

        let fallback_title = book_dir
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("Book");
        let book_name = sanitize_filename(
            if book_meta.title.trim().is_empty() {
                fallback_title
            } else {
                &book_meta.title
            },
            "Book",
        );
        let (target_book_dir, actual_book_name) = unique_dir_path(target_clio_dir, &book_name);
        fs::create_dir_all(&target_book_dir).map_err(|e| {
            AppError::atomic_write_failed(format!("Cannot create book directory: {e}"))
        })?;
        book_folder_names.push(actual_book_name.clone());

        let chapters_dir = book_dir.join("chapters");
        let mut ordered_chapter_files = Vec::new();

        let chapters_to_convert: Vec<NeoChapterMeta> = if !book_meta.chapters.is_empty() {
            book_meta.chapters
        } else if chapters_dir.is_dir() {
            let mut found = Vec::new();
            if let Ok(entries) = fs::read_dir(&chapters_dir) {
                for e in entries.flatten() {
                    let p = e.path();
                    if p.extension().and_then(|x| x.to_str()) == Some("html") {
                        let stem = p
                            .file_stem()
                            .and_then(|s| s.to_str())
                            .unwrap_or("chapter")
                            .to_string();
                        found.push(NeoChapterMeta {
                            id: stem.clone(),
                            title: stem,
                            ..Default::default()
                        });
                    }
                }
            }
            found.sort_by(|a, b| a.id.cmp(&b.id));
            found
        } else {
            Vec::new()
        };

        for (ch_idx, ch) in chapters_to_convert.iter().enumerate() {
            let html_path = chapters_dir.join(format!("{}.html", ch.id));
            let md_body = if html_path.is_file() {
                let raw_html = fs::read_to_string(&html_path).unwrap_or_default();
                neo_html_to_markdown(&raw_html)
            } else {
                warnings.push(format!("Missing chapter HTML for {}", ch.id));
                String::new()
            };

            let ch_title = if ch.title.trim().is_empty() {
                format!("Chapter {}", ch_idx + 1)
            } else {
                ch.title.trim().to_string()
            };
            let stem = format!(
                "{:02}-{}",
                ch_idx + 1,
                sanitize_filename(&ch_title, "chapter")
            );
            let (target_md, file_name) = unique_file_path(&target_book_dir, &stem, "md");

            let mut frontmatter = String::new();
            let mut has_meta = false;
            let mut yaml_lines = Vec::new();
            if let Some(ref syn) = ch.synopsis {
                if !syn.trim().is_empty() {
                    let escaped = syn.trim().replace('"', "\\\"");
                    yaml_lines.push(format!("synopsis: \"{escaped}\""));
                    has_meta = true;
                }
            }
            if let Some(role) = ch.role.as_ref().or(ch.kind.as_ref()) {
                if !role.trim().is_empty() {
                    yaml_lines.push(format!("role: {}", role.trim()));
                    has_meta = true;
                }
            }
            if has_meta {
                frontmatter.push_str("---\n");
                frontmatter.push_str(&yaml_lines.join("\n"));
                frontmatter.push_str("\n---\n\n");
            }

            let content = if md_body.trim_start().starts_with('#') {
                format!("{frontmatter}{md_body}\n")
            } else {
                format!("{frontmatter}# {ch_title}\n\n{md_body}\n")
            };
            write_text_atomic(&target_md, &content)?;

            let rel_posix = format!("{actual_book_name}/{file_name}");
            ordered_chapter_files.push(file_name);
            created_sheets.push(rel_posix.clone());

            // Migrate chapter notes if present
            let notes_file = book_dir.join(format!("notes-{}.html", ch.id));
            let notes_text = if notes_file.is_file() {
                fs::read_to_string(&notes_file)
                    .ok()
                    .map(|raw| neo_html_to_markdown(&raw))
            } else {
                ch.notes.clone()
            };
            if let Some(nt) = notes_text {
                if !nt.trim().is_empty() {
                    let _ = save_sheet_notes(target_clio_dir, &rel_posix, &nt);
                }
            }
        }

        if !ordered_chapter_files.is_empty() {
            write_order_manifest_atomic(&target_book_dir, &ordered_chapter_files)?;
        }

        // Migrate book darlings.json
        let darlings_path = book_dir.join("darlings.json");
        if darlings_path.is_file() {
            if let Ok(raw) = fs::read_to_string(&darlings_path) {
                if let Ok(items) = serde_json::from_str::<Vec<NeoDarlingRaw>>(&raw) {
                    for item in items {
                        let (src_rel, text) = match item {
                            NeoDarlingRaw::Text(t) => (actual_book_name.clone(), t),
                            NeoDarlingRaw::Obj {
                                text,
                                html,
                                markdown,
                                chapter,
                            } => {
                                let body = markdown
                                    .or(text)
                                    .or_else(|| html.map(|h| neo_html_to_markdown(&h)))
                                    .unwrap_or_default();
                                (chapter.unwrap_or_else(|| actual_book_name.clone()), body)
                            }
                        };
                        if !text.trim().is_empty()
                            && stash_darling(target_clio_dir, &src_rel, &text).is_ok()
                        {
                            darlings_imported += 1;
                        }
                    }
                }
            }
        }

        let pct = 20 + (((idx + 1) * 75) / total_books) as u8;
        on_progress(ImportProgressEvent {
            stage: "migrating".to_string(),
            percent: pct.min(95),
            detail: format!("Migrated {actual_book_name}"),
        });
    }

    if !book_folder_names.is_empty() {
        write_order_manifest_atomic(target_clio_dir, &book_folder_names)?;
    }

    on_progress(ImportProgressEvent {
        stage: "done".to_string(),
        percent: 100,
        detail: "NEO library migration complete".to_string(),
    });

    Ok(ImportResult {
        target_path: target_clio_dir.to_string_lossy().into_owned(),
        created_sheets,
        books_imported: book_dirs.len() as u32,
        darlings_imported,
        warnings,
    })
}

fn decode_text_bytes(bytes: &[u8]) -> String {
    if bytes.starts_with(&[0xEF, 0xBB, 0xBF]) {
        return String::from_utf8_lossy(&bytes[3..]).into_owned();
    }
    if bytes.starts_with(&[0xFF, 0xFE]) && bytes.len() >= 2 {
        let u16s: Vec<u16> = bytes[2..]
            .as_chunks::<2>()
            .0
            .iter()
            .map(|c| u16::from_le_bytes(*c))
            .collect();
        return String::from_utf16_lossy(&u16s);
    }
    if bytes.starts_with(&[0xFE, 0xFF]) && bytes.len() >= 2 {
        let u16s: Vec<u16> = bytes[2..]
            .as_chunks::<2>()
            .0
            .iter()
            .map(|c| u16::from_be_bytes(*c))
            .collect();
        return String::from_utf16_lossy(&u16s);
    }
    if let Ok(utf8) = std::str::from_utf8(bytes) {
        return utf8.to_string();
    }
    // Windows-1252 fallback (curly quotes, em-dash, Latin accents)
    let mut out = String::with_capacity(bytes.len());
    for &b in bytes {
        let ch = match b {
            0x80 => '\u{20AC}',
            0x82 => '\u{201A}',
            0x83 => '\u{0192}',
            0x84 => '\u{201E}',
            0x85 => '\u{2026}',
            0x86 => '\u{2020}',
            0x87 => '\u{2021}',
            0x88 => '\u{02C6}',
            0x89 => '\u{2030}',
            0x8A => '\u{0160}',
            0x8B => '\u{2039}',
            0x8C => '\u{0152}',
            0x8E => '\u{017D}',
            0x91 => '\u{2018}',
            0x92 => '\u{2019}',
            0x93 => '\u{201C}',
            0x94 => '\u{201D}',
            0x95 => '\u{2022}',
            0x96 => '\u{2013}',
            0x97 => '\u{2014}',
            0x98 => '\u{02DC}',
            0x99 => '\u{2122}',
            0x9A => '\u{0161}',
            0x9B => '\u{203A}',
            0x9C => '\u{0153}',
            0x9E => '\u{017E}',
            0x9F => '\u{0178}',
            _ => b as char,
        };
        out.push(ch);
    }
    out
}

#[derive(Debug, Clone)]
struct ImportedChapter {
    title: String,
    body_markdown: String,
}

fn is_chapter_heading_line(line: &str) -> bool {
    let trimmed = line.trim();
    if trimmed.is_empty() || trimmed.len() > 80 {
        return false;
    }
    if trimmed.starts_with("# ") {
        return true;
    }
    let lower = trimmed.to_lowercase();
    for prefix in [
        "chapter ",
        "capítulo ",
        "capitulo ",
        "chapitre ",
        "kapitel ",
        "part ",
        "parte ",
    ] {
        if lower.starts_with(prefix) {
            return true;
        }
    }
    matches!(
        lower.as_str(),
        "prologue" | "prólogo" | "prologo" | "epilogue" | "epílogo" | "epilogo"
    )
}

fn split_plain_or_md_into_chapters(raw: &str, default_title: &str) -> Vec<ImportedChapter> {
    let normalized = raw.replace("\r\n", "\n").replace('\r', "\n");
    let mut chapters: Vec<ImportedChapter> = Vec::new();
    let mut current_title: Option<String> = None;
    let mut current_lines: Vec<String> = Vec::new();

    for line in normalized.lines() {
        if is_chapter_heading_line(line) {
            let trimmed = line.trim().trim_start_matches("# ").trim().to_string();
            if current_title.is_some() || !current_lines.iter().all(|l| l.trim().is_empty()) {
                chapters.push(ImportedChapter {
                    title: current_title
                        .take()
                        .unwrap_or_else(|| default_title.to_string()),
                    body_markdown: current_lines.join("\n").trim().to_string(),
                });
                current_lines.clear();
            }
            current_title = Some(trimmed);
        } else {
            current_lines.push(line.to_string());
        }
    }

    if current_title.is_some() || !current_lines.is_empty() {
        chapters.push(ImportedChapter {
            title: current_title.unwrap_or_else(|| default_title.to_string()),
            body_markdown: current_lines.join("\n").trim().to_string(),
        });
    }

    if chapters.is_empty() {
        chapters.push(ImportedChapter {
            title: default_title.to_string(),
            body_markdown: String::new(),
        });
    }
    chapters
}

fn parse_docx_heading_styles(styles_xml: &str) -> HashMap<String, bool> {
    let mut map = HashMap::new();
    let mut reader = Reader::from_str(styles_xml);
    let mut buf = Vec::new();
    let mut current_style_id: Option<String> = None;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(XmlEvent::Start(ref e)) | Ok(XmlEvent::Empty(ref e)) => {
                let local = e.local_name();
                if local.as_ref() == b"style" {
                    current_style_id = e
                        .attributes()
                        .flatten()
                        .find(|a| a.key.local_name().as_ref() == b"styleId")
                        .and_then(|a| a.unescape_value().ok())
                        .map(|v| v.into_owned());
                } else if local.as_ref() == b"name" {
                    if let Some(ref sid) = current_style_id {
                        if let Some(val) = e
                            .attributes()
                            .flatten()
                            .find(|a| a.key.local_name().as_ref() == b"val")
                            .and_then(|a| a.unescape_value().ok())
                        {
                            let lower = val.to_lowercase();
                            if lower == "heading 1" || lower == "title" {
                                map.insert(sid.clone(), true);
                            }
                        }
                    }
                }
            }
            Ok(XmlEvent::End(ref e)) => {
                if e.local_name().as_ref() == b"style" {
                    current_style_id = None;
                }
            }
            Ok(XmlEvent::Eof) | Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    map
}

fn parse_docx_to_chapters(
    bytes: &[u8],
    default_title: &str,
) -> Result<Vec<ImportedChapter>, AppError> {
    let mut archive = ZipArchive::new(Cursor::new(bytes))
        .map_err(|e| AppError::internal(format!("Invalid .docx archive: {e}")))?;

    let mut styles_xml = String::new();
    if let Ok(mut sf) = archive.by_name("word/styles.xml") {
        let _ = sf.read_to_string(&mut styles_xml);
    }
    let heading_styles = parse_docx_heading_styles(&styles_xml);

    let mut doc_xml = String::new();
    archive
        .by_name("word/document.xml")
        .map_err(|e| AppError::internal(format!("Missing word/document.xml: {e}")))?
        .read_to_string(&mut doc_xml)
        .map_err(|e| AppError::internal(format!("Cannot read word/document.xml: {e}")))?;

    let mut reader = Reader::from_str(&doc_xml);
    let mut buf = Vec::new();

    let mut paragraphs: Vec<(bool, String)> = Vec::new();
    let mut in_p = false;
    let mut in_r = false;
    let mut in_t = false;
    let mut p_is_heading = false;
    let mut p_text = String::new();
    let mut run_bold = false;
    let mut run_italic = false;
    let mut run_text = String::new();

    let flush_run = |p_text: &mut String, run_text: &mut String, bold: bool, italic: bool| {
        if run_text.is_empty() {
            return;
        }
        let text = std::mem::take(run_text);
        if text.trim().is_empty() {
            p_text.push_str(&text);
            return;
        }
        if bold && italic {
            p_text.push_str("***");
            p_text.push_str(text.trim());
            p_text.push_str("***");
        } else if bold {
            p_text.push_str("**");
            p_text.push_str(text.trim());
            p_text.push_str("**");
        } else if italic {
            p_text.push('*');
            p_text.push_str(text.trim());
            p_text.push('*');
        } else {
            p_text.push_str(&text);
        }
    };

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(XmlEvent::Start(ref e)) => match e.local_name().as_ref() {
                b"p" => {
                    in_p = true;
                    p_is_heading = false;
                    p_text.clear();
                }
                b"r" if in_p => {
                    in_r = true;
                    run_bold = false;
                    run_italic = false;
                    run_text.clear();
                }
                b"t" if in_r => {
                    in_t = true;
                }
                b"pStyle" if in_p => {
                    if let Some(val) = e
                        .attributes()
                        .flatten()
                        .find(|a| a.key.local_name().as_ref() == b"val")
                        .and_then(|a| a.unescape_value().ok())
                    {
                        let v = val.as_ref();
                        if v.eq_ignore_ascii_case("Heading1")
                            || v.eq_ignore_ascii_case("Title")
                            || heading_styles.get(v).copied().unwrap_or(false)
                        {
                            p_is_heading = true;
                        }
                    }
                }
                b"b" if in_r => run_bold = true,
                b"i" if in_r => run_italic = true,
                _ => {}
            },
            Ok(XmlEvent::Empty(ref e)) => match e.local_name().as_ref() {
                b"pStyle" if in_p => {
                    if let Some(val) = e
                        .attributes()
                        .flatten()
                        .find(|a| a.key.local_name().as_ref() == b"val")
                        .and_then(|a| a.unescape_value().ok())
                    {
                        let v = val.as_ref();
                        if v.eq_ignore_ascii_case("Heading1")
                            || v.eq_ignore_ascii_case("Title")
                            || heading_styles.get(v).copied().unwrap_or(false)
                        {
                            p_is_heading = true;
                        }
                    }
                }
                b"b" if in_r => run_bold = true,
                b"i" if in_r => run_italic = true,
                b"br" if in_r => {
                    flush_run(&mut p_text, &mut run_text, run_bold, run_italic);
                    p_text.push('\n');
                }
                b"tab" if in_r => {
                    flush_run(&mut p_text, &mut run_text, run_bold, run_italic);
                    p_text.push(' ');
                }
                b"noBreakHyphen" if in_r => {
                    run_text.push('\u{2011}');
                }
                _ => {}
            },
            Ok(XmlEvent::Text(ref e)) if in_t => {
                if let Ok(txt) = e.unescape() {
                    run_text.push_str(&txt);
                }
            }
            Ok(XmlEvent::End(ref e)) => match e.local_name().as_ref() {
                b"t" => in_t = false,
                b"r" if in_r => {
                    flush_run(&mut p_text, &mut run_text, run_bold, run_italic);
                    in_r = false;
                }
                b"p" if in_p => {
                    let trimmed = p_text.trim().to_string();
                    if !trimmed.is_empty() {
                        let plain = trimmed.trim_matches('*').trim();
                        let heading = p_is_heading || is_chapter_heading_line(plain);
                        paragraphs.push((heading, trimmed));
                    }
                    in_p = false;
                }
                _ => {}
            },
            Ok(XmlEvent::Eof) => break,
            Err(err) => {
                return Err(AppError::internal(format!(
                    "Error parsing word/document.xml: {err}"
                )));
            }
            _ => {}
        }
        buf.clear();
    }

    let mut chapters: Vec<ImportedChapter> = Vec::new();
    let mut current_title: Option<String> = None;
    let mut current_paras: Vec<String> = Vec::new();

    for (is_heading, text) in paragraphs {
        if is_heading {
            if current_title.is_some() || !current_paras.is_empty() {
                chapters.push(ImportedChapter {
                    title: current_title
                        .take()
                        .unwrap_or_else(|| default_title.to_string()),
                    body_markdown: current_paras.join("\n\n"),
                });
                current_paras.clear();
            }
            current_title = Some(text.trim_matches('*').trim().to_string());
        } else {
            current_paras.push(text);
        }
    }

    if current_title.is_some() || !current_paras.is_empty() {
        chapters.push(ImportedChapter {
            title: current_title.unwrap_or_else(|| default_title.to_string()),
            body_markdown: current_paras.join("\n\n"),
        });
    }

    if chapters.is_empty() {
        chapters.push(ImportedChapter {
            title: default_title.to_string(),
            body_markdown: String::new(),
        });
    }
    Ok(chapters)
}

pub fn import_manuscript_files<F: FnMut(ImportProgressEvent)>(
    workspace: &WorkspaceService,
    source_paths: &[PathBuf],
    target_folder_rel_path: &str,
    mut on_progress: F,
) -> Result<ImportResult, AppError> {
    let (root, inner_folder) = workspace
        .resolve_root_for_path(target_folder_rel_path)
        .ok_or_else(|| AppError::not_found("No active workspace opened"))?;
    let target_dir = if inner_folder.trim().is_empty() {
        root.clone()
    } else {
        resolve_contained_path(&root, &inner_folder)?
    };
    if !target_dir.is_dir() {
        return Err(AppError::not_found("Target folder does not exist"));
    }

    let mut created_sheets = Vec::new();
    let mut warnings = Vec::new();
    let total = source_paths.len().max(1);

    for (idx, src_path) in source_paths.iter().enumerate() {
        if !src_path.is_file() {
            warnings.push(format!("Skipped missing file: {}", src_path.display()));
            continue;
        }
        let stem = src_path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("Imported");
        let safe_stem = sanitize_filename(stem, "Imported");
        let ext = src_path
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_lowercase();

        let bytes = fs::read(src_path).map_err(|e| {
            AppError::internal(format!("Failed reading {}: {e}", src_path.display()))
        })?;

        let chapters = match ext.as_str() {
            "docx" => parse_docx_to_chapters(&bytes, &safe_stem)?,
            "txt" => {
                let text = decode_text_bytes(&bytes);
                split_plain_or_md_into_chapters(&text, &safe_stem)
            }
            "md" | "markdown" => {
                let text = decode_text_bytes(&bytes);
                split_plain_or_md_into_chapters(&text, &safe_stem)
            }
            _ => {
                warnings.push(format!(
                    "Unsupported file format skipped: {}",
                    src_path.display()
                ));
                continue;
            }
        };

        if chapters.len() >= 2 {
            let (sub_dir, folder_name) = unique_dir_path(&target_dir, &safe_stem);
            fs::create_dir_all(&sub_dir).map_err(|e| {
                AppError::atomic_write_failed(format!("Cannot create chapter subfolder: {e}"))
            })?;
            let mut ordered_names = Vec::new();
            for (ch_idx, ch) in chapters.iter().enumerate() {
                let ch_stem = format!(
                    "{:02}-{}",
                    ch_idx + 1,
                    sanitize_filename(&ch.title, "chapter")
                );
                let (dest, fname) = unique_file_path(&sub_dir, &ch_stem, "md");
                let content = format!("# {}\n\n{}\n", ch.title, ch.body_markdown);
                write_text_atomic(&dest, &content)?;
                ordered_names.push(fname.clone());
                let rel = dest
                    .strip_prefix(&root)
                    .map(|p| p.to_string_lossy().replace('\\', "/"))
                    .unwrap_or_else(|_| format!("{folder_name}/{fname}"));
                created_sheets.push(rel);
            }
            write_order_manifest_atomic(&sub_dir, &ordered_names)?;
        } else if let Some(ch) = chapters.first() {
            let (dest, fname) = unique_file_path(&target_dir, &safe_stem, "md");
            let content = if ext == "md" || ext == "markdown" {
                let raw = decode_text_bytes(&bytes);
                if raw.trim_start().starts_with("---") || raw.trim_start().starts_with('#') {
                    raw
                } else {
                    format!("# {}\n\n{}\n", ch.title, ch.body_markdown)
                }
            } else {
                format!("# {}\n\n{}\n", ch.title, ch.body_markdown)
            };
            write_text_atomic(&dest, &content)?;
            let rel = dest
                .strip_prefix(&root)
                .map(|p| p.to_string_lossy().replace('\\', "/"))
                .unwrap_or(fname);
            created_sheets.push(rel);
        }

        let pct = (((idx + 1) * 90) / total) as u8;
        on_progress(ImportProgressEvent {
            stage: "importing".to_string(),
            percent: pct,
            detail: format!("Imported {safe_stem}"),
        });
    }

    // Re-index active workspace
    let _ = workspace.open_workspace(&root);

    on_progress(ImportProgressEvent {
        stage: "done".to_string(),
        percent: 100,
        detail: "Import complete".to_string(),
    });

    Ok(ImportResult {
        target_path: target_dir.to_string_lossy().into_owned(),
        created_sheets,
        books_imported: 0,
        darlings_imported: 0,
        warnings,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use sha2::{Digest, Sha256};
    use tempfile::tempdir;
    use zip::write::SimpleFileOptions;
    use zip::{CompressionMethod, ZipWriter};

    fn hash_dir_tree(root: &Path) -> String {
        let mut hasher = Sha256::new();
        let mut paths: Vec<PathBuf> = walkdir::WalkDir::new(root)
            .into_iter()
            .flatten()
            .filter(|e| e.file_type().is_file())
            .map(|e| e.path().to_path_buf())
            .collect();
        paths.sort();
        for p in paths {
            hasher.update(p.strip_prefix(root).unwrap().to_string_lossy().as_bytes());
            hasher.update(fs::read(&p).unwrap());
        }
        format!("{:x}", hasher.finalize())
    }

    #[test]
    fn neo_library_migrator_converts_books_chapters_and_darlings_without_touching_source() {
        let neo_dir = tempdir().expect("neo");
        let target_dir = tempdir().expect("target");
        let book_dir = neo_dir.path().join("book-1");
        fs::create_dir_all(book_dir.join("chapters")).expect("chapters");

        fs::write(
            book_dir.join("book.json"),
            r#"{"title":"Silencio Marino","chapters":[{"id":"ch1","title":"El Muelle","synopsis":"Llegada al puerto","role":"chapter"}]}"#,
        )
        .expect("book.json");
        fs::write(
            book_dir.join("chapters/ch1.html"),
            r#"<p>Ella miró la <em>niebla</em> y <strong>corrió</strong>.</p><p class="scene-break"></p><p class="litrpg">[Nivel 2]</p>"#,
        )
        .expect("ch1.html");
        fs::write(
            book_dir.join("darlings.json"),
            r#"[{"text":"Una línea descartada con cariño.","chapter":"El Muelle"}]"#,
        )
        .expect("darlings");

        let before_hash = hash_dir_tree(neo_dir.path());
        let res = import_neo_library(neo_dir.path(), target_dir.path(), |_| {}).expect("migrate");
        let after_hash = hash_dir_tree(neo_dir.path());

        assert_eq!(before_hash, after_hash, "NEO source must remain untouched");
        assert_eq!(res.books_imported, 1);
        assert_eq!(res.created_sheets.len(), 1);
        assert_eq!(res.darlings_imported, 1);

        let migrated_md =
            fs::read_to_string(target_dir.path().join(&res.created_sheets[0])).expect("read md");
        assert!(migrated_md.contains("synopsis: \"Llegada al puerto\""));
        assert!(migrated_md.contains("*niebla*"));
        assert!(migrated_md.contains("**corrió**"));
        assert!(migrated_md.contains("* * *"));
        assert!(migrated_md.contains("```\n[Nivel 2]\n```"));
        assert!(target_dir
            .path()
            .join("Silencio Marino/.order.json")
            .is_file());
        assert!(target_dir.path().join(".clio/darlings.json").is_file());
    }

    #[test]
    fn manuscript_importer_splits_localized_docx_chapters_and_decodes_cp1252_and_utf16_txt() {
        let ws_dir = tempdir().expect("ws");
        let src_dir = tempdir().expect("src");
        let ws = WorkspaceService::default();
        ws.open_workspace(ws_dir.path()).expect("open ws");

        // Build localized German .docx with Heading 1 style ("berschrift1")
        let docx_path = src_dir.path().join("Novela.docx");
        {
            let mut buf = Cursor::new(Vec::new());
            let mut zip = ZipWriter::new(&mut buf);
            let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
            zip.start_file("word/styles.xml", opts).unwrap();
            zip.write_all(br#"<?xml version="1.0"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:styleId="berschrift1"><w:name w:val="heading 1"/></w:style></w:styles>"#).unwrap();
            zip.start_file("word/document.xml", opts).unwrap();
            zip.write_all(br#"<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:pPr><w:pStyle w:val="berschrift1"/></w:pPr><w:r><w:t>Der Anfang</w:t></w:r></w:p><w:p><w:r><w:rPr><w:i/></w:rPr><w:t>Eins.</w:t></w:r></w:p><w:p><w:pPr><w:pStyle w:val="berschrift1"/></w:pPr><w:r><w:t>Das Ende</w:t></w:r></w:p><w:p><w:r><w:t>Zwei.</w:t></w:r></w:p></w:body></w:document>"#).unwrap();
            zip.finish().unwrap();
            fs::write(&docx_path, buf.into_inner()).unwrap();
        }

        // Windows-1252 .txt
        let cp1252_path = src_dir.path().join("cp1252.txt");
        fs::write(
            &cp1252_path,
            [
                0x93, b'H', b'i', 0x94, b' ', 0x97, b' ', b'c', b'a', b'f', 0xE9,
            ],
        )
        .unwrap();

        let res = import_manuscript_files(&ws, &[docx_path, cp1252_path], "", |_| {})
            .expect("import files");
        assert_eq!(res.created_sheets.len(), 3);
        assert!(ws_dir.path().join("Novela/.order.json").is_file());

        let cp_md = fs::read_to_string(ws_dir.path().join("cp1252.md")).expect("cp1252.md");
        assert!(cp_md.contains("“Hi” — café"), "got: {cp_md}");
    }
}
