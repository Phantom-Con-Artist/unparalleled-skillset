//! Unparalleled deterministic design audit.
//!
//! Same input, same report: no clock, randomness, network or locale enters the result. Each finding
//! names a rule, a severity, the measured evidence and the threshold that produced it. Scores are a
//! documented arithmetic summary of findings, not a judgment of design quality.

pub mod a11y;
pub mod cliche;
pub mod color;
pub mod copy;
pub mod css;
pub mod space;

use color::{apca_lc, delta_e_ok, is_large_text, parse_color, wcag_ratio, Rgba};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{BTreeMap, BTreeSet};

pub const VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Deserialize, Default)]
pub struct CssFile {
    pub path: String,
    pub text: String,
}

#[derive(Deserialize, Clone)]
pub struct Pair {
    #[serde(default)]
    pub role: String,
    pub foreground: String,
    pub background: String,
    #[serde(default = "default_kind")]
    pub kind: String,
    #[serde(default = "default_size")]
    pub font_size_px: f64,
    #[serde(default = "default_weight")]
    pub font_weight: f64,
}
fn default_kind() -> String { "text".into() }
fn default_size() -> f64 { 16.0 }
fn default_weight() -> f64 { 400.0 }

/// Brand-kit expectations the build must conform to (from `unparalleled brandkit`).
#[derive(Deserialize, Default)]
pub struct Expect {
    pub type_ratio: Option<f64>,
    pub type_base_px: Option<f64>,
    pub spacing_base_px: Option<f64>,
    #[serde(default)]
    pub colors: Vec<String>,
    /// Acceptable first-viewport ink coverage, e.g. [0.15, 0.4].
    pub ink_coverage: Option<[f64; 2]>,
    pub level: Option<String>,
    /// Product category id from cliches.json (e.g. "coffee"); detected from page text when absent.
    pub category: Option<String>,
}

#[derive(Deserialize, Default)]
pub struct Input {
    #[serde(default)]
    pub css: Vec<CssFile>,
    #[serde(default)]
    pub html: Vec<CssFile>,
    #[serde(default)]
    pub scripts: Vec<CssFile>,
    #[serde(default)]
    pub pairs: Vec<Pair>,
    /// Base64 PNG screenshots, keyed by a label such as "desktop-first".
    #[serde(default)]
    pub screenshots: BTreeMap<String, String>,
    /// A capture.mjs report (optional): its noise counts are folded into the report.
    pub capture: Option<Value>,
    #[serde(default)]
    pub expect: Expect,
}

#[derive(Serialize, Clone, PartialEq, Eq, PartialOrd, Ord)]
#[serde(rename_all = "lowercase")]
pub enum Severity { Blocker, Major, Minor, Info }

#[derive(Serialize, Clone)]
pub struct Finding {
    pub severity: Severity,
    pub dimension: &'static str,
    pub rule: &'static str,
    pub message: String,
    pub evidence: Value,
}

struct Ctx { findings: Vec<Finding> }
impl Ctx {
    fn add(&mut self, severity: Severity, dimension: &'static str, rule: &'static str, message: String, evidence: Value) {
        self.findings.push(Finding { severity, dimension, rule, message, evidence });
    }
}

/// Split on commas outside parentheses.
pub fn split_top(v: &str) -> Vec<String> {
    let (mut out, mut cur, mut depth) = (Vec::new(), String::new(), 0);
    for c in v.chars() {
        match c { '(' => { depth += 1; cur.push(c) } ')' => { depth -= 1; cur.push(c) } ',' if depth == 0 => out.push(std::mem::take(&mut cur).trim().to_string()), _ => cur.push(c) }
    }
    if !cur.trim().is_empty() { out.push(cur.trim().to_string()); }
    out
}

/// Selectors that set running text (paragraphs, lists, prose), as opposed to single-line UI labels.
pub fn is_running_text(selector: &str) -> bool {
    selector.split(',').any(|sel| {
        let last = sel.trim().rsplit(|c: char| c.is_whitespace() || c == '>' || c == '+' || c == '~').next().unwrap_or("").to_ascii_lowercase();
        let element = last.split(|c| c == '.' || c == ':' || c == '[' || c == '#').next().unwrap_or("");
        matches!(element, "p" | "li" | "body" | "article" | "blockquote" | "dd" | "main") ||
        ["text", "copy", "prose", "lead", "body", "desc", "para", "excerpt", "bio", "article", "content", "story"].iter().any(|k| last.contains(&format!(".{k}")) || last.contains(&format!("__{k}")) || last.contains(&format!("-{k}")))
    })
}

fn round(v: f64, places: i32) -> f64 { let m = 10f64.powi(places); (v * m).round() / m }

const RATIOS: &[(f64, &str)] = &[(1.067, "minor second"), (1.125, "major second"), (1.2, "minor third"), (1.25, "major third"), (1.333, "perfect fourth"), (1.414, "augmented fourth"), (1.5, "perfect fifth"), (1.618, "golden ratio")];

/// Mean distance (in scale steps) of sizes from the nearest step of base·ratio^k.
fn scale_fit(sizes: &[f64], base: f64, ratio: f64) -> f64 {
    if sizes.is_empty() { return 0.0; }
    sizes.iter().map(|s| { let k = (s / base).ln() / ratio.ln(); (k - k.round()).abs() }).sum::<f64>() / sizes.len() as f64
}

