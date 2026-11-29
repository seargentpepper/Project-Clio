use pulldown_cmark::{Event, Parser, Tag, TagEnd};
use unicode_segmentation::UnicodeSegmentation;

use crate::error::AppError;
use crate::models::workspace::{SheetMetaPatch, SheetMetadata};

const MAX_EXCERPT_CHARS: usize = 160;

#[derive(Debug, Clone)]
pub struct ParsedMarkdown {
    pub title: String,
    pub excerpt: String,
    pub word_count: u32,
    pub char_count: u32,
    pub body_markdown: String,
    pub raw_frontmatter_prefix: Option<String>,
    pub metadata: SheetMetadata,
    pub frontmatter_malformed: bool,
}

pub fn reassemble_document(raw_frontmatter_prefix: Option<&str>, body_markdown: &str) -> String {
    match raw_frontmatter_prefix {
        Some(prefix) => format!("{prefix}{body_markdown}"),
        None => body_markdown.to_string(),
    }
}

pub fn patch_yaml_frontmatter(raw: &str, patch: &SheetMetaPatch) -> Result<String, AppError> {
    let (mut mapping, body_slice) = match split_frontmatter(raw) {
        FrontmatterSplit::None(body) => (serde_yml::Mapping::new(), body),
        FrontmatterSplit::Unclosed { .. } => {
            return Err(AppError::malformed_frontmatter(
                "YAML frontmatter is unclosed and read-only",
            ));
        }
        FrontmatterSplit::Closed { yaml, body } => {
            if yaml.trim().is_empty() {
                (serde_yml::Mapping::new(), body)
            } else {
                let val: serde_yml::Value = serde_yml::from_str(yaml).map_err(|_| {
                    AppError::malformed_frontmatter("YAML frontmatter is malformed and read-only")
                })?;
                let map = val.as_mapping().cloned().ok_or_else(|| {
                    AppError::malformed_frontmatter("YAML frontmatter must be a mapping")
                })?;
                (map, body)
            }
        }
    };

    let set_opt_str =
        |map: &mut serde_yml::Mapping, key: &str, val: Option<&String>, clear: bool| {
            let k = serde_yml::Value::String(key.to_string());
            if clear {
                map.remove(&k);
            } else if let Some(s) = val {
                let trimmed = s.trim();
                if trimmed.is_empty() {
                    map.remove(&k);
                } else {
                    map.insert(k, serde_yml::Value::String(trimmed.to_string()));
                }
            }
        };

    if patch.clear_goal {
        mapping.remove(serde_yml::Value::String("goal".to_string()));
    } else if let Some(goal) = patch.goal {
        if goal == 0 {
            mapping.remove(serde_yml::Value::String("goal".to_string()));
        } else {
            mapping.insert(
                serde_yml::Value::String("goal".to_string()),
                serde_yml::Value::Number(serde_yml::Number::from(goal)),
            );
        }
    }

    if let Some(ref kws) = patch.keywords {
        let clean: Vec<serde_yml::Value> = kws
            .iter()
            .map(|k| k.trim())
            .filter(|k| !k.is_empty())
            .map(|k| serde_yml::Value::String(k.to_string()))
            .collect();
        let key = serde_yml::Value::String("keywords".to_string());
        if clean.is_empty() {
            mapping.remove(&key);
        } else {
            mapping.insert(key, serde_yml::Value::Sequence(clean));
        }
    }

    set_opt_str(
        &mut mapping,
        "synopsis",
        patch.synopsis.as_ref(),
        patch.clear_synopsis,
    );
    set_opt_str(
        &mut mapping,
        "status",
        patch.status.as_ref(),
        patch.clear_status,
    );
    set_opt_str(
        &mut mapping,
        "bibliography",
        patch.bibliography.as_ref(),
        patch.clear_bibliography,
    );
    set_opt_str(
        &mut mapping,
        "csl_style",
        patch.csl_style.as_ref(),
        patch.clear_csl_style,
    );

    if mapping.is_empty() {
        return Ok(body_slice.trim_start_matches(['\r', '\n']).to_string());
    }

    let serialized = serde_yml::to_string(&serde_yml::Value::Mapping(mapping))
        .map_err(|e| AppError::internal(format!("Failed serializing YAML frontmatter: {e}")))?;
    let trimmed_yaml = serialized
        .strip_prefix("---\n")
        .unwrap_or(&serialized)
        .trim_end_matches('\n');
    let sep = if body_slice.starts_with('\n') || body_slice.starts_with("\r\n") {
        "\n"
    } else {
        "\n\n"
    };
    Ok(format!("---\n{trimmed_yaml}\n---{sep}{body_slice}"))
}

