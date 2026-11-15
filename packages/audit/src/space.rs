//! Negative-space measurement from a PNG screenshot.
//!
//! The dominant background is the most frequent quantized color along the frame border. A pixel is ink
//! when its OKLab distance from that background exceeds a fixed threshold. From the ink mask we derive
//! coverage, side margins, empty grid cells and the vertical whitespace bands that carry section rhythm.

use crate::color::{delta_e_ok, Rgba};
use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Serialize, Debug)]
pub struct SpaceMetrics {
    pub width: u32,
    pub height: u32,
    pub background: String,
    pub ink_coverage: f64,
    /// Share of a 12×8 grid's cells with under 2% ink.
    pub empty_cells: f64,
    pub left_margin: f64,
    pub right_margin: f64,
    /// min(left, right) / max(left, right); 1 is symmetric.
    pub margin_balance: f64,
    /// Horizontal whitespace bands taller than 1.5% of the frame, top to bottom, as fractions of height.
    pub bands: Vec<f64>,
    pub band_count: usize,
    /// Coefficient of variation of interior band heights; high values mean irregular section gaps.
    pub band_cv: f64,
}

const THRESHOLD: f64 = 0.06;

fn decode(bytes: &[u8]) -> Result<(u32, u32, Vec<[u8; 3]>), String> {
    let decoder = png::Decoder::new(std::io::Cursor::new(bytes));
    let mut reader = decoder.read_info().map_err(|e| e.to_string())?;
    let mut buf = vec![0; reader.output_buffer_size()];
    let info = reader.next_frame(&mut buf).map_err(|e| e.to_string())?;
    if info.bit_depth != png::BitDepth::Eight { return Err("only 8-bit PNG screenshots are supported".into()); }
    let channels = match info.color_type { png::ColorType::Rgb => 3, png::ColorType::Rgba => 4, png::ColorType::Grayscale => 1, png::ColorType::GrayscaleAlpha => 2, _ => return Err("indexed PNG is not supported".into()) };
    let mut px = Vec::with_capacity((info.width * info.height) as usize);
    for chunk in buf[..info.buffer_size()].chunks(channels) {
        px.push(match channels { 1 | 2 => [chunk[0]; 3], _ => [chunk[0], chunk[1], chunk[2]] });
    }
    Ok((info.width, info.height, px))
}

