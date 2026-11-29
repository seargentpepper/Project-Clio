use crate::models::export::{ExportStyleId, PageOrientation, PaperSize};

#[derive(Debug, Clone, Copy)]
pub struct PageGeometryPt {
    pub width_pt: f32,
    pub height_pt: f32,
    pub margin_pt: f32,
}

#[derive(Debug, Clone, Copy)]
pub struct StyleSpec {
    pub id: ExportStyleId,
    pub display_name: &'static str,
    pub font_family_css: &'static str,
    pub pdf_font: &'static str,
    pub body_size_pt: f32,
    pub line_height: f32,
    pub double_spaced: bool,
    pub text_align: &'static str,
    pub indent_first_line: bool,
}

pub fn page_geometry_pt(size: PaperSize, orientation: PageOrientation) -> PageGeometryPt {
    let (w, h, margin) = match size {
        PaperSize::A4 => (595.28, 841.89, 72.0),
        PaperSize::Letter => (612.0, 792.0, 72.0),
        PaperSize::Legal => (612.0, 1008.0, 72.0),
        PaperSize::Executive => (522.0, 756.0, 64.0),
        PaperSize::Kdp5x8 => (360.0, 576.0, 48.0),
        PaperSize::Kdp525x8 => (378.0, 576.0, 50.0),
        PaperSize::Kdp55x85 => (396.0, 612.0, 52.0),
        PaperSize::Kdp6x9 => (432.0, 648.0, 54.0),
    };
    match orientation {
        PageOrientation::Portrait => PageGeometryPt {
            width_pt: w,
            height_pt: h,
            margin_pt: margin,
        },
        PageOrientation::Landscape => PageGeometryPt {
            width_pt: h,
            height_pt: w,
            margin_pt: margin,
        },
    }
}

pub fn style_spec(id: ExportStyleId) -> StyleSpec {
    match id {
        ExportStyleId::AcademicApa7 => StyleSpec {
            id,
            display_name: "Academic APA 7th",
            font_family_css: "'Times New Roman', Georgia, serif",
            pdf_font: "Times-Roman",
            body_size_pt: 12.0,
            line_height: 2.0,
            double_spaced: true,
            text_align: "left",
            indent_first_line: true,
        },
        ExportStyleId::AcademicMla => StyleSpec {
            id,
            display_name: "Academic MLA",
            font_family_css: "'Times New Roman', Georgia, serif",
            pdf_font: "Times-Roman",
            body_size_pt: 12.0,
            line_height: 2.0,
            double_spaced: true,
            text_align: "left",
            indent_first_line: true,
        },
        ExportStyleId::AcademicChicago => StyleSpec {
            id,
            display_name: "Academic Chicago",
            font_family_css: "Georgia, 'Times New Roman', serif",
            pdf_font: "Times-Roman",
            body_size_pt: 11.5,
            line_height: 1.75,
            double_spaced: false,
            text_align: "justify",
            indent_first_line: true,
        },
        ExportStyleId::NovelPrint6x9 => StyleSpec {
            id,
            display_name: "Novela Imprenta 6x9",
            font_family_css: "Georgia, 'Source Serif Pro', serif",
            pdf_font: "Times-Roman",
            body_size_pt: 11.0,
            line_height: 1.45,
            double_spaced: false,
            text_align: "justify",
            indent_first_line: true,
        },
        ExportStyleId::ManuscriptShunn => StyleSpec {
            id,
            display_name: "Manuscrito Editorial Shunn",
            font_family_css: "'Courier New', 'IBM Plex Mono', monospace",
            pdf_font: "Courier",
            body_size_pt: 12.0,
            line_height: 2.0,
            double_spaced: true,
            text_align: "left",
            indent_first_line: true,
        },
        ExportStyleId::MinimalistEssay => StyleSpec {
            id,
            display_name: "Ensayo Minimalista",
            font_family_css: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
            pdf_font: "Helvetica",
            body_size_pt: 11.0,
            line_height: 1.6,
            double_spaced: false,
            text_align: "left",
            indent_first_line: false,
        },
        ExportStyleId::EpubClassic => StyleSpec {
            id,
            display_name: "EPUB Clásica",
            font_family_css: "Georgia, serif",
            pdf_font: "Times-Roman",
            body_size_pt: 11.0,
            line_height: 1.5,
            double_spaced: false,
            text_align: "justify",
            indent_first_line: true,
        },
        ExportStyleId::EpubSwiss => StyleSpec {
            id,
            display_name: "EPUB Suiza",
            font_family_css: "'Helvetica Neue', Arial, sans-serif",
            pdf_font: "Helvetica",
            body_size_pt: 10.5,
            line_height: 1.55,
            double_spaced: false,
            text_align: "left",
            indent_first_line: false,
        },
        ExportStyleId::EpubModern => StyleSpec {
            id,
            display_name: "EPUB Moderna",
            font_family_css: "system-ui, -apple-system, sans-serif",
            pdf_font: "Helvetica",
            body_size_pt: 11.0,
            line_height: 1.65,
            double_spaced: false,
            text_align: "left",
            indent_first_line: false,
        },
    }
}

pub fn build_css_for_style(style: StyleSpec, geom: PageGeometryPt) -> String {
    let indent = if style.indent_first_line {
        "1.5em"
    } else {
        "0"
    };
    let max_width_px = (geom.width_pt * 1.15).round();
    format!(
        "body {{ font-family: {font}; font-size: {size}pt; line-height: {lh}; color: #1d1d1f; background: #ffffff; max-width: {mw}px; margin: 0 auto; padding: 36px 42px; text-align: {align}; }} \
h1, h2, h3 {{ font-weight: 600; line-height: 1.25; margin-top: 1.4em; margin-bottom: 0.6em; }} \
h1 {{ font-size: 1.75em; }} h2 {{ font-size: 1.35em; }} h3 {{ font-size: 1.15em; }} \
p {{ margin: 0 0 0.85em 0; text-indent: {indent}; }} \
blockquote {{ border-left: 3px solid #d2d2d7; margin: 1em 0; padding-left: 1em; color: #515154; }} \
pre, code {{ font-family: 'IBM Plex Mono', 'Courier New', monospace; background: #f5f5f7; border-radius: 4px; }} \
pre {{ padding: 12px; overflow-x: auto; }} code {{ padding: 1px 4px; }} \
hr {{ border: none; text-align: center; margin: 1.5em 0; }} \
.clio-chapter-break {{ border-top: 1px dashed #d2d2d7; margin: 2em 0; padding-top: 1em; }}",
        font = style.font_family_css,
        size = style.body_size_pt,
        lh = style.line_height,
        mw = max_width_px,
        align = style.text_align,
        indent = indent,
    )
}
