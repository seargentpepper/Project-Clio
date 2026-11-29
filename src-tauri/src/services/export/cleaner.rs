use crate::models::export::ExportCleanOptions;

fn strip_delimited(input: &str, open: &str, close: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut rest = input;
    while let Some(start) = rest.find(open) {
        out.push_str(&rest[..start]);
        let after_open = &rest[start + open.len()..];
        if let Some(end) = after_open.find(close) {
            rest = &after_open[end + close.len()..];
        } else {
            // Unclosed delimiter: tolerate cleanly without truncating document
            out.push_str(&rest[start..]);
            return out;
        }
    }
    out.push_str(rest);
    out
}

pub fn clean_markdown_xl(input: &str, options: &ExportCleanOptions) -> String {
    // Preserve fenced code blocks untouched
    let mut out = String::with_capacity(input.len());
    let mut in_fence = false;
    let mut current_chunk = String::new();

    let flush_chunk = |chunk: &mut String, dest: &mut String| {
        if chunk.is_empty() {
            return;
        }
        let mut s = std::mem::take(chunk);
        if options.strip_comments {
            s = strip_delimited(&s, "%%", "%%");
        }
        if options.strip_inline_notes {
            s = strip_delimited(&s, "{++", "++}");
        }
        // Normalize scene breaks
        let mut normalized_lines = Vec::new();
        for line in s.lines() {
            let trimmed = line.trim();
            if trimmed == "***" || trimmed == "* * *" || trimmed == "###" || trimmed == "---" {
                normalized_lines.push("* * *".to_string());
            } else {
                normalized_lines.push(line.to_string());
            }
        }
        dest.push_str(&normalized_lines.join("\n"));
        dest.push('\n');
    };

    for line in input.lines() {
        let trimmed = line.trim_start();
        if trimmed.starts_with("```") || trimmed.starts_with("~~~") {
            if !in_fence {
                flush_chunk(&mut current_chunk, &mut out);
                in_fence = true;
                out.push_str(line);
                out.push('\n');
            } else {
                in_fence = false;
                out.push_str(line);
                out.push('\n');
            }
            continue;
        }

        if in_fence {
            out.push_str(line);
            out.push('\n');
        } else {
            current_chunk.push_str(line);
            current_chunk.push('\n');
        }
    }
    flush_chunk(&mut current_chunk, &mut out);
    out.trim_end().to_string()
}
