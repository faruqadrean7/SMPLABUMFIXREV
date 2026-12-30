#!/usr/bin/env python3
"""Build a reviewable CMS import package from the read-only WXR audit output."""
from __future__ import annotations

import csv
import json
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse


ROOT = Path(__file__).resolve().parents[1]
AUDIT = ROOT / "migration-analysis"
OUT = AUDIT / "cms-import"


def read_json(name: str) -> Any:
    return json.loads((AUDIT / "normalized" / name).read_text(encoding="utf-8"))


def normalize_slug(value: str) -> str:
    value = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return value or "tanpa-judul"


def clean_title(value: str) -> str:
    return re.sub(r"\s+", " ", value or "").strip()


def category_names(record: dict[str, Any]) -> list[str]:
    return [str(x.get("name", "")).strip() for x in record.get("categories", []) if x.get("name")]


def target_category(record: dict[str, Any]) -> tuple[str, str]:
    values = " ".join(category_names(record)).lower()
    title = (record.get("title") or "").lower()
    if "ppdb" in values or "spmb" in values or "ppdb" in title or "spmb" in title:
        return "Informasi SPMB", "informasi-spmb"
    if "prestasi" in values:
        return "Prestasi", "prestasi"
    if "agenda" in values:
        return "Agenda", "agenda"
    if "galeri" in values or "video" in values:
        return "Galeri dan Dokumentasi", "galeri-dokumentasi"
    if "fasilitas" in values:
        return "Fasilitas", "fasilitas"
    if "ekstra" in values or "eskul" in values or "ekstrakulikuler" in values:
        return "Kesiswaan dan Ekstrakurikuler", "kesiswaan-ekstrakurikuler"
    if "pengumuman" in values or "pemberitahuan" in title:
        return "Pengumuman", "pengumuman"
    return "Berita Sekolah", "berita-sekolah"


def is_technical(record: dict[str, Any]) -> bool:
    title = clean_title(record.get("title", ""))
    slug = record.get("slug", "") or ""
    return not title or bool(re.search(r"^elementor\s*#|^(home-2|call-to-action|shortcodes|list-styles|grid|slider|team|testimonial|toggle-tabs|user|user-2|login|register|members|logout|account|password-reset|newsletter)$", slug, re.I))


def is_evergreen(record: dict[str, Any]) -> bool:
    values = " ".join(category_names(record)).lower()
    title = (record.get("title") or "").lower()
    return any(x in values for x in ("fasilitas", "ekstrakulikuler", "ekstra", "eskul", "prestasi", "galeri")) and not any(x in title for x in ("ppdb", "pemberitahuan", "pengumuman", "seleksi", "lowongan", "undangan"))


def published_year(value: str) -> int:
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).year
    except (ValueError, TypeError):
        return 0


def source_media_map() -> tuple[dict[str, list[dict[str, str]]], dict[str, dict[str, str]]]:
    rows = list(csv.DictReader((AUDIT / "MEDIA_MATCH_REPORT.csv").open(encoding="utf-8")))
    by_path: dict[str, list[dict[str, str]]] = defaultdict(list)
    by_legacy: dict[str, dict[str, str]] = {}
    for row in rows:
        if row["match_status"] == "matched":
            by_path[row["zip_archive_path"]].append(row)
            if row["legacy_wp_id"]:
                by_legacy[row["legacy_wp_id"]] = row
    return by_path, by_legacy


