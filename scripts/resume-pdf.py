#!/usr/bin/env python3
"""Rebuild static/resume/Hiran-Venugopalan-Resume.pdf from the Markdown résumé (work/resume.md).
Run from the site folder: python3 scripts/resume-pdf.py   (needs Hugo and Google Chrome)"""
import html, os, re, subprocess, tempfile, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
tmp = pathlib.Path(tempfile.mkdtemp())
subprocess.run(["hugo", "--minify", "-d", str(tmp / "site")], cwd=root, check=True, capture_output=True)
md = (tmp / "site/work/resume.md").read_text()
def inline(t):
    t = html.escape(t)
    return re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', t)
out, items, sect = [], [], ""
def flush():
    global items
    if items: out.append("<p class=skills>" + ", ".join(items) + "</p>"); items = []
lines = md.splitlines()
i = 0
while i < len(lines):
    line = lines[i].rstrip(); i += 1
    if line.startswith("- "): items.append(inline(line[2:])); continue
    flush()
    if line.startswith("### "):
        dates = ""
        j = i
        while j < len(lines) and not lines[j].strip(): j += 1
        if j < len(lines) and re.search(r"(19|20)\d\d", lines[j]) and len(lines[j]) < 40: dates = lines[j].strip(); i = j + 1
        role, _, org = line[4:].rpartition(", ")
        if sect == "Experience" and org: out.append(f"<div class=role><span><b>{inline(role)}</b>, {inline(org)}</span><span class=dates>{html.escape(dates)}</span></div>")
        else: out.append(f"<div class=role><span><b>{inline(line[4:])}</b></span><span class=dates>{html.escape(dates)}</span></div>")
    elif line.startswith("## "): sect = line[3:]; out.append(f"<h2>{inline(sect)}</h2>")
    elif line.startswith("# "): out.append(f"<h1>{inline(line[2:])}</h1>")
    elif line == "---": out.append("<hr>")
    elif line: out.append(f"<p>{inline(line)}</p>")
flush()
css = """@page{size:A4;margin:12mm 16mm}body{font:9.5pt/1.4 Helvetica,Arial,sans-serif;color:#1a1a1a;margin:0}
h1{font-size:24pt;margin:0 0 2pt;letter-spacing:-.01em}h1+p{margin:0 0 8pt;color:#444}
h2{font-size:10pt;text-transform:uppercase;letter-spacing:.08em;margin:12pt 0 5pt;padding-bottom:2pt;border-bottom:1.5px solid #1a1a1a}
.role{display:flex;justify-content:space-between;gap:12pt;margin:8pt 0 2pt;font-size:10.5pt;break-after:avoid}.dates{color:#555;white-space:nowrap;font-size:9.5pt}
p{margin:0 0 5pt}.skills{margin:0}a{color:#1a4fd6;text-decoration:none}hr{border:0;border-top:1px solid #ccc;margin:14pt 0 6pt}"""
page = tmp / "resume.html"
page.write_text(f"<!doctype html><html lang=en><meta charset=utf-8><meta name=author content='Hiran Venugopalan'><title>Hiran Venugopalan, Resume</title><style>{css}</style>" + "\n".join(out))
pdf = root / "static/resume/Hiran-Venugopalan-Resume.pdf"
chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
subprocess.run([chrome, "--headless", "--disable-gpu", "--no-pdf-header-footer", f"--print-to-pdf={pdf}", page.as_uri()], check=True, capture_output=True)
print("wrote", pdf)
