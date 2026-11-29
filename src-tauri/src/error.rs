use serde::Serialize;
use specta::Type;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCategory {
    Io,
    Sync,
    Metadata,
    Export,
    Security,
    Internal,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Type, thiserror::Error)]
#[error("[{code}] {message}")]
pub struct AppError {
    pub code: String,
    pub category: ErrorCategory,
    pub message: String,
    pub user_key: String,
    pub recoverable: bool,
}

impl AppError {
    pub fn invalid_path(detail: impl Into<String>) -> Self {
        Self {
            code: "SECURITY_INVALID_PATH".to_string(),
            category: ErrorCategory::Security,
            message: detail.into(),
            user_key: "Invalid setting identifier".to_string(),
            recoverable: true,
        }
    }

    pub fn permission_denied(detail: impl Into<String>) -> Self {
        Self {
            code: "IO_PERMISSION_DENIED".to_string(),
            category: ErrorCategory::Io,
            message: detail.into(),
            user_key: "Could not save preferences to disk — permission denied".to_string(),
            recoverable: true,
        }
    }

    pub fn atomic_write_failed(detail: impl Into<String>) -> Self {
        Self {
            code: "IO_ATOMIC_WRITE_FAILED".to_string(),
            category: ErrorCategory::Io,
            message: detail.into(),
            user_key: "Could not save preferences to disk".to_string(),
            recoverable: true,
        }
    }

    pub fn not_found(detail: impl Into<String>) -> Self {
        Self {
            code: "IO_NOT_FOUND".to_string(),
            category: ErrorCategory::Io,
            message: detail.into(),
            user_key: "Requested file or folder was not found".to_string(),
            recoverable: true,
        }
    }

    pub fn already_exists(detail: impl Into<String>) -> Self {
        Self {
            code: "IO_ALREADY_EXISTS".to_string(),
            category: ErrorCategory::Io,
            message: detail.into(),
            user_key: "An item with that name already exists".to_string(),
            recoverable: true,
        }
    }

    pub fn trash_failed(detail: impl Into<String>) -> Self {
        Self {
            code: "IO_TRASH_FAILED".to_string(),
            category: ErrorCategory::Io,
            message: detail.into(),
            user_key: "Could not move item to Trash — original file was preserved intact"
                .to_string(),
            recoverable: true,
        }
    }

    pub fn cloud_placeholder(detail: impl Into<String>) -> Self {
        Self {
            code: "SYNC_CLOUD_PLACEHOLDER".to_string(),
            category: ErrorCategory::Sync,
            message: detail.into(),
            user_key: "This file is stored in the cloud and not yet downloaded locally".to_string(),
            recoverable: true,
        }
    }

    pub fn malformed_frontmatter(detail: impl Into<String>) -> Self {
        Self {
            code: "METADATA_YAML_INVALID".to_string(),
            category: ErrorCategory::Metadata,
            message: detail.into(),
            user_key: "YAML metadata header is malformed — file preserved intact".to_string(),
            recoverable: true,
        }
    }

    pub fn concurrent_conflict(detail: impl Into<String>) -> Self {
        Self {
            code: "SYNC_CONFLICT_DETECTED".to_string(),
            category: ErrorCategory::Sync,
            message: detail.into(),
            user_key: "External edit detected — conflicting copy saved alongside".to_string(),
            recoverable: true,
        }
    }

    pub fn internal(detail: impl Into<String>) -> Self {
        Self {
            code: "INTERNAL_UNEXPECTED".to_string(),
            category: ErrorCategory::Internal,
            message: detail.into(),
            user_key: "Something unexpected occurred — your session remains active".to_string(),
            recoverable: true,
        }
    }

    pub fn export_style_not_found(detail: impl Into<String>) -> Self {
        Self {
            code: "EXPORT_STYLE_NOT_FOUND".to_string(),
            category: ErrorCategory::Export,
            message: detail.into(),
            user_key: "Requested export style sheet was not found".to_string(),
            recoverable: true,
        }
    }

    pub fn export_compile_failed(detail: impl Into<String>) -> Self {
        Self {
            code: "EXPORT_COMPILE_FAILED".to_string(),
            category: ErrorCategory::Export,
            message: detail.into(),
            user_key: "Could not compile export document".to_string(),
            recoverable: true,
        }
    }
}