def write(name: str, data: Any) -> None:
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    posts = read_json("posts.json")
    pages = read_json("pages.json")
    media = read_json("media.json")
    menus = read_json("menus.json")
    elementor = read_json("elementor-templates.json")
    match_by_path, match_by_legacy = source_media_map()
    media_inventory = list(csv.DictReader((AUDIT / "MEDIA_INVENTORY.csv").open(encoding="utf-8")))

    category_defs = {
        slug: {"legacy_category_names": [], "name": name, "slug": slug, "migration_status": "ready_for_import"}
        for name, slug in [("Berita Sekolah", "berita-sekolah"), ("Agenda", "agenda"), ("Pengumuman", "pengumuman"), ("Informasi SPMB", "informasi-spmb"), ("Prestasi", "prestasi"), ("Galeri dan Dokumentasi", "galeri-dokumentasi"), ("Fasilitas", "fasilitas"), ("Kesiswaan dan Ekstrakurikuler", "kesiswaan-ekstrakurikuler")]
    }
    imported_posts: list[dict[str, Any]] = []
    post_review: list[dict[str, Any]] = []
    for record in posts:
        title = clean_title(record.get("title", ""))
        name, slug = target_category(record)
        category_defs[slug]["legacy_category_names"] = sorted(set(category_defs[slug]["legacy_category_names"] + category_names(record)))
        technical = is_technical(record)
        source_publish = record.get("status") == "publish" and not technical and bool(title) and bool(record.get("content_html_original"))
        evergreen = is_evergreen(record)
        target_status = "terbit" if source_publish and (published_year(record.get("published_at", "")) >= 2024 or evergreen) else "arsip"
        item = {
            "legacy_wp_id": record.get("legacy_wp_id"),
            "legacy_url": record.get("legacy_url"),
            "title": title,
            "slug": normalize_slug(record.get("slug") or title),
            "content": record.get("content_html_normalized", ""),
            "content_html_original": record.get("content_html_original", ""),
            "status": target_status,
            "visibility": "publik" if record.get("status") == "publish" else "internal",
            "published_at": record.get("published_at"),
            "category_slug": slug,
            "category_name": name,
            "source_categories": category_names(record),
            "featured_media_legacy_id": record.get("featured_media_legacy_id") or None,
            "media_references": record.get("media_references", []),
            "author_legacy": record.get("author"),
            "postmeta": record.get("postmeta", {}),
            "migration_status": "ready_for_import" if source_publish else "needs_manual_review",
            "import_reason": "published_recent_or_evergreen" if target_status == "terbit" else ("technical_or_empty_content" if technical else "historical_content_archived"),
        }
        imported_posts.append(item)
        if item["migration_status"] != "ready_for_import":
            post_review.append(item)

    page_excluded = {"home-2", "call-to-action", "shortcodes", "list-styles", "grid", "slider", "team", "testimonial", "toggle-tabs", "user", "user-2", "login", "register", "members", "logout", "account", "password-reset", "newsletter"}
    imported_pages: list[dict[str, Any]] = []
    page_review: list[dict[str, Any]] = []
    home_seen = False
    for record in pages:
        title = clean_title(record.get("title", ""))
        slug = normalize_slug(record.get("slug") or title)
        excluded = slug in page_excluded or not title or not record.get("content_html_original")
        if slug == "home":
            if home_seen:
                excluded = True
            home_seen = True
        has_elementor = bool(record.get("postmeta", {}).get("_elementor_data"))
        status = "terbit" if record.get("status") == "publish" and not excluded and not has_elementor else "draft"
        item = {
            "legacy_wp_id": record.get("legacy_wp_id"),
            "legacy_url": record.get("legacy_url"),
            "title": title,
            "slug": slug,
            "content": record.get("content_html_normalized", ""),
            "content_html_original": record.get("content_html_original", ""),
            "status": status,
            "published_at": record.get("published_at"),
            "parent": record.get("parent"),
            "postmeta": record.get("postmeta", {}),
            "migration_status": "needs_manual_review" if excluded or has_elementor or record.get("status") != "publish" else "ready_for_import",
            "import_reason": "theme_or_account_template" if excluded else ("elementor_content" if has_elementor else ("source_not_published" if record.get("status") != "publish" else "evergreen_profile_page")),
        }
        imported_pages.append(item)
        if item["migration_status"] != "ready_for_import":
            page_review.append(item)

    agenda_candidates = []
    gallery_candidates = []
    for item in imported_posts:
        source = " ".join(item["source_categories"]).lower()
        title = item["title"].lower()
        if "agenda" in source or "kegiatan" in title or "acara" in title:
            agenda_candidates.append({"legacy_wp_id": item["legacy_wp_id"], "title": item["title"], "source_url": item["legacy_url"], "source_published_at": item["published_at"], "suggested_start_at": None, "suggested_end_at": None, "category": "event", "visibility": "publik", "migration_status": "needs_event_date_review", "note": "Tanggal publikasi tidak dipakai sebagai tanggal acara tanpa persetujuan operator."})
        if "galeri" in source or "video" in source or item["media_references"]:
            gallery_candidates.append({"legacy_wp_id": item["legacy_wp_id"], "title": item["title"], "source_url": item["legacy_url"], "cover_media_legacy_id": item["featured_media_legacy_id"], "media_references": item["media_references"], "suggested_album_title": item["title"], "migration_status": "needs_album_review", "note": "WordPress tidak menyediakan album CMS yang setara. Media perlu dipilih dan diunggah ke album baru."})

    download_candidates = []
    for row in media_inventory:
        if row["extension"].lower() not in {"pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "zip"}:
            continue
        linked = match_by_path.get(row["archive_path"], [])
        download_candidates.append({"legacy_media_legacy_id": linked[0]["legacy_wp_id"] if linked else None, "archive_path": row["archive_path"], "extracted_path": row["extracted_path"], "filename": Path(row["archive_path"]).name, "mime_type": row["mime_type"], "size_bytes": int(row["size_bytes"]), "sha256": row["sha256"], "category": "Dokumen publik", "visibility": "publik", "migration_status": "needs_file_record_mapping", "note": "Buat record files terlebih dahulu sebelum membuat record downloads."})

    menu_items = []
    for record in menus:
        meta = record.get("postmeta", {})
        menu_items.append({"legacy_wp_id": record.get("legacy_wp_id"), "title": clean_title(record.get("title", "")), "slug": record.get("slug"), "url": (meta.get("_menu_item_url") or [record.get("legacy_url")])[0], "object_type": (meta.get("_menu_item_object") or [""])[0], "object_id": (meta.get("_menu_item_object_id") or [""])[0], "parent_legacy_id": (meta.get("_menu_item_menu_item_parent") or [""])[0], "migration_status": "needs_menu_review"})

    media_import = []
    for row in media_inventory:
        linked = match_by_path.get(row["archive_path"], [])
        media_import.append({"legacy_media_legacy_id": linked[0]["legacy_wp_id"] if linked else None, "legacy_attachment_ids": sorted({x["legacy_wp_id"] for x in linked if x["legacy_wp_id"]}), "archive_path": row["archive_path"], "extracted_path": row["extracted_path"], "filename": Path(row["archive_path"]).name, "mime_type": row["mime_type"], "size_bytes": int(row["size_bytes"]), "sha256": row["sha256"], "migration_status": "ready_for_file_upload"})

    bulletin_candidates = [{"legacy_wp_id": x["legacy_wp_id"], "title": x["title"], "source_url": x["legacy_url"], "migration_status": "needs_manual_review", "note": "Tidak ditemukan file atau entitas buletin WordPress yang dapat dipastikan. Newsletter lama ditahan sebagai halaman review."} for x in pages + posts if re.search(r"buletin|bulletin|mading|newsletter|majalah", (x.get("title") or "") + " " + (x.get("slug") or ""), re.I)]

    write("post-categories.json", list(category_defs.values()))
    write("posts.json", imported_posts)
    write("posts-review.json", post_review)
    write("pages.json", imported_pages)
    write("pages-review.json", page_review)
    write("media.json", media_import)
    write("downloads-candidates.json", download_candidates)
    write("agenda-candidates.json", agenda_candidates)
    write("gallery-candidates.json", gallery_candidates)
    write("bulletin-candidates.json", bulletin_candidates)
    write("menu-items.json", menu_items)
    write("elementor-templates.json", elementor)
    manifest = {"source": str(AUDIT), "generated_at": datetime.now(timezone.utc).isoformat(), "target": "SISTLABUM CMS", "counts": {"categories": len(category_defs), "posts_total": len(imported_posts), "posts_ready": sum(x["migration_status"] == "ready_for_import" for x in imported_posts), "posts_review": len(post_review), "pages_total": len(imported_pages), "pages_ready": sum(x["migration_status"] == "ready_for_import" for x in imported_pages), "pages_review": len(page_review), "media_files": len(media_import), "download_candidates": len(download_candidates), "agenda_candidates": len(agenda_candidates), "gallery_candidates": len(gallery_candidates), "bulletin_candidates": len(bulletin_candidates), "menu_items": len(menu_items)}, "policy": {"recent_posts_from_2024": "terbit", "historical_evergreen": "terbit", "historical_operational": "arsip", "draft_private_trash": "review_only", "invented_event_dates": False, "invented_album_membership": False, "elementor_rendered_as_final": False}}
    write("import-manifest.json", manifest)
    (OUT / "IMPORT_NOTES.md").write_text(f"""# Paket impor konten CMS\n\nPaket ini dibuat dari hasil audit WordPress di `{AUDIT}`. Tidak ada database aplikasi yang diubah.\n\n## Isi\n\n- `posts.json` berisi seluruh post WordPress berstatus publish atau historis yang dapat dipetakan ke CMS berita. Post terbaru mulai 2024 dan konten evergreen diberi `status=terbit`. Pengumuman operasional lama diberi `status=arsip`.\n- `pages.json` berisi halaman yang dapat dipetakan ke CMS halaman. Template tema, halaman akun, duplikat Home dan halaman Elementor ditahan dalam `pages-review.json`.\n- `media.json` berisi 404 file media yang pulih dengan checksum. File ini masih perlu dibuatkan record `files` sebelum dipakai sebagai cover atau unduhan.\n- `downloads-candidates.json` berisi {len(download_candidates)} file PDF/dokumen yang dapat dipertimbangkan untuk pusat unduhan.\n- `agenda-candidates.json` berisi {len(agenda_candidates)} artikel yang berkaitan dengan agenda. Tanggal acara sengaja kosong karena tanggal publikasi bukan bukti tanggal kegiatan.\n- `gallery-candidates.json` berisi {len(gallery_candidates)} kandidat album. WordPress lama tidak memberikan struktur album yang dapat dipercaya.\n- `bulletin-candidates.json` berisi {len(bulletin_candidates)} kandidat buletin/newsletter yang masih perlu pemeriksaan.\n- `menu-items.json` berisi item navigasi lama untuk penataan ulang menu baru.\n\n## Rekomendasi impor\n\n1. Import kategori target.\n2. Upload `media.json` ke storage privat dengan idempotency berdasarkan SHA-256.\n3. Buat record CMS `pages.json` dan `posts.json` menggunakan `legacy_wp_id` sebagai kunci eksternal.\n4. Tinjau halaman dan post berstatus `needs_manual_review`.\n5. Pilih tanggal agenda, anggota galeri dan dokumen unduhan melalui admin CMS.\n6. Buat redirect dari `legacy_url` setelah domain target disetujui.\n\nPaket tidak mempromosikan draft, private atau trash. Konten Elementor, shortcode, tautan lama dan media yang belum cocok tidak diubah menjadi data seolah-olah sudah valid.\n""", encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
