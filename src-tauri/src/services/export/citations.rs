use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::path::Path;

use crate::models::export::ExportStyleId;
use crate::services::path_guard::resolve_contained_path;

#[derive(Debug, Clone, Default)]
pub struct BibEntry {
    pub key: String,
    pub entry_type: String,
    pub author: String,
    pub title: String,
    pub year: String,
    pub publisher: String,
    pub journal: String,
}

#[derive(Debug, Clone, Default)]
pub struct CitationResolution {
    pub markdown: String,
    pub references_markdown: Option<String>,
    pub warnings: Vec<String>,
}

pub fn parse_bibtex(raw: &str) -> HashMap<String, BibEntry> {
    let mut map = HashMap::new();
    let bytes = raw.as_bytes();
    let mut i = 0;

    while i < bytes.len() {
        if bytes[i] != b'@' {
            i += 1;
            continue;
        }
        i += 1;
        let type_start = i;
        while i < bytes.len() && bytes[i].is_ascii_alphabetic() {
            i += 1;
        }
        let entry_type = raw[type_start..i].trim().to_lowercase();
        while i < bytes.len() && bytes[i] != b'{' {
            i += 1;
        }
        if i >= bytes.len() {
            break;
        }
        i += 1; // skip '{'

        // Find matching closing brace
        let body_start = i;
        let mut depth = 1i32;
        while i < bytes.len() && depth > 0 {
            if bytes[i] == b'{' {
                depth += 1;
            } else if bytes[i] == b'}' {
                depth -= 1;
            }
            if depth > 0 {
                i += 1;
            }
        }
        let body = &raw[body_start..i];
        if i < bytes.len() {
            i += 1;
        }

        let Some((key_raw, fields_raw)) = body.split_once(',') else {
            continue;
        };
        let key = key_raw.trim().to_string();
        if key.is_empty() {
            continue;
        }

        let mut fields = HashMap::<String, String>::new();
        for part in split_bib_fields(fields_raw) {
            if let Some((k, v)) = part.split_once('=') {
                let fk = k.trim().to_lowercase();
                let fv = v
                    .trim()
                    .trim_matches(|c| c == '{' || c == '}' || c == '"')
                    .trim()
                    .to_string();
                fields.insert(fk, fv);
            }
        }

        map.insert(
            key.clone(),
            BibEntry {
                key,
                entry_type,
                author: fields
                    .remove("author")
                    .unwrap_or_else(|| "Anon.".to_string()),
                title: fields.remove("title").unwrap_or_default(),
                year: fields.remove("year").unwrap_or_else(|| "s.f.".to_string()),
                publisher: fields.remove("publisher").unwrap_or_default(),
                journal: fields.remove("journal").unwrap_or_default(),
            },
        );
    }

    map
}

fn split_bib_fields(input: &str) -> Vec<&str> {
    let mut parts = Vec::new();
    let mut start = 0;
    let mut brace_depth = 0i32;
    let mut in_quotes = false;
    for (idx, ch) in input.char_indices() {
        match ch {
            '"' => in_quotes = !in_quotes,
            '{' if !in_quotes => brace_depth += 1,
            '}' if !in_quotes => brace_depth = (brace_depth - 1).max(0),
            ',' if !in_quotes && brace_depth == 0 => {
                parts.push(&input[start..idx]);
                start = idx + 1;
            }
            _ => {}
        }
    }
    if start < input.len() {
        parts.push(&input[start..]);
    }
    parts
}

fn primary_surname(author: &str) -> String {
    let first_author = author.split(" and ").next().unwrap_or(author).trim();
    if let Some((last, _)) = first_author.split_once(',') {
        return last.trim().to_string();
    }
    first_author
        .split_whitespace()
        .last()
        .unwrap_or(first_author)
        .to_string()
}

fn format_inline_citation(entry: &BibEntry, style: ExportStyleId) -> String {
    let surname = primary_surname(&entry.author);
    match style {
        ExportStyleId::AcademicMla => format!("({surname})"),
        ExportStyleId::AcademicChicago => format!("({surname} {})", entry.year),
        _ => format!("({surname}, {})", entry.year), // APA 7 default
    }
}

fn format_reference_entry(entry: &BibEntry, style: ExportStyleId) -> String {
    let venue = if !entry.journal.is_empty() {
        format!(" *{}*.", entry.journal)
    } else if !entry.publisher.is_empty() {
        format!(" {}.", entry.publisher)
    } else {
        String::new()
    };

    match style {
        ExportStyleId::AcademicMla => {
            format!(
                "{}. *{}*.{} {}.",
                entry.author, entry.title, venue, entry.year
            )
        }
        ExportStyleId::AcademicChicago => {
            format!(
                "{}. {}. *{}*.{}",
                entry.author, entry.year, entry.title, venue
            )
        }
        _ => format!(
            "{} ({}). *{}*.{}",
            entry.author, entry.year, entry.title, venue
        ),
    }
}

pub fn resolve_citations(
    workspace_root: &Path,
    bib_rel_path: Option<&str>,
    markdown: &str,
    style: ExportStyleId,
) -> CitationResolution {
    if !markdown.contains("[@") {
        return CitationResolution {
            markdown: markdown.to_string(),
            references_markdown: None,
            warnings: Vec::new(),
        };
    }

    let mut warnings = Vec::new();
    let entries = match bib_rel_path {
        Some(rel) => match resolve_contained_path(workspace_root, rel)
            .ok()
            .and_then(|p| fs::read_to_string(p).ok())
        {
            Some(content) => parse_bibtex(&content),
            None => {
                warnings.push(format!("Bibliography file not found: '{rel}'"));
                HashMap::new()
            }
        },
        None => HashMap::new(),
    };

    let mut out = String::with_capacity(markdown.len());
    let mut cited = BTreeMap::<String, BibEntry>::new();
    let mut missing_seen = HashSet::<String>::new();
    let mut rest = markdown;

    while let Some(start) = rest.find("[@") {
        out.push_str(&rest[..start]);
        let after = &rest[start + 2..];
        if let Some(end) = after.find(']') {
            let key = after[..end].trim();
            if let Some(entry) = entries.get(key) {
                out.push_str(&format_inline_citation(entry, style));
                let sort_key = format!(
                    "{}-{}",
                    primary_surname(&entry.author).to_lowercase(),
                    entry.year
                );
                cited.insert(sort_key, entry.clone());
            } else {
                out.push_str(&format!("[?{key}]"));
                if missing_seen.insert(key.to_string()) {
                    warnings.push(format!("Missing citation key in .bib: '@{key}'"));
                }
            }
            rest = &after[end + 1..];
        } else {
            out.push_str(&rest[start..]);
            rest = "";
            break;
        }
    }
    out.push_str(rest);

    let references_markdown = if cited.is_empty() {
        None
    } else {
        let mut refs = String::from("## Referencias\n\n");
        for entry in cited.values() {
            refs.push_str(&format_reference_entry(entry, style));
            refs.push_str("\n\n");
        }
        Some(refs.trim_end().to_string())
    };

    CitationResolution {
        markdown: out,
        references_markdown,
        warnings,
    }
}