enum FrontmatterSplit<'a> {
    None(&'a str),
    Closed { yaml: &'a str, body: &'a str },
    Unclosed { raw: &'a str },
}

fn split_frontmatter(raw: &str) -> FrontmatterSplit<'_> {
    let stripped = raw.strip_prefix('\u{feff}').unwrap_or(raw);
    let after_open = if let Some(rest) = stripped.strip_prefix("---\r\n") {
        rest
    } else if let Some(rest) = stripped.strip_prefix("---\n") {
        rest
    } else {
        return FrontmatterSplit::None(stripped);
    };

    let mut offset = 0;
    for line in after_open.split_inclusive('\n') {
        let trimmed = line.trim_end_matches(['\r', '\n']);
        if trimmed == "---" || trimmed == "..." {
            let yaml = &after_open[..offset];
            let body = &after_open[offset + line.len()..];
            return FrontmatterSplit::Closed { yaml, body };
        }
        offset += line.len();
    }

    FrontmatterSplit::Unclosed { raw: stripped }
}

fn truncate_excerpt(text: &str, max_chars: usize) -> String {
    let normalized: String = text.split_whitespace().collect::<Vec<_>>().join(" ");
    if normalized.chars().count() <= max_chars {
        return normalized;
    }
    let mut out = String::new();
    for ch in normalized.chars().take(max_chars.saturating_sub(1)) {
        out.push(ch);
    }
    if let Some(last_space) = out.rfind(' ') {
        if last_space > max_chars / 2 {
            out.truncate(last_space);
        }
    }
    out.push('…');
    out
}

