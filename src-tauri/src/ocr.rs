use std::process::Command;

/// Runs native OS OCR on an image file path.
/// Uses Windows.Media.Ocr on Windows and Apple Vision on macOS.
pub fn recognize_text_from_image(image_path: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        run_windows_ocr(image_path)
    }

    #[cfg(target_os = "macos")]
    {
        run_macos_ocr(image_path)
    }

    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let _ = image_path;
        Ok(String::new())
    }
}

#[cfg(target_os = "windows")]
fn run_windows_ocr(image_path: &str) -> Result<String, String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    let escaped = image_path.replace('\'', "''");
    let script = format!(
        r#"
        Add-Type -AssemblyName System.Runtime.WindowsRuntime
        $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {{ $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' }})[0]
        function Await($WinRtTask, $ResultType) {{
            $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
            $netTask = $asTask.Invoke($null, @($WinRtTask))
            $netTask.Wait(-1) | Out-Null
            $netTask.Result
        }}
        [Windows.Storage.StorageFile,Windows.Storage.StorageFile,ContentType=WindowsRuntime] | Out-Null
        [Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null
        [Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null
        $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync('{escaped}')) ([Windows.Storage.StorageFile])
        $stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
        $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
        $bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
        $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
        $result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
        Write-Output $result.Text
        "#
    );

    let output = Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-Command", &script])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map_err(|e| format!("Failed to invoke Windows OCR: {e}"))?;

    if !output.status.success() {
        let err = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Windows OCR error: {err}"));
    }

    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

#[cfg(target_os = "macos")]
fn run_macos_ocr(image_path: &str) -> Result<String, String> {
    let escaped = image_path.replace('"', "\\\"");
    let swift_code = format!(
        r#"
        import Vision
        import AppKit
        let url = URL(fileURLWithPath: "{escaped}")
        guard let img = NSImage(contentsOf: url),
              let cgImg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else {{
            exit(1)
        }}
        let req = VNRecognizeTextRequest()
        req.recognitionLevel = .accurate
        let handler = VNImageRequestHandler(cgImage: cgImg, options: [:])
        try handler.perform([req])
        let lines = (req.results ?? []).compactMap {{ $0.topCandidates(1).first?.string }}
        print(lines.joined(separator: "\n"))
        "#
    );

    let output = Command::new("swift")
        .args(["-e", &swift_code])
        .output()
        .map_err(|e| format!("Failed to invoke macOS Vision OCR: {e}"))?;

    if !output.status.success() {
        let err = String::from_utf8_lossy(&output.stderr);
        return Err(format!("macOS OCR error: {err}"));
    }

    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}
