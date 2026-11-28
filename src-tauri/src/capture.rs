use base64::{engine::general_purpose::STANDARD, Engine as _};
use image::{DynamicImage, ImageFormat};
use serde::Serialize;
use std::io::Cursor;
use xcap::Monitor;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenCaptureResult {
    pub width: u32,
    pub height: u32,
    pub data_url: String,
    pub temp_path: String,
}

pub fn capture_primary_screen() -> Result<ScreenCaptureResult, String> {
    let monitors = Monitor::all().map_err(|e| format!("Failed to list monitors: {e}"))?;
    let monitor = monitors
        .into_iter()
        .find(|m| m.is_primary().unwrap_or(false))
        .or_else(|| Monitor::all().ok().and_then(|mut v| v.pop()))
        .ok_or_else(|| "No monitors detected".to_string())?;

    let rgba = monitor
        .capture_image()
        .map_err(|e| format!("Screen capture failed: {e}"))?;
    let width = rgba.width();
    let height = rgba.height();

    let dyn_img = DynamicImage::ImageRgba8(rgba);
    let temp_dir = std::env::temp_dir();
    let temp_path = temp_dir.join("pic_reminder_scan_full.png");
    dyn_img
        .save_with_format(&temp_path, ImageFormat::Png)
        .map_err(|e| format!("Failed to save temp capture: {e}"))?;

    let mut png_bytes = Vec::new();
    dyn_img
        .write_to(&mut Cursor::new(&mut png_bytes), ImageFormat::Png)
        .map_err(|e| format!("Failed to encode PNG: {e}"))?;

    let data_url = format!("data:image/png;base64,{}", STANDARD.encode(&png_bytes));

    Ok(ScreenCaptureResult {
        width,
        height,
        data_url,
        temp_path: temp_path.to_string_lossy().to_string(),
    })
}

pub fn crop_and_save_region(
    source_path: &str,
    x: u32,
    y: u32,
    width: u32,
    height: u32,
) -> Result<(String, String), String> {
    let img = image::open(source_path).map_err(|e| format!("Failed to open capture: {e}"))?;
    let max_w = img.width();
    let max_h = img.height();

    let safe_x = x.min(max_w.saturating_sub(1));
    let safe_y = y.min(max_h.saturating_sub(1));
    let safe_w = width.max(10).min(max_w - safe_x);
    let safe_h = height.max(10).min(max_h - safe_y);

    let cropped = img.crop_imm(safe_x, safe_y, safe_w, safe_h);
    let temp_dir = std::env::temp_dir();
    let cropped_path = temp_dir.join("pic_reminder_scan_region.png");
    cropped
        .save_with_format(&cropped_path, ImageFormat::Png)
        .map_err(|e| format!("Failed to save cropped region: {e}"))?;

    let mut png_bytes = Vec::new();
    cropped
        .write_to(&mut Cursor::new(&mut png_bytes), ImageFormat::Png)
        .map_err(|e| format!("Failed to encode cropped PNG: {e}"))?;

    let data_url = format!("data:image/png;base64,{}", STANDARD.encode(&png_bytes));
    Ok((cropped_path.to_string_lossy().to_string(), data_url))
}
