//! Color parsing and measurement: CSS color syntax to sRGB, WCAG 2.2 contrast, APCA-W3 0.98G and OKLab.

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rgba {
    pub r: f64,
    pub g: f64,
    pub b: f64,
    pub a: f64,
}

impl Rgba {
    pub fn hex(&self) -> String {
        let c = |v: f64| (v.clamp(0.0, 1.0) * 255.0).round() as u8;
        format!("#{:02x}{:02x}{:02x}", c(self.r), c(self.g), c(self.b))
    }
    /// Source-over compositing onto an opaque backdrop.
    pub fn over(&self, back: &Rgba) -> Rgba {
        let a = self.a.clamp(0.0, 1.0);
        Rgba { r: self.r * a + back.r * (1.0 - a), g: self.g * a + back.g * (1.0 - a), b: self.b * a + back.b * (1.0 - a), a: 1.0 }
    }
}

fn num(token: &str, percent_scale: f64) -> Option<f64> {
    let t = token.trim();
    if let Some(p) = t.strip_suffix('%') {
        p.parse::<f64>().ok().map(|v| v / 100.0 * percent_scale)
    } else {
        t.parse::<f64>().ok()
    }
}

fn hue(token: &str) -> Option<f64> {
    let t = token.trim();
    if let Some(v) = t.strip_suffix("deg") { return v.parse().ok(); }
    if let Some(v) = t.strip_suffix("turn") { return v.parse::<f64>().ok().map(|x| x * 360.0); }
    if let Some(v) = t.strip_suffix("rad") { return v.parse::<f64>().ok().map(|x| x.to_degrees()); }
    t.parse().ok()
}

/// Split a functional color's arguments in either legacy comma or modern space/slash syntax.
fn args(inner: &str) -> (Vec<String>, Option<String>) {
    let (main, alpha) = match inner.split_once('/') {
        Some((m, a)) => (m.to_string(), Some(a.trim().to_string())),
        None => (inner.to_string(), None),
    };
    let mut parts: Vec<String> = main.split(|c: char| c == ',' || c.is_whitespace()).filter(|s| !s.is_empty()).map(|s| s.to_string()).collect();
    let mut alpha = alpha;
    if alpha.is_none() && parts.len() == 4 { alpha = parts.pop(); }
    (parts, alpha)
}

fn alpha_of(a: Option<String>) -> f64 {
    a.and_then(|s| num(&s, 1.0)).unwrap_or(1.0).clamp(0.0, 1.0)
}

pub fn linear_to_srgb(x: f64) -> f64 {
    if x <= 0.0031308 { 12.92 * x } else { 1.055 * x.powf(1.0 / 2.4) - 0.055 }
}
pub fn srgb_to_linear(x: f64) -> f64 {
    if x <= 0.04045 { x / 12.92 } else { ((x + 0.055) / 1.055).powf(2.4) }
}

pub fn oklab_to_rgb(l: f64, a: f64, b: f64) -> (f64, f64, f64) {
    let l_ = l + 0.3963377774 * a + 0.2158037573 * b;
    let m_ = l - 0.1055613458 * a - 0.0638541728 * b;
    let s_ = l - 0.0894841775 * a - 1.2914855480 * b;
    let (l3, m3, s3) = (l_ * l_ * l_, m_ * m_ * m_, s_ * s_ * s_);
    let r = 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
    let g = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
    let bb = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;
    (linear_to_srgb(r).clamp(0.0, 1.0), linear_to_srgb(g).clamp(0.0, 1.0), linear_to_srgb(bb).clamp(0.0, 1.0))
}

pub fn rgb_to_oklab(c: &Rgba) -> (f64, f64, f64) {
    let (r, g, b) = (srgb_to_linear(c.r), srgb_to_linear(c.g), srgb_to_linear(c.b));
    let l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b).cbrt();
    let m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b).cbrt();
    let s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b).cbrt();
    (
        0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
    )
}