pub fn parse_markdown_document(raw: &str, fallback_stem: &str) -> ParsedMarkdown {
    let (metadata, frontmatter_malformed, raw_frontmatter_prefix, body_markdown) =
        match split_frontmatter(raw) {
            FrontmatterSplit::None(body) => {
                (SheetMetadata::default(), false, None, body.to_string())
            }
            FrontmatterSplit::Unclosed { raw: full } => {
                (SheetMetadata::default(), true, None, full.to_string())
            }
            FrontmatterSplit::Closed { yaml, body } => {
                let body_trimmed = body.trim_start_matches(['\r', '\n']);
                let prefix_len = raw.len().saturating_sub(body_trimmed.len());
                let prefix = Some(raw[..prefix_len].to_string());
                if yaml.trim().is_empty() {
                    (
                        SheetMetadata::default(),
                        false,
                        prefix,
                        body_trimmed.to_string(),
                    )
                } else {
                    match serde_yml::from_str::<SheetMetadata>(yaml) {
                        Ok(meta) => (meta, false, prefix, body_trimmed.to_string()),
                        Err(_) => (
                            SheetMetadata::default(),
                            true,
                            prefix,
                            body_trimmed.to_string(),
                        ),
                    }
                }
            }
        };

    let parser = Parser::new(&body_markdown);
    let mut in_first_heading = false;
    let mut captured_first_heading = false;
    let mut first_heading = String::new();
    let mut excerpt_buf = String::new();
    let mut plain_for_count = String::new();

    for event in parser {
        match event {
            Event::Start(Tag::Heading { .. }) if !captured_first_heading => {
                in_first_heading = true;
            }
            Event::End(TagEnd::Heading(_)) if in_first_heading => {
                in_first_heading = false;
                captured_first_heading = true;
                plain_for_count.push(' ');
            }
            Event::Text(text) | Event::Code(text) => {
                if in_first_heading {
                    first_heading.push_str(&text);
                } else if excerpt_buf.chars().count() < MAX_EXCERPT_CHARS + 64 {
                    if !excerpt_buf.is_empty() && !excerpt_buf.ends_with(' ') {
                        excerpt_buf.push(' ');
                    }
                    excerpt_buf.push_str(&text);
                }
                plain_for_count.push_str(&text);
                plain_for_count.push(' ');
            }
            Event::SoftBreak | Event::HardBreak | Event::End(TagEnd::Paragraph) => {
                if !in_first_heading && !excerpt_buf.ends_with(' ') {
                    excerpt_buf.push(' ');
                }
                plain_for_count.push(' ');
            }
            _ => {}
        }
    }

    let title = if first_heading.trim().is_empty() {
        fallback_stem.to_string()
    } else {
        first_heading.trim().to_string()
    };

    let excerpt = truncate_excerpt(&excerpt_buf, MAX_EXCERPT_CHARS);
    let word_count = plain_for_count.unicode_words().count() as u32;
    let char_count = body_markdown.chars().count() as u32;

    ParsedMarkdown {
        title,
        excerpt,
        word_count,
        char_count,
        body_markdown,
        raw_frontmatter_prefix,
        metadata,
        frontmatter_malformed,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn markdown_parser_extracts_title_excerpt_words_and_yaml_non_invasively() {
        let with_yaml = "---\ngoal: 1500\nkeywords:\n  - acto-1\n  - borrador\nsynopsis: Encuentro en la estación.\nstatus: draft\n---\n\n# Capítulo Uno\n\nHabía una vez un *escritor* en **invierno** frente al mar.\n";
        let parsed_yaml = parse_markdown_document(with_yaml, "cap-1");
        assert_eq!(parsed_yaml.title, "Capítulo Uno");
        assert_eq!(parsed_yaml.metadata.goal, Some(1500));
        assert_eq!(parsed_yaml.metadata.keywords, vec!["acto-1", "borrador"]);
        assert_eq!(parsed_yaml.word_count, 12);
        assert!(!parsed_yaml.frontmatter_malformed);
        assert!(parsed_yaml.excerpt.contains("Había una vez un escritor"));
        assert!(parsed_yaml.excerpt.chars().count() <= 160);

        let plain = "# Notas Rápidas\n\nEste texto plano no tiene bloque YAML y supera cien caracteres cuando se repite varias veces para comprobar el recorte limpio de ciento sesenta caracteres sin romper palabras ni sintaxis.";
        let parsed_plain = parse_markdown_document(plain, "notas");
        assert_eq!(parsed_plain.title, "Notas Rápidas");
        assert!(parsed_plain.metadata.id.is_none());
        assert!(parsed_plain.excerpt.chars().count() <= 160);
        assert!(!parsed_plain.excerpt.contains('#'));

        let parsed_empty = parse_markdown_document("", "escena-vacia");
        assert_eq!(parsed_empty.title, "escena-vacia");
        assert_eq!(parsed_empty.word_count, 0);
        assert_eq!(parsed_empty.excerpt, "");
    }

    #[test]
    fn markdown_parser_handles_malformed_yaml_without_corrupting_file() {
        use std::fs;
        use tempfile::tempdir;

        let dir = tempdir().expect("tempdir");
        let file_path = dir.path().join("roto.md");
        let original = "---\ngoal: [unclosed_bracket\n  bad: : yaml\n---\n\n# Escena Intacta\n\nTexto recuperable para el lector.\n";
        fs::write(&file_path, original).expect("seed malformed md");

        let raw_read = fs::read_to_string(&file_path).expect("read md");
        let parsed = parse_markdown_document(&raw_read, "roto");

        assert!(parsed.frontmatter_malformed, "malformed YAML must set flag");
        assert_eq!(parsed.title, "Escena Intacta");
        assert_eq!(parsed.word_count, 7);
        assert_eq!(
            fs::read(&file_path).expect("re-read bytes"),
            original.as_bytes(),
            "file on disk must remain byte-for-byte identical"
        );
    }
}
