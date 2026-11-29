use std::fs;
use std::io::{Cursor, Write};
use std::path::{Path, PathBuf};
use std::process::Command;

use pulldown_cmark::{Event, HeadingLevel, Options, Parser, Tag, TagEnd};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipWriter};

use crate::error::AppError;
use crate::models::export::HtmlMode;
use crate::services::export::assembler::{resolve_asset_path, AssembledManuscript};
use crate::services::export::styles::{build_css_for_style, PageGeometryPt, StyleSpec};

fn xml_escape(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&apos;"),
            _ => out.push(ch),
        }
    }
    out
}

fn cmark_options() -> Options {
    Options::ENABLE_FOOTNOTES | Options::ENABLE_STRIKETHROUGH | Options::ENABLE_TABLES
}

pub fn compile_plain_text(markdown: &str, keep_markdown: bool) -> String {
    if keep_markdown {
        return markdown.to_string();
    }
    let parser = Parser::new_ext(markdown, cmark_options());
    let mut out = String::with_capacity(markdown.len());
    for event in parser {
        match event {
            Event::Text(t) | Event::Code(t) => out.push_str(&t),
            Event::SoftBreak => out.push('\n'),
            Event::HardBreak => out.push('\n'),
            Event::Rule => out.push_str("\n* * *\n\n"),
            Event::End(
                TagEnd::Paragraph
                | TagEnd::Heading(_)
                | TagEnd::Item
                | TagEnd::BlockQuote(_)
                | TagEnd::CodeBlock,
            ) => out.push_str("\n\n"),
            _ => {}
        }
    }
    out.trim().to_string()
}

pub fn compile_html_fragment(markdown: &str) -> String {
    let parser = Parser::new_ext(markdown, cmark_options()).map(|ev| match ev {
        Event::Html(raw) | Event::InlineHtml(raw) => Event::Text(raw),
        other => other,
    });
    let mut html_out = String::with_capacity(markdown.len() * 2);
    pulldown_cmark::html::push_html(&mut html_out, parser);
    html_out
}

pub fn compile_html(
    title: &str,
    language: &str,
    markdown: &str,
    style: StyleSpec,
    geom: PageGeometryPt,
    mode: HtmlMode,
) -> String {
    let fragment = compile_html_fragment(markdown);
    if mode == HtmlMode::Fragment {
        return fragment;
    }
    let css = build_css_for_style(style, geom);
    format!(
        "<!DOCTYPE html>\n<html lang=\"{lang}\">\n<head>\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>{title}</title>\n<style>{css}</style>\n</head>\n<body>\n<main>\n{fragment}\n</main>\n</body>\n</html>\n",
        lang = xml_escape(language),
        title = xml_escape(title),
        css = css,
        fragment = fragment
    )
}

fn rtf_escape(input: &str) -> String {
    let mut out = String::with_capacity(input.len() + 16);
    for ch in input.chars() {
        match ch {
            '\\' => out.push_str(r"\\"),
            '{' => out.push_str(r"\{"),
            '}' => out.push_str(r"\}"),
            '\n' => out.push_str("\\line "),
            c if (c as u32) < 128 => out.push(c),
            c => {
                let code = c as u32;
                if code <= 0xFFFF {
                    let signed = code as i16;
                    out.push_str(&format!("\\u{signed}?"));
                } else {
                    out.push('?');
                }
            }
        }
    }
    out
}

pub fn compile_rtf(title: &str, markdown: &str) -> String {
    let mut out = String::from(
        "{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0\\froman Georgia;}{\\f1\\fmodern Courier New;}}{\\info{\\title ",
    );
    out.push_str(&rtf_escape(title));
    out.push_str("}}\\fs24\\sl360\\slmult1\n");

    let parser = Parser::new_ext(markdown, cmark_options());
    for event in parser {
        match event {
            Event::Start(Tag::Heading { level, .. }) => {
                let sz = match level {
                    HeadingLevel::H1 => 36,
                    HeadingLevel::H2 => 30,
                    _ => 26,
                };
                out.push_str(&format!("{{\\b\\fs{sz} "));
            }
            Event::End(TagEnd::Heading(_)) => out.push_str("}\\par\\pard\\fs24\n"),
            Event::Start(Tag::Strong) => out.push_str("{\\b "),
            Event::End(TagEnd::Strong) => out.push('}'),
            Event::Start(Tag::Emphasis) => out.push_str("{\\i "),
            Event::End(TagEnd::Emphasis) => out.push('}'),
            Event::Start(Tag::CodeBlock(_)) => out.push_str("{\\f1\\fs20 "),
            Event::End(TagEnd::CodeBlock) => out.push_str("}\\par\n"),
            Event::Start(Tag::Item) => out.push_str("\\bullet  "),
            Event::End(TagEnd::Item | TagEnd::Paragraph | TagEnd::BlockQuote(_)) => {
                out.push_str("\\par\n");
            }
            Event::Rule => out.push_str("\\qc * * *\\par\\ql\n"),
            Event::Text(t) => out.push_str(&rtf_escape(&t)),
            Event::Code(c) => {
                out.push_str("{\\f1 ");
                out.push_str(&rtf_escape(&c));
                out.push('}');
            }
            Event::SoftBreak | Event::HardBreak => out.push_str("\\line "),
            _ => {}
        }
    }

    out.push('}');
    out
}

