use std::path::{Component, Path, PathBuf};

use crate::error::AppError;

const WINDOWS_RESERVED_NAMES: &[&str] = &[
    "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8",
    "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
];

pub fn validate_single_segment_name(raw: &str) -> Result<String, AppError> {
    let trimmed = raw.trim();
    if trimmed.is_empty()
        || trimmed == "."
        || trimmed == ".."
        || trimmed.contains('/')
        || trimmed.contains('\\')
        || trimmed.contains('\0')
        || trimmed.contains(':')
        || trimmed.contains('*')
        || trimmed.contains('?')
        || trimmed.contains('"')
        || trimmed.contains('<')
        || trimmed.contains('>')
        || trimmed.contains('|')
    {
        return Err(AppError::invalid_path(format!(
            "Invalid filesystem name '{raw}'"
        )));
    }
    if trimmed.ends_with('.') || trimmed.ends_with(' ') {
        return Err(AppError::invalid_path(format!(
            "Name cannot end with dot or space: '{raw}'"
        )));
    }
    let stem = trimmed
        .split('.')
        .next()
        .unwrap_or(trimmed)
        .to_ascii_uppercase();
    if WINDOWS_RESERVED_NAMES.contains(&stem.as_str()) {
        return Err(AppError::invalid_path(format!("Reserved OS name '{raw}'")));
    }
    Ok(trimmed.to_string())
}

pub fn normalize_rel_path(raw: &str) -> Result<String, AppError> {
    let replaced = raw.replace('\\', "/");
    let trimmed = replaced.trim_matches('/');
    if trimmed.is_empty() {
        return Ok(String::new());
    }
    if trimmed.contains('\0') {
        return Err(AppError::invalid_path("Null byte in relative path"));
    }
    let mut parts = Vec::new();
    for seg in trimmed.split('/') {
        if seg.is_empty() || seg == "." || seg == ".." || seg.contains(':') {
            return Err(AppError::invalid_path(format!(
                "Invalid relative path segment in '{raw}'"
            )));
        }
        parts.push(seg);
    }
    Ok(parts.join("/"))
}

pub fn resolve_contained_path(root: &Path, rel_path: &str) -> Result<PathBuf, AppError> {
    let norm = normalize_rel_path(rel_path)?;
    let canon_root = std::fs::canonicalize(root)
        .map_err(|e| AppError::invalid_path(format!("Invalid workspace root: {e}")))?;

    let mut joined = canon_root.clone();
    if !norm.is_empty() {
        for part in norm.split('/') {
            joined.push(part);
        }
    }

    for comp in joined.components() {
        if matches!(comp, Component::ParentDir) {
            return Err(AppError::invalid_path("Path traversal rejected"));
        }
    }

    if joined.exists() {
        let canon_target = std::fs::canonicalize(&joined)
            .map_err(|e| AppError::invalid_path(format!("Cannot resolve target path: {e}")))?;
        if !canon_target.starts_with(&canon_root) {
            return Err(AppError::invalid_path(
                "Resolved path escapes workspace root",
            ));
        }
        return Ok(canon_target);
    }

    if let Some(parent) = joined.parent() {
        if parent.exists() {
            let canon_parent = std::fs::canonicalize(parent)
                .map_err(|e| AppError::invalid_path(format!("Cannot resolve parent path: {e}")))?;
            if !canon_parent.starts_with(&canon_root) {
                return Err(AppError::invalid_path(
                    "Target parent escapes workspace root",
                ));
            }
        }
    }

    Ok(joined)
}

pub fn to_rel_posix_path(root: &Path, abs_path: &Path) -> Option<String> {
    let stripped = abs_path.strip_prefix(root).ok()?;
    let mut parts = Vec::new();
    for comp in stripped.components() {
        if let Component::Normal(seg) = comp {
            parts.push(seg.to_string_lossy().into_owned());
        }
    }
    Some(parts.join("/"))
}

pub fn parse_scoped_rel_path(raw: &str) -> Option<(&str, &str)> {
    let rest = raw.strip_prefix("root::")?;
    let (root_id, inner) = rest.split_once("::")?;
    if root_id.is_empty()
        || root_id.contains('/')
        || root_id.contains('\\')
        || root_id.contains(':')
    {
        return None;
    }
    Some((root_id, inner.trim_start_matches('/')))
}

pub fn format_scoped_rel_path(root_id: &str, inner_rel: &str) -> String {
    let clean_inner = inner_rel.trim_matches('/');
    format!("root::{root_id}::{clean_inner}")
}
