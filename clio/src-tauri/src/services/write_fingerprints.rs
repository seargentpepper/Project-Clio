use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use dashmap::DashMap;
use sha2::{Digest, Sha256};

const DEFAULT_TTL: Duration = Duration::from_secs(2);

#[derive(Debug, Clone)]
struct FingerprintEntry {
    sha256: Option<[u8; 32]>,
    recorded_at: Instant,
}

#[derive(Debug, Default)]
pub struct WriteFingerprintRegistry {
    entries: DashMap<PathBuf, FingerprintEntry>,
}

impl WriteFingerprintRegistry {
    pub fn hash_bytes(bytes: &[u8]) -> [u8; 32] {
        let mut hasher = Sha256::new();
        hasher.update(bytes);
        let digest = hasher.finalize();
        let mut out = [0u8; 32];
        out.copy_from_slice(&digest);
        out
    }

    pub fn hash_hex(bytes: &[u8]) -> String {
        let digest = Self::hash_bytes(bytes);
        let mut out = String::with_capacity(64);
        for b in digest {
            use std::fmt::Write as _;
            let _ = write!(&mut out, "{b:02x}");
        }
        out
    }

    pub fn record_write(&self, abs_path: PathBuf, content_bytes: Option<&[u8]>) {
        let key = normalize_key(&abs_path);
        let sha256 = content_bytes.map(Self::hash_bytes);
        self.entries.insert(
            key,
            FingerprintEntry {
                sha256,
                recorded_at: Instant::now(),
            },
        );
    }

    pub fn is_self_echo(&self, abs_path: &Path, current_bytes: Option<&[u8]>) -> bool {
        let key = normalize_key(abs_path);
        let now = Instant::now();
        let matched = match self.entries.get(&key) {
            Some(entry) => {
                if now.duration_since(entry.recorded_at) > DEFAULT_TTL {
                    false
                } else {
                    match (entry.sha256, current_bytes) {
                        (Some(expected), Some(bytes)) => expected == Self::hash_bytes(bytes),
                        (None, _) => true,
                        (Some(_), None) => false,
                    }
                }
            }
            None => false,
        };

        if matched {
            self.entries.remove(&key);
        }
        matched
    }

    pub fn prune_expired(&self) {
        let now = Instant::now();
        self.entries
            .retain(|_, entry| now.duration_since(entry.recorded_at) <= DEFAULT_TTL);
    }
}

fn normalize_key(path: &Path) -> PathBuf {
    std::fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf())
}