pub struct TextBundlePrepared {
    pub info_json: String,
    pub markdown: String,
    pub assets: Vec<(String, Vec<u8>)>,
    pub warnings: Vec<String>,
}

pub fn prepare_textbundle(
    workspace_root: &Path,
    primary_rel_path: &str,
    markdown: &str,
) -> TextBundlePrepared {
    let mut assets: Vec<(String, Vec<u8>)> = Vec::new();
    let mut warnings: Vec<String> = Vec::new();
    let mut rewritten = String::with_capacity(markdown.len());
    let mut rest = markdown;

    while let Some(img_start) = rest.find("![") {
        rewritten.push_str(&rest[..img_start]);
        let after_bang = &rest[img_start..];
        let Some(alt_end) = after_bang.find("](") else {
            rewritten.push_str(after_bang);
            rest = "";
            break;
        };
        let after_paren = &after_bang[alt_end + 2..];
        let Some(url_end) = after_paren.find(')') else {
            rewritten.push_str(after_bang);
            rest = "";
            break;
        };
        let alt = &after_bang[2..alt_end];
        let href = after_paren[..url_end].trim();

        if href.starts_with("http://") || href.starts_with("https://") || href.starts_with("data:")
        {
            rewritten.push_str(&format!("![{alt}]({href})"));
        } else if let Some(abs_path) = resolve_asset_path(workspace_root, primary_rel_path, href) {
            let file_name = abs_path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("asset.bin")
                .to_string();
            if let Ok(bytes) = fs::read(&abs_path) {
                if !assets.iter().any(|(n, _)| n == &file_name) {
                    assets.push((file_name.clone(), bytes));
                }
                rewritten.push_str(&format!("![{alt}](assets/{file_name})"));
            } else {
                warnings.push(format!("Could not read local image asset: '{href}'"));
                rewritten.push_str(&format!("![{alt}]({href})"));
            }
        } else {
            warnings.push(format!("Missing local image asset: '{href}'"));
            rewritten.push_str(&format!("![{alt}]({href})"));
        }

        rest = &after_paren[url_end + 1..];
    }
    rewritten.push_str(rest);

    let info_json = "{\n  \"version\": 2,\n  \"type\": \"net.daringfireball.markdown\",\n  \"transient\": false,\n  \"creatorIdentifier\": \"com.projectclio.app\"\n}\n".to_string();

    TextBundlePrepared {
        info_json,
        markdown: rewritten,
        assets,
        warnings,
    }
}

pub fn compile_textpack_zip(bundle: &TextBundlePrepared) -> Result<Vec<u8>, AppError> {
    let mut cursor = Cursor::new(Vec::new());
    {
        let mut zip = ZipWriter::new(&mut cursor);
        let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

        zip.start_file("info.json", opts)
            .map_err(|e| AppError::export_compile_failed(format!("textpack info.json: {e}")))?;
        zip.write_all(bundle.info_json.as_bytes())
            .map_err(|e| AppError::export_compile_failed(format!("textpack write info: {e}")))?;

        zip.start_file("text.markdown", opts)
            .map_err(|e| AppError::export_compile_failed(format!("textpack markdown: {e}")))?;
        zip.write_all(bundle.markdown.as_bytes())
            .map_err(|e| AppError::export_compile_failed(format!("textpack write md: {e}")))?;

        for (name, bytes) in &bundle.assets {
            zip.start_file(format!("assets/{name}"), opts)
                .map_err(|e| AppError::export_compile_failed(format!("textpack asset: {e}")))?;
            zip.write_all(bytes).map_err(|e| {
                AppError::export_compile_failed(format!("textpack write asset: {e}"))
            })?;
        }
        zip.finish()
            .map_err(|e| AppError::export_compile_failed(format!("textpack finish: {e}")))?;
    }
    Ok(cursor.into_inner())
}

