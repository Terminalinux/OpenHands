"""Opt-in integration check for the built OSS client and a real Docker session.

Use an isolated, English-language server with the single-port launcher. This
test creates and deletes its own conversation. It does not submit a model job.
"""

import hashlib
import os
import re
import zipfile
from pathlib import Path

import pytest
from playwright.sync_api import Page, expect, sync_playwright

PORT = os.environ.get('OH_PRODUCTION_E2E_PORT')


def exercise(page: Page, origin: str, cid: str, archive: Path, invalid: Path):
    page.wait_for_url(f'{origin}/conversations/{cid}')
    tab = page.get_by_role('button', name='Team', exact=True)
    expect(tab).to_have_count(1)
    expect(tab).to_have_attribute('aria-pressed', 'true')
    panel = page.get_by_role('region', name='Production plan')
    picker = panel.get_by_label('Import project ZIP')
    expect(picker).to_be_enabled(timeout=180000)
    # A direct reload can mask a stylesheet lost when leaving the home route.
    expect(panel).to_have_css('display', 'flex')
    expect(panel).to_have_css('flex-direction', 'column')
    expect(panel.locator('button button')).to_have_count(0)
    goal = panel.get_by_label('Goal and acceptance criteria')
    goal.fill('Preserve this draft')
    picker.set_input_files(invalid)
    expect(panel.get_by_role('alert')).to_contain_text('Unsafe')
    picker.set_input_files(archive)
    expect(panel.get_by_text('Imported 2 · Skipped 1')).to_be_visible(timeout=45000)
    expect(goal).to_have_value('Preserve this draft')
    panel.get_by_text('SHA-256 checksum').click()
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    expect(panel.get_by_text(digest)).to_be_visible()
    status = page.request.get(f'{origin}/api/conversations/{cid}/production')
    assert status.ok
    snapshot = status.json()
    project = snapshot['record']['project']
    assert snapshot['record']['status'] == 'idle'
    assert snapshot['workspace'].endswith('/' + project['folder'])
    assert project['sha256'] == digest
    templates = Path(__file__).resolve().parents[2] / 'docs/integrations/templates'
    # A template replaces the graph without importing authorization or commands.
    start = panel.get_by_role('button', name='Approve and start plan')
    check = panel.get_by_label('Final check', exact=True)
    for language, reviewer in [('en', 'Reviewer'), ('ru', 'Рецензент')]:
        panel.get_by_label('Import template', exact=True).set_input_files(
            templates / f'production.{language}.json'
        )
        roles = panel.get_by_label('Specialist role')
        expect(roles).to_have_count(3)
        expect(roles.last).to_have_value(reviewer)
        expect(panel.get_by_label('Permissions').last).to_have_value('review')
        expect(goal).to_have_value('Preserve this draft')
        expect(check).to_have_value('')
        expect(start).to_be_disabled()
    check.fill('test -s README.md')
    expect(start).to_be_enabled()
    page.get_by_role('button', name='Code', exact=True).click()
    files = page.get_by_role('region', name='Workspace files')
    files.get_by_role('button', name=project['folder'] + '/').click()
    files.get_by_role('button', name='README.md').click()
    expect(files.locator('pre')).to_contain_text('Example project')
    tab.click()
    expect(goal).to_have_value('Preserve this draft')
    expect(check).to_have_value('test -s README.md')
    expect(panel.get_by_label('Specialist role').last).to_have_value('Рецензент')
    panel.get_by_role('button', name='Memory').click()
    note = 'Preserve the public API.'
    editor = panel.get_by_label('Project note')
    editor.fill(note)
    panel.get_by_role('button', name='Save note').click()
    # The mutation can publish the updated snapshot before clearing the form.
    expect(editor).to_have_value('')
    expect(panel.get_by_role('paragraph').filter(has_text=note)).to_be_visible()
    stored = page.request.get(f'{origin}/api/conversations/{cid}/production')
    assert stored.ok
    assert [n['text'] for n in stored.json()['record']['notes']] == [note]
    page.set_viewport_size({'width': 390, 'height': 844})
    expect(panel).to_be_visible()
    assert panel.evaluate('(el) => el.scrollWidth <= el.clientWidth + 1')


@pytest.mark.skipif(
    not PORT, reason='Requires an isolated OpenHands Docker installation.'
)
def test_new_project_in_single_port_installation(tmp_path: Path):
    assert PORT and PORT.isdecimal() and 0 < int(PORT) < 65536
    origin = f'http://127.0.0.1:{PORT}'
    archive = tmp_path / 'source.zip'
    invalid = tmp_path / 'unsafe.zip'
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_STORED) as bundle:
        bundle.writestr('sample/README.md', '# Example project')
        bundle.writestr('sample/fixture.bin', bytes(range(256)) * 18000)
        bundle.writestr('sample/.git/description', 'ignored')
    with zipfile.ZipFile(invalid, 'w') as bundle:
        bundle.writestr('../outside', 'must not be installed')

    with sync_playwright() as driver:
        browser = driver.chromium.launch(
            executable_path=os.environ.get('OH_E2E_CHROMIUM'), headless=True
        )
        page = browser.new_page(locale='en-US', viewport={'width': 1400, 'height': 920})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(origin)
        expect(page).to_have_title('ViAib')
        expect(page.locator('.st-logo')).to_have_text('ViAib')
        with page.expect_response(
            lambda response: response.url == f'{origin}/api/conversations'
            and response.request.method == 'POST'
        ) as creation:
            page.get_by_role('button', name='Create a plan', exact=True).click()
        assert creation.value.ok
        cid = creation.value.json()['conversation_id']
        assert re.fullmatch('[0-9a-f]{32}', cid)
        try:
            exercise(page, origin, cid, archive, invalid)
            assert not errors
        finally:
            page.goto('about:blank')
            deleted = page.request.delete(
                f'{origin}/api/conversations/{cid}', timeout=60000
            )
            browser.close()
            assert deleted.ok