fn best_ratio(sizes: &[f64], base: f64) -> (f64, &'static str, f64) {
    let mut best = (1.25, "major third", f64::MAX);
    for (r, name) in RATIOS {
        let e = scale_fit(sizes, base, *r);
        if e < best.2 - 1e-12 { best = (*r, name, e); }
    }
    best
}

fn distinct(values: &[f64], tol: f64) -> Vec<f64> {
    let mut v: Vec<f64> = values.iter().copied().filter(|x| x.is_finite() && *x > 0.0).collect();
    v.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let mut out: Vec<f64> = Vec::new();
    for x in v { if out.last().map_or(true, |l| (x - l).abs() > tol) { out.push(x); } }
    out
}

fn mode(values: &[f64]) -> Option<f64> {
    let mut counts: BTreeMap<i64, usize> = BTreeMap::new();
    for v in values { *counts.entry((v * 100.0).round() as i64).or_default() += 1; }
    counts.into_iter().max_by(|a, b| a.1.cmp(&b.1).then(b.0.cmp(&a.0))).map(|(k, _)| k as f64 / 100.0)
}

fn typography(sheet: &css::Sheet, expect: &Expect, ctx: &mut Ctx) -> Value {
    let (mut small, mut large, mut all) = (Vec::new(), Vec::new(), Vec::new());
    let mut fluid_display = 0;
    let mut static_display = Vec::new();
    for rule in sheet.rules.iter().filter(|r| !r.in_keyframes()) {
        let Some(d) = rule.get("font-size") else { continue };
        let Some((lo, hi, fluid)) = css::size_range(&sheet.resolve(&d.value)) else { continue };
        if hi <= 0.0 { continue; } // font-size: 0 hides whitespace or text; it is not a type step.
        small.push(lo); large.push(hi); all.push(hi);
        if hi >= 32.0 {
            if fluid { fluid_display += 1 } else { static_display.push(json!({"file": rule.file, "line": d.line, "selector": rule.selector, "px": hi})); }
            if hi >= 40.0 {
                let tracking = rule.get("letter-spacing").map(|l| sheet.resolve(&l.value));
                let tight = tracking.as_deref().map_or(false, |t| t.trim_start().starts_with('-'));
                if !tight { ctx.add(Severity::Info, "typography", "display-tracking", format!("Display text at {}px uses default or positive tracking; large type usually reads better slightly tightened.", round(hi, 1)), json!({"file": rule.file, "line": d.line, "selector": rule.selector, "letter_spacing": tracking})); }
            }
        }
        // Line-height relative to size.
        if let Some(lh) = rule.get("line-height") {
            let lv = sheet.resolve(&lh.value);
            let ratio = lv.trim().parse::<f64>().ok().or_else(|| css::length_px(&lv).map(|px| px / hi)).or_else(|| lv.trim().strip_suffix('%').and_then(|p| p.parse::<f64>().ok()).map(|p| p / 100.0));
            if let Some(r) = ratio {
                let ev = json!({"file": rule.file, "line": lh.line, "selector": rule.selector, "font_size_px": round(hi, 2), "line_height": round(r, 3)});
                if hi <= 20.0 && r < 1.35 && is_running_text(&rule.selector) { ctx.add(Severity::Major, "typography", "body-line-height", format!("Text at {}px has line-height {}; body text needs at least 1.35 to read in paragraphs (WCAG 1.4.12 tolerates 1.5).", round(hi, 1), round(r, 2)), ev); }
                else if hi <= 20.0 && r > 1.9 && is_running_text(&rule.selector) { ctx.add(Severity::Minor, "typography", "body-line-height", format!("Text at {}px has line-height {}; lines drift apart above about 1.8.", round(hi, 1), round(r, 2)), ev); }
                else if hi >= 32.0 && r > 1.3 { ctx.add(Severity::Minor, "typography", "display-line-height", format!("Display text at {}px has line-height {}; headings above 32px usually sit at 0.9–1.2.", round(hi, 1), round(r, 2)), ev); }
            }
        }
    }
    let sizes = distinct(&all, 0.5);
    let body = mode(&small.iter().copied().filter(|s| *s >= 12.0 && *s <= 22.0).collect::<Vec<_>>()).or(expect.type_base_px).unwrap_or(16.0);
    let base = expect.type_base_px.unwrap_or(body);
    let (ratio, ratio_name, fit) = best_ratio(&sizes, base);
    if sizes.is_empty() { return json!({"evaluated": false, "reason": "no font-size declarations with absolute or clamp() lengths"}); }
    let min = small.iter().copied().fold(f64::MAX, f64::min);
    if min < 12.0 { ctx.add(Severity::Major, "typography", "min-size", format!("Smallest text is {}px; text under 12px is unreliable at normal zoom.", round(min, 2)), json!({"min_px": round(min, 2)})); }
    if body < 16.0 { ctx.add(Severity::Minor, "typography", "body-size", format!("Most common text size is {}px; 16px or more suits long reading on screens.", round(body, 2)), json!({"body_px": body})); }
    if sizes.len() > 20 { ctx.add(Severity::Major, "typography", "size-count", format!("{} distinct font sizes; a type system rarely needs more than 8–10 steps.", sizes.len()), json!({"sizes_px": sizes.iter().map(|s| round(*s, 2)).collect::<Vec<_>>()})); }
    else if sizes.len() > 10 { ctx.add(Severity::Minor, "typography", "size-count", format!("{} distinct font sizes; consider collapsing near-duplicates.", sizes.len()), json!({"sizes_px": sizes.iter().map(|s| round(*s, 2)).collect::<Vec<_>>()})); }
    if sizes.len() >= 4 && fit > 0.25 { ctx.add(Severity::Minor, "typography", "scale-fit", format!("Sizes sit {} steps on average from the nearest modular step (best fit: {} {}). The scale reads as ad hoc.", round(fit, 2), ratio, ratio_name), json!({"base_px": base, "ratio": ratio, "mean_step_error": round(fit, 3)})); }
    if let Some(r) = expect.type_ratio {
        let e = scale_fit(&sizes, base, r);
        if e > 0.2 { ctx.add(Severity::Major, "typography", "brandkit-ratio", format!("Brand kit declares a {} type ratio, but the stylesheet's sizes sit {} steps from it on average.", r, round(e, 2)), json!({"declared_ratio": r, "mean_step_error": round(e, 3), "best_fit_ratio": ratio})); }
    }
    if !static_display.is_empty() && static_display.len() > fluid_display {
        ctx.add(Severity::Minor, "typography", "fluid-display", format!("{} display sizes (≥32px) are static; clamp() lets headings scale between phone and desktop without breakpoints.", static_display.len()), json!({"static": static_display.into_iter().take(6).collect::<Vec<_>>()}));
    }
    json!({"evaluated": true, "distinct_sizes_px": sizes.iter().map(|s| round(*s, 2)).collect::<Vec<_>>(), "body_px": body, "min_px": round(min, 2),
           "best_fit": {"ratio": ratio, "name": ratio_name, "base_px": base, "mean_step_error": round(fit, 3)}, "fluid_display_sizes": fluid_display})
}