pub fn compile_epub3_zip(
    workspace_root: &Path,
    manuscript: &AssembledManuscript,
    cleaned_sections: &[(String, String)],
    style: StyleSpec,
    geom: PageGeometryPt,
) -> Result<(Vec<u8>, Vec<String>), AppError> {
    let mut warnings = Vec::new();
    let mut cursor = Cursor::new(Vec::new());
    {
        let mut zip = ZipWriter::new(&mut cursor);
        let stored = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
        let deflated = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

        // EPUB 3 spec requires uncompressed `mimetype` as the very first archive entry
        zip.start_file("mimetype", stored)
            .map_err(|e| AppError::export_compile_failed(format!("epub mimetype: {e}")))?;
        zip.write_all(b"application/epub+zip")
            .map_err(|e| AppError::export_compile_failed(format!("epub mimetype write: {e}")))?;

        let container_xml = r#"<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
"#;
        zip.start_file("META-INF/container.xml", deflated)
            .map_err(|e| AppError::export_compile_failed(format!("epub container: {e}")))?;
        zip.write_all(container_xml.as_bytes())
            .map_err(|e| AppError::export_compile_failed(format!("epub container write: {e}")))?;

        let css = build_css_for_style(style, geom);
        zip.start_file("OEBPS/style.css", deflated)
            .map_err(|e| AppError::export_compile_failed(format!("epub css: {e}")))?;
        zip.write_all(css.as_bytes())
            .map_err(|e| AppError::export_compile_failed(format!("epub css write: {e}")))?;

        let mut manifest_items = String::from(
            "    <item id=\"nav\" href=\"nav.xhtml\" media-type=\"application/xhtml+xml\" properties=\"nav\"/>\n    <item id=\"css\" href=\"style.css\" media-type=\"text/css\"/>\n",
        );
        let mut spine_items = String::new();
        let mut nav_links = String::new();

        // Optional cover image
        if let Some(ref cover_rel) = manuscript.cover_rel_path {
            if let Some(cover_abs) = resolve_asset_path(workspace_root, "", cover_rel) {
                if let Ok(cover_bytes) = fs::read(&cover_abs) {
                    let ext = cover_abs
                        .extension()
                        .and_then(|e| e.to_str())
                        .unwrap_or("png")
                        .to_lowercase();
                    let mime = match ext.as_str() {
                        "jpg" | "jpeg" => "image/jpeg",
                        "webp" => "image/webp",
                        _ => "image/png",
                    };
                    let cover_href = format!("cover.{ext}");
                    zip.start_file(format!("OEBPS/{cover_href}"), deflated)
                        .map_err(|e| AppError::export_compile_failed(format!("epub cover: {e}")))?;
                    zip.write_all(&cover_bytes).map_err(|e| {
                        AppError::export_compile_failed(format!("epub cover write: {e}"))
                    })?;
                    manifest_items.push_str(&format!(
                        "    <item id=\"cover-img\" href=\"{cover_href}\" media-type=\"{mime}\" properties=\"cover-image\"/>\n"
                    ));
                } else {
                    warnings.push(format!("Could not read cover image: '{cover_rel}'"));
                }
            } else {
                warnings.push(format!("Cover image not found: '{cover_rel}'"));
            }
        }

        for (idx, (sec_title, sec_md)) in cleaned_sections.iter().enumerate() {
            let ch_id = format!("ch{}", idx + 1);
            let ch_href = format!("chapter-{}.xhtml", idx + 1);
            let body_html = compile_html_fragment(sec_md);
            let xhtml = format!(
                "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!DOCTYPE html>\n<html xmlns=\"http://www.w3.org/1999/xhtml\" xml:lang=\"{lang}\">\n<head>\n<meta charset=\"UTF-8\"/>\n<title>{t}</title>\n<link rel=\"stylesheet\" type=\"text/css\" href=\"style.css\"/>\n</head>\n<body>\n{body}\n</body>\n</html>\n",
                lang = xml_escape(&manuscript.language),
                t = xml_escape(sec_title),
                body = body_html
            );
            zip.start_file(format!("OEBPS/{ch_href}"), deflated)
                .map_err(|e| AppError::export_compile_failed(format!("epub chapter: {e}")))?;
            zip.write_all(xhtml.as_bytes())
                .map_err(|e| AppError::export_compile_failed(format!("epub chapter write: {e}")))?;

            manifest_items.push_str(&format!(
                "    <item id=\"{ch_id}\" href=\"{ch_href}\" media-type=\"application/xhtml+xml\"/>\n"
            ));
            spine_items.push_str(&format!("    <itemref idref=\"{ch_id}\"/>\n"));
            nav_links.push_str(&format!(
                "      <li><a href=\"{ch_href}\">{t}</a></li>\n",
                t = xml_escape(sec_title)
            ));
        }

        let nav_xhtml = format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!DOCTYPE html>\n<html xmlns=\"http://www.w3.org/1999/xhtml\" xmlns:epub=\"http://www.idpf.org/2007/ops\" xml:lang=\"{lang}\">\n<head><meta charset=\"UTF-8\"/><title>{t}</title></head>\n<body>\n  <nav epub:type=\"toc\" id=\"toc\">\n    <h1>{t}</h1>\n    <ol>\n{links}    </ol>\n  </nav>\n</body>\n</html>\n",
            lang = xml_escape(&manuscript.language),
            t = xml_escape(&manuscript.title),
            links = nav_links
        );
        zip.start_file("OEBPS/nav.xhtml", deflated)
            .map_err(|e| AppError::export_compile_failed(format!("epub nav: {e}")))?;
        zip.write_all(nav_xhtml.as_bytes())
            .map_err(|e| AppError::export_compile_failed(format!("epub nav write: {e}")))?;

        let identifier = if manuscript.isbn.is_empty() {
            format!("urn:uuid:{}", ulid::Ulid::new())
        } else {
            format!("urn:isbn:{}", manuscript.isbn)
        };
        let modified = chrono::Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string();
        let publisher_tag = if manuscript.publisher.is_empty() {
            String::new()
        } else {
            format!(
                "    <dc:publisher>{}</dc:publisher>\n",
                xml_escape(&manuscript.publisher)
            )
        };
        let rights_tag = if manuscript.copyright.is_empty() {
            String::new()
        } else {
            format!(
                "    <dc:rights>{}</dc:rights>\n",
                xml_escape(&manuscript.copyright)
            )
        };

        let opf = format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<package xmlns=\"http://www.idpf.org/2007/opf\" version=\"3.0\" unique-identifier=\"bookid\">\n  <metadata xmlns:dc=\"http://purl.org/dc/elements/1.1/\">\n    <dc:identifier id=\"bookid\">{id}</dc:identifier>\n    <dc:title>{title}</dc:title>\n    <dc:creator>{author}</dc:creator>\n    <dc:language>{lang}</dc:language>\n{pub}{rights}    <meta property=\"dcterms:modified\">{modified}</meta>\n  </metadata>\n  <manifest>\n{manifest}  </manifest>\n  <spine>\n{spine}  </spine>\n</package>\n",
            id = xml_escape(&identifier),
            title = xml_escape(&manuscript.title),
            author = xml_escape(&manuscript.author),
            lang = xml_escape(&manuscript.language),
            pub = publisher_tag,
            rights = rights_tag,
            modified = modified,
            manifest = manifest_items,
            spine = spine_items,
        );
        zip.start_file("OEBPS/content.opf", deflated)
            .map_err(|e| AppError::export_compile_failed(format!("epub opf: {e}")))?;
        zip.write_all(opf.as_bytes())
            .map_err(|e| AppError::export_compile_failed(format!("epub opf write: {e}")))?;

        zip.finish()
            .map_err(|e| AppError::export_compile_failed(format!("epub finish: {e}")))?;
    }
    Ok((cursor.into_inner(), warnings))
}

