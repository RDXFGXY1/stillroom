"""Two-browser smoke test with Playwright, a fresh local Wrangler DB and preview on 8000.

Set TEST_ADMIN_TOKEN to the disposable worker's admin token. Optionally set
TEST_TOGETHER_PORT and TEST_BROWSER (Chromium executable path).
"""
import json
import os
import time
from urllib.request import Request, urlopen

from playwright.sync_api import sync_playwright


api = f"http://127.0.0.1:{int(os.environ.get('TEST_TOGETHER_PORT', '8787'))}"
base = 'http://127.0.0.1:8000/?together-api=' + api


def post(path, data, token=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    request = Request(api + '/api/' + path, json.dumps(data).encode(), headers)
    with urlopen(request, timeout=10) as response:
        return json.load(response)


def user(name):
    def key(kind):
        return post('admin/keys', {'kind': kind}, os.environ['TEST_ADMIN_TOKEN'])['key']

    admission = post('beta/unlock', {'code': key('beta')})['admission']
    token = post('auth/register', {
        'name': name, 'username': name + str(time.time_ns())[-12:],
        'password': 'test-password-1234', 'admission': admission,
    })['token']
    post('activate', {'key': key('activation')}, token)
    return token


def page(browser, token, path=''):
    tab = browser.new_page(viewport={'width': 1366, 'height': 768})
    tab.set_default_timeout(10000)
    tab.add_init_script("sessionStorage.setItem('stillroom-together-session'," + json.dumps(token) + ")")
    tab.goto(base + '#together' + path, wait_until='domcontentloaded')
    return tab


def online(tab, count):
    tab.wait_for_function(
        "async n => (await import('/js/together.js')).together.members.filter(m => m.online).length === n",
        arg=count,
    )


def run(browser):
    owner = user('Adam')
    room = post('rooms', {'name': 'The quiet corner', 'minutes': 50}, owner)['room']['id']
    invite = post(f'rooms/{room}/invite', {}, owner)['invite']
    host = page(browser, owner, '/room/' + room)
    guest = page(browser, user('Nora'))
    guest.get_by_text('Join with a link').click()
    guest.locator('dialog input').fill(invite)
    guest.locator('dialog [type=submit]').click()
    online(host, 2)
    online(guest, 2)
    host.locator('.together-company-button').click()
    guest.locator('.nav-grid').click()
    guest.locator('.dock a[href="#modules"]').click()
    guest.wait_for_selector('.room-return')
    guest.get_by_text('Add module', exact=True).first.click()
    guest.locator('dialog input[type=text]').first.fill('Calculus')
    host.locator('dialog .icon-button').click()
    host.locator('[data-together-toggle]').click()
    guest.wait_for_function("async()=>(await import('/js/together.js')).together.room.running")
    online(host, 2)
    assert guest.locator('dialog input[type=text]').first.input_value()=='Calculus'
    guest.locator('dialog [type=submit]').click()
    guest.get_by_text('Calculus', exact=True).first.wait_for()
    online(host, 2)
    for route in ['planner','notes','tasks','stats','journal','sounds','scenes','timer','together']:
        guest.evaluate('route=>location.hash=route',route)
        guest.wait_for_selector('body[data-route='+route+']')
        online(host, 2)
        assert guest.evaluate("async()=>(await import('/js/together.js')).together.connected")
    guest.locator('.room-return').click()
    guest.locator('.together-room-label .room-leave').click()
    online(host, 1)
    guest.get_by_text('Join room', exact=True).click()
    online(host, 2)
    online(guest, 2)
    host.locator('.together-company-button').click()
    host.get_by_text('2 online', exact=True).wait_for()
    guest.close()
    online(host, 1)


if __name__ == '__main__':
    with sync_playwright() as playwright:
        with playwright.chromium.launch(executable_path=os.environ.get('TEST_BROWSER')) as browser:
            run(browser)
    print('Together navigation passed')