const SPACING_PROPS: &[&str] = &["margin", "margin-top", "margin-bottom", "margin-left", "margin-right", "margin-block", "margin-inline", "margin-block-start", "margin-block-end", "margin-inline-start", "margin-inline-end",
    "padding", "padding-top", "padding-bottom", "padding-left", "padding-right", "padding-block", "padding-inline", "padding-block-start", "padding-block-end", "padding-inline-start", "padding-inline-end", "gap", "row-gap", "column-gap"];

fn spacing(sheet: &css::Sheet, expect: &Expect, ctx: &mut Ctx) -> Value {
    let mut values = Vec::new();
    let mut offgrid_examples = Vec::new();
    for rule in sheet.rules.iter().filter(|r| !r.in_keyframes()) {
        for d in rule.decls.iter().filter(|d| SPACING_PROPS.contains(&d.prop.as_str()) || (d.prop.starts_with("--") && (d.prop.contains("space") || d.prop.contains("gap") || d.prop.contains("gutter")))) {
            for t in css::tokens(&sheet.resolve(&d.value)) {
                if let Some((lo, hi, _)) = css::size_range(&t) {
                    for v in [lo, hi] { if v > 0.0 { values.push((v, rule.file.clone(), d.line, rule.selector.clone())); } }
                }
            }
        }
    }
    if values.is_empty() { return json!({"evaluated": false, "reason": "no absolute spacing values"}); }
    let on = |base: f64| values.iter().filter(|(v, ..)| { let k = v / base; (k - k.round()).abs() < 0.02 || *v < 2.5 }).count() as f64 / values.len() as f64;
    let detected = [8.0, 6.0, 5.0, 4.0].into_iter().find(|b| on(*b) >= 0.85).unwrap_or(4.0);
    let base = expect.spacing_base_px.unwrap_or(detected);
    let adherence = on(base);
    for (v, f, l, s) in values.iter().filter(|(v, ..)| { let k = v / base; (k - k.round()).abs() >= 0.02 && *v >= 2.5 }).take(8) {
        offgrid_examples.push(json!({"px": round(*v, 2), "file": f, "line": l, "selector": s}));
    }
    let distinct_values = distinct(&values.iter().map(|v| v.0).collect::<Vec<_>>(), 0.5);
    if adherence < 0.7 { ctx.add(Severity::Major, "spacing", "grid-adherence", format!("Only {}% of spacing values sit on a {}px grid; rhythm comes from a shared unit.", round(adherence * 100.0, 0), base), json!({"base_px": base, "adherence": round(adherence, 3), "off_grid": offgrid_examples})); }
    else if adherence < 0.9 { ctx.add(Severity::Minor, "spacing", "grid-adherence", format!("{}% of spacing values sit on a {}px grid.", round(adherence * 100.0, 0), base), json!({"base_px": base, "adherence": round(adherence, 3), "off_grid": offgrid_examples})); }
    if distinct_values.len() > 14 { ctx.add(Severity::Minor, "spacing", "value-count", format!("{} distinct spacing values; a spacing scale of 6–10 steps keeps rhythm legible.", distinct_values.len()), json!({"values_px": distinct_values.iter().map(|v| round(*v, 2)).collect::<Vec<_>>()})); }
    // Rhythm contrast: the largest section spacing should clearly exceed component spacing.
    let max = distinct_values.last().copied().unwrap_or(0.0);
    let small = distinct_values.first().copied().unwrap_or(0.0);
    if distinct_values.len() >= 3 && max / small.max(1.0) < 4.0 { ctx.add(Severity::Minor, "spacing", "rhythm-range", format!("Spacing spans only {}–{}px; without a large step, sections and components share one density and the page reads flat.", round(small, 1), round(max, 1)), json!({"min_px": small, "max_px": max})); }
    json!({"evaluated": true, "base_px": base, "detected_base_px": detected, "adherence": round(adherence, 3), "distinct_values_px": distinct_values.iter().map(|v| round(*v, 2)).collect::<Vec<_>>(), "samples": values.len()})
}

