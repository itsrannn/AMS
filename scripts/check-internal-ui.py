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
        expect(page.locator("input[type=password]")).to_have_count(0)
        picker=page.get_by_label("Ruang kerja",exact=True)
        expect(picker).to_have_value("demo:Demo Factory")
        page.goto("http://localhost:4192/AMS-staging/#/documents/mapping/visual")
        page.locator(".dm").get_by_role("searchbox",name="Cari dokumen").fill("FR-ENG-100")
        page.locator(".dm").get_by_role("searchbox",name="Cari dokumen").press("Enter")
        page.get_by_label("Kedalaman hubungan").select_option("3")
        expect(page.locator('[data-node="IM-SYS-001"]')).to_have_attribute("data-level","-3")
        page.goto("http://localhost:4192/AMS-staging/#/internal")
        picker.select_option("demo:Default")
        expect(picker).to_have_value("demo:Default")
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
        page.set_viewport_size({"width":1440,"height":900})
        page.reload()
        expect(page.locator("input[type=password]")).to_have_count(0)
        page.get_by_role("button",name="Arsip audit",exact=True).click()
        expect(page.get_by_text("Audit internal simulasi · v1")).to_be_visible()
        page.get_by_role("button",name="Pengaturan modul",exact=True).click()
        with page.expect_download() as backup:
            page.get_by_role("button",name="Unduh cadangan simulasi").click()
        backup_path=Path(tmp)/"backup.json"
        backup.value.save_as(backup_path)
        page.once("dialog",lambda d:d.accept("Restored"))
        page.get_by_label("Pulihkan cadangan simulasi ke workspace baru").set_input_files(backup_path)
        expect(page.get_by_label("Ruang kerja",exact=True)).to_have_value("demo:Restored")
        page.get_by_role("button",name="Arsip audit",exact=True).click()
        expect(page.get_by_text("Audit internal simulasi · v1")).to_be_visible()
        page.get_by_label("Ruang kerja",exact=True).select_option("demo:Default")
        expect(page.get_by_label("Ruang kerja",exact=True)).to_have_value("demo:Default")
        expect(page.get_by_text("Audit internal simulasi · v1")).to_be_visible()
        # Exercise the shared vault and reverse form lookup in the staging bundle.
        page.goto("http://localhost:4192/AMS-staging/#/documents")
        dm = page.locator(".dm")
        for number in ["FR-TEST-100", "WI-TEST-100", "SOP-TEST-100", "WI-TEST-200"]:
            dm.get_by_role("button", name="+ Dokumen", exact=True).click()
            dm.locator("form input[required]").nth(0).fill(number)
            dm.locator("form input[required]").nth(1).fill("Synthetic " + number)
            dm.get_by_role("button", name="Simpan", exact=True).click()
            expect(dm.locator("form")).to_have_count(0)
        dm.get_by_role("button", name="+ Dokumen", exact=True).click()
        dm.locator("form input[required]").nth(0).fill(" fr-test- 100 ")
        dm.locator("form input[required]").nth(1).fill("Duplicate")
        dm.get_by_role("button", name="Simpan", exact=True).click()
        expect(dm.get_by_role("alert")).to_contain_text("sudah terdaftar")
        dm.get_by_role("button", name="Batal", exact=True).click()
        page.get_by_role("button", name="Peta hubungan",exact=True).click()
        for source, target in [("SOP-TEST-100","WI-TEST-100"),("WI-TEST-100","FR-TEST-100")]:
            dm.get_by_label("Dokumen fokus").select_option(label=source + " · Synthetic " + source)
            dm.get_by_label("Jenis").select_option("Induk dari" if source.startswith("SOP") else "Menggunakan form")
            dm.get_by_label("Dokumen terkait").select_option(label=target + " · Synthetic " + target)
            dm.get_by_role("button", name="Tambah hubungan").click()
            expect(dm.get_by_role("button", name="Lepas", exact=True)).to_have_count(1 if source.startswith("SOP") else 2)
        dm.get_by_label("Dokumen fokus").select_option(label="FR-TEST-100 · Synthetic FR-TEST-100")
        expect(dm.get_by_role("button", name="SOP-TEST-100", exact=True)).to_be_visible()
        # Visual graph: a search has an upstream, a lateral and a downstream node.
        dm.get_by_label("Dokumen fokus").select_option(label="WI-TEST-100 · Synthetic WI-TEST-100")
        dm.get_by_label("Jenis").select_option("Proses terkait")
        dm.get_by_label("Dokumen terkait").select_option(label="WI-TEST-200 · Synthetic WI-TEST-200")
        dm.get_by_role("button",name="Tambah hubungan").click()
        expect(dm.get_by_role("button",name="Lepas",exact=True)).to_have_count(3)
        dm.get_by_role("button",name="Visual Mapping",exact=True).click()
        dm.get_by_role("searchbox",name="Cari dokumen").fill("WI-TEST-100")
        dm.get_by_role("searchbox",name="Cari dokumen").press("Enter")
        expect(dm.locator('[data-node="WI-TEST-100"]')).to_have_attribute("aria-pressed","true")
        expect(dm.locator('[data-node="SOP-TEST-100"]')).to_have_attribute("data-level","-1")
        expect(dm.locator('[data-node="WI-TEST-200"]')).to_have_attribute("data-level","0")
        expect(dm.locator('[data-node="FR-TEST-100"]')).to_have_attribute("data-level","1")
        dm.get_by_label("Kedalaman hubungan").select_option("all")
        dm.get_by_role("button",name="Sesuaikan diagram").click()
        dm.locator('[data-node="FR-TEST-100"]').click()
        expect(dm.locator('[data-node="FR-TEST-100"]')).to_have_attribute("aria-pressed","true")
        expect(dm.locator('[data-node="SOP-TEST-100"]')).to_have_attribute("data-level","-2")
        expect(dm.locator('[data-node="WI-TEST-200"]')).to_have_count(0)
        dm.get_by_role("button",name="Matriks hubungan",exact=True).click()
        expect(dm.get_by_role("table")).to_contain_text("WI-TEST-200")
        with page.expect_download() as matrix:
            dm.get_by_role("button",name="Ekspor Excel",exact=True).click()
        with zipfile.ZipFile(matrix.value.path()) as package:
            assert "xl/workbook.xml" in package.namelist()
        dm.get_by_role("button",name="Hubungan dokumen",exact=True).click()
        page.get_by_label("Ruang kerja",exact=True).select_option("demo:Restored")
        expect(page.get_by_label("Ruang kerja",exact=True)).to_have_value("demo:Restored")
        expect(dm.get_by_text("Daftarkan dokumen terlebih dahulu.",exact=True)).to_be_visible()
        expect(dm.get_by_label("Dokumen fokus")).to_have_count(0)
        page.get_by_role("button",name="Master dokumen",exact=True).click()
        expect(dm.get_by_role("heading",name="Master dokumen (0)",exact=True)).to_be_visible()
        expect(dm.get_by_role("button",name="FR-TEST-100",exact=True)).to_have_count(0)
        page.get_by_label("Ruang kerja",exact=True).select_option("demo:Default")
        expect(page.get_by_label("Ruang kerja",exact=True)).to_have_value("demo:Default")
        expect(dm.get_by_role("button",name="FR-TEST-100",exact=True)).to_be_visible()
        page.get_by_role("button",name="Peta hubungan",exact=True).click()
        dm.get_by_label("Dokumen fokus").select_option(label="FR-TEST-100 · Synthetic FR-TEST-100")
        expect(dm.get_by_role("button",name="SOP-TEST-100",exact=True)).to_be_visible()
        page.get_by_role("button",name="Switch to English").click()
        expect(page.get_by_role("button",name="Document Register",exact=True)).to_be_visible()
        page.get_by_role("button",name="Document Register",exact=True).click()
        expect(dm.get_by_role("button",name="+ Document",exact=True)).to_be_visible()
        # Exercise cloud isolation without credentials or network writes.
        role = "owner"
        remote = []
        def mock_cloud(route):
            req = route.request
            if "/token?" in req.url:
                return route.fulfill(json={"access_token":"mock","refresh_token":"test","expires_in":3600,"user":{"id":"mock"}})
            if "/ams_access" in req.url:
                return route.fulfill(json=[{"role":role}])
            if "/ams_viewer" in req.url:
                return route.fulfill(json=[{"data":{"docs":[{"id":"d","code":"WI-SAMPLE-001","title":"Demo"}],"links":[]}}])
            if "/ams_live" in req.url:
                if req.method=="POST":
                    remote.append(dict(req.post_data_json, revision=1))
                if req.method=="PATCH":
                    remote[0]=req.post_data_json
                return route.fulfill(json=remote)
            return route.fulfill(json=[])
        page.route("https://*.supabase.co/**", mock_cloud)
        page.goto("http://localhost:4192/AMS-staging/#/internal/settings")
        page.goto("http://localhost:4192/AMS-staging/#/login")
        page.locator('input[name=email]').fill("demo@example.invalid")
        page.locator('input[name=password]').fill("simulation")
        page.get_by_role("button",name="Sign in",exact=True).click()
        expect(page.get_by_role("button",name="Sign out",exact=True)).to_be_visible()
        page.goto("http://localhost:4192/AMS-staging/#/documents")
        expect(dm.get_by_role("button",name="+ Document",exact=True)).to_be_visible()
        expect(dm.get_by_role("button",name="FR-TEST-100",exact=True)).to_have_count(0)
        dm.get_by_role("button",name="+ Document",exact=True).click()
        dm.locator("form input[required]").nth(0).fill("FR-CLOUD-001")
        dm.locator("form input[required]").nth(1).fill("Cloud sample")
        dm.get_by_role("button",name="Save",exact=True).click()
        expect(dm.get_by_role("button",name="FR-CLOUD-001",exact=True)).to_be_visible()
        assert remote[0]["revision"]==2
        page.reload()
        expect(dm.get_by_role("button",name="FR-CLOUD-001",exact=True)).to_be_visible()
        page.get_by_role("button",name="Sign out",exact=True).click()
        expect(page.get_by_label("Workspace",exact=True)).to_be_attached()
        page.goto("http://localhost:4192/AMS-staging/#/documents")
        expect(dm.get_by_role("button",name="FR-TEST-100",exact=True)).to_be_visible()
        expect(dm.get_by_role("button",name="FR-CLOUD-001",exact=True)).to_have_count(0)
        role="viewer"
        page.goto("http://localhost:4192/AMS-staging/#/internal/settings")
        page.goto("http://localhost:4192/AMS-staging/#/login")
        page.locator('input[name=email]').fill("viewer@example.invalid")
        page.locator('input[name=password]').fill("simulation")
        page.get_by_role("button",name="Sign in",exact=True).click()
        viewer=page.get_by_role("dialog")
        viewer.get_by_role("button",name="WI-SAMPLE-001 · Demo").click()
        expect(viewer.locator('[data-node="WI-SAMPLE-001"]')).to_be_visible()
        expect(viewer.get_by_role("button",name="Manage relationships")).to_have_count(0)
        page.evaluate("Date.now = () => new Date().getTime()+86400000; document.dispatchEvent(new Event('visibilitychange'))")
        expect(page.locator("input[name=password]")).to_be_visible()
        assert not page.evaluate("sessionStorage.getItem('ams.staging.team.v1')")
        page.goto("http://localhost:4192/AMS-staging/#/documents")
        # Protected workspace remains available with original passphrase.
        page.once("dialog",lambda d:d.accept("Legacy-test"))
        page.get_by_label("Workspace",exact=True).select_option("legacy")
        expect(page.locator("input[type=password]")).to_be_visible()
        page.locator("input[type=password]").fill("synthetic-legacy-only")
        page.get_by_role("button",name="Create audit workspace").click()
        expect(page.locator("input[type=password]")).to_have_count(0)
        page.reload()
        page.locator("input[type=password]").fill("bad-passphrase")
        page.get_by_role("button",name="Unlock audit workspace").click()
        expect(page.get_by_role("alert")).to_be_visible()
        page.locator("input[type=password]").fill("synthetic-legacy-only")
        page.get_by_role("button",name="Unlock audit workspace").click()
        expect(page.locator("input[type=password]")).to_have_count(0)
        assert not errors, errors
        browser.close()
        print("PASS: private workspace, synthetic program, monitoring, PDF final, snapshot, reopen, mobile and unlock.")
finally:
    server.terminate()

