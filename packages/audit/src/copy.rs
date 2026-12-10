//! Copy clarity: does the page say what it is, for whom, in words people understand at a glance?
//! Deterministic text measures over visible HTML text. They flag likely problems; a person still
//! judges whether the words are true and specific to the product.

use crate::a11y::Source;
use serde_json::{json, Value};

/// Words that sound like value and carry none. Each one should become a concrete fact.
const BUZZ: &[&str] = &[
    "revolutionary", "revolutionize", "cutting-edge", "cutting edge", "seamless", "seamlessly", "next-generation", "next-gen",
    "game-changer", "game-changing", "game changer", "unleash", "unlock the", "unlock your", "empower", "supercharge", "elevate your",
    "synergy", "leverage", "world-class", "best-in-class", "state-of-the-art", "state of the art", "disruptive", "groundbreaking",
    "paradigm", "holistic", "frictionless", "effortless", "effortlessly", "harness the", "transform your", "reimagine", "reimagined",
    "ultimate", "unmatched", "unrivaled", "unrivalled", "redefine", "redefining", "innovative", "innovation-driven",
    "delve", "tapestry", "embark", "realm", "beacon", "testament to", "in today's fast-paced", "fast-paced world", "ever-evolving",
    "robust solution", "scalable solution", "end-to-end solution", "one-stop", "all-in-one platform", "magic", "magical", "blazing fast",
    "lightning fast", "10x", "superpower", "superpowers", "next level", "next-level", "take it to the next", "like never before",
    "boundless", "limitless", "visionary", "cutting edge", "mission-critical", "turnkey", "bleeding-edge", "future-proof",
    // Patterns from Wikipedia's "Signs of AI writing" field guide (inflated significance, chatbot address).
    "pivotal role", "crucial role", "vital role", "setting the stage", "indelible mark", "stands as a", "nestled",
    "navigate the complexities", "look no further", "let's dive", "whether you're a", "ready to get started",
];

const VAGUE_CTA: &[&str] = &["learn more", "click here", "read more", "submit", "get started", "start now", "discover more", "explore", "find out more", "more", "here", "go"];

fn visible_text(html: &str) -> (String, Vec<(String, String)>) {
    // Returns full visible text and (tag, text) for headings, paragraphs and controls.
    let lower = html.to_ascii_lowercase();
    let mut out = String::new();
    let mut blocks = Vec::new();
    let mut i = 0;
    let bytes = html.as_bytes();
    let mut stack: Vec<String> = Vec::new();
    let mut current = String::new();
    while i < bytes.len() {
        if bytes[i] == b'<' {
            let end = lower[i..].find('>').map(|e| i + e + 1).unwrap_or(bytes.len());
            let tag = &lower[i + 1..end.saturating_sub(1)];
            let name: String = tag.trim_start_matches('/').chars().take_while(|c| c.is_ascii_alphanumeric()).collect();
            if !tag.starts_with('/') && (name == "script" || name == "style" || name == "svg" || name == "noscript" || name == "template") {
                let close = format!("</{name}");
                i = lower[end..].find(&close).map(|e| end + e).unwrap_or(bytes.len());
                continue;
            }
            let block = matches!(name.as_str(), "h1" | "h2" | "h3" | "h4" | "p" | "li" | "button" | "a" | "title" | "figcaption" | "blockquote" | "dd" | "label");
            if block {
                if tag.starts_with('/') {
                    if let Some(pos) = stack.iter().rposition(|s| *s == name) {
                        let t = current.split_whitespace().collect::<Vec<_>>().join(" ");
                        if !t.is_empty() { blocks.push((name.clone(), t)); }
                        current.clear();
                        stack.truncate(pos);
                    }
                } else if !tag.ends_with('/') {
                    if !stack.is_empty() { let t = current.split_whitespace().collect::<Vec<_>>().join(" "); if !t.is_empty() { blocks.push((stack.last().unwrap().clone(), t)); } current.clear(); }
                    stack.push(name.clone());
                }
            }
            out.push(' ');
            if !stack.is_empty() { current.push(' '); }
            i = end;
            continue;
        }
        let ch = html[i..].chars().next().unwrap();
        out.push(ch);
        if !stack.is_empty() { current.push(ch); }
        i += ch.len_utf8();
    }
    let decode = |s: &str| s.replace("&amp;", "&").replace("&nbsp;", " ").replace("&#39;", "'").replace("&rsquo;", "'").replace("&quot;", "\"").replace("&mdash;", "—").replace("&ndash;", "–");
    (decode(&out), blocks.into_iter().map(|(t, s)| (t, decode(&s))).collect())
}