pub fn try_pandoc_docx(markdown: &str) -> Option<Vec<u8>> {
    let dir = tempfile::tempdir().ok()?;
    let md_path = dir.path().join("input.md");
    let docx_path = dir.path().join("output.docx");
    fs::write(&md_path, markdown).ok()?;
    let status = Command::new("pandoc")
        .arg(&md_path)
        .arg("-o")
        .arg(&docx_path)
        .status()
        .ok()?;
    if status.success() && docx_path.is_file() {
        fs::read(&docx_path).ok()
    } else {
        None
    }
}

pub fn compile_docx_openxml(
    manuscript: &AssembledManuscript,
    markdown: &str,
    style: StyleSpec,
) -> Result<(Vec<u8>, bool), AppError> {
    if let Some(pandoc_bytes) = try_pandoc_docx(markdown) {
        return Ok((pandoc_bytes, true));
    }

    let mut body_xml = String::new();
    let parser = Parser::new_ext(markdown, cmark_options());
    let mut in_bold = false;
    let mut in_italic = false;
    let mut in_paragraph = false;
    let mut current_style: Option<&'static str> = None;

    let open_p = |buf: &mut String, p_style: Option<&str>| {
        buf.push_str("<w:p>");
        if let Some(st) = p_style {
            buf.push_str(&format!("<w:pPr><w:pStyle w:val=\"{st}\"/></w:pPr>"));
        }
    };
    let close_p = |buf: &mut String| {
        buf.push_str("</w:p>\n");
    };
    let push_run = |buf: &mut String, text: &str, bold: bool, italic: bool, mono: bool| {
        buf.push_str("<w:r>");
        if bold || italic || mono {
            buf.push_str("<w:rPr>");
            if bold {
                buf.push_str("<w:b/>");
            }
            if italic {
                buf.push_str("<w:i/>");
            }
            if mono {
                buf.push_str("<w:rFonts w:ascii=\"Courier New\" w:hAnsi=\"Courier New\"/>");
            }
            buf.push_str("</w:rPr>");
        }
        buf.push_str("<w:t xml:space=\"preserve\">");
        buf.push_str(&xml_escape(text));
        buf.push_str("</w:t></w:r>");
    };

    for event in parser {
        match event {
            Event::Start(Tag::Heading { level, .. }) => {
                let st = match level {
                    HeadingLevel::H1 => "Heading1",
                    HeadingLevel::H2 => "Heading2",
                    _ => "Heading3",
                };
                current_style = Some(st);
                open_p(&mut body_xml, current_style);
                in_paragraph = true;
            }
            Event::End(TagEnd::Heading(_)) => {
                if in_paragraph {
                    close_p(&mut body_xml);
                    in_paragraph = false;
                }
                current_style = None;
            }
            Event::Start(Tag::Paragraph) => {
                if !in_paragraph {
                    open_p(&mut body_xml, current_style);
                    in_paragraph = true;
                }
            }
            Event::End(TagEnd::Paragraph) => {
                if in_paragraph {
                    close_p(&mut body_xml);
                    in_paragraph = false;
                }
            }
            Event::Start(Tag::Item) => {
                open_p(&mut body_xml, None);
                push_run(&mut body_xml, "• ", false, false, false);
                in_paragraph = true;
            }
            Event::End(TagEnd::Item) => {
                if in_paragraph {
                    close_p(&mut body_xml);
                    in_paragraph = false;
                }
            }
            Event::Start(Tag::Strong) => in_bold = true,
            Event::End(TagEnd::Strong) => in_bold = false,
            Event::Start(Tag::Emphasis) => in_italic = true,
            Event::End(TagEnd::Emphasis) => in_italic = false,
            Event::Start(Tag::CodeBlock(_)) => {
                open_p(&mut body_xml, None);
                in_paragraph = true;
            }
            Event::End(TagEnd::CodeBlock) => {
                if in_paragraph {
                    close_p(&mut body_xml);
                    in_paragraph = false;
                }
            }
            Event::Text(t) => {
                if !in_paragraph {
                    open_p(&mut body_xml, current_style);
                    in_paragraph = true;
                }
                push_run(&mut body_xml, &t, in_bold, in_italic, false);
            }
            Event::Code(c) => {
                if !in_paragraph {
                    open_p(&mut body_xml, current_style);
                    in_paragraph = true;
                }
                push_run(&mut body_xml, &c, in_bold, in_italic, true);
            }
            Event::SoftBreak | Event::HardBreak => {
                if in_paragraph {
                    body_xml.push_str("<w:r><w:br/></w:r>");
                }
            }
            Event::Rule => {
                open_p(&mut body_xml, None);
                push_run(&mut body_xml, "* * *", false, false, false);
                close_p(&mut body_xml);
            }
            _ => {}
        }
    }
    if in_paragraph {
        close_p(&mut body_xml);
    }

    let font_name = if style.pdf_font == "Courier" {
        "Courier New"
    } else if style.pdf_font == "Helvetica" {
        "Calibri"
    } else {
        "Georgia"
    };
    let line_twips = if style.double_spaced { 480 } else { 300 };

    let content_types = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>
"#;
    let rels = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>
"#;
    let doc_rels = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>
"#;
    let styles_xml = format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:pPr><w:spacing w:after="160" w:line="{line_twips}" w:lineRule="auto"/></w:pPr>
    <w:rPr><w:rFonts w:ascii="{font_name}" w:hAnsi="{font_name}"/><w:sz w:val="24"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:pPr><w:spacing w:before="280" w:after="120"/></w:pPr>
    <w:rPr><w:rFonts w:ascii="{font_name}" w:hAnsi="{font_name}"/><w:b/><w:sz w:val="36"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:pPr><w:spacing w:before="220" w:after="100"/></w:pPr>
    <w:rPr><w:rFonts w:ascii="{font_name}" w:hAnsi="{font_name}"/><w:b/><w:sz w:val="30"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading3">
    <w:name w:val="heading 3"/>
    <w:pPr><w:spacing w:before="180" w:after="80"/></w:pPr>
    <w:rPr><w:rFonts w:ascii="{font_name}" w:hAnsi="{font_name}"/><w:b/><w:sz w:val="26"/></w:rPr>
  </w:style>
</w:styles>
"#
    );
    let document_xml = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\">\n  <w:body>\n    <!-- Title: {title} -->\n{body}    <w:sectPr/>\n  </w:body>\n</w:document>\n",
        title = xml_escape(&manuscript.title),
        body = body_xml
    );

    let mut cursor = Cursor::new(Vec::new());
    {
        let mut zip = ZipWriter::new(&mut cursor);
        let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

        for (name, content) in [
            ("[Content_Types].xml", content_types),
            ("_rels/.rels", rels),
            ("word/_rels/document.xml.rels", doc_rels),
            ("word/styles.xml", styles_xml.as_str()),
            ("word/document.xml", document_xml.as_str()),
        ] {
            zip.start_file(name, opts)
                .map_err(|e| AppError::export_compile_failed(format!("docx {name}: {e}")))?;
            zip.write_all(content.as_bytes())
                .map_err(|e| AppError::export_compile_failed(format!("docx write {name}: {e}")))?;
        }
        zip.finish()
            .map_err(|e| AppError::export_compile_failed(format!("docx finish: {e}")))?;
    }

    Ok((cursor.into_inner(), false))
}