fn is_color_literal(t: &str) -> bool {
    let l = t.to_ascii_lowercase();
    (l.starts_with('#') && l.len() > 3) || ["rgb(", "rgba(", "hsl(", "hsla(", "oklch(", "oklab(", "lab(", "lch(", "color("].iter().any(|p| l.starts_with(p))
}

fn palette(sheet: &css::Sheet, expect: &Expect, ctx: &mut Ctx) -> Value {
    let mut literal_uses = Vec::new();
    let mut colors: BTreeSet<String> = BTreeSet::new();
    let mut pure = Vec::new();
    let kit: Vec<Rgba> = expect.colors.iter().filter_map(|c| parse_color(c)).collect();
    let mut off_palette = BTreeMap::new();
    for rule in &sheet.rules {
        for d in &rule.decls {
            for t in css::tokens(&d.value) {
                if !is_color_literal(&t) { continue; }
                let Some(c) = parse_color(&t) else { continue };
                if c.a == 0.0 { continue; }
                let hex = c.hex();
                colors.insert(hex.clone());
                if !d.prop.starts_with("--") && !rule.in_keyframes() { literal_uses.push(json!({"file": rule.file, "line": d.line, "selector": rule.selector, "property": d.prop, "value": t})); }
                if (hex == "#000000" || hex == "#ffffff") && c.a == 1.0 { pure.push(json!({"file": rule.file, "line": d.line, "property": d.prop, "value": t})); }
                if !kit.is_empty() && c.a == 1.0 {
                    let nearest = kit.iter().map(|k| delta_e_ok(k, &c)).fold(f64::MAX, f64::min);
                    if nearest > 0.03 { off_palette.entry(hex).or_insert(json!({"file": rule.file, "line": d.line, "property": d.prop, "nearest_delta_e_ok": round(nearest, 3)})); }
                }
            }
        }
    }
    if !literal_uses.is_empty() { ctx.add(if literal_uses.len() > 5 { Severity::Major } else { Severity::Minor }, "color", "raw-literals", format!("{} color literals sit in component declarations instead of tokens; each one escapes the palette and theme.", literal_uses.len()), json!({"examples": literal_uses.iter().take(8).cloned().collect::<Vec<_>>()})); }
    if !pure.is_empty() { ctx.add(Severity::Minor, "color", "pure-extremes", format!("{} uses of pure #000/#fff; a tinted near-black or near-white belongs to the palette (keep pure values only where a material or print reference justifies them).", pure.len()), json!({"examples": pure.into_iter().take(6).collect::<Vec<_>>()})); }
    if colors.len() > 24 { ctx.add(Severity::Minor, "color", "color-count", format!("{} distinct opaque colors; a role system usually needs far fewer.", colors.len()), json!({"count": colors.len()})); }
    if !off_palette.is_empty() { ctx.add(Severity::Major, "color", "brandkit-off-palette", format!("{} colors are not in the brand kit (ΔE_OK > 0.03 from every kit color).", off_palette.len()), json!({"colors": off_palette})); }
    json!({"evaluated": true, "distinct_colors": colors.len(), "component_literals": literal_uses.len(), "tokens": sheet.vars.len()})
}

const LAYOUT_PROPS: &[&str] = &["width", "height", "top", "left", "right", "bottom", "margin", "padding", "max-height", "max-width", "inset", "font-size"];

fn motion(sheet: &css::Sheet, ctx: &mut Ctx) -> Value {
    let mut animated = 0;
    let reduced = sheet.at_rules.iter().any(|a| a.contains("prefers-reduced-motion"));
    for rule in &sheet.rules {
        for d in &rule.decls {
            if d.prop == "transition" || d.prop == "transition-property" {
                animated += 1;
                let v = sheet.resolve(&d.value).to_ascii_lowercase();
                let parts = split_top(&v);
                let first: Vec<&str> = parts.iter().map(|p| p.split_whitespace().next().unwrap_or("")).collect();
                let implicit_all = d.prop == "transition" && first.iter().any(|x| x.chars().next().map_or(false, |c| c.is_ascii_digit() || c == '.'));
                if first.iter().any(|p| *p == "all") || implicit_all {
                    ctx.add(Severity::Minor, "motion", "transition-all", "transition applies to all properties; name the properties (ideally transform and opacity) so layout never animates by accident.".into(), json!({"file": rule.file, "line": d.line, "selector": rule.selector, "value": d.value}));
                }
                if let Some(p) = first.iter().find(|p| LAYOUT_PROPS.contains(p)) {
                    ctx.add(Severity::Minor, "motion", "layout-animation", format!("Transition animates '{}', which triggers layout every frame; animate transform or opacity.", p), json!({"file": rule.file, "line": d.line, "selector": rule.selector}));
                }
            }
            if d.prop == "animation" || d.prop == "animation-name" { animated += 1; }
            if rule.in_keyframes() && LAYOUT_PROPS.contains(&d.prop.as_str()) {
                ctx.add(Severity::Minor, "motion", "layout-keyframes", format!("Keyframes animate '{}'; prefer transform or opacity.", d.prop), json!({"file": rule.file, "line": d.line, "context": rule.context}));
            }
        }
    }
    if animated > 0 && !reduced { ctx.add(Severity::Major, "motion", "reduced-motion", format!("{} transitions or animations and no prefers-reduced-motion query; people who ask for less motion get all of it (WCAG 2.3.3).", animated), json!({"animated_declarations": animated})); }
    json!({"evaluated": true, "animated_declarations": animated, "reduced_motion_query": reduced})
}

