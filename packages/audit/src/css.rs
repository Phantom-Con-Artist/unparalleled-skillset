//! A small, deterministic CSS reader: rules, declarations, at-rule context and custom-property resolution.
//! It is not a full CSS parser; it reads authored stylesheets well enough to measure design systems.

use std::collections::BTreeMap;

#[derive(Clone, Debug)]
pub struct Decl {
    pub prop: String,
    pub value: String,
    pub line: usize,
}

#[derive(Clone, Debug)]
pub struct Rule {
    pub file: String,
    pub selector: String,
    /// Enclosing at-rules, outermost first, e.g. ["@media (prefers-reduced-motion: reduce)"].
    pub context: Vec<String>,
    pub decls: Vec<Decl>,
}

impl Rule {
    pub fn get(&self, prop: &str) -> Option<&Decl> {
        self.decls.iter().rev().find(|d| d.prop == prop)
    }
    pub fn in_keyframes(&self) -> bool {
        self.context.iter().any(|c| c.contains("keyframes"))
    }
}

pub struct Sheet {
    pub rules: Vec<Rule>,
    pub vars: BTreeMap<String, String>,
    pub at_rules: Vec<String>,
}

fn strip_comments(src: &str) -> String {
    // Comments are replaced by spaces of equal byte length; newlines are kept so line numbers stay true.
    let bytes = src.as_bytes();
    let mut out = String::with_capacity(src.len());
    let mut i = 0;
    let mut quote: Option<u8> = None;
    while i < bytes.len() {
        let c = bytes[i];
        if let Some(q) = quote {
            if c == b'\\' && i + 1 < bytes.len() {
                out.push_str(&src[i..i + 2]);
                i += 2;
                continue;
            }
            if c == q { quote = None; }
            out.push(c as char);
            i += 1;
            continue;
        }
        if c == b'"' || c == b'\'' {
            quote = Some(c);
            out.push(c as char);
            i += 1;
            continue;
        }
        if c == b'/' && i + 1 < bytes.len() && bytes[i + 1] == b'*' {
            let end = src[i + 2..].find("*/").map(|e| i + 2 + e + 2).unwrap_or(bytes.len());
            for ch in src[i..end].chars() { out.push(if ch == '\n' { '\n' } else { ' ' }); }
            i = end;
            continue;
        }
        // Push the full UTF-8 character.
        let ch = src[i..].chars().next().unwrap();
        out.push(ch);
        i += ch.len_utf8();
    }
    out
}

fn line_at(src: &str, offset: usize) -> usize {
    src[..offset.min(src.len())].bytes().filter(|b| *b == b'\n').count() + 1
}

fn parse_decls(src: &str, body: &str, body_start: usize) -> Vec<Decl> {
    let mut decls = Vec::new();
    let mut start = 0;
    let mut depth = 0i32;
    let bytes = body.as_bytes();
    for i in 0..=bytes.len() {
        let end = i == bytes.len();
        let c = if end { b';' } else { bytes[i] };
        match c {
            b'(' => depth += 1,
            b')' => depth -= 1,
            b';' if depth <= 0 => {
                let chunk = &body[start..i];
                if let Some((p, v)) = chunk.split_once(':') {
                    let prop = p.trim().to_string();
                    let lead = chunk.len() - chunk.trim_start().len();
                    let value = v.trim().trim_end_matches("!important").trim().to_string();
                    if !prop.is_empty() && !value.is_empty() && !prop.contains(char::is_whitespace) {
                        let prop = if prop.starts_with("--") { prop } else { prop.to_ascii_lowercase() };
                        decls.push(Decl { prop, value, line: line_at(src, body_start + start + lead) });
                    }
                }
                start = i + 1;
            }
            _ => {}
        }
    }
    decls
}

