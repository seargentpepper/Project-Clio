fn main() {
    #[cfg(target_os = "windows")]
    {
        println!("cargo:rustc-link-arg=/MANIFEST:EMBED");
        println!("cargo:rustc-link-arg=/MANIFESTDEPENDENCY:type='win32' name='Microsoft.Windows.Common-Controls' version='6.0.0.0' processorArchitecture='*' publicKeyToken='6595b64144ccf1df' language='*'");
    }

    let app_manifest = tauri_build::AppManifest::new().commands(&[
        "app_bootstrap",
        "settings_update",
        "workspace_open",
        "fs_create_folder",
        "fs_create_sheet",
        "fs_rename_item",
        "fs_trash_item",
        "sheet_read_preview",
        "sheet_read",
        "sheet_save",
        "folder_set_order",
        "fs_move_item",
        "sort_rules_get",
        "sort_rule_set",
        "index_query_filter",
        "filters_list",
        "filters_save_all",
        "sheets_read_batch",
        "sheet_split_at_offset",
    ]);
    let attrs = tauri_build::Attributes::new()
        .app_manifest(app_manifest)
        .windows_attributes(tauri_build::WindowsAttributes::new_without_app_manifest());
    tauri_build::try_build(attrs).expect("failed to run tauri-build");
}