fn contrast(sheet: &css::Sheet, input: &Input, ctx: &mut Ctx) -> Value {
    let aaa = input.expect.level.as_deref() == Some("AAA");
    let mut pairs: Vec<(Pair, Value)> = input.pairs.iter().map(|p| (p.clone(), json!({"source": "declared"}))).collect();
    // Rules that set both color and background are measurable without layout.
    for rule in sheet.rules.iter().filter(|r| !r.in_keyframes()) {
        let (Some(fg), Some(bg)) = (rule.get("color"), rule.get("background-color").or(rule.get("background"))) else { continue };
        let (f, b) = (sheet.resolve(&fg.value), sheet.resolve(&bg.value));
        let b = css::tokens(&b).into_iter().find(|t| parse_color(t).is_some()).unwrap_or_default();
        if parse_color(&f).is_none() || parse_color(&b).is_none() { continue; }
        let size = rule.get("font-size").and_then(|d| css::size_range(&sheet.resolve(&d.value))).map(|r| r.0).unwrap_or(16.0);
        let weight = rule.get("font-weight").and_then(|d| sheet.resolve(&d.value).trim().parse::<f64>().ok()).unwrap_or(400.0);
        pairs.push((Pair { role: rule.selector.clone(), foreground: f, background: b, kind: "text".into(), font_size_px: size, font_weight: weight }, json!({"source": "stylesheet", "file": rule.file, "line": fg.line})));
    }
    let mut rows = Vec::new();
    for (p, origin) in pairs {
        let (Some(fg), Some(bg)) = (parse_color(&p.foreground), parse_color(&p.background)) else {
            ctx.add(Severity::Minor, "contrast", "unparsable-pair", format!("Could not read the colors of pair '{}'.", p.role), json!({"foreground": p.foreground, "background": p.background}));
            continue;
        };
        let bg_opaque = bg.over(&Rgba { r: 1.0, g: 1.0, b: 1.0, a: 1.0 });
        let fg_c = fg.over(&bg_opaque);
        let ratio = wcag_ratio(&fg_c, &bg_opaque);
        let lc = apca_lc(&fg_c, &bg_opaque);
        let large = is_large_text(p.font_size_px, p.font_weight);
        let need = if p.kind == "non_text" { 3.0 } else if aaa { if large { 4.5 } else { 7.0 } } else if large { 3.0 } else { 4.5 };
        // Floor the ratio to two decimals: 4.499 never rounds up to a pass.
        let shown = (ratio * 100.0).floor() / 100.0;
        let pass = ratio + 1e-9 >= need;
        let row = json!({"role": p.role, "foreground": fg_c.hex(), "background": bg_opaque.hex(), "kind": p.kind, "font_size_px": p.font_size_px, "font_weight": p.font_weight,
            "wcag_ratio": shown, "required": need, "pass": pass, "apca_lc": round(lc, 1), "origin": origin, "composited": fg.a < 1.0 || bg.a < 1.0});
        if !pass {
            let declared = origin["source"] == "declared";
            let sev = if declared && p.kind == "text" && !large { Severity::Blocker } else { Severity::Major };
            ctx.add(sev, "contrast", if p.kind == "non_text" { "non-text-contrast" } else { "text-contrast" }, format!("'{}' measures {}:1 against a {}:1 requirement (WCAG 2.2 {}){}.", p.role, shown, need, if p.kind == "non_text" { "1.4.11" } else if aaa { "1.4.6" } else { "1.4.3" }, if declared { "" } else { "; read from one rule's color and background, so confirm the rendered pair" }), row.clone());
        } else if p.kind == "text" && lc.abs() < 60.0 && p.font_size_px < 18.0 {
            ctx.add(Severity::Info, "contrast", "apca-body", format!("'{}' passes WCAG but reads at APCA Lc {} (body text is usually comfortable at Lc 75+; APCA is supplementary guidance).", p.role, round(lc.abs(), 1)), row.clone());
        }
        rows.push(row);
    }
    json!({"evaluated": !rows.is_empty(), "pairs": rows, "level": if aaa { "AAA" } else { "AA" }})
}

fn negative_space(input: &Input, ctx: &mut Ctx) -> Value {
    let mut out = BTreeMap::new();
    for (label, data) in &input.screenshots {
        use base64::Engine;
        let bytes = match base64::engine::general_purpose::STANDARD.decode(data.trim()) {
            Ok(b) => b,
            Err(_) => { ctx.add(Severity::Minor, "negative_space", "screenshot-decode", format!("Screenshot '{}' is not valid base64.", label), json!({})); continue; }
        };
        match space::analyze(&bytes) {
            Ok(m) => {
                if let Some([lo, hi]) = input.expect.ink_coverage {
                    if m.ink_coverage > hi { ctx.add(Severity::Major, "negative_space", "brandkit-density", format!("'{}' covers {}% of the frame with ink; the brand kit allows {}–{}%.", label, round(m.ink_coverage * 100.0, 1), lo * 100.0, hi * 100.0), json!({"screenshot": label, "ink_coverage": round(m.ink_coverage, 4)})); }
                    if m.ink_coverage < lo { ctx.add(Severity::Minor, "negative_space", "brandkit-density", format!("'{}' covers only {}% of the frame; below the brand kit's {}% floor the view may read empty.", label, round(m.ink_coverage * 100.0, 1), lo * 100.0), json!({"screenshot": label, "ink_coverage": round(m.ink_coverage, 4)})); }
                } else if m.ink_coverage > 0.6 {
                    ctx.add(Severity::Minor, "negative_space", "density", format!("'{}' covers {}% of the frame with ink; little negative space is left to separate groups.", label, round(m.ink_coverage * 100.0, 1)), json!({"screenshot": label}));
                }
                if m.margin_balance < 0.5 && m.ink_coverage > 0.02 { ctx.add(Severity::Minor, "negative_space", "margin-balance", format!("'{}' has uneven side margins (balance {}); intentional asymmetry should be recorded in design.md.", label, round(m.margin_balance, 2)), json!({"screenshot": label, "left": round(m.left_margin, 3), "right": round(m.right_margin, 3)})); }
                if m.band_count >= 3 && m.band_cv > 0.9 { ctx.add(Severity::Info, "negative_space", "band-rhythm", format!("'{}' has irregular vertical whitespace bands (coefficient of variation {}); check that section gaps follow the spacing scale.", label, round(m.band_cv, 2)), json!({"screenshot": label})); }
                out.insert(label.clone(), serde_json::to_value(&m).unwrap());
            }
            Err(e) => ctx.add(Severity::Minor, "negative_space", "screenshot-decode", format!("Screenshot '{}' could not be read: {}", label, e), json!({})),
        }
    }
    json!({"evaluated": !out.is_empty(), "screenshots": out})
}