fn walk(src: &str, from: usize, to: usize, file: &str, context: &mut Vec<String>, out: &mut Vec<Rule>, at_rules: &mut Vec<String>) {
    let bytes = src.as_bytes();
    let mut i = from;
    let mut prelude_start = from;
    while i < to {
        match bytes[i] {
            b'{' => {
                // Find the matching brace.
                let mut depth = 1;
                let mut j = i + 1;
                let mut quote: Option<u8> = None;
                while j < to && depth > 0 {
                    let c = bytes[j];
                    if let Some(q) = quote { if c == q { quote = None; } }
                    else if c == b'"' || c == b'\'' { quote = Some(c); }
                    else if c == b'{' { depth += 1; }
                    else if c == b'}' { depth -= 1; }
                    j += 1;
                }
                let prelude = src[prelude_start..i].trim().to_string();
                let body_start = i + 1;
                let body_end = j.saturating_sub(1).max(body_start);
                let body = &src[body_start..body_end];
                let is_group = prelude.starts_with('@') && !prelude.starts_with("@font-face") && !prelude.starts_with("@page") && !prelude.starts_with("@property");
                if is_group || (body.contains('{') && !prelude.starts_with('@')) {
                    // Group at-rules and CSS nesting both contain child rules.
                    if prelude.starts_with('@') { at_rules.push(prelude.clone()); }
                    context.push(prelude.clone());
                    // Declarations directly inside a nested rule (before children) are captured too.
                    if !prelude.starts_with('@') {
                        let direct: String = { let mut d = 0; body.chars().map(|c| { if c == '{' { d += 1 } let r = if d == 0 { c } else { ' ' }; if c == '}' { d -= 1 } r }).collect() };
                        let decls = parse_decls(src, &direct, body_start);
                        if !decls.is_empty() { out.push(Rule { file: file.to_string(), selector: prelude.clone(), context: context[..context.len() - 1].to_vec(), decls }); }
                    }
                    walk(src, body_start, body_end, file, context, out, at_rules);
                    context.pop();
                } else {
                    if prelude.starts_with('@') { at_rules.push(prelude.clone()); }
                    out.push(Rule { file: file.to_string(), selector: prelude, context: context.clone(), decls: parse_decls(src, body, body_start) });
                }
                i = j;
                prelude_start = j;
            }
            b';' => {
                // Statement at-rules such as @import end at a semicolon.
                let stmt = src[prelude_start..i].trim();
                if stmt.starts_with('@') { at_rules.push(stmt.to_string()); }
                i += 1;
                prelude_start = i;
            }
            _ => i += 1,
        }
    }
}

pub fn parse(files: &[(String, String)]) -> Sheet {
    let mut rules = Vec::new();
    let mut at_rules = Vec::new();
    for (name, text) in files {
        let clean = strip_comments(text);
        let mut ctx = Vec::new();
        walk(&clean, 0, clean.len(), name, &mut ctx, &mut rules, &mut at_rules);
    }
    // Custom properties: root-level definitions win over component-scoped ones; later definitions win among equals.
    let mut vars = BTreeMap::new();
    let mut scoped = BTreeMap::new();
    for rule in &rules {
        let root = rule.context.iter().all(|c| !c.contains("prefers-color-scheme: dark")) && (rule.selector.contains(":root") || rule.selector == "html" || rule.selector == "body");
        for d in rule.decls.iter().filter(|d| d.prop.starts_with("--")) {
            if root { vars.insert(d.prop.clone(), d.value.clone()); } else { scoped.entry(d.prop.clone()).or_insert_with(|| d.value.clone()); }
        }
    }
    for (k, v) in scoped { vars.entry(k).or_insert(v); }
    Sheet { rules, vars, at_rules }
}

