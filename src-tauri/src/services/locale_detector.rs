use crate::error::AppError;
use crate::models::settings::LanguageOption;

pub const SUPPORTED_LANGUAGES: &[(&str, &str)] = &[
    ("de", "Deutsch"),
    ("de-CH", "Deutsch (Schweiz)"),
    ("el", "Ελληνικά"),
    ("en", "English"),
    ("es", "Español"),
    ("fr", "Français"),
    ("fr-CA", "Français (Canada)"),
    ("hu", "Magyar"),
    ("it", "Italiano"),
    ("ko", "한국어"),
    ("nl", "Nederlands"),
    ("pl", "Polski"),
    ("pt", "Português"),
    ("pt-PT", "Português (Portugal)"),
    ("ro", "Română"),
    ("ru", "Русский"),
    ("tr", "Türkçe"),
    ("uk", "Українська"),
    ("vi", "Tiếng Việt"),
];

pub fn available_languages() -> Vec<LanguageOption> {
    let mut list: Vec<LanguageOption> = SUPPORTED_LANGUAGES
        .iter()
        .map(|(code, native_name)| LanguageOption {
            code: (*code).to_string(),
            native_name: (*native_name).to_string(),
        })
        .collect();
    list.sort_by(|a, b| a.native_name.cmp(&b.native_name));
    list
}

pub fn validate_bcp47_code(raw: &str) -> Result<String, AppError> {
    if raw.is_empty()
        || raw.len() > 16
        || raw.contains('.')
        || raw.contains('/')
        || raw.contains('\\')
        || raw.contains('\0')
    {
        return Err(AppError::invalid_path(format!(
            "Invalid language code '{raw}'"
        )));
    }
    let normalized = raw.replace('_', "-");
    let valid_chars = normalized.split('-').all(|seg| {
        !seg.is_empty() && seg.len() <= 8 && seg.chars().all(|c| c.is_ascii_alphanumeric())
    });
    if !valid_chars {
        return Err(AppError::invalid_path(format!(
            "Malformed BCP-47 tag '{raw}'"
        )));
    }
    Ok(resolve_supported_locale(&normalized))
}

pub fn resolve_supported_locale(wanted: &str) -> String {
    let normalized = wanted.trim().replace('_', "-");
    if normalized.is_empty() {
        return "en".to_string();
    }
    if let Some((code, _)) = SUPPORTED_LANGUAGES
        .iter()
        .find(|(code, _)| code.eq_ignore_ascii_case(&normalized))
    {
        return (*code).to_string();
    }
    if let Some(base) = normalized.split('-').next() {
        if let Some((code, _)) = SUPPORTED_LANGUAGES
            .iter()
            .find(|(code, _)| code.eq_ignore_ascii_case(base))
        {
            return (*code).to_string();
        }
    }
    "en".to_string()
}

pub fn detect_system_locale() -> String {
    sys_locale::get_locale()
        .map(|loc| resolve_supported_locale(&loc))
        .unwrap_or_else(|| "en".to_string())
}