fn capture_fold(capture: &Value, ctx: &mut Ctx) -> Value {
    let mut summary = BTreeMap::new();
    if let Some(vps) = capture.get("viewports").and_then(|v| v.as_object()) {
        for (name, vp) in vps {
            if let Some(noise) = vp.get("noise") {
                summary.insert(name.clone(), noise.clone());
                let n = |k: &str| noise.get(k).and_then(|v| v.as_f64()).unwrap_or(0.0);
                if n("smallTargets") > 0.0 { ctx.add(Severity::Major, "accessibility", "target-size", format!("{}: {} interactive targets under 24×24px (WCAG 2.5.8).", name, n("smallTargets")), json!({"viewport": name})); }
                if n("longMeasure") > 0.0 { ctx.add(Severity::Minor, "typography", "measure", format!("{}: {} text blocks exceed a comfortable line length (~80 characters).", name, n("longMeasure")), json!({"viewport": name})); }
                if let Some(fv) = noise.get("firstViewport") {
                    let focal = fv.get("focalCandidates").and_then(|v| v.as_f64()).unwrap_or(1.0);
                    if focal > 2.0 { ctx.add(Severity::Minor, "negative_space", "focal-competition", format!("{}: {} elements compete as the focal point of the first view.", name, focal), json!({"viewport": name})); }
                }
            }
            if let Some(errors) = vp.get("errors").and_then(|e| e.as_array()) {
                if !errors.is_empty() { ctx.add(Severity::Blocker, "runtime", "page-errors", format!("{}: {} runtime errors during capture.", name, errors.len()), json!({"viewport": name, "errors": errors.iter().take(5).cloned().collect::<Vec<_>>()})); }
            }
        }
    }
    json!({"evaluated": !summary.is_empty(), "viewports": summary})
}

/// Collapse repeats of one rule into a single finding that lists its occurrences, so a stylesheet with forty
/// `transition: all` rules reads as one decision to fix, and scores penalise decisions rather than lines.
fn aggregate(findings: Vec<Finding>) -> Vec<Finding> {
    let mut groups: BTreeMap<(&'static str, &'static str, Severity), Vec<Finding>> = BTreeMap::new();
    for f in findings { groups.entry((f.dimension, f.rule, f.severity.clone())).or_default().push(f); }
    let mut out = Vec::new();
    for ((_, _, _), mut list) in groups {
        if list.len() <= 2 { out.extend(list); continue; }
        let n = list.len();
        let mut first = list.remove(0);
        let mut occ = vec![first.evidence.clone()];
        occ.extend(list.iter().take(9).map(|f| f.evidence.clone()));
        first.message = format!("{} ({} occurrences)", first.message, n);
        first.evidence = json!({"occurrences": n, "examples": occ});
        out.push(first);
    }
    out
}

fn score(findings: &[Finding], dimension: &str) -> u32 {
    let penalty: u32 = findings.iter().filter(|f| f.dimension == dimension).map(|f| match f.severity { Severity::Blocker => 40, Severity::Major => 15, Severity::Minor => 5, Severity::Info => 0 }).sum();
    100u32.saturating_sub(penalty)
}