impl Sheet {
    /// Resolve var() references (with fallbacks) up to a fixed depth. Unresolvable references stay as written.
    pub fn resolve(&self, value: &str) -> String {
        let mut v = value.to_string();
        for _ in 0..8 {
            let Some(start) = v.find("var(") else { break };
            let mut depth = 0;
            let mut end = None;
            for (i, c) in v[start..].char_indices() {
                if c == '(' { depth += 1 } else if c == ')' { depth -= 1; if depth == 0 { end = Some(start + i); break; } }
            }
            let Some(end) = end else { break };
            let inner = &v[start + 4..end];
            let (name, fallback) = match inner.split_once(',') { Some((n, f)) => (n.trim(), Some(f.trim())), None => (inner.trim(), None) };
            let replacement = self.vars.get(name).map(|s| s.as_str()).or(fallback).unwrap_or("").to_string();
            if replacement.is_empty() && fallback.is_none() && !self.vars.contains_key(name) { v.replace_range(start..=end, "__unresolved__"); continue; }
            v.replace_range(start..=end, &replacement);
        }
        v
    }
}

/// Length in CSS px for px/rem/em(16) values; None for relative units that need layout.
pub fn length_px(token: &str) -> Option<f64> {
    let t = token.trim();
    if t == "0" { return Some(0.0); }
    for (unit, scale) in [("px", 1.0), ("rem", 16.0), ("em", 16.0), ("pt", 4.0 / 3.0)] {
        if let Some(n) = t.strip_suffix(unit) {
            if unit == "em" && t.ends_with("rem") { continue; }
            return n.trim().parse::<f64>().ok().map(|v| v * scale);
        }
    }
    None
}

/// Resolve a size expression to (min, max) px at the smallest and largest viewport.
/// clamp(a, b, c) yields (a, c); a static length yields (v, v); calc()/vw without bounds yields None.
pub fn size_range(value: &str) -> Option<(f64, f64, bool)> {
    let v = value.trim();
    if let Some(inner) = v.strip_prefix("clamp(").and_then(|s| s.strip_suffix(')')) {
        let mut parts = Vec::new();
        let (mut depth, mut start) = (0, 0);
        for (i, c) in inner.char_indices() {
            match c { '(' => depth += 1, ')' => depth -= 1, ',' if depth == 0 => { parts.push(&inner[start..i]); start = i + 1; } _ => {} }
        }
        parts.push(&inner[start..]);
        if parts.len() == 3 {
            if let (Some(a), Some(c)) = (length_px(parts[0]), length_px(parts[2])) { return Some((a, c, true)); }
        }
        return None;
    }
    length_px(v).map(|x| (x, x, false))
}

/// Split a shorthand value into top-level tokens (respecting parentheses).
pub fn tokens(value: &str) -> Vec<String> {
    let mut out = Vec::new();
    let (mut depth, mut cur) = (0, String::new());
    for c in value.chars() {
        match c {
            '(' => { depth += 1; cur.push(c) }
            ')' => { depth -= 1; cur.push(c) }
            c if c.is_whitespace() && depth == 0 => { if !cur.is_empty() { out.push(std::mem::take(&mut cur)); } }
            ',' if depth == 0 => { if !cur.is_empty() { out.push(std::mem::take(&mut cur)); } out.push(",".into()); }
            _ => cur.push(c),
        }
    }
    if !cur.is_empty() { out.push(cur); }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reads_rules_media_and_vars() {
        let css = ":root{--ink:#111;--s: 8px}\n/* c { x:y } */\n@media (min-width: 40rem){ .a{ color: var(--ink); padding: var(--s) } }\n.b{color:var(--missing, red)}";
        let s = parse(&[("a.css".into(), css.into())]);
        assert_eq!(s.rules.len(), 3);
        assert_eq!(s.resolve("var(--ink)"), "#111");
        assert_eq!(s.resolve(&s.rules[2].get("color").unwrap().value), "red");
        assert_eq!(s.rules[1].context, vec!["@media (min-width: 40rem)"]);
        assert_eq!(s.rules[1].get("padding").unwrap().line, 3);
    }
    #[test]
    fn sizes() {
        assert_eq!(size_range("clamp(2rem, 1rem + 4vw, 4.5rem)"), Some((32.0, 72.0, true)));
        assert_eq!(size_range("1.125rem"), Some((18.0, 18.0, false)));
        assert_eq!(size_range("2vw"), None);
    }
}
