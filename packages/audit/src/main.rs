//! Native entry point: reads the audit input JSON from a file argument or stdin and prints the report.
//! Flag handling (CSS globs, capture folders, brand kits) lives in the Node wrapper so the native and
//! WebAssembly builds share one input format. Exit code: 0 PASS/ATTENTION, 2 FAIL, 3 invalid input.
use std::io::Read;

fn main() {
    let arg = std::env::args().nth(1);
    if matches!(arg.as_deref(), Some("--help") | Some("-h")) {
        println!("unparalleled-audit {}\nUsage: unparalleled-audit [input.json]   (or JSON on stdin)\nPrefer: npx unparalleled audit --css 'src/**/*.css' --capture evidence/captures/round-1", unparalleled_audit::VERSION);
        return;
    }
    let mut text = String::new();
    match arg {
        Some(path) => text = std::fs::read_to_string(&path).unwrap_or_else(|e| { eprintln!("cannot read {path}: {e}"); std::process::exit(3) }),
        None => { std::io::stdin().read_to_string(&mut text).ok(); }
    }
    let report = unparalleled_audit::audit_json(&text);
    println!("{report}");
    let v: serde_json::Value = serde_json::from_str(&report).unwrap_or_default();
    std::process::exit(if v.get("error").is_some() { 3 } else if v["verdict"] == "FAIL" { 2 } else { 0 });
}