pub fn audit(input: &Input) -> Value {
    let files: Vec<(String, String)> = input.css.iter().map(|f| (f.path.clone(), f.text.clone())).collect();
    let sheet = css::parse(&files);
    let mut ctx = Ctx { findings: Vec::new() };
    let mut dims = BTreeMap::new();
    if !files.is_empty() {
        dims.insert("typography", typography(&sheet, &input.expect, &mut ctx));
        dims.insert("spacing", spacing(&sheet, &input.expect, &mut ctx));
        dims.insert("color", palette(&sheet, &input.expect, &mut ctx));
        dims.insert("motion", motion(&sheet, &mut ctx));
    }
    dims.insert("contrast", contrast(&sheet, input, &mut ctx));
    dims.insert("negative_space", negative_space(input, &mut ctx));
    if let Some(c) = &input.capture { dims.insert("capture", capture_fold(c, &mut ctx)); }
    let mut a11y_out = Vec::new();
    for f in &input.html { a11y::html(&a11y::Source { path: &f.path, text: &f.text }, &mut a11y_out); }
    if !files.is_empty() { a11y::css(&sheet, &mut a11y_out); }
    let mut scripts: Vec<a11y::Source> = input.scripts.iter().map(|f| a11y::Source { path: &f.path, text: &f.text }).collect();
    if !scripts.is_empty() { scripts.extend(input.html.iter().map(|f| a11y::Source { path: &f.path, text: &f.text })); }
    let script_summary = a11y::scripts(&scripts, &mut a11y_out);
    if !input.html.is_empty() || !files.is_empty() { dims.insert("accessibility", json!({"evaluated": true, "html_files": input.html.len()})); }
    if !scripts.is_empty() { dims.insert("interaction", script_summary); }
    let pages: Vec<a11y::Source> = input.html.iter().map(|f| a11y::Source { path: &f.path, text: &f.text }).collect();
    if !pages.is_empty() { dims.insert("copy", copy::audit(&pages, &mut a11y_out)); }
    if !files.is_empty() {
        let text: String = input.html.iter().map(|f| f.text.as_str()).collect::<Vec<_>>().join(" ");
        dims.insert("palette_cliche", cliche::check(&sheet, &text, input.expect.category.as_deref(), &mut a11y_out));
    }
    // Public pages: body text below 16px is a major, and a page nobody looked at cannot PASS.
    let public_page = input.html.iter().any(|f| { let l = f.text.to_ascii_lowercase(); l.contains("<main") && l.contains("<p") });
    if public_page {
        if let Some(body) = dims.get("typography").and_then(|t| t.get("body_px")).and_then(|b| b.as_f64()) {
            if body < 16.0 { a11y_out.push(a11y::Out { severity: Severity::Major, dimension: "typography", rule: "public-body-size", message: format!("Most common text size is {body}px on a public page; set running text at 16px or more."), evidence: json!({"body_px": body}) }); }
        }
        if input.screenshots.is_empty() && input.capture.is_none() {
            a11y_out.push(a11y::Out { severity: Severity::Major, dimension: "review", rule: "not-looked-at", message: "No capture or screenshot was audited. Run capture.mjs and pass --capture: a page nobody looked at cannot pass, and this audit cannot judge invention or beauty.".into(), evidence: json!({}) });
        }
    }
    for o in a11y_out { ctx.add(o.severity, o.dimension, o.rule, o.message, o.evidence); }
    ctx.findings = aggregate(std::mem::take(&mut ctx.findings));
    ctx.findings.sort_by(|a, b| a.severity.cmp(&b.severity).then(a.dimension.cmp(b.dimension)).then(a.rule.cmp(b.rule)).then(a.message.cmp(&b.message)));
    let mut scores = BTreeMap::new();
    for (name, v) in &dims {
        if v.get("evaluated").and_then(|e| e.as_bool()).unwrap_or(false) { scores.insert(*name, score(&ctx.findings, name)); }
    }
    let count = |s: Severity| ctx.findings.iter().filter(|f| f.severity == s).count();
    let (blockers, majors) = (count(Severity::Blocker), count(Severity::Major));
    let verdict = if blockers > 0 { "FAIL" } else if majors > 0 { "ATTENTION" } else { "PASS" };
    json!({
        "tool": "unparalleled-audit", "version": VERSION, "deterministic": true,
        "verdict": verdict,
        "counts": {"blocker": blockers, "major": majors, "minor": count(Severity::Minor), "info": count(Severity::Info)},
        "scores": scores,
        "dimensions": dims,
        "findings": ctx.findings,
        "inputs": {"css_files": input.css.iter().map(|f| f.path.clone()).collect::<Vec<_>>(), "html_files": input.html.iter().map(|f| f.path.clone()).collect::<Vec<_>>(), "script_files": input.scripts.iter().map(|f| f.path.clone()).collect::<Vec<_>>(), "declared_pairs": input.pairs.len(), "screenshots": input.screenshots.keys().cloned().collect::<Vec<_>>(), "capture": input.capture.is_some()},
        "limits": [
            "Static stylesheet reading: cascade, inheritance and runtime styles are not resolved; measure rendered pairs with capture for the final word.",
            "Scores are arithmetic over findings (blocker 40, major 15, minor 5), not a measure of design quality.",
            "Negative space is measured on pixels against the dominant background; images and gradients count as ink."
        ]
    })
}

pub fn audit_json(text: &str) -> String {
    match serde_json::from_str::<Input>(text) {
        Ok(input) => audit(&input).to_string(),
        Err(e) => json!({"tool": "unparalleled-audit", "version": VERSION, "error": format!("invalid input: {}", e)}).to_string(),
    }
}

// ---- WebAssembly ABI: the host writes UTF-8 JSON into memory from `alloc`, calls `run`, then reads
// a u32 little-endian length followed by the UTF-8 JSON report at the returned pointer.
#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    let mut buf = Vec::<u8>::with_capacity(len.max(1));
    let ptr = buf.as_mut_ptr();
    std::mem::forget(buf);
    ptr
}

/// # Safety
/// `ptr` must come from `alloc(cap)` with the same `cap`.
#[no_mangle]
pub unsafe extern "C" fn dealloc(ptr: *mut u8, cap: usize) {
    drop(Vec::from_raw_parts(ptr, 0, cap.max(1)));
}

/// # Safety
/// `ptr..ptr+len` must be a valid UTF-8 buffer written by the host into memory from `alloc`.
#[no_mangle]
pub unsafe extern "C" fn run(ptr: *const u8, len: usize) -> *mut u8 {
    let input = std::str::from_utf8(std::slice::from_raw_parts(ptr, len)).unwrap_or("{}");
    let report = audit_json(input).into_bytes();
    let mut out = Vec::with_capacity(report.len() + 4);
    out.extend_from_slice(&(report.len() as u32).to_le_bytes());
    out.extend_from_slice(&report);
    let p = out.as_mut_ptr();
    std::mem::forget(out);
    p
}