fn syllables(word: &str) -> usize {
    let w: String = word.to_ascii_lowercase().chars().filter(|c| c.is_ascii_alphabetic()).collect();
    if w.is_empty() { return 0; }
    if w.len() <= 3 { return 1; }
    let v = |c: char| "aeiouy".contains(c);
    let mut count = 0;
    let mut prev = false;
    for c in w.chars() { let is = v(c); if is && !prev { count += 1; } prev = is; }
    if w.ends_with('e') && !w.ends_with("le") && count > 1 { count -= 1; }
    if w.ends_with("ed") && !w.ends_with("ted") && !w.ends_with("ded") && count > 1 { count -= 1; }
    count.max(1)
}

/// Flesch–Kincaid grade level over a set of sentences.
pub fn fk_grade(text: &str) -> Option<(f64, usize)> {
    let sentences: Vec<&str> = text.split(|c| c == '.' || c == '!' || c == '?').filter(|s| s.split_whitespace().count() >= 3).collect();
    let words: Vec<&str> = sentences.iter().flat_map(|s| s.split_whitespace()).filter(|w| w.chars().any(|c| c.is_alphabetic())).collect();
    if words.len() < 30 || sentences.is_empty() { return None; }
    let syl: usize = words.iter().map(|w| syllables(w)).sum();
    let g = 0.39 * (words.len() as f64 / sentences.len() as f64) + 11.8 * (syl as f64 / words.len() as f64) - 15.59;
    Some((g, words.len()))
}

