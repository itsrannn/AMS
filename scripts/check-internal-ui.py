"""Smoke-test the built staging artifact with an isolated synthetic vault."""
import os
import shutil
import subprocess
import tempfile
import time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

server = subprocess.Popen(["node", "node_modules/vite/bin/vite.js", "preview", "--mode", "staging", "--port", "4192", "--strictPort"], stdout=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN") or shutil.which("google-chrome"), args=["--no-sandbox"])
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://localhost:4192/AMS-staging/#/internal")
        page.get_by_role("button",name="Switch to Bahasa Indonesia").click()
        page.locator('input[type=password]').fill("synthetic-review-only")
        page.get_by_role("button", name="Buat ruang audit").click()
        page.get_by_role("button", name="Muat simulasi 8 grup").click()
        page.get_by_role("button", name="Monitoring",exact=True).click()
        expect(page.locator(".ia-kpis button")).to_have_count(4)
        expect(page.locator(".ia-metrics")).to_contain_text("100%")
        if os.getenv('AMS_REVIEW_ASSETS'):
            page.screenshot(path="docs/internal-audit/monitoring.png")
        page.get_by_role("button", name="Dokumen & laporan", exact=True).click()
        expect(page.get_by_text("Kesiapan final",exact=False)).to_contain_text("0 item")
        import zipfile
        for section, entry in [("cover","word/document.xml"),("schedule","xl/workbook.xml")]:
            page.get_by_label("Dokumen individual").select_option(section)
            with page.expect_download() as editable:
                page.get_by_role("button",name="Unduh Word / Excel").click()
            with zipfile.ZipFile(editable.value.path()) as package:
                assert entry in package.namelist()
        with page.expect_download() as event:
            page.get_by_role("button",name="Finalisasi & arsip PDF").click()
        event.value.save_as("docs/internal-audit/simulasi.pdf" if os.getenv('AMS_REVIEW_ASSETS') else Path(tmp)/"sample.pdf")
        page.get_by_role("button",name="Arsip audit",exact=True).click()
        expect(page.get_by_text("Audit internal simulasi · v1")).to_be_visible()
        page.get_by_role("button",name="Temuan audit",exact=True).click()
        page.get_by_role("button",name="Detail / edit").first.click()
        page.get_by_role("button",name="Verifikasi",exact=True).click()
        page.get_by_label("Status temuan").select_option("In Progress")
        page.get_by_role("button",name="Simpan",exact=True).click()
        page.get_by_role("button",name="Dokumen & laporan",exact=True).click()
        expect(page.get_by_role("button",name="Finalisasi & arsip PDF")).to_be_disabled()
        page.set_viewport_size({"width":390,"height":844})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.get_by_role("button",name="Kunci",exact=True).click()
        page.locator('input[type=password]').fill("incorrect-password")
        page.get_by_role("button",name="Buka ruang audit").click()
        expect(page.get_by_role("alert")).to_contain_text("Gagal")
        page.locator('input[type=password]').fill("synthetic-review-only")
        page.get_by_role("button",name="Buka ruang audit").click()
        page.get_by_role("button",name="Arsip audit",exact=True).click()
        expect(page.get_by_text("Audit internal simulasi · v1")).to_be_visible()
        page.get_by_text("Master & pengaturan",exact=True).click()
        page.get_by_role("button",name="Pengaturan modul").click()
        with page.expect_download() as backup:
            page.get_by_role("button",name="Unduh cadangan terenkripsi").click()
        backup_path=Path(tmp)/"backup.json"
        backup.value.save_as(backup_path)
        assert "Audit internal simulasi" not in backup_path.read_text()
        restored=browser.new_page()
        restored.goto("http://localhost:4192/AMS-staging/#/internal")
        restored.get_by_role("button",name="Switch to Bahasa Indonesia").click()
        restored.locator("input[type=password]").fill("synthetic-review-only")
        restored.locator("input[type=file]").set_input_files(backup_path)
        restored.get_by_role("button",name="Arsip audit",exact=True).click()
        expect(restored.get_by_text("Audit internal simulasi · v1")).to_be_visible()
        # Exercise the shared vault and reverse form lookup in the staging bundle.
        page.goto("http://localhost:4192/AMS-staging/#/documents")
        dm = page.locator(".dm")
        for number in ["FR-TEST-100", "WI-TEST-100", "SOP-TEST-100"]:
            dm.get_by_role("button", name="+ Dokumen", exact=True).click()
            dm.locator("form input[required]").nth(0).fill(number)
            dm.locator("form input[required]").nth(1).fill("Synthetic " + number)
            dm.get_by_role("button", name="Simpan", exact=True).click()
            expect(dm.locator("form")).to_have_count(0)
        dm.get_by_role("button", name="Peta hubungan").click()
        for source, target in [("SOP-TEST-100","WI-TEST-100"),("WI-TEST-100","FR-TEST-100")]:
            dm.get_by_label("Dokumen fokus").select_option(label=source + " · Synthetic " + source)
            dm.get_by_label("Dokumen terkait").select_option(label=target + " · Synthetic " + target)
            dm.get_by_role("button", name="Tambah hubungan").click()
            expect(dm.get_by_role("button", name="Lepas", exact=True)).to_have_count(1 if source.startswith("SOP") else 2)
        dm.get_by_label("Dokumen fokus").select_option(label="FR-TEST-100 · Synthetic FR-TEST-100")
        expect(dm.get_by_role("button", name="SOP-TEST-100", exact=True)).to_be_visible()
        assert not errors, errors
        browser.close()
        print("PASS: private workspace, synthetic program, monitoring, PDF final, snapshot, reopen, mobile and unlock.")
finally:
    server.terminate()
