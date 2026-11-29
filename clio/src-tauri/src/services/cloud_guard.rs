use std::fs::Metadata;
use std::path::Path;

const FILE_ATTRIBUTE_OFFLINE: u32 = 0x0000_1000;
const FILE_ATTRIBUTE_RECALL_ON_OPEN: u32 = 0x0004_0000;
const FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS: u32 = 0x0040_0000;

pub trait CloudDetector: Send + Sync {
    fn is_cloud_placeholder(&self, path: &Path, metadata: &Metadata) -> bool;
}

pub fn check_windows_cloud_attributes(attrs: u32) -> bool {
    (attrs
        & (FILE_ATTRIBUTE_OFFLINE
            | FILE_ATTRIBUTE_RECALL_ON_OPEN
            | FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS))
        != 0
}

#[derive(Debug, Default)]
pub struct OsCloudDetector;

impl CloudDetector for OsCloudDetector {
    fn is_cloud_placeholder(&self, _path: &Path, metadata: &Metadata) -> bool {
        #[cfg(windows)]
        {
            use std::os::windows::fs::MetadataExt;
            check_windows_cloud_attributes(metadata.file_attributes())
        }
        #[cfg(unix)]
        {
            use std::os::unix::fs::MetadataExt;
            metadata.len() > 0 && metadata.blocks() == 0
        }
        #[cfg(not(any(windows, unix)))]
        {
            let _ = metadata;
            false
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use tempfile::tempdir;

    struct FakeCloudDetector {
        remote_name: String,
    }

    impl CloudDetector for FakeCloudDetector {
        fn is_cloud_placeholder(&self, path: &Path, _metadata: &Metadata) -> bool {
            path.file_name()
                .and_then(|n| n.to_str())
                .map(|n| n == self.remote_name)
                .unwrap_or(false)
        }
    }

    #[test]
    fn cloud_guard_marks_placeholder_without_blocking_scan() {
        const FILE_ATTRIBUTE_ARCHIVE: u32 = 0x0000_0020;

        assert!(check_windows_cloud_attributes(FILE_ATTRIBUTE_OFFLINE));
        assert!(check_windows_cloud_attributes(
            FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS
        ));
        assert!(check_windows_cloud_attributes(
            FILE_ATTRIBUTE_RECALL_ON_OPEN
        ));
        assert!(!check_windows_cloud_attributes(FILE_ATTRIBUTE_ARCHIVE));

        let dir = tempdir().expect("tempdir");
        let local_path = dir.path().join("local.md");
        let cloud_path = dir.path().join("remoto.md");
        fs::write(&local_path, "# Local").expect("write local");
        fs::write(&cloud_path, "").expect("write placeholder stub");

        let detector = FakeCloudDetector {
            remote_name: "remoto.md".to_string(),
        };
        assert!(detector
            .is_cloud_placeholder(&cloud_path, &fs::metadata(&cloud_path).expect("cloud meta")));
        assert!(!detector
            .is_cloud_placeholder(&local_path, &fs::metadata(&local_path).expect("local meta")));
    }
}
