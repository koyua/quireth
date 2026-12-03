use serde::Serialize;
use std::collections::BTreeMap;

/// One positioned text run, as the lesson pipeline consumes it.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfItem {
    text: String,
    x: f32,
    y: f32,
    width: f32,
    height: f32,
    font_size: f32,
    bold: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfPage {
    /// 1-indexed, matching the citations a lesson carries.
    page: u32,
    items: Vec<PdfItem>,
    /// Content bounds, not the page box: the furthest extent any run reaches.
    /// Only used to size layout hints, so a page of dense body text reports
    /// something close to its real box while a page holding one line of text
    /// correctly reports a small area rather than a full page.
    width: f32,
    height: f32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ParsedPdf {
    pages: Vec<PdfPage>,
}

/// Parse a PDF into positioned text.
///
/// Runs in Rust rather than the webview because `pdf-inspector` reads the
/// tagged structure tree and the page's drawing operations — the two things a
/// browser build of a PDF parser cannot reach, and the two things that make
/// heading levels and tables come out right in an Indian textbook.
#[tauri::command]
pub async fn parse_pdf(path: String) -> Result<ParsedPdf, String> {
    tauri::async_runtime::spawn_blocking(move || parse_blocking(&path))
        .await
        .map_err(|error| error.to_string())?
}

fn parse_blocking(path: &str) -> Result<ParsedPdf, String> {
    let items = pdf_inspector::extract_text_with_positions(path)
        .map_err(|error| format!("could not read {path}: {error}"))?;

    let mut by_page: BTreeMap<u32, Vec<PdfItem>> = BTreeMap::new();
    for item in items {
        if item.text.trim().is_empty() {
            continue;
        }
        by_page.entry(item.page).or_default().push(PdfItem {
            text: item.text,
            x: item.x,
            y: item.y,
            width: item.width,
            height: item.height,
            font_size: item.font_size,
            bold: item.is_bold,
        });
    }

    let pages = by_page
        .into_iter()
        .map(|(page, items)| {
            let width = items
                .iter()
                .map(|item| item.x + item.width)
                .fold(0.0_f32, f32::max);
            let height = items
                .iter()
                .map(|item| item.y + item.height)
                .fold(0.0_f32, f32::max);
            PdfPage {
                page,
                items,
                width,
                height,
            }
        })
        .collect();

    Ok(ParsedPdf { pages })
}