pub fn audit(srcs: &[Source], out: &mut Vec<crate::a11y::Out>) -> Value {
    use crate::Severity::*;
    let mut summary = Vec::new();
    for src in srcs {
        let lower_html = src.text.to_ascii_lowercase();
        let (text, blocks) = visible_text(src.text);
        let lower = text.to_ascii_lowercase();
        let mut push = |severity, rule, message: String, evidence: Value| out.push(crate::a11y::Out { severity, dimension: "copy", rule, message, evidence: json!({"file": src.path, "detail": evidence}) });
        // Buzzwords.
        let mut hits: Vec<(String, usize)> = Vec::new();
        for b in BUZZ {
            let n = lower.match_indices(b).filter(|(i, _)| { let before = lower[..*i].chars().last().unwrap_or(' '); !before.is_alphanumeric() }).count();
            if n > 0 && !hits.iter().any(|(h, _)| h.contains(b) || b.contains(h.as_str())) { hits.push((b.to_string(), n)); }
        }
        let total: usize = hits.iter().map(|h| h.1).sum();
        if total > 0 {
            push(if total >= 4 { Major } else { Minor }, "buzzwords", format!("{} buzzword uses ({}); each claims value without saying what the product does. Replace each with the concrete fact behind it.", total, hits.iter().map(|h| format!("\"{}\"×{}", h.0, h.1)).collect::<Vec<_>>().join(", ")), json!({"hits": hits}));
        }
        // Headline.
        let h1: Vec<&String> = blocks.iter().filter(|(t, _)| t == "h1").map(|(_, s)| s).collect();
        if let Some(h) = h1.first() {
            let words = h.split_whitespace().count();
            if words > 12 { push(Minor, "headline-length", format!("The <h1> has {} words; a first-read headline lands in about 4–10.", words), json!(h)); }
            if h.chars().filter(|c| c.is_alphabetic()).count() > 8 && h.chars().filter(|c| c.is_alphabetic()).all(|c| c.is_uppercase()) { push(Info, "headline-caps", "The <h1> is set in capitals in the markup; screen readers may spell it out. Use text-transform in CSS instead.".into(), json!(h)); }
        }
        // What is it, in the first screen of words? A heading plus some explanatory sentence should exist.
        let first_para = blocks.iter().find(|(t, s)| t == "p" && s.split_whitespace().count() >= 8);
        if !h1.is_empty() && first_para.is_none() { push(Minor, "value-statement", "No explanatory sentence (8+ words) follows the headline; visitors need one plain sentence saying what this is and who it is for.".into(), json!(null)); }
        // Reading level of paragraphs.
        let paras: String = blocks.iter().filter(|(t, _)| matches!(t.as_str(), "p" | "li" | "dd" | "blockquote")).map(|(_, s)| { let mut s = s.clone(); if !s.ends_with(['.', '!', '?']) { s.push('.'); } s }).collect::<Vec<_>>().join(" ");
        let grade = fk_grade(&paras);
        if let Some((g, n)) = grade {
            if g > 12.0 { push(Major, "reading-level", format!("Body copy reads at about grade {:.1} (Flesch–Kincaid, {} words). Public pages reach more people near grade 8–9; WCAG 3.1.5 asks for supplementary content beyond lower-secondary level.", g, n), json!({"grade": (g * 10.0).round() / 10.0})); }
            else if g > 10.0 { push(Minor, "reading-level", format!("Body copy reads at about grade {:.1} (Flesch–Kincaid, {} words); shorter sentences and plainer words widen the audience.", g, n), json!({"grade": (g * 10.0).round() / 10.0})); }
        }
        // Long sentences.
        let long: Vec<String> = paras.split(|c| c == '.' || c == '!' || c == '?').map(|s| s.trim().to_string()).filter(|s| s.split_whitespace().count() > 32).take(3).collect();
        if !long.is_empty() { push(Minor, "sentence-length", format!("{} sentences run past 32 words; split them so each carries one idea.", long.len()), json!({"examples": long})); }
        // Calls to action.
        let ctas: Vec<&String> = blocks.iter().filter(|(t, _)| t == "button" || t == "a").map(|(_, s)| s).collect();
        let vague: Vec<String> = ctas.iter().filter(|s| VAGUE_CTA.contains(&s.trim().trim_end_matches(['→', '>', '.', ' ']).to_ascii_lowercase().as_str())).map(|s| s.to_string()).collect();
        if !vague.is_empty() { push(Minor, "vague-cta", format!("{} links or buttons say only \"{}\"; name the action and its object (\"Book a studio visit\", \"Read the pricing\") so the link makes sense out of context (WCAG 2.4.4).", vague.len(), vague[0]), json!({"labels": vague.iter().take(8).collect::<Vec<_>>()})); }
        // Hype punctuation.
        let bangs = text.matches('!').count();
        if bangs >= 3 { push(Minor, "exclamations", format!("{} exclamation marks; confidence reads from specifics, not punctuation.", bangs), json!(null)); }
        // Unsourced proof.
        let proof = ["99.9%", "10,000+", "1m+", "trusted by", "loved by", "#1 ", "number one", "award-winning", "industry-leading", "industry leading"];
        let claims: Vec<&str> = proof.iter().copied().filter(|p| lower.contains(p)).collect();
        if !claims.is_empty() { push(Info, "unsourced-proof", format!("Proof claims ({}) need a named source, date or customer; unsupported numbers cost trust.", claims.join(", ")), json!(claims)); }
        // Emoji as decoration in headings.
        let emoji_heads = blocks.iter().filter(|(t, s)| t.starts_with('h') && s.chars().any(|c| (c as u32) >= 0x1F300 && (c as u32) <= 0x1FAFF)).count();
        if emoji_heads > 0 { push(Minor, "emoji-headings", format!("{} headings use emoji; screen readers announce their names, and they rarely add meaning.", emoji_heads), json!(null)); }
        // Outreach metadata.
        let title = blocks.iter().find(|(t, _)| t == "title").map(|(_, s)| s.clone());
        if lower_html.contains("<html") {
            match &title {
                None => push(Major, "page-title", "No <title>; tabs, bookmarks, search results and screen readers have nothing to name the page (WCAG 2.4.2).".into(), json!(null)),
                Some(t) if t.split_whitespace().count() < 2 => push(Minor, "page-title", format!("The <title> \"{}\" is one word; say what the page is (\"Name — what it does\").", t), json!(t)),
                _ => {}
            }
            if !lower_html.contains("name=\"description\"") && !lower_html.contains("name='description'") { push(Minor, "meta-description", "No meta description; search and link previews will improvise one from page fragments.".into(), json!(null)); }
            if !lower_html.contains("property=\"og:") && !lower_html.contains("property='og:") { push(Info, "social-preview", "No Open Graph tags; shared links get a generic preview.".into(), json!(null)); }
        }
        summary.push(json!({"file": src.path, "title": title, "h1": h1.first(), "buzzwords": total, "reading_grade": grade.map(|g| (g.0 * 10.0).round() / 10.0), "ctas": ctas.len()}));
    }
    json!({"evaluated": !srcs.is_empty(), "pages": summary})
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn chatbot_patterns_count_as_buzzwords() {
        let html = "<html><head><title>X</title></head><body><h1>Our studio</h1><p>Nestled by the harbour, our library plays a pivotal role in the street. Look no further. Whether you're a beginner or a pro, let's dive in.</p></body></html>";
        let mut out = Vec::new();
        let s = audit(&[Source { path: "a.html", text: html }], &mut out);
        assert!(s["pages"][0]["buzzwords"].as_u64().unwrap() >= 4, "{:?}", s);
    }

    #[test]
    fn grades_and_buzzwords() {
        let html = "<html><head><title>X</title></head><body><h1>Unleash the ultimate next-gen platform</h1><p>Our revolutionary, cutting-edge solution seamlessly empowers teams!!! It is world-class.</p><a href=/x>Learn more</a><script>var seamless=1</script></body></html>";
        let mut out = Vec::new();
        let s = audit(&[Source { path: "a.html", text: html }], &mut out);
        let rules: Vec<&str> = out.iter().map(|o| o.rule).collect();
        for want in ["buzzwords", "vague-cta", "exclamations", "page-title", "meta-description"] { assert!(rules.contains(&want), "{want} {rules:?}"); }
        assert_eq!(s["pages"][0]["h1"], "Unleash the ultimate next-gen platform");
        let plain = "The cat sat on the mat. It was a warm day. We had tea in the yard. The dog ran to the gate and back. Then it slept by the door. We read a book. The sun went down. It got cold. We went in.";
        assert!(fk_grade(plain).unwrap().0 < 4.0);
    }
}
