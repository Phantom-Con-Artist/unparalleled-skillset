//! Static accessibility and motion-safety checks over HTML, CSS and JavaScript sources.
//! These map to WCAG 2.2 success criteria where a static reading is reliable; rendered checks
//! (focus order, live target sizes, reflow at 320 CSS px) stay with the browser capture.

use crate::css::Sheet;
use serde_json::{json, Value};

pub struct Source<'a> {
    pub path: &'a str,
    pub text: &'a str,
}

pub struct Out {
    pub severity: crate::Severity,
    pub dimension: &'static str,
    pub rule: &'static str,
    pub message: String,
    pub evidence: Value,
}

fn line(text: &str, offset: usize) -> usize { text[..offset.min(text.len())].matches('\n').count() + 1 }

/// Iterate start tags of `name` (lowercase), yielding (offset, tag text including attributes).
fn tags<'a>(html: &'a str, lower: &'a str, name: &'a str) -> impl Iterator<Item = (usize, &'a str)> + 'a {
    let needle = format!("<{name}");
    let mut from = 0;
    std::iter::from_fn(move || loop {
        let i = lower[from..].find(&needle)? + from;
        let after = lower.as_bytes().get(i + needle.len()).copied().unwrap_or(b' ');
        from = i + needle.len();
        if !(after.is_ascii_whitespace() || after == b'>' || after == b'/') { continue; }
        let end = lower[i..].find('>').map(|e| i + e + 1).unwrap_or(lower.len());
        return Some((i, &html[i..end]));
    })
}

fn attr(tag: &str, name: &str) -> Option<String> {
    let lower = tag.to_ascii_lowercase();
    let mut from = 0;
    while let Some(p) = lower[from..].find(name) {
        let i = from + p;
        from = i + name.len();
        let before = lower.as_bytes().get(i.wrapping_sub(1)).copied().unwrap_or(b' ');
        if !(before.is_ascii_whitespace()) { continue; }
        let rest = lower[i + name.len()..].trim_start();
        if !rest.starts_with('=') {
            if rest.starts_with('>') || rest.starts_with('/') || rest.chars().next().map_or(true, |c| c.is_whitespace() || c.is_alphabetic()) { return Some(String::new()); }
            continue;
        }
        let offset = tag.len() - rest.len() + 1;
        let v = tag[offset..].trim_start();
        let q = v.chars().next().unwrap_or(' ');
        return Some(if q == '"' || q == '\'' { v[1..].split(q).next().unwrap_or("").to_string() } else { v.split(|c: char| c.is_whitespace() || c == '>').next().unwrap_or("").to_string() });
    }
    None
}

fn inner_text(html: &str, lower: &str, open_end: usize, close: &str) -> String {
    let end = lower[open_end..].find(close).map(|e| open_end + e).unwrap_or(open_end);
    let mut out = String::new();
    let mut in_tag = false;
    for c in html[open_end..end].chars() { match c { '<' => in_tag = true, '>' => in_tag = false, _ if !in_tag => out.push(c), _ => {} } }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn has_label(tag: &str, inner: &str) -> bool {
    !inner.is_empty() || attr(tag, "aria-label").map_or(false, |v| !v.trim().is_empty()) || attr(tag, "aria-labelledby").is_some() || attr(tag, "title").map_or(false, |v| !v.trim().is_empty())
}

pub fn html(src: &Source, out: &mut Vec<Out>) {
    use crate::Severity::*;
    let (h, l) = (src.text, src.text.to_ascii_lowercase());
    let mut push = |severity, rule, message: String, at: usize, extra: Value| out.push(Out { severity, dimension: "accessibility", rule, message, evidence: json!({"file": src.path, "line": line(h, at), "detail": extra}) });
    if let Some((i, t)) = tags(h, &l, "html").next() {
        if attr(t, "lang").map_or(true, |v| v.trim().is_empty()) { push(Major, "html-lang", "The <html> element has no lang; screen readers guess the language (WCAG 3.1.1).".into(), i, json!(null)); }
    }
    for (i, t) in tags(h, &l, "meta") {
        if attr(t, "name").as_deref() == Some("viewport") {
            let c = attr(t, "content").unwrap_or_default().to_ascii_lowercase().replace(' ', "");
            if c.contains("user-scalable=no") || c.contains("user-scalable=0") || c.contains("maximum-scale=1,") || c.ends_with("maximum-scale=1") || c.contains("maximum-scale=1.0") {
                push(Blocker, "zoom-locked", "The viewport meta blocks pinch zoom; people with low vision cannot enlarge text (WCAG 1.4.4).".into(), i, json!(c));
            }
        }
    }
    for (i, t) in tags(h, &l, "img") {
        if attr(t, "alt").is_none() && attr(t, "role").as_deref() != Some("presentation") && attr(t, "aria-hidden").as_deref() != Some("true") {
            push(Major, "img-alt", "An <img> has no alt attribute; give it a description, or alt=\"\" when decorative (WCAG 1.1.1).".into(), i, json!(attr(t, "src")));
        }
    }
    for name in ["button", "a"] {
        let close = format!("</{name}>");
        for (i, t) in tags(h, &l, name) {
            if name == "a" && attr(t, "href").is_none() { continue; }
            let inner = inner_text(h, &l, i + t.len(), &close);
            // Images with alt inside the control also name it.
            let seg_end = l[i..].find(&close).map(|e| i + e).unwrap_or(i);
            let img_named = l[i..seg_end].contains("<img") && tags(&h[i..seg_end], &l[i..seg_end], "img").any(|(_, it)| attr(it, "alt").map_or(false, |a| !a.trim().is_empty()));
            let svg_named = l[i..seg_end].contains("<title");
            if !has_label(t, &inner) && !img_named && !svg_named { push(Blocker, "control-name", format!("A <{name}> has no accessible name (text, aria-label or labelled image) (WCAG 4.1.2)."), i, json!(t.chars().take(120).collect::<String>())); }
        }
    }
    for (i, t) in tags(h, &l, "input") {
        let kind = attr(t, "type").unwrap_or_else(|| "text".into()).to_ascii_lowercase();
        if ["hidden", "submit", "button", "reset", "image"].contains(&kind.as_str()) { continue; }
        let id = attr(t, "id");
        let labelled = attr(t, "aria-label").is_some() || attr(t, "aria-labelledby").is_some() || attr(t, "title").is_some()
            || id.as_ref().map_or(false, |id| l.contains(&format!("for=\"{}\"", id.to_ascii_lowercase())) || l.contains(&format!("for='{}'", id.to_ascii_lowercase())))
            || l[..i].rfind("<label").map_or(false, |li| l[li..i].find("</label>").is_none());
        if !labelled { push(Blocker, "input-label", format!("An <input type=\"{kind}\"> has no label; a placeholder is not a label (WCAG 1.3.1, 3.3.2)."), i, json!(attr(t, "name"))); }
    }
    // Heading order: no skipped levels going down, and one h1.
    let mut levels = Vec::new();
    for n in 1..=6 { for (i, _) in tags(h, &l, &format!("h{n}")) { levels.push((i, n)); } }
    levels.sort();
    let h1 = levels.iter().filter(|(_, n)| *n == 1).count();
    if !levels.is_empty() && h1 == 0 { push(Minor, "heading-h1", "The page has headings but no <h1>.".into(), 0, json!(null)); }
    if h1 > 1 { push(Minor, "heading-h1", format!("{h1} <h1> elements; one page title keeps the outline clear."), 0, json!(null)); }
    for w in levels.windows(2) {
        if w[1].1 > w[0].1 + 1 { push(Minor, "heading-order", format!("Heading level jumps from h{} to h{} (WCAG 1.3.1).", w[0].1, w[1].1), w[1].0, json!(null)); }
    }
    let landmarks = l.contains("<main") || l.contains("role=\"main\"");
    if l.contains("<body") && !landmarks { push(Major, "main-landmark", "No <main> landmark; assistive technology cannot jump to the content (WCAG 1.3.1, 2.4.1).".into(), 0, json!(null)); }
    let nav_links = tags(h, &l, "a").count();
    if nav_links > 12 && !(l.contains("href=\"#main") || l.contains("href=\"#content") || l.contains("skip")) {
        push(Minor, "skip-link", format!("{nav_links} links and no skip link to the main content (WCAG 2.4.1)."), 0, json!(null));
    }
    for (i, t) in tags(h, &l, "video") {
        if attr(t, "autoplay").is_some() && attr(t, "muted").is_none() { push(Major, "autoplay-audio", "A video autoplays with sound; audio that starts by itself must be stoppable (WCAG 1.4.2).".into(), i, json!(null)); }
        if attr(t, "autoplay").is_some() && attr(t, "controls").is_none() { push(Minor, "autoplay-pause", "An autoplaying video has no controls; moving content over 5 seconds needs pause (WCAG 2.2.2).".into(), i, json!(null)); }
    }
    for (i, t) in tags(h, &l, "div") {
        if attr(t, "onclick").is_some() && attr(t, "role").is_none() && attr(t, "tabindex").is_none() {
            push(Blocker, "div-button", "A <div> handles clicks with no role or tabindex; keyboard users cannot reach it (WCAG 2.1.1).".into(), i, json!(null));
        }
    }
    for (i, _) in l.match_indices("tabindex=\"") {
        let v: String = l[i + 10..].chars().take_while(|c| c.is_ascii_digit() || *c == '-').collect();
        if v.parse::<i32>().map_or(false, |n| n > 0) { push(Major, "tabindex-positive", "A positive tabindex reorders focus away from the visual order (WCAG 2.4.3).".into(), i, json!(v)); }
    }
}

pub fn css(sheet: &Sheet, out: &mut Vec<Out>) {
    use crate::Severity::*;
    let has_focus_visible = sheet.rules.iter().any(|r| r.selector.contains(":focus-visible") || (r.selector.contains(":focus") && r.decls.iter().any(|d| (d.prop == "outline" && !matches!(d.value.trim(), "none" | "0")) || d.prop == "box-shadow")));
    for rule in &sheet.rules {
        if !rule.selector.contains(":focus") || rule.selector.contains(":focus-visible") { continue; }
        if let Some(d) = rule.get("outline") {
            if matches!(sheet.resolve(&d.value).trim(), "none" | "0" | "0px") && !has_focus_visible {
                out.push(Out { severity: Blocker, dimension: "accessibility", rule: "focus-removed", message: "Focus outlines are removed and no :focus-visible style replaces them; keyboard users lose their place (WCAG 2.4.7, 2.4.11).".into(), evidence: json!({"file": rule.file, "line": d.line, "selector": rule.selector}) });
            }
        }
    }
    if sheet.rules.iter().any(|r| r.selector.trim() == "*" || r.selector.contains("*:focus")) && sheet.rules.iter().any(|r| r.selector.contains('*') && r.get("outline").map_or(false, |d| d.value.trim() == "none")) && !has_focus_visible {
        out.push(Out { severity: Blocker, dimension: "accessibility", rule: "focus-removed", message: "A universal rule removes outlines with no visible focus replacement (WCAG 2.4.7).".into(), evidence: json!({}) });
    }
    if !has_focus_visible && !sheet.rules.is_empty() {
        out.push(Out { severity: Minor, dimension: "accessibility", rule: "focus-style", message: "No :focus-visible style is authored; browser defaults may not reach 3:1 against your surfaces (WCAG 2.4.11, 1.4.11).".into(), evidence: json!({}) });
    }
    // Text spacing (1.4.12): fixed heights on text containers clip when spacing is increased.
    for rule in sheet.rules.iter().filter(|r| !r.in_keyframes()) {
        if let (Some(hgt), Some(_)) = (rule.get("height"), rule.get("overflow").filter(|o| o.value.contains("hidden"))) {
            if crate::css::length_px(&sheet.resolve(&hgt.value)).is_some() && (crate::is_running_text(&rule.selector) || ["title", "btn", "button", "label", "heading"].iter().any(|k| rule.selector.to_ascii_lowercase().contains(k))) {
                out.push(Out { severity: Minor, dimension: "accessibility", rule: "text-clipping", message: "A text container has a fixed height with overflow hidden; increased text spacing or zoom will clip it (WCAG 1.4.12, 1.4.4).".into(), evidence: json!({"file": rule.file, "line": hgt.line, "selector": rule.selector}) });
            }
        }
        if let Some(w) = rule.get("min-width") {
            if crate::css::length_px(&sheet.resolve(&w.value)).map_or(false, |px| px > 320.0) && rule.context.is_empty() {
                out.push(Out { severity: Minor, dimension: "accessibility", rule: "reflow", message: "A min-width above 320px outside a media query forces horizontal scroll at 400% zoom (WCAG 1.4.10).".into(), evidence: json!({"file": rule.file, "line": w.line, "selector": rule.selector}) });
            }
        }
    }
    if sheet.rules.iter().any(|r| r.get("scroll-behavior").map_or(false, |d| d.value.contains("smooth"))) && !sheet.at_rules.iter().any(|a| a.contains("prefers-reduced-motion")) {
        out.push(Out { severity: Minor, dimension: "motion", rule: "smooth-scroll-reduced", message: "scroll-behavior: smooth applies to everyone; switch it to auto under prefers-reduced-motion.".into(), evidence: json!({}) });
    }
    let scroll_timeline = sheet.rules.iter().any(|r| r.decls.iter().any(|d| d.prop == "animation-timeline" || d.prop.starts_with("scroll-timeline") || d.prop.starts_with("view-timeline")));
    if scroll_timeline && !sheet.at_rules.iter().any(|a| a.contains("prefers-reduced-motion")) {
        out.push(Out { severity: Major, dimension: "motion", rule: "scroll-driven-reduced", message: "Scroll-driven animations (animation-timeline) run with no reduced-motion alternative (WCAG 2.3.3).".into(), evidence: json!({}) });
    }
    if scroll_timeline && !sheet.at_rules.iter().any(|a| a.contains("@supports") && a.contains("animation-timeline")) {
        out.push(Out { severity: Info, dimension: "motion", rule: "scroll-driven-support", message: "Scroll-driven animations have no @supports (animation-timeline: …) guard; browsers without support should get a static, complete layout.".into(), evidence: json!({}) });
    }
}

/// Motion libraries the audit recognises and the reduced-motion handling each needs.
const LIBS: &[(&str, &[&str])] = &[
    ("lenis", &["new lenis", "window.lenis", "lenis.min.js", "from 'lenis'", "from \"lenis\"", "@studio-freight/lenis", "lenis/"]),
    ("gsap", &["gsap.", "gsap.min.js", "from 'gsap'", "from \"gsap\""]),
    ("scrolltrigger", &["scrolltrigger"]),
    ("barba", &["barba.init", "@barba/core"]),
    ("locomotive-scroll", &["locomotive-scroll", "new locomotivescroll"]),
    ("framer-motion", &["framer-motion", "from 'motion/react'", "from \"motion/react\""]),
    ("three", &["from 'three'", "from \"three\"", "new three."]),
];

pub fn scripts(srcs: &[Source], out: &mut Vec<Out>) -> Value {
    use crate::Severity::*;
    let all: String = srcs.iter().map(|s| s.text.to_ascii_lowercase()).collect::<Vec<_>>().join("\n");
    let found: Vec<&str> = LIBS.iter().filter(|(_, pats)| pats.iter().any(|p| all.contains(p))).map(|(n, _)| *n).collect();
    let reduced = all.contains("prefers-reduced-motion") || all.contains("usereducedmotion") || all.contains("gsap.matchmedia");
    let animated = !found.iter().all(|n| *n == "three") && !found.is_empty();
    if animated && !reduced {
        out.push(Out { severity: Major, dimension: "motion", rule: "js-reduced-motion", message: format!("Motion libraries ({}) run with no prefers-reduced-motion branch in script; inertia scroll, parallax and page transitions must stand down when people ask for less motion (WCAG 2.3.3).", found.join(", ")), evidence: json!({"libraries": found}) });
    }
    if found.contains(&"lenis") && found.contains(&"scrolltrigger") && !(all.contains("scrolltrigger.update") || all.contains("lenis.on('scroll'") || all.contains("lenis.on(\"scroll\"")) {
        out.push(Out { severity: Major, dimension: "motion", rule: "lenis-scrolltrigger-sync", message: "Lenis and ScrollTrigger are both present but Lenis's scroll event never calls ScrollTrigger.update; triggers will drift from the smoothed position.".into(), evidence: json!({}) });
    }
    if found.contains(&"lenis") && found.contains(&"gsap") && !all.contains("lagsmoothing(0)") && all.contains("gsap.ticker") {
        out.push(Out { severity: Info, dimension: "motion", rule: "lenis-ticker", message: "Lenis runs on gsap.ticker without gsap.ticker.lagSmoothing(0); after a long frame GSAP's lag smoothing can make the smoothed scroll jump.".into(), evidence: json!({}) });
    }
    if found.contains(&"barba") && !(all.contains("focus(") && (all.contains("aria-live") || all.contains("document.title"))) {
        out.push(Out { severity: Major, dimension: "accessibility", rule: "spa-transition-focus", message: "Barba page transitions swap content without moving focus or announcing the new page; screen-reader users stay on a stale page (WCAG 2.4.3, 4.1.3).".into(), evidence: json!({}) });
    }
    if all.contains("addeventlistener('wheel'") || all.contains("addeventlistener(\"wheel\"") {
        if all.contains("preventdefault") && !found.contains(&"lenis") { out.push(Out { severity: Minor, dimension: "motion", rule: "scroll-hijack", message: "A wheel listener calls preventDefault; custom scroll must keep keyboard, touch and assistive scrolling intact.".into(), evidence: json!({}) }); }
    }
    json!({"evaluated": !srcs.is_empty(), "libraries": found, "reduced_motion_branch": reduced})
}
