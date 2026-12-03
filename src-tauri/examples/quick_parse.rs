//! Throwaway probe: parse a real PDF through the same path the app uses.
use std::time::Instant;

fn main() {
    let path = std::env::args()
        .nth(1)
        .expect("usage: quick_parse <file.pdf>");
    let started = Instant::now();
    let items = pdf_inspector::extract_text_with_positions(&path).expect("parse failed");
    let elapsed = started.elapsed();

    let pages = items.iter().map(|item| item.page).max().unwrap_or(0);
    let mut sizes: Vec<f32> = items.iter().map(|item| item.font_size).collect();
    sizes.sort_by(|a, b| a.partial_cmp(b).unwrap());

    println!("items:      {}", items.len());
    println!("pages:      {}", pages);
    println!("elapsed:    {:?}", elapsed);
    println!("median size:{:.1}", sizes[sizes.len() / 2]);
    println!(
        "bold items: {}",
        items.iter().filter(|item| item.is_bold).count()
    );
    for item in items.iter().take(6) {
        println!(
            "  p{} {:.0}x{:.0} size {:.1} bold={}  {:?}",
            item.page,
            item.x,
            item.y,
            item.font_size,
            item.is_bold,
            item.text.chars().take(60).collect::<String>()
        );
    }
}