/// Euclidean OKLab difference; about 0.02 is a just-noticeable step for flat UI color.
pub fn delta_e_ok(x: &Rgba, y: &Rgba) -> f64 {
    let (a, b) = (rgb_to_oklab(x), rgb_to_oklab(y));
    ((a.0 - b.0).powi(2) + (a.1 - b.1).powi(2) + (a.2 - b.2).powi(2)).sqrt()
}

fn hsl_to_rgb(h: f64, s: f64, l: f64) -> (f64, f64, f64) {
    let h = h.rem_euclid(360.0) / 360.0;
    let q = if l < 0.5 { l * (1.0 + s) } else { l + s - l * s };
    let p = 2.0 * l - q;
    let f = |mut t: f64| {
        if t < 0.0 { t += 1.0 }
        if t > 1.0 { t -= 1.0 }
        if t < 1.0 / 6.0 { p + (q - p) * 6.0 * t } else if t < 0.5 { q } else if t < 2.0 / 3.0 { p + (q - p) * (2.0 / 3.0 - t) * 6.0 } else { p }
    };
    if s == 0.0 { (l, l, l) } else { (f(h + 1.0 / 3.0), f(h), f(h - 1.0 / 3.0)) }
}

const NAMED: &[(&str, &str)] = &[
    ("black", "#000000"), ("white", "#ffffff"), ("red", "#ff0000"), ("green", "#008000"), ("blue", "#0000ff"),
    ("gray", "#808080"), ("grey", "#808080"), ("silver", "#c0c0c0"), ("yellow", "#ffff00"), ("orange", "#ffa500"),
    ("purple", "#800080"), ("navy", "#000080"), ("teal", "#008080"), ("maroon", "#800000"), ("olive", "#808000"),
    ("lime", "#00ff00"), ("aqua", "#00ffff"), ("cyan", "#00ffff"), ("fuchsia", "#ff00ff"), ("magenta", "#ff00ff"),
    ("pink", "#ffc0cb"), ("gold", "#ffd700"), ("indigo", "#4b0082"), ("violet", "#ee82ee"), ("crimson", "#dc143c"),
];

pub fn parse_color(input: &str) -> Option<Rgba> {
    let s = input.trim().to_ascii_lowercase();
    if s == "transparent" { return Some(Rgba { r: 0.0, g: 0.0, b: 0.0, a: 0.0 }); }
    if let Some(h) = s.strip_prefix('#') {
        if !h.chars().all(|c| c.is_ascii_hexdigit()) { return None; }
        let d = |i: usize, n: usize| u8::from_str_radix(&h[i..i + n], 16).ok().map(|v| if n == 1 { (v * 17) as f64 / 255.0 } else { v as f64 / 255.0 });
        return match h.len() {
            3 | 4 => Some(Rgba { r: d(0, 1)?, g: d(1, 1)?, b: d(2, 1)?, a: if h.len() == 4 { d(3, 1)? } else { 1.0 } }),
            6 | 8 => Some(Rgba { r: d(0, 2)?, g: d(2, 2)?, b: d(4, 2)?, a: if h.len() == 8 { d(6, 2)? } else { 1.0 } }),
            _ => None,
        };
    }
    if let Some((_, hex)) = NAMED.iter().find(|(n, _)| *n == s) { return parse_color(hex); }
    let open = s.find('(')?;
    if !s.ends_with(')') { return None; }
    let name = &s[..open];
    let (p, alpha) = args(&s[open + 1..s.len() - 1]);
    if p.len() < 3 { return None; }
    let a = alpha_of(alpha);
    match name {
        "rgb" | "rgba" => Some(Rgba { r: num(&p[0], 255.0)? / 255.0, g: num(&p[1], 255.0)? / 255.0, b: num(&p[2], 255.0)? / 255.0, a }),
        "hsl" | "hsla" => {
            let (r, g, b) = hsl_to_rgb(hue(&p[0])?, num(&p[1], 1.0)?.min(1.0) / if p[1].ends_with('%') { 1.0 } else { 100.0 }, num(&p[2], 1.0)? / if p[2].ends_with('%') { 1.0 } else { 100.0 });
            Some(Rgba { r, g, b, a })
        }
        "oklch" => {
            let l = num(&p[0], 1.0)?;
            let c = num(&p[1], 0.4)?;
            let h = hue(&p[2]).unwrap_or(0.0).to_radians();
            let (r, g, b) = oklab_to_rgb(l, c * h.cos(), c * h.sin());
            Some(Rgba { r, g, b, a })
        }
        "oklab" => {
            let (r, g, b) = oklab_to_rgb(num(&p[0], 1.0)?, num(&p[1], 0.4)?, num(&p[2], 0.4)?);
            Some(Rgba { r, g, b, a })
        }
        _ => None,
    }
}

