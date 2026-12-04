use serde::{Deserialize, Serialize};
use specta::Type;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type, Default)]
#[serde(rename_all = "snake_case")]
pub enum ExportFormat {
    #[default]
    Pdf,
    Epub,
    Docx,
    Html,
    Rtf,
    Markdown,
    TextBundle,
    TextPack,
    PlainText,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type, Default)]
#[serde(rename_all = "snake_case")]
pub enum ExportStyleId {
    #[default]
    #[serde(rename = "academic_apa_7")]
    AcademicApa7,
    AcademicMla,
    AcademicChicago,
    #[serde(rename = "novel_print_6x_9")]
    NovelPrint6x9,
    ManuscriptShunn,
    MinimalistEssay,
    EpubClassic,
    EpubSwiss,
    EpubModern,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type, Default)]
#[serde(rename_all = "snake_case")]
pub enum PaperSize {
    #[default]
    A4,
    Letter,
    Legal,
    Executive,
    #[serde(rename = "kdp_5x_8")]
    Kdp5x8,
    #[serde(rename = "kdp_52_5x_8")]
    Kdp525x8,
    #[serde(rename = "kdp_5_5x_85")]
    Kdp55x85,
    #[serde(rename = "kdp_6x_9")]
    Kdp6x9,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type, Default)]
#[serde(rename_all = "snake_case")]
pub enum PageOrientation {
    #[default]
    Portrait,
    Landscape,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type, Default)]
#[serde(rename_all = "snake_case")]
pub enum HtmlMode {
    #[default]
    FullDocument,
    Fragment,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct ExportCleanOptions {
    #[serde(default = "default_true")]
    pub strip_comments: bool,
    #[serde(default = "default_true")]
    pub strip_inline_notes: bool,
    #[serde(default)]
    pub include_sheet_titles: bool,
    #[serde(default)]
    pub include_synopsis: bool,
    #[serde(default = "default_true")]
    pub chapter_breaks: bool,
    #[serde(default)]
    pub plain_text_keep_markdown: bool,
}

fn default_true() -> bool {
    true
}

impl Default for ExportCleanOptions {
    fn default() -> Self {
        Self {
            strip_comments: true,
            strip_inline_notes: true,
            include_sheet_titles: false,
            include_synopsis: false,
            chapter_breaks: true,
            plain_text_keep_markdown: false,
        }
    }
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct ExportMetadata {
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub author: Option<String>,
    #[serde(default)]
    pub publisher: Option<String>,
    #[serde(default)]
    pub language: Option<String>,
    #[serde(default)]
    pub copyright: Option<String>,
    #[serde(default)]
    pub isbn: Option<String>,
    #[serde(default)]
    pub cover_rel_path: Option<String>,
    #[serde(default)]
    pub bibliography_rel_path: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct ExportRequest {
    pub scope_rel_paths: Vec<String>,
    pub format: ExportFormat,
    #[serde(default)]
    pub style_id: ExportStyleId,
    #[serde(default)]
    pub paper_size: PaperSize,
    #[serde(default)]
    pub orientation: PageOrientation,
    #[serde(default)]
    pub html_mode: HtmlMode,
    #[serde(default)]
    pub clean: ExportCleanOptions,
    #[serde(default)]
    pub metadata: ExportMetadata,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct ExportPreviewResult {
    pub preview_html: String,
    pub copy_text: String,
    pub word_count: u32,
    pub estimated_pages: u32,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct ExportWriteResult {
    pub output_path: String,
    pub bytes_written: u32,
    pub word_count: u32,
    pub page_count: u32,
    pub used_pandoc: bool,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type, tauri_specta::Event)]
pub struct ExportProgressEvent {
    pub stage: String,
    pub percent: u8,
    pub detail: String,
}
