use std::path::{Component, Path};

const IGNORED_DIRS: &[&str] = &[
    ".git",
    ".clio",
    "node_modules",
    ".stfolder",
    ".tmp.drivedownload",
    ".tmp.driveupload",
    "__pycache__",
];

const IGNORED_EXACT_FILES: &[&str] = &[
    ".stignore",
    ".ds_store",
    "desktop.ini",
    "thumbs.db",
    ".order.json",
    ".tmp.drivedownload",
    ".tmp.driveupload",
    "icon\r",
];

pub fn should_ignore_dir_name(name: &str) -> bool {
    let trimmed = name.trim();
    if trimmed.is_empty() || trimmed.starts_with('.') {
        return true;
    }
    let lower = trimmed.to_ascii_lowercase();
    IGNORED_DIRS.iter().any(|d| *d == lower)
}

pub fn should_ignore_file_name(name: &str) -> bool {
    let trimmed = name.trim();
    if trimmed.is_empty() || trimmed.starts_with('.') || trimmed.starts_with("~$") {
        return true;
    }
    let lower = trimmed.to_ascii_lowercase();
    if IGNORED_EXACT_FILES.iter().any(|f| *f == lower) {
        return true;
    }
    if lower.starts_with("~syncthing~")
        || lower.contains(".syncthing.")
        || lower.ends_with(".tmp")
        || lower.ends_with(".bak")
        || lower.ends_with(".part")
        || lower.ends_with(".crdownload")
    {
        return true;
    }
    false
}

pub fn is_markdown_file(path: &Path) -> bool {
    let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
        return false;
    };
    if should_ignore_file_name(name) {
        return false;
    }
    matches!(
        path.extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_ascii_lowercase())
            .as_deref(),
        Some("md" | "markdown")
    )
}

pub fn is_ignored_path(rel_path: &Path) -> bool {
    let comps: Vec<_> = rel_path
        .components()
        .filter_map(|c| match c {
            Component::Normal(os) => os.to_str(),
            _ => None,
        })
        .collect();

    if comps.is_empty() {
        return false;
    }

    for dir in &comps[..comps.len() - 1] {
        if should_ignore_dir_name(dir) {
            return true;
        }
    }

    if let Some(last) = comps.last() {
        if should_ignore_dir_name(last) || should_ignore_file_name(last) {
            return true;
        }
    }

    false
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;

    #[test]
    fn ignore_rules_excludes_hidden_system_and_sync_temp_artifacts() {
        for dir in [".git", ".clio", "node_modules", ".stfolder", ".hidden_dir"] {
            assert!(should_ignore_dir_name(dir), "dir '{dir}' must be ignored");
        }
        assert!(!should_ignore_dir_name("Capitulo 1"));

        for file in [
            ".stignore",
            ".DS_Store",
            "desktop.ini",
            "Thumbs.db",
            "capitulo.md.tmp",
            "capitulo.md.bak",
            ".syncthing.capitulo.md.tmp",
            "~syncthing~capitulo.md.tmp",
            ".tmp.drivedownload",
            ".tmp.driveupload",
            ".order.json",
        ] {
            assert!(
                should_ignore_file_name(file),
                "file '{file}' must be ignored"
            );
        }

        assert!(is_markdown_file(Path::new("escena-1.md")));
        assert!(is_markdown_file(Path::new("notas.MARKDOWN")));
        assert!(!is_markdown_file(Path::new("portada.png")));
        assert!(!is_markdown_file(Path::new(".syncthing.escena.md.tmp")));
    }
}