#[cfg(test)]
mod tests {
    use super::*;
    fn run_css(css: &str) -> Value {
        audit(&Input { css: vec![CssFile { path: "t.css".into(), text: css.into() }], ..Default::default() })
    }
    #[test]
    fn deterministic_and_clean_system_passes() {
        let css = ":root{--ink:#1b1a17;--paper:#f6f3ec;--s1:8px;--s2:16px;--s3:32px;--s4:64px}
body{color:var(--ink);background-color:var(--paper);font-size:1rem;line-height:1.55}
h1{font-size:clamp(2.441rem,1.5rem + 3vw,3.052rem);line-height:1.05;letter-spacing:-0.02em}
h2{font-size:1.953rem;line-height:1.15} h3{font-size:1.563rem} small{font-size:0.8rem}
.card{padding:var(--s2);gap:var(--s1);margin-block:var(--s4)} section{padding-block:var(--s3)}
a{transition:opacity .2s} @media (prefers-reduced-motion: reduce){a{transition:none}}";
        let a = run_css(css);
        let b = run_css(css);
        assert_eq!(a, b);
        assert_eq!(a["verdict"], "PASS", "{}", serde_json::to_string_pretty(&a["findings"]).unwrap());
        assert_eq!(a["dimensions"]["typography"]["best_fit"]["ratio"], 1.25);
    }
    #[test]
    fn flags_contrast_literals_motion_and_rhythm() {
        let css = "p{color:#999;background-color:#fff;font-size:14px;line-height:1.2;padding:13px 7px;transition:all .3s}
.x{margin:11px;color:#000} .y{gap:9px}";
        let r = run_css(css);
        // Same-rule color pairs are a static guess about the cascade: major, not blocker.
        assert_eq!(r["verdict"], "ATTENTION");
        let rules: Vec<&str> = r["findings"].as_array().unwrap().iter().map(|f| f["rule"].as_str().unwrap()).collect();
        for want in ["text-contrast", "raw-literals", "reduced-motion", "transition-all", "grid-adherence", "body-line-height", "pure-extremes"] {
            assert!(rules.contains(&want), "missing {want}: {rules:?}");
        }
    }
    #[test]
    fn declared_failing_pair_blocks_and_var_easing_is_not_transition_all() {
        let input: Input = serde_json::from_str(r##"{"css":[{"path":"a.css","text":":root{--spring:cubic-bezier(.2, .8, .2, 1)} a{transition:transform .5s var(--spring), opacity .2s} @media (prefers-reduced-motion: reduce){a{transition:none}}"}],
            "pairs":[{"role":"caption","foreground":"#999999","background":"#ffffff","font_size_px":13}]}"##).unwrap();
        let r = audit(&input);
        assert_eq!(r["verdict"], "FAIL");
        assert!(!r["findings"].as_array().unwrap().iter().any(|f| f["rule"] == "transition-all"), "{}", r["findings"]);
    }
    #[test]
    fn running_text_heuristic() {
        assert!(is_running_text("article p") && is_running_text(".hero__lead") && is_running_text("li"));
        assert!(!is_running_text(".nav-link") && !is_running_text(".tab.is-active") && !is_running_text("span.pill"));
    }
    #[test]
    fn brandkit_conformance() {
        let input: Input = serde_json::from_str(r##"{"css":[{"path":"a.css","text":".a{color:#123456;background-color:#fafafa}"}],"expect":{"colors":["#fafafa","#111111"]}}"##).unwrap();
        let r = audit(&input);
        assert!(r["findings"].as_array().unwrap().iter().any(|f| f["rule"] == "brandkit-off-palette"));
    }
    #[test]
    fn accessibility_and_motion_libraries() {
        let input: Input = serde_json::from_str(r##"{
          "html":[{"path":"i.html","text":"<html><head><meta name=\"viewport\" content=\"width=device-width, user-scalable=no\"></head><body><h1>A</h1><h3>B</h3><img src=a.png><button><svg></svg></button><input type=email placeholder=Email><div onclick=go()>x</div></body></html>"}],
          "css":[{"path":"a.css","text":"button:focus{outline:none} html{scroll-behavior:smooth}"}],
          "scripts":[{"path":"m.js","text":"import Lenis from 'lenis'; import { ScrollTrigger } from 'gsap/ScrollTrigger'; const lenis = new Lenis(); gsap.ticker.add(t=>lenis.raf(t*1000));"}]
        }"##).unwrap();
        let r = audit(&input);
        let rules: Vec<&str> = r["findings"].as_array().unwrap().iter().map(|f| f["rule"].as_str().unwrap()).collect();
        for want in ["html-lang", "zoom-locked", "img-alt", "control-name", "input-label", "div-button", "heading-order", "main-landmark", "focus-removed", "smooth-scroll-reduced", "js-reduced-motion", "lenis-scrolltrigger-sync"] {
            assert!(rules.contains(&want), "missing {want}: {rules:?}");
        }
        assert_eq!(r["dimensions"]["interaction"]["libraries"], json!(["lenis", "gsap", "scrolltrigger"]));
    }
    #[test]
    fn invalid_input_is_reported_not_panicked() {
        assert!(audit_json("not json").contains("invalid input"));
    }
}