pub fn analyze(bytes: &[u8]) -> Result<SpaceMetrics, String> {
    let (w, h, px) = decode(bytes)?;
    if w < 16 || h < 16 { return Err("screenshot is too small".into()); }
    // Sample at most ~400 px wide for speed; the stride is deterministic.
    let step = (w / 400).max(1) as usize;
    let (sw, sh) = ((w as usize + step - 1) / step, (h as usize + step - 1) / step);
    let at = |x: usize, y: usize| px[(y * step).min(h as usize - 1) * w as usize + (x * step).min(w as usize - 1)];
    let mut border: BTreeMap<[u8; 3], usize> = BTreeMap::new();
    for x in 0..sw { for y in [0, sh - 1] { let p = at(x, y); *border.entry([p[0] & 0xF8, p[1] & 0xF8, p[2] & 0xF8]).or_default() += 1; } }
    for y in 0..sh { for x in [0, sw - 1] { let p = at(x, y); *border.entry([p[0] & 0xF8, p[1] & 0xF8, p[2] & 0xF8]).or_default() += 1; } }
    let key = border.into_iter().max_by(|a, b| a.1.cmp(&b.1).then(b.0.cmp(&a.0))).map(|e| e.0).unwrap_or([255, 255, 255]);
    let bg = Rgba { r: (key[0] as f64 + 4.0) / 255.0, g: (key[1] as f64 + 4.0) / 255.0, b: (key[2] as f64 + 4.0) / 255.0, a: 1.0 };
    let mut ink = vec![false; sw * sh];
    let mut cache: BTreeMap<[u8; 3], bool> = BTreeMap::new();
    for y in 0..sh {
        for x in 0..sw {
            let p = at(x, y);
            let q = [p[0] & 0xFC, p[1] & 0xFC, p[2] & 0xFC];
            let is_ink = *cache.entry(q).or_insert_with(|| delta_e_ok(&Rgba { r: p[0] as f64 / 255.0, g: p[1] as f64 / 255.0, b: p[2] as f64 / 255.0, a: 1.0 }, &bg) > THRESHOLD);
            ink[y * sw + x] = is_ink;
        }
    }
    let total = ink.iter().filter(|v| **v).count() as f64;
    let coverage = total / (sw * sh) as f64;
    // Grid emptiness.
    let (gx, gy) = (12usize, 8usize);
    let mut empty = 0;
    for cy in 0..gy {
        for cx in 0..gx {
            let (x0, x1, y0, y1) = (cx * sw / gx, (cx + 1) * sw / gx, cy * sh / gy, (cy + 1) * sh / gy);
            let n = ((x1 - x0) * (y1 - y0)).max(1) as f64;
            let c = (y0..y1).flat_map(|y| (x0..x1).map(move |x| (x, y))).filter(|(x, y)| ink[y * sw + x]).count() as f64;
            if c / n < 0.02 { empty += 1; }
        }
    }
    // Side margins: median first/last ink column over rows that contain ink.
    let (mut lefts, mut rights) = (Vec::new(), Vec::new());
    let mut row_ink = vec![0usize; sh];
    for y in 0..sh {
        let row = &ink[y * sw..(y + 1) * sw];
        row_ink[y] = row.iter().filter(|v| **v).count();
        if let (Some(l), Some(r)) = (row.iter().position(|v| *v), row.iter().rposition(|v| *v)) { lefts.push(l); rights.push(sw - 1 - r); }
    }
    let median = |mut v: Vec<usize>| -> f64 { if v.is_empty() { return 0.0; } v.sort(); v[v.len() / 2] as f64 / sw as f64 };
    let (left, right) = (median(lefts), median(rights));
    let balance = if left.max(right) <= 0.0 { 1.0 } else { left.min(right) / left.max(right) };
    // Whitespace bands: consecutive rows with under 0.5% ink.
    let mut bands = Vec::new();
    let mut run = 0usize;
    for (y, c) in row_ink.iter().enumerate() {
        if (*c as f64) / (sw as f64) < 0.005 { run += 1; }
        if (*c as f64) / (sw as f64) >= 0.005 || y == sh - 1 {
            if run as f64 / sh as f64 > 0.015 { bands.push(run as f64 / sh as f64); }
            run = 0;
        }
    }
    let interior: Vec<f64> = if bands.len() > 2 { bands[1..bands.len() - 1].to_vec() } else { bands.clone() };
    let cv = if interior.len() >= 2 {
        let m = interior.iter().sum::<f64>() / interior.len() as f64;
        (interior.iter().map(|b| (b - m).powi(2)).sum::<f64>() / interior.len() as f64).sqrt() / m.max(1e-9)
    } else { 0.0 };
    let r4 = |v: f64| (v * 10000.0).round() / 10000.0;
    Ok(SpaceMetrics { width: w, height: h, background: bg.hex(), ink_coverage: r4(coverage), empty_cells: r4(empty as f64 / (gx * gy) as f64),
        left_margin: r4(left), right_margin: r4(right), margin_balance: r4(balance), band_count: bands.len(), bands: bands.into_iter().map(r4).collect(), band_cv: r4(cv) })
}

#[cfg(test)]
mod tests {
    use super::*;
    fn png(w: u32, h: u32, f: impl Fn(u32, u32) -> [u8; 3]) -> Vec<u8> {
        let mut out = Vec::new();
        {
            let mut e = png::Encoder::new(&mut out, w, h);
            e.set_color(png::ColorType::Rgb);
            e.set_depth(png::BitDepth::Eight);
            let mut wr = e.write_header().unwrap();
            let mut data = Vec::new();
            for y in 0..h { for x in 0..w { data.extend_from_slice(&f(x, y)); } }
            wr.write_image_data(&data).unwrap();
        }
        out
    }
    #[test]
    fn measures_a_centered_block() {
        let img = png(200, 100, |x, y| if (50..150).contains(&x) && (25..75).contains(&y) { [20, 20, 20] } else { [246, 243, 236] });
        let m = analyze(&img).unwrap();
        assert!((m.ink_coverage - 0.25).abs() < 0.01, "{m:?}");
        assert!((m.margin_balance - 1.0).abs() < 0.05);
        assert_eq!(m.band_count, 2);
    }
}
