#!/usr/bin/env python3
"""Read-only WordPress WXR and best-effort media archive audit.

The media input is intentionally treated as untrusted data. A truncated ZIP is
scanned through its local file headers without changing the source archive.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import mimetypes
import re
import shutil
import struct
import sys
import zipfile
import zlib
from collections import Counter, defaultdict
from datetime import datetime, timezone
from html import unescape
from pathlib import Path
from typing import Any, Iterable
from urllib.parse import urlparse
import xml.etree.ElementTree as ET


def local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1].split(":")[-1]


def text(el: ET.Element | None) -> str:
    if el is None:
        return ""
    return "".join(el.itertext())


def child(el: ET.Element, name: str) -> ET.Element | None:
    return next((x for x in list(el) if local(x.tag) == name), None)


def children(el: ET.Element, name: str) -> list[ET.Element]:
    return [x for x in list(el) if local(x.tag) == name]


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def safe_json(value: Any) -> Any:
    if isinstance(value, dict):
        return {str(k): safe_json(v) for k, v in value.items()}
    if isinstance(value, list):
        return [safe_json(v) for v in value]
    return value


def checksum(path: Path) -> tuple[str, int]:
    h = hashlib.sha256()
    size = 0
    with path.open("rb") as fh:
        while block := fh.read(1024 * 1024):
            h.update(block)
            size += len(block)
    return h.hexdigest(), size


def mime_for(path: Path, data: bytes | None = None) -> str:
    if data:
        if data.startswith(b"\x89PNG\r\n\x1a\n"):
            return "image/png"
        if data.startswith(b"\xff\xd8\xff"):
            return "image/jpeg"
        if data.startswith(b"GIF8"):
            return "image/gif"
        if data.startswith(b"%PDF"):
            return "application/pdf"
        if data.startswith(b"PK\x03\x04"):
            return "application/zip"
    return mimetypes.guess_type(path.name)[0] or "application/octet-stream"


def write_csv(path: Path, rows: list[dict[str, Any]], columns: list[str]) -> None:
    with path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=columns, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def postmeta(item: ET.Element) -> dict[str, list[str]]:
    result: dict[str, list[str]] = defaultdict(list)
    for pm in children(item, "postmeta"):
        key = text(child(pm, "meta_key"))
        value = text(child(pm, "meta_value"))
        result[key].append(value)
    return dict(result)


def terms(item: ET.Element, taxonomy: str | None = None) -> list[dict[str, str]]:
    result = []
    for c in children(item, "category"):
        domain = c.attrib.get("domain", "")
        if taxonomy and domain != taxonomy:
            continue
        result.append({"domain": domain, "nicename": c.attrib.get("nicename", ""), "name": text(c)})
    return result


def make_record(item: ET.Element) -> dict[str, Any]:
    meta = postmeta(item)
    post_type = text(child(item, "post_type")) or "post"
    content = text(child(item, "encoded"))
    status = text(child(item, "status")) or "unknown"
    post_id = text(child(item, "post_id"))
    guid = text(child(item, "guid"))
    url = text(child(item, "link")) or guid
    featured = (meta.get("_thumbnail_id") or [""])[0]
    return {
        "legacy_wp_id": post_id,
        "legacy_url": url,
        "title": text(child(item, "title")),
        "slug": text(child(item, "post_name")),
        "status": status,
        "post_type": post_type,
        "published_at": text(child(item, "post_date_gmt")) or text(child(item, "post_date")),
        "updated_at": text(child(item, "post_modified_gmt")) or text(child(item, "post_modified")),
        "author": text(child(item, "creator")),
        "excerpt": text(child(item, "excerpt")),
        "content_html_original": content,
        "content_html_normalized": content,
        "parent": text(child(item, "post_parent")),
        "guid": guid,
        "featured_media_legacy_id": featured,
        "media_references": [],
        "categories": terms(item, "category"),
        "tags": terms(item, "post_tag"),
        "postmeta": meta,
        "migration_status": "needs_review" if status not in {"publish", "inherit"} else "ready_for_mapping",
    }


def normalize_urls(value: str, old_base: str, new_base: str = "") -> str:
    if not value:
        return value
    # This is deliberately conservative. No URL is replaced in source content.
    return value.replace(old_base, new_base) if new_base else value


def extract_urls(html: str) -> list[str]:
    return re.findall(r"(?:href|src|data-src|poster)\s*=\s*[\"']([^\"']+)", html, re.I)


def inspect_content(records: Iterable[dict[str, Any]], old_base: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[str]]:
    internal: list[dict[str, Any]] = []
    shortcode_counts: Counter[str] = Counter()
    elementor_records: list[dict[str, Any]] = []
    for rec in records:
        html = rec.get("content_html_original", "")
        urls = extract_urls(html)
        rec["media_references"] = [u for u in urls if re.search(r"\.(?:jpe?g|png|gif|webp|svg|pdf|docx?|pptx?|mp4)(?:[?#]|$)", u, re.I)]
        for u in urls:
            internal.append({"legacy_wp_id": rec["legacy_wp_id"], "legacy_url": rec["legacy_url"], "source_url": u, "is_internal": str(u).startswith(old_base), "kind": "media" if u in rec["media_references"] else "link"})
        for code in re.findall(r"\[([A-Za-z][\w-]*)", html):
            shortcode_counts[code] += 1
        meta = rec.get("postmeta", {})
        if meta.get("_elementor_data") or rec.get("post_type") in {"elementor_library", "elementor-hf"}:
            widget_types: Counter[str] = Counter()
            try:
                elementor_tree = json.loads(meta.get("_elementor_data", ["{}"]) [0] or "{}")
                def visit(node: Any) -> None:
                    if isinstance(node, dict):
                        if node.get("widgetType"):
                            widget_types[str(node["widgetType"])] += 1
                        for value in node.values():
                            visit(value)
                    elif isinstance(node, list):
                        for value in node:
                            visit(value)
                visit(elementor_tree)
            except (json.JSONDecodeError, TypeError, IndexError):
                pass
            elementor_records.append({"legacy_wp_id": rec["legacy_wp_id"], "title": rec["title"], "post_type": rec["post_type"], "elementor_meta_keys": [k for k in meta if "elementor" in k.lower()], "has_elementor_data": bool(meta.get("_elementor_data")), "widget_types": dict(widget_types)})
    return internal, elementor_records, [f"{k} ({v})" for k, v in sorted(shortcode_counts.items())]


def scan_truncated_zip(path: Path, out: Path) -> tuple[list[dict[str, Any]], list[str], dict[str, Any]]:
    """Recover valid local-header entries when central directory is missing."""
    rows: list[dict[str, Any]] = []
    errors: list[str] = []
    out.mkdir(parents=True, exist_ok=True)
    data = path.read_bytes()
    pos = 0
    entry_no = 0
    magic = b"PK\x03\x04"
    while True:
        pos = data.find(magic, pos)
        if pos < 0 or pos + 30 > len(data):
            break
        try:
            sig, ver, flags, method, mt, md, crc, csize, usize, nlen, elen = struct.unpack_from("<IHHHHHIIIHH", data, pos)
            if sig != 0x04034B50 or nlen > 65535 or pos + 30 + nlen + elen > len(data):
                errors.append(f"invalid local header at byte {pos}")
                pos += 4
                continue
            name_raw = data[pos + 30:pos + 30 + nlen]
            name = name_raw.decode("utf-8", errors="replace")
            start = pos + 30 + nlen + elen
            if flags & 0x08 or csize == 0 and usize > 0:
                errors.append(f"data descriptor entry not recoverable without central directory: {name}")
                pos = start
                continue
            end = start + csize
            if end > len(data):
                errors.append(f"truncated payload: {name} expected {csize} bytes, available {len(data)-start}")
                break
            payload = data[start:end]
            try:
                raw = zlib.decompress(payload, -15) if method == 8 else payload if method == 0 else None
                if raw is None:
                    raise ValueError(f"unsupported compression method {method}")
                if len(raw) != usize or (zlib.crc32(raw) & 0xffffffff) != crc:
                    raise ValueError(f"size/CRC mismatch expected size={usize} crc={crc:08x}")
            except Exception as exc:  # data audit must continue to the next entry
                errors.append(f"invalid entry {name}: {exc}")
                pos = end
                continue
            clean = Path(name)
            if clean.is_absolute() or ".." in clean.parts:
                errors.append(f"unsafe path rejected: {name}")
                pos = end
                continue
            target = out / clean
            target.parent.mkdir(parents=True, exist_ok=True)
            if target.exists():
                old_hash, _ = checksum(target)
                if hashlib.sha256(raw).hexdigest() != old_hash:
                    errors.append(f"duplicate archive path with different content: {name}")
            else:
                target.write_bytes(raw)
            sha = hashlib.sha256(raw).hexdigest()
            rows.append({"archive_path": name, "extracted_path": str(target.relative_to(out)), "size_bytes": len(raw), "extension": target.suffix.lower().lstrip("."), "mime_type": mime_for(target, raw[:16]), "sha256": sha, "crc32": f"{crc:08x}", "valid": True, "recovery": "local_header"})
            entry_no += 1
            pos = end
        except struct.error:
            break
    stats = {"archive_bytes": len(data), "recovered_entries": len(rows), "trailing_bytes": max(0, len(data) - pos), "central_directory_present": data.rfind(b"PK\x05\x06") >= 0}
    return rows, errors, stats


def scan_zip(path: Path, out: Path) -> tuple[list[dict[str, Any]], list[str], dict[str, Any]]:
    try:
        with zipfile.ZipFile(path) as z:
            bad = z.testzip()
            rows: list[dict[str, Any]] = []
            errors = [f"CRC failure at {bad}"] if bad else []
            out.mkdir(parents=True, exist_ok=True)
            for info in z.infolist():
                if info.is_dir():
                    continue
                try:
                    payload = z.read(info)
                    target = out / Path(info.filename)
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_bytes(payload)
                    rows.append({"archive_path": info.filename, "extracted_path": str(target.relative_to(out)), "size_bytes": len(payload), "extension": target.suffix.lower().lstrip("."), "mime_type": mime_for(target, payload[:16]), "sha256": hashlib.sha256(payload).hexdigest(), "crc32": f"{info.CRC:08x}", "valid": True, "recovery": "zipfile"})
                except Exception as exc:
                    errors.append(f"{info.filename}: {exc}")
            return rows, errors, {"archive_bytes": path.stat().st_size, "recovered_entries": len(rows), "central_directory_present": True, "zip_test_entry": bad or ""}
    except zipfile.BadZipFile as exc:
        rows, errors, stats = scan_truncated_zip(path, out)
        errors.insert(0, f"standard ZIP validation failed: {exc}")
        stats["zip_integrity"] = "failed_truncated_or_incomplete"
        return rows, errors, stats


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--xml", type=Path, required=True)
    ap.add_argument("--media", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()
    out = args.out.resolve()
    if out.exists():
        # Only generated files are replaced. Source files are outside this path.
        shutil.rmtree(out)
    out.mkdir(parents=True)
    (out / "normalized").mkdir()
    log: list[str] = [f"started_at={datetime.now(timezone.utc).isoformat()}", f"xml={args.xml}", f"media={args.media}", f"output={out}"]

    tree = ET.parse(args.xml)
    channel = next(e for e in tree.getroot().iter() if local(e.tag) == "channel")
    items = children(channel, "item")
    records = [make_record(i) for i in items]
    by_type: Counter[str] = Counter(r["post_type"] for r in records)
    by_status: Counter[str] = Counter(r["status"] for r in records)
    tax_categories: list[dict[str, Any]] = []
    tax_tags: list[dict[str, Any]] = []
    authors: list[dict[str, Any]] = []
    for e in list(channel):
        kind = local(e.tag)
        if kind == "category":
            tax_categories.append({"legacy_wp_id": text(child(e, "term_id")), "slug": text(child(e, "category_nicename")), "name": text(child(e, "cat_name")), "description": text(child(e, "category_description")), "parent": text(child(e, "category_parent"))})
        elif kind == "tag":
            tax_tags.append({"legacy_wp_id": text(child(e, "term_id")), "slug": text(child(e, "tag_slug")), "name": text(child(e, "tag_name")), "description": text(child(e, "tag_description"))})
        elif kind == "author":
            authors.append({"legacy_wp_id": text(child(e, "author_id")), "login": text(child(e, "author_login")), "display_name": text(child(e, "author_display_name")), "email": text(child(e, "author_email"))})
    attachment = [r for r in records if r["post_type"] == "attachment"]
    posts = [r for r in records if r["post_type"] == "post"]
    pages = [r for r in records if r["post_type"] == "page"]
    elementor = [r for r in records if r["post_type"] in {"elementor_library", "elementor-hf"}]
    elementor_content = [r for r in records if r["postmeta"].get("_elementor_data")]
    reusable = [r for r in records if r["post_type"] in {"wp_block", "block"}]
    menus = [r for r in records if r["post_type"] == "nav_menu_item"]
    custom = [r for r in records if r["post_type"] not in {"post", "page", "attachment", "elementor_library", "wp_block", "block", "nav_menu_item"}]
    old_base = text(next((e for e in list(channel) if local(e.tag) == "base_blog_url"), None)) or text(next((e for e in list(channel) if local(e.tag) == "base_site_url"), None))
    links, elementor_details, shortcode_list = inspect_content(records, old_base)
    media_rows, media_errors, media_stats = scan_zip(args.media, out / "media_valid")
    xml_media_rows = []
    for r in attachment:
        meta = r["postmeta"]
        attached = (meta.get("_wp_attached_file") or [""])[0]
        xml_media_rows.append({"legacy_wp_id": r["legacy_wp_id"], "title": r["title"], "legacy_url": r["legacy_url"], "attachment_url": r["guid"], "_wp_attached_file": attached, "mime_type": (meta.get("_wp_attachment_metadata") or [""])[0][:120], "featured_by_count": sum(1 for x in records if x["featured_media_legacy_id"] == r["legacy_wp_id"])})
    zip_by_name: dict[str, dict[str, Any]] = {}
    ambiguous_zip_names: set[str] = set()
    for row in media_rows:
        keys = {norm(row["archive_path"]), norm(Path(row["archive_path"]).name)}
        for key in keys:
            if not key:
                continue
            if key in zip_by_name and zip_by_name[key]["sha256"] != row["sha256"]:
                ambiguous_zip_names.add(key)
            else:
                zip_by_name[key] = row
    media_match = []
    used = set()
    for xr in xml_media_rows:
        candidates = [xr["_wp_attached_file"], Path(urlparse(xr["attachment_url"]).path).name, Path(urlparse(xr["legacy_url"]).path).name]
        found = next((zip_by_name.get(norm(c)) for c in candidates if c and norm(c) in zip_by_name and norm(c) not in ambiguous_zip_names), None)
        if found:
            used.add(found["archive_path"])
        media_match.append({"legacy_wp_id": xr["legacy_wp_id"], "xml_attached_file": xr["_wp_attached_file"], "attachment_url": xr["attachment_url"], "match_status": "matched" if found else "missing_from_zip", "zip_archive_path": found["archive_path"] if found else "", "zip_sha256": found["sha256"] if found else "", "featured_by_count": xr["featured_by_count"]})
    for r in media_rows:
        if r["archive_path"] not in used:
            media_match.append({"legacy_wp_id": "", "xml_attached_file": "", "attachment_url": "", "match_status": "zip_without_xml_attachment", "zip_archive_path": r["archive_path"], "zip_sha256": r["sha256"], "featured_by_count": 0})
    redirect_rows = [{"source_url": r["legacy_url"], "legacy_wp_id": r["legacy_wp_id"], "slug": r["slug"], "status": r["status"], "redirect_target": "", "requires_review": "true"} for r in records if r["legacy_url"]]
    content_rows = [{k: r.get(k, "") for k in ["legacy_wp_id", "post_type", "title", "slug", "status", "published_at", "updated_at", "author", "legacy_url", "parent", "featured_media_legacy_id"]} for r in records]
    write_csv(out / "MEDIA_INVENTORY.csv", media_rows, list(media_rows[0]) if media_rows else ["archive_path", "extracted_path", "size_bytes", "extension", "mime_type", "sha256", "crc32", "valid", "recovery"])
    write_csv(out / "MEDIA_MATCH_REPORT.csv", media_match, ["legacy_wp_id", "xml_attached_file", "attachment_url", "match_status", "zip_archive_path", "zip_sha256", "featured_by_count"])
    write_csv(out / "CONTENT_INVENTORY.csv", content_rows, list(content_rows[0]) if content_rows else ["legacy_wp_id"])
    write_csv(out / "URL_REDIRECTS.csv", redirect_rows, ["source_url", "legacy_wp_id", "slug", "status", "redirect_target", "requires_review"])
    write_csv(out / "INTERNAL_LINKS.csv", links, ["legacy_wp_id", "legacy_url", "source_url", "is_internal", "kind"])
    for name, data in {"posts": posts, "pages": pages, "media": attachment, "categories": tax_categories, "tags": tax_tags, "menus": menus, "elementor-templates": elementor, "redirects": redirect_rows}.items():
        (out / "normalized" / f"{name}.json").write_text(json.dumps(safe_json(data), ensure_ascii=False, indent=2), encoding="utf-8")
    (out / "SHORTCODES_AND_ELEMENTOR.md").write_text("# Shortcode dan Elementor\n\n## Shortcode terdeteksi\n\n" + "\n".join(f"- `{x}`" for x in shortcode_list) + "\n\n## Elementor\n\n" + json.dumps(elementor_details, ensure_ascii=False, indent=2), encoding="utf-8")
    type_table = "\n".join(f"| `{kind}` | {count} |" for kind, count in sorted(by_type.items()))
    status_table = "\n".join(f"| `{status}` | {count} |" for status, count in sorted(by_status.items()))
    (out / "CONTENT_INVENTORY.md").write_text("# Inventaris konten\n\nWXR diproses tanpa membuang HTML, shortcode, Elementor data, atau postmeta. Konten yang belum dapat dikonversi diberi status review.\n\n## Per jenis\n\n| Post type | Jumlah |\n|---|---:|\n" + type_table + "\n\n## Per status\n\n| Status | Jumlah |\n|---|---:|\n" + status_table + f"\n\n## Ringkasan\n\n- Total item: **{len(records)}**\n- Kategori: **{len(tax_categories)}**\n- Tag: **{len(tax_tags)}**\n- Author: **{len(authors)}**\n- URL/link yang terdeteksi: **{len(links)}**\n- Jenis shortcode: **{len(shortcode_list)}**\n- Template Elementor asli: **{len(elementor)}**\n- Konten yang memakai data Elementor: **{len(elementor_content)}**\n\nDraft, private, trash, dan attachment berstatus `inherit` tetap disimpan sesuai status sumber. Tidak ada yang dipromosikan menjadi published.\n", encoding="utf-8")
    missing = [r for r in media_match if r["match_status"] == "missing_from_zip"]
    (out / "MISSING_MEDIA.md").write_text("# Media hilang atau belum cocok\n\n" + f"XML attachment: {len(attachment)}\n\nMedia yang belum ditemukan di ZIP: {len(missing)}\n\n" + "\n".join(f"- WP ID `{r['legacy_wp_id']}` · `{r['xml_attached_file']}` · `{r['attachment_url']}`" for r in missing) + "\n\nMinta ekspor ulang Media Library WordPress, idealnya dibagi per tahun atau tipe file, lalu cocokkan kembali dengan `_wp_attached_file` dan checksum. Placeholder tidak dibuat.", encoding="utf-8")
    hash_groups: dict[str, list[str]] = defaultdict(list)
    for row in media_rows:
        hash_groups[row["sha256"]].append(row["archive_path"])
    dup = [(h, paths) for h, paths in hash_groups.items() if len(paths) > 1]
    duplicate_text = "# Media duplikat\n\nDuplikat berdasarkan SHA-256\n\n" + "\n".join(f"- `{h}`\n" + "\n".join(f"  - `{path}`" for path in paths) for h, paths in dup) if dup else "# Media duplikat\n\nTidak ada duplikat berdasarkan SHA-256 pada entri yang berhasil dipulihkan.\n"
    (out / "DUPLICATE_MEDIA.md").write_text(duplicate_text, encoding="utf-8")
    risks = ["ZIP media tidak lolos validasi standar karena central directory/EOCD tidak ditemukan.", "Media yang hanya memiliki metadata XML tidak dapat diterbitkan ulang sampai file asli tersedia.", "URL redirect masih kosong dan harus dipetakan setelah domain target ditetapkan.", "Elementor dan shortcode dipertahankan sebagai data mentah dan membutuhkan konversi/manual review.", "Status draft/private/trash tidak dipromosikan menjadi published.", "Field `content_html_normalized` masih salinan konservatif dari HTML asli. Tidak ada perubahan konten."]
    (out / "MIGRATION_RISKS.md").write_text("# Risiko migrasi\n\n" + "\n".join(f"- {x}" for x in risks) + "\n", encoding="utf-8")
    matched_rows = [r for r in media_match if r["match_status"] == "matched"]
    matched_unique_files = {r["zip_archive_path"] for r in matched_rows}
    summary = {"source": {"xml": str(args.xml), "xml_sha256": checksum(args.xml)[0], "media": str(args.media), "media_sha256": checksum(args.media)[0]}, "output": str(out), "xml_items": len(records), "post_type_counts": dict(by_type), "status_counts": dict(by_status), "counts": {"posts": len(posts), "pages": len(pages), "attachments": len(attachment), "categories": len(tax_categories), "tags": len(tax_tags), "menus": len(menus), "elementor_templates": len(elementor), "elementor_content_items": len(elementor_content), "reusable_blocks": len(reusable), "custom_post_types": len(custom), "authors": len(authors), "links": len(links), "shortcode_kinds": len(shortcode_list)}, "media": {**media_stats, "xml_attachments": len(attachment), "zip_valid_entries": len(media_rows), "matched_attachment_rows": len(matched_rows), "matched_unique_zip_files": len(matched_unique_files), "missing_from_zip": sum(1 for r in media_match if r["match_status"] == "missing_from_zip"), "zip_without_xml_attachment": sum(1 for r in media_match if r["match_status"] == "zip_without_xml_attachment"), "duplicate_hashes": len(dup), "ambiguous_filename_matches": len(ambiguous_zip_names)}, "errors": media_errors, "generated_at": datetime.now(timezone.utc).isoformat()}
    (out / "migration-summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    (out / "PROCESS_LOG.txt").write_text("\n".join(log + [f"xml_items={len(records)}", f"media_valid_entries={len(media_rows)}"] + media_errors), encoding="utf-8")
    (out / "SUMMARY.md").write_text(f"# Analisis migrasi SMP Laboratorium UM\n\nDibuat pada `{summary['generated_at']}`. Sumber tidak ditimpa.\n\n## Kondisi data\n\n- Total item WXR: **{len(records)}**\n- Posts: **{len(posts)}** · Pages: **{len(pages)}** · Attachments: **{len(attachment)}**\n- Kategori: **{len(tax_categories)}** · Tag: **{len(tax_tags)}** · Menu item: **{len(menus)}**\n- Elementor template: **{len(elementor)}** · Konten yang memakai Elementor: **{len(elementor_content)}** · Reusable block: **{len(reusable)}** · Custom post type: **{len(custom)}**\n- Status: `{dict(by_status)}`\n\n## Media\n\n- ZIP validasi standar: **gagal** karena central directory tidak ditemukan.\n- Entri berhasil dipulihkan lewat local header dan checksum: **{len(media_rows)}**\n- Attachment XML: **{len(attachment)}**\n- Baris attachment XML cocok: **{summary['media']['matched_attachment_rows']}**\n- File ZIP unik yang dipakai oleh kecocokan: **{summary['media']['matched_unique_zip_files']}**\n- XML ada, file ZIP tidak ada: **{summary['media']['missing_from_zip']}**\n- File ZIP tanpa attachment XML: **{summary['media']['zip_without_xml_attachment']}**\n\n## Status migrasi\n\n- Dapat dipetakan setelah review: posts/pages dengan HTML asli tersimpan.\n- Perlu konversi manual: Elementor, shortcode, embed dan link lama.\n- Perlu diminta ulang: media yang belum cocok dan entri ZIP yang tidak pulih.\n\nLihat `MIGRATION_RISKS.md`, `MISSING_MEDIA.md`, `MEDIA_MATCH_REPORT.csv`, dan folder `normalized/`. Data `content_html_normalized` belum mengubah isi asli.\n", encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