fn encode_winansi_pdf_literal(input: &str) -> String {
    let mut out = String::with_capacity(input.len() + 8);
    out.push('(');
    for ch in input.chars() {
        let byte_opt: Option<u8> = match ch {
            '(' => {
                out.push_str(r"\(");
                continue;
            }
            ')' => {
                out.push_str(r"\)");
                continue;
            }
            '\\' => {
                out.push_str(r"\\");
                continue;
            }
            c if (c as u32) >= 0x20 && (c as u32) <= 0x7E => Some(c as u8),
            '—' => Some(0x97),
            '–' => Some(0x96),
            '…' => Some(0x85),
            '“' => Some(0x93),
            '”' => Some(0x94),
            '‘' => Some(0x91),
            '’' => Some(0x92),
            '•' => Some(0x95),
            '€' => Some(0x80),
            c if (c as u32) >= 0xA0 && (c as u32) <= 0xFF => Some(c as u8),
            _ => Some(b'?'),
        };
        if let Some(b) = byte_opt {
            if b >= 0x80 {
                out.push_str(&format!("\\{b:03o}"));
            } else {
                out.push(b as char);
            }
        }
    }
    out.push(')');
    out
}

fn wrap_text_lines(text: &str, max_chars: usize) -> Vec<String> {
    let limit = max_chars.max(20);
    let mut lines = Vec::new();
    let mut current = String::new();
    for word in text.split_whitespace() {
        if current.is_empty() {
            current.push_str(word);
        } else if current.chars().count() + 1 + word.chars().count() <= limit {
            current.push(' ');
            current.push_str(word);
        } else {
            lines.push(current);
            current = word.to_string();
        }
    }
    if !current.is_empty() {
        lines.push(current);
    }
    lines
}

