//! Category-cliché palettes: does the page's dominant colour set match what an average model reaches
//! for when it only knows the product category (coffee → cream and brown, fintech → navy and gold)?

use crate::color::{parse_color, rgb_to_oklab, Rgba};
use crate::css::Sheet;
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::BTreeMap;

#[derive(Deserialize)]
struct Range { #[serde(rename = "L")] l: [f64; 2], #[serde(rename = "C")] c: [f64; 2], h: [f64; 2] }
#[derive(Deserialize)]
struct Category { id: String, label: String, keywords: Vec<String>, classes: BTreeMap<String, Range>, look_elsewhere: String,
    #[serde(default)] always: bool, #[serde(default)] min_classes: Option<usize> }
#[derive(Deserialize)]
struct Table { categories: Vec<Category> }

const TABLE: &str = include_str!("../cliches.json");

fn oklch(c: &Rgba) -> (f64, f64, f64) {
    let (l, a, b) = rgb_to_oklab(c);
    let h = b.atan2(a).to_degrees().rem_euclid(360.0);
    (l, (a * a + b * b).sqrt(), h)
}

fn inside(r: &Range, (l, c, h): (f64, f64, f64)) -> bool {
    l >= r.l[0] && l <= r.l[1] && c >= r.c[0] && c <= r.c[1] && (r.h[1] - r.h[0] >= 359.0 || (h >= r.h[0] && h <= r.h[1]))
}

/// Occurrences of a keyword with non-alphanumeric characters on both sides ("spa" must not match "space").
fn whole_word_count(text: &str, word: &str) -> usize {
    text.match_indices(word).filter(|(i, _)| {
        let before = text[..*i].chars().last().map_or(true, |c| !c.is_alphanumeric());
        let after = text[i + word.len()..].chars().next().map_or(true, |c| !c.is_alphanumeric());
        before && after
    }).count()
}

/// Category from an explicit id, else from keyword counts in the page text (at least three hits).
fn category<'a>(table: &'a Table, explicit: Option<&str>, text: &str) -> Option<(&'a Category, String)> {
    if let Some(id) = explicit { return table.categories.iter().find(|c| c.id == id).map(|c| (c, "brand kit".to_string())); }
    let t = format!(" {} ", text.to_ascii_lowercase());
    let mut best: Option<(&Category, usize)> = None;
    for c in table.categories.iter().filter(|c| !c.always) {
        let n: usize = c.keywords.iter().map(|k| whole_word_count(&t, k.trim())).sum();
        if n >= 3 && best.map_or(true, |b| n > b.1) { best = Some((c, n)); }
    }
    best.map(|(c, n)| (c, format!("{n} keyword hits in page text")))
}

pub fn check(sheet: &Sheet, page_text: &str, explicit: Option<&str>, out: &mut Vec<crate::a11y::Out>) -> Value {
    let table: Table = serde_json::from_str(TABLE).expect("cliches.json is valid");
    // Colour usage weighted by how many declarations use it (custom properties resolved).
    let mut uses: BTreeMap<String, (usize, Rgba)> = BTreeMap::new();
    for rule in &sheet.rules {
        for d in rule.decls.iter().filter(|d| !d.prop.starts_with("--")) {
            for t in crate::css::tokens(&sheet.resolve(&d.value)) {
                if let Some(c) = parse_color(&t) {
                    if c.a < 0.5 { continue; }
                    let weight = if d.prop.starts_with("background") { 3 } else { 1 };
                    let e = uses.entry(c.hex()).or_insert((0, c));
                    e.0 += weight;
                }
            }
        }
    }
    let mut ranked: Vec<(String, usize, Rgba)> = uses.into_iter().map(|(k, (n, c))| (k, n, c)).collect();
    ranked.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    let top: Vec<&(String, usize, Rgba)> = ranked.iter().take(8).collect();
    let top_hex: Vec<String> = top.iter().map(|t| t.0.clone()).collect();
    let match_classes = |cat: &Category| -> BTreeMap<String, String> {
        cat.classes.iter().filter_map(|(name, range)| top.iter().find(|t| inside(range, oklch(&t.2))).map(|t| (name.clone(), t.0.clone()))).collect()
    };
    // The house palette applies to every page, whatever its category.
    let mut house_hit = None;
    if !top.is_empty() {
        for cat in table.categories.iter().filter(|c| c.always) {
            let matched = match_classes(cat);
            if matched.len() >= cat.min_classes.unwrap_or(2) {
                out.push(crate::a11y::Out { severity: crate::Severity::Major, dimension: "color", rule: "house-palette",
                    message: format!("The palette is the {} ({}). Models reach for it on almost every 'premium, warm' brief, so pages in any category end up looking alike. Change the palette structure, not just the accent: {}.",
                        cat.label, matched.keys().cloned().collect::<Vec<_>>().join(" + "), cat.look_elsewhere),
                    evidence: json!({"palette": cat.id, "matched": matched}) });
                house_hit = Some(json!({"id": cat.id, "matched": matched}));
            }
        }
    }
    let Some((cat, why)) = category(&table, explicit, page_text) else {
        return json!({"evaluated": !top.is_empty(), "category": null, "house_palette": house_hit, "top_colors": top_hex});
    };
    let matched = match_classes(cat);
    if matched.len() >= cat.min_classes.unwrap_or(2) {
        out.push(crate::a11y::Out { severity: crate::Severity::Major, dimension: "color", rule: "category-cliche",
            message: format!("The dominant palette is the {} cliché ({}). Every model reaches for it when it only knows the category; source the dominant hue from a product fact instead ({}), or record why the cliché is deliberate.",
                cat.label, matched.keys().cloned().collect::<Vec<_>>().join(" + "), cat.look_elsewhere),
            evidence: json!({"category": cat.id, "detected_by": why, "matched": matched}) });
    }
    json!({"evaluated": true, "category": cat.id, "detected_by": why, "matched_classes": matched, "house_palette": house_hit, "top_colors": top_hex})
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn coffee_cream_is_flagged_and_harbour_blue_is_not() {
        let text = "Tidewell coffee. Fresh roast coffee beans by cargo bike. Our roastery.";
        let cream = crate::css::parse(&[("a.css".into(), "body{background-color:#F7F1E7;color:#281911} .cta{background-color:#B4532A;color:#fff}".into())]);
        let mut out = Vec::new();
        check(&cream, text, None, &mut out);
        assert!(out.iter().any(|o| o.rule == "category-cliche"));
        let harbour = crate::css::parse(&[("a.css".into(), "body{background-color:#E8F0F2;color:#0F2A33} .cta{background-color:#D2462E;color:#fff}".into())]);
        let mut out2 = Vec::new();
        check(&harbour, text, None, &mut out2);
        assert!(!out2.iter().any(|o| o.rule == "category-cliche"), "harbour palette is not the coffee cliché");
        assert!(out2.iter().any(|o| o.rule == "house-palette"), "but pale ground + ink + one warm accent is still the house structure");
        let house = crate::css::parse(&[("a.css".into(), "body{background-color:#F5F6F2;color:#13171D} .band{background-color:#13171D} .cta{background-color:#E5A913}".into())]);
        let mut out3 = Vec::new();
        check(&house, "Tracewright records why code was written.", None, &mut out3);
        assert!(out3.iter().any(|o| o.rule == "house-palette"), "paper + ink + ochre is the house palette in any category");
        let blue = crate::css::parse(&[("a.css".into(), "body{background-color:#16388A;color:#F4F3EE} .card{background-color:#F4F3EE;color:#16388A} .cta{background-color:#E8452C}".into())]);
        let mut out4 = Vec::new();
        check(&blue, "Tracewright records why code was written.", None, &mut out4);
        assert!(out4.is_empty(), "a coloured ground is not the house palette");
        assert_eq!(whole_word_count(" space spa spacing ", "spa"), 1);
    }
}