pub fn relative_luminance(c: &Rgba) -> f64 {
    0.2126 * srgb_to_linear(c.r) + 0.7152 * srgb_to_linear(c.g) + 0.0722 * srgb_to_linear(c.b)
}

pub fn wcag_ratio(fg: &Rgba, bg: &Rgba) -> f64 {
    let (a, b) = (relative_luminance(fg) + 0.05, relative_luminance(bg) + 0.05);
    if a > b { a / b } else { b / a }
}

/// APCA-W3 0.98G-4g lightness contrast (Lc). Positive: dark text on light; negative: light on dark.
pub fn apca_lc(text: &Rgba, bg: &Rgba) -> f64 {
    let y = |c: &Rgba| 0.2126729 * c.r.powf(2.4) + 0.7151522 * c.g.powf(2.4) + 0.0721750 * c.b.powf(2.4);
    let clamp = |v: f64| if v < 0.022 { v + (0.022 - v).powf(1.414) } else { v };
    let (yt, yb) = (clamp(y(text)), clamp(y(bg)));
    if (yb - yt).abs() < 0.0005 { return 0.0; }
    let out = if yb > yt {
        let s = (yb.powf(0.56) - yt.powf(0.57)) * 1.14;
        if s < 0.1 { 0.0 } else { s - 0.027 }
    } else {
        let s = (yb.powf(0.65) - yt.powf(0.62)) * 1.14;
        if s > -0.1 { 0.0 } else { s + 0.027 }
    };
    out * 100.0
}

pub fn is_large_text(px: f64, weight: f64) -> bool {
    px >= 24.0 || (px >= 18.66 && weight >= 700.0)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn parses_css_colors() {
        assert_eq!(parse_color("#fff").unwrap().hex(), "#ffffff");
        assert_eq!(parse_color("rgb(255 0 0 / 50%)").unwrap().a, 0.5);
        assert_eq!(parse_color("rgba(0, 128, 0, 1)").unwrap().hex(), "#008000");
        assert_eq!(parse_color("hsl(0 100% 50%)").unwrap().hex(), "#ff0000");
        assert_eq!(parse_color("oklch(100% 0 0)").unwrap().hex(), "#ffffff");
        assert_eq!(parse_color("oklch(0.628 0.2577 29.23)").unwrap().hex(), "#ff0000");
        assert!(parse_color("var(--x)").is_none());
    }
    #[test]
    fn contrast_reference_values() {
        let (b, w) = (parse_color("#000").unwrap(), parse_color("#fff").unwrap());
        assert!((wcag_ratio(&b, &w) - 21.0).abs() < 1e-9);
        assert!((apca_lc(&b, &w) - 106.04).abs() < 0.01);
        assert!((apca_lc(&w, &b) + 107.88).abs() < 0.01);
        let g = parse_color("#767676").unwrap();
        assert!(wcag_ratio(&g, &w) > 4.5 && wcag_ratio(&g, &w) < 4.6);
    }
}