struct PdfLine {
    text: String,
    size_pt: f32,
    bold: bool,
    spacing_after: f32,
}

pub fn compile_pdf_native(
    manuscript: &AssembledManuscript,
    markdown: &str,
    style: StyleSpec,
    geom: PageGeometryPt,
) -> (Vec<u8>, u32) {
    let usable_width = (geom.width_pt - geom.margin_pt * 2.0).max(160.0);
    let avg_char_w = style.body_size_pt * 0.52;
    let body_max_chars = (usable_width / avg_char_w).floor() as usize;

    let mut pdf_lines: Vec<PdfLine> = Vec::new();
    let plain = compile_plain_text(markdown, false);

    // Extract structured blocks line-by-line preserving markdown headings cleanly
    for raw_block in markdown.split("\n\n") {
        let trimmed = raw_block.trim();
        if trimmed.is_empty() {
            continue;
        }
        if let Some(h1) = trimmed.strip_prefix("# ") {
            for l in wrap_text_lines(h1.trim(), (body_max_chars * 7 / 10).max(18)) {
                pdf_lines.push(PdfLine {
                    text: l,
                    size_pt: style.body_size_pt + 6.0,
                    bold: true,
                    spacing_after: 8.0,
                });
            }
        } else if let Some(h2) = trimmed.strip_prefix("## ") {
            for l in wrap_text_lines(h2.trim(), (body_max_chars * 8 / 10).max(20)) {
                pdf_lines.push(PdfLine {
                    text: l,
                    size_pt: style.body_size_pt + 3.0,
                    bold: true,
                    spacing_after: 6.0,
                });
            }
        } else {
            let block_plain = compile_plain_text(trimmed, false);
            let wrapped = wrap_text_lines(&block_plain, body_max_chars);
            let last_idx = wrapped.len().saturating_sub(1);
            for (idx, l) in wrapped.into_iter().enumerate() {
                pdf_lines.push(PdfLine {
                    text: l,
                    size_pt: style.body_size_pt,
                    bold: false,
                    spacing_after: if idx == last_idx {
                        style.body_size_pt * 0.7
                    } else {
                        0.0
                    },
                });
            }
        }
    }

    if pdf_lines.is_empty() {
        pdf_lines.push(PdfLine {
            text: if plain.is_empty() {
                manuscript.title.clone()
            } else {
                plain
            },
            size_pt: style.body_size_pt,
            bold: false,
            spacing_after: 0.0,
        });
    }

    // Paginate lines across real pages
    let top_y = geom.height_pt - geom.margin_pt - 16.0;
    let bottom_y = geom.margin_pt + 18.0;
    let mut pages: Vec<String> = Vec::new();
    let mut cur_stream = String::new();
    let mut y = top_y;

    let finish_page = |pages: &mut Vec<String>, stream: &mut String, page_num: usize| {
        let header = encode_winansi_pdf_literal(&manuscript.title);
        let footer = encode_winansi_pdf_literal(&page_num.to_string());
        let mut full = format!(
            "BT /F1 9 Tf {mx:.2} {hy:.2} Td {header} Tj ET\n",
            mx = geom.margin_pt,
            hy = geom.height_pt - (geom.margin_pt * 0.55)
        );
        full.push_str(stream);
        full.push_str(&format!(
            "BT /F1 9 Tf {cx:.2} {fy:.2} Td {footer} Tj ET\n",
            cx = geom.width_pt / 2.0 - 4.0,
            fy = geom.margin_pt * 0.5
        ));
        pages.push(full);
        stream.clear();
    };

    for line in pdf_lines {
        let step = line.size_pt * style.line_height;
        if y - step < bottom_y && !cur_stream.is_empty() {
            let pnum = pages.len() + 1;
            finish_page(&mut pages, &mut cur_stream, pnum);
            y = top_y;
        }
        let font_tag = if line.bold { "/F2" } else { "/F1" };
        let lit = encode_winansi_pdf_literal(&line.text);
        cur_stream.push_str(&format!(
            "BT {font_tag} {sz:.1} Tf {mx:.2} {y:.2} Td {lit} Tj ET\n",
            sz = line.size_pt,
            mx = geom.margin_pt,
        ));
        y -= step + line.spacing_after;
    }

    let last_pnum = pages.len() + 1;
    finish_page(&mut pages, &mut cur_stream, last_pnum);
    let page_count = pages.len() as u32;

    let (base_regular, base_bold) = match style.pdf_font {
        "Courier" => ("Courier", "Courier-Bold"),
        "Helvetica" => ("Helvetica", "Helvetica-Bold"),
        _ => ("Times-Roman", "Times-Bold"),
    };

    // Assemble PDF 1.4 objects with exact byte offsets
    // Obj 1: Catalog, Obj 2: Pages, Obj 3: F1 regular, Obj 4: F2 bold
    // For each page i: Obj (5 + i*2) = Page, Obj (6 + i*2) = Content stream
    let mut pdf = Vec::<u8>::new();
    pdf.extend_from_slice(b"%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    let mut offsets: Vec<usize> = vec![0]; // 1-indexed

    let push_obj = |buf: &mut Vec<u8>, offs: &mut Vec<usize>, id: usize, body: &[u8]| {
        offs.push(buf.len());
        buf.extend_from_slice(format!("{id} 0 obj\n").as_bytes());
        buf.extend_from_slice(body);
        buf.extend_from_slice(b"\nendobj\n");
    };

    push_obj(
        &mut pdf,
        &mut offsets,
        1,
        b"<< /Type /Catalog /Pages 2 0 R >>",
    );

    let kids: Vec<String> = (0..pages.len())
        .map(|i| format!("{} 0 R", 5 + i * 2))
        .collect();
    let pages_obj = format!(
        "<< /Type /Pages /Kids [{}] /Count {} >>",
        kids.join(" "),
        pages.len()
    );
    push_obj(&mut pdf, &mut offsets, 2, pages_obj.as_bytes());

    let f1 = format!(
        "<< /Type /Font /Subtype /Type1 /BaseFont /{base_regular} /Encoding /WinAnsiEncoding >>"
    );
    let f2 = format!(
        "<< /Type /Font /Subtype /Type1 /BaseFont /{base_bold} /Encoding /WinAnsiEncoding >>"
    );
    push_obj(&mut pdf, &mut offsets, 3, f1.as_bytes());
    push_obj(&mut pdf, &mut offsets, 4, f2.as_bytes());

    for (i, stream) in pages.iter().enumerate() {
        let page_id = 5 + i * 2;
        let content_id = 6 + i * 2;
        let page_dict = format!(
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {w:.2} {h:.2}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {content_id} 0 R >>",
            w = geom.width_pt,
            h = geom.height_pt
        );
        push_obj(&mut pdf, &mut offsets, page_id, page_dict.as_bytes());

        let content_bytes = stream.as_bytes();
        let mut content_obj =
            format!("<< /Length {} >>\nstream\n", content_bytes.len()).into_bytes();
        content_obj.extend_from_slice(content_bytes);
        content_obj.extend_from_slice(b"endstream");
        push_obj(&mut pdf, &mut offsets, content_id, &content_obj);
    }

    let xref_offset = pdf.len();
    pdf.extend_from_slice(format!("xref\n0 {}\n0000000000 65535 f \n", offsets.len()).as_bytes());
    for off in offsets.iter().skip(1) {
        pdf.extend_from_slice(format!("{off:010} 00000 n \n").as_bytes());
    }
    let trailer = format!(
        "trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n",
        offsets.len()
    );
    pdf.extend_from_slice(trailer.as_bytes());

    (pdf, page_count)
}

pub fn write_textbundle_dir(
    output_dir: &Path,
    bundle: &TextBundlePrepared,
) -> Result<u32, AppError> {
    fs::create_dir_all(output_dir).map_err(|e| {
        if e.kind() == std::io::ErrorKind::PermissionDenied {
            AppError::permission_denied(format!("Cannot create .textbundle dir: {e}"))
        } else {
            AppError::atomic_write_failed(format!("Cannot create .textbundle dir: {e}"))
        }
    })?;
    let mut total: u32 = 0;

    let info_path = output_dir.join("info.json");
    fs::write(&info_path, bundle.info_json.as_bytes())
        .map_err(|e| AppError::atomic_write_failed(format!("Write info.json failed: {e}")))?;
    total = total.saturating_add(bundle.info_json.len() as u32);

    let md_path = output_dir.join("text.markdown");
    fs::write(&md_path, bundle.markdown.as_bytes())
        .map_err(|e| AppError::atomic_write_failed(format!("Write text.markdown failed: {e}")))?;
    total = total.saturating_add(bundle.markdown.len() as u32);

    if !bundle.assets.is_empty() {
        let assets_dir: PathBuf = output_dir.join("assets");
        fs::create_dir_all(&assets_dir)
            .map_err(|e| AppError::atomic_write_failed(format!("Create assets dir failed: {e}")))?;
        for (name, bytes) in &bundle.assets {
            fs::write(assets_dir.join(name), bytes)
                .map_err(|e| AppError::atomic_write_failed(format!("Write asset failed: {e}")))?;
            total = total.saturating_add(bytes.len() as u32);
        }
    }

    Ok(total)
}
