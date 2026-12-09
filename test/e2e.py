"""Prova de punta a punta amb Playwright: instal·la el sistema des del gestor, després tots els paquets,
obre cada app amb tecles i amb tocs, prova una actualització i la tornada enrere, i desa captures a /tmp/shots.
El GitHub (API de releases i raw.githubusercontent.com) se simula amb els fitxers d'aquest directori,
igual que les APIs externes (Open-Meteo, Frankfurter, RSS).
Ús: python3 -m http.server 8765 (des de l'arrel)  i  python3 test/e2e.py"""
import json, os, sys, time, datetime, mimetypes
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:8765/')
OUT = '/tmp/shots'; os.makedirs(OUT, exist_ok=True)
errors = []
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RELEASES = [{'tag_name': 'v1.0', 'name': 'Escriptori 1.0', 'body': 'Primera release.', 'draft': False, 'prerelease': False, 'published_at': '2026-12-09T00:00:00Z'}]
CORS = {'access-control-allow-origin': '*'}
def raw(route):
    path = urlparse(route.request.url).path.split('/', 4)[4]      # /usuari/repo/<ref>/<camí>
    f = os.path.join(ROOT, path)
    if not os.path.isfile(f): return route.fulfill(status=404, body='404', headers=CORS)
    route.fulfill(status=200, body=open(f, 'rb').read(), content_type='text/plain; charset=utf-8', headers=CORS)
def api(route):
    u = route.request.url
    body = RELEASES if '/releases' in u else []
    route.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers=CORS)

def meteo():
    now = datetime.datetime.now().replace(minute=0, second=0, microsecond=0)
    hrs = [(now + datetime.timedelta(hours=i)) for i in range(-2, 240)]
    days = [(now.date() + datetime.timedelta(days=i)) for i in range(10)]
    codes = [0, 2, 3, 61, 80, 95, 45, 71, 1, 63]
    return {
        'current': {'time': now.strftime('%Y-%m-%dT%H:%M'), 'temperature_2m': 14.3, 'apparent_temperature': 12.8, 'relative_humidity_2m': 71, 'weather_code': 2, 'wind_speed_10m': 13.2, 'wind_direction_10m': 200, 'is_day': 1},
        'hourly': {'time': [h.strftime('%Y-%m-%dT%H:%M') for h in hrs], 'temperature_2m': [12 + (i % 7) for i in range(len(hrs))], 'weather_code': [codes[i % 10] for i in range(len(hrs))], 'precipitation_probability': [(i * 7) % 60 for i in range(len(hrs))]},
        'daily': {'time': [d.isoformat() for d in days], 'weather_code': codes, 'temperature_2m_max': [16, 17, 15, 13, 14, 18, 12, 9, 15, 16], 'temperature_2m_min': [8, 9, 9, 7, 6, 10, 5, 2, 7, 8],
                  'precipitation_probability_max': [5, 10, 20, 80, 60, 70, 10, 40, 0, 50], 'precipitation_sum': [0, 0, 0.2, 6, 3, 9, 0, 2, 0, 1],
                  'sunrise': [d.isoformat() + 'T08:07' for d in days], 'sunset': [d.isoformat() + 'T17:24' for d in days], 'uv_index_max': [2, 2, 1, 1, 2, 2, 1, 1, 2, 2], 'wind_speed_10m_max': [20, 18, 25, 30, 22, 35, 12, 15, 10, 19]},
    }
RSS = '''<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><title>VilaWeb</title>
<item><title>El temporal deixa neu a cotes baixes al Pirineu</title><link>https://example.org/a</link><pubDate>{d}</pubDate><description>&lt;p&gt;Primer paràgraf de la notícia de prova, amb accents: àèéíòóú ç l·l.&lt;/p&gt;&lt;p&gt;Segon paràgraf.&lt;/p&gt;</description></item>
<item><title>Nova línia de bus entre Badalona i l'Hospitalet</title><link>https://example.org/b</link><pubDate>{d}</pubDate><description>Text curt.</description></item>
</channel></rss>'''.replace('{d}', datetime.datetime.now(datetime.UTC).strftime('%a, %d %b %Y %H:%M:%S GMT'))

def shot(page, name):
    page.wait_for_timeout(250)
    page.screenshot(path=f'{OUT}/{name}.png')

def key(page, *ks, wait=120):
    for k in ks:
        page.keyboard.press(k); page.wait_for_timeout(wait)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 360, 'height': 640}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ca-ES', timezone_id='Europe/Madrid')
    ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(meteo()), headers={'access-control-allow-origin': '*'}))
    ctx.route('https://api.frankfurter.dev/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps({'base': 'EUR', 'date': '2026-12-08', 'rates': {'USD': 1.0832, 'GBP': 0.8571, 'JPY': 162.4, 'CHF': 0.9412}}), headers={'access-control-allow-origin': '*'}))
    ctx.route('https://www.vilaweb.cat/**', lambda r: r.fulfill(status=200, content_type='application/rss+xml', body=RSS, headers={'access-control-allow-origin': '*'}))
    ctx.route('https://raw.githubusercontent.com/**', raw)
    ctx.route('https://api.github.com/**', api)
    page = ctx.new_page()
    page.on('console', lambda m: m.type in ('error', 'warning') and errors.append(f'{m.type}: {m.text}'))
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    # Gestor: primera vegada, sense sistema. Consulta les releases sol; s'instal·la amb tecles.
    page.goto(BASE); page.wait_for_function('document.body.innerText.includes("v1.0")', timeout=15000)
    shot(page, '00_gestor_buit')
    key(page, 'Enter')
    page.wait_for_function('document.body.innerText.includes("Obre l\'Escriptori")', timeout=30000)
    shot(page, '00_gestor_instal')
    if page.evaluate('JSON.parse(localStorage["esc.sys"]).tag') != 'v1.0': errors.append('gestor: no ha desat la v1.0')
    key(page, 'Escape'); page.wait_for_url('**/app/', timeout=10000); page.wait_for_timeout(800)
    shot(page, '01_espera_bada')
    # Tornar a obrir l'adreça principal ha de portar directament a l'Escriptori desat
    page.goto(BASE); page.wait_for_url('**/app/', timeout=10000); page.wait_for_timeout(600)

    # Menú amb la tecla esquerra i Paquets amb el número de posició (2 = Paquets si no hi ha apps)
    key(page, 'F1'); shot(page, '02_menu_buit')
    key(page, 'Digit1'); page.wait_for_timeout(600); shot(page, '03_paquets')
    key(page, 'ArrowDown', 'Enter')
    page.wait_for_function('Object.keys(JSON.parse(localStorage["esc.inst"]||"{}")).length === 12', timeout=60000)
    page.wait_for_timeout(500); shot(page, '04_paquets_instal')
    key(page, 'Escape', 'Escape'); page.wait_for_timeout(300); shot(page, '05_espera_ginys')

    for th in ['bada', 'ginger', 'xperia', 'java', 'lcd']:
        page.evaluate(f'esc.settings.theme="{th}"; localStorage["esc.cfg"]=JSON.stringify(esc.settings); document.body.dataset.theme="{th}"')
        while page.evaluate('esc.stack.length') > 1: key(page, 'Escape')
        key(page, 'F1', 'ArrowRight', 'ArrowDown'); shot(page, f'06_menu_{th}')
        key(page, 'Escape'); shot(page, f'07_espera_{th}')
    page.evaluate('esc.settings.theme="bada"; localStorage["esc.cfg"]=JSON.stringify(esc.settings); document.body.dataset.theme="bada"')

    def openapp(i):
        while page.evaluate('esc.stack.length') > 1: key(page, 'Escape')
        key(page, 'F1', f'Digit{i}' if i < 10 else 'Enter'); page.wait_for_timeout(400)

    # 1 Rellotge
    openapp(1); shot(page, '10_rellotge'); key(page, 'Enter'); page.wait_for_timeout(1200); shot(page, '11_crono')
    # 2 Calculadora: 12 × 3 = amb tecles
    openapp(2); key(page, 'Digit1', 'Digit2', '*', 'Digit3', '#')
    calc = page.inner_text('#screen').split('\n')
    if not any(l.strip() == '36' for l in calc): errors.append('calculadora: 12×3 no dona 36: ' + repr(calc[:3]))
    key(page, 'Digit7', '/', 'Digit0', '#');
    if 'Error' not in page.inner_text('#screen'): errors.append('calculadora: 7/0 no dona Error')
    key(page, 'Digit2', 'Comma', 'Digit5', '+', 'Digit1', '#')
    if '3,5' not in page.inner_text('#screen'): errors.append('calculadora: 2,5+1 no dona 3,5')
    shot(page, '12_calculadora')
    # 3 Notes
    openapp(3); key(page, 'Enter'); page.keyboard.type('Comprar pa\nI llet de civada'); shot(page, '13_nota_edita'); key(page, 'Enter' if False else 'Escape')
    page.wait_for_timeout(300); shot(page, '14_notes')
    if 'Comprar pa' not in page.inner_text('#screen'): errors.append('notes: la nota no s\'ha desat')
    # Menú d'opcions flotant (Bada) i diàleg de Gingerbread
    key(page, 'F1'); page.wait_for_timeout(350); shot(page, '14b_menu_flotant_bada')
    if not page.locator('.sheet').count(): errors.append('bada: el menú no surt flotant')
    key(page, 'Escape')
    page.evaluate('document.body.dataset.theme="ginger"; esc.settings.theme="ginger"')
    key(page, 'F1'); page.wait_for_timeout(350); shot(page, '14c_dialeg_ginger'); key(page, 'Escape')
    page.evaluate('document.body.dataset.theme="xperia"; esc.settings.theme="xperia"')
    key(page, 'F1'); page.wait_for_timeout(350); shot(page, '14e_dialeg_xperia'); key(page, 'Escape')
    page.evaluate('document.body.dataset.theme="java"; esc.settings.theme="java"')
    key(page, 'F1'); page.wait_for_timeout(350); shot(page, '14d_menu_java')
    if page.locator('.sheet').count(): errors.append('java: el menú hauria d\'ocupar tota la pantalla')
    key(page, 'Escape')
    page.evaluate('document.body.dataset.theme="bada"; esc.settings.theme="bada"')
    # 4 Tasques
    openapp(4); key(page, 'Enter'); page.keyboard.type('Trucar a la Marta'); key(page, 'Enter'); page.wait_for_timeout(300)
    key(page, 'Enter'); page.keyboard.type('Regar les plantes'); key(page, 'Enter'); page.wait_for_timeout(300)
    key(page, 'ArrowDown', 'ArrowDown', 'Enter'); shot(page, '15_tasques')
    if 'fetes (1)' not in page.inner_text('#screen').lower(): errors.append('tasques: no s\'ha marcat cap tasca')
    # 5 Agenda
    openapp(5); key(page, 'ArrowRight', 'Enter'); key(page, 'Enter'); page.keyboard.type('Dentista'); key(page, 'Enter'); page.wait_for_timeout(200); page.keyboard.type('930'); key(page, 'Enter'); page.wait_for_timeout(300); shot(page, '16_agenda_dia')
    key(page, 'Escape'); shot(page, '17_agenda')
    if 'Dentista' not in page.inner_text('#screen'): errors.append('agenda: no surt l\'esdeveniment')
    # 6 Conversor
    openapp(6); key(page, 'Enter'); page.wait_for_timeout(200); shot(page, '18_conversor_long')
    key(page, 'Escape', 'ArrowUp', 'Enter'); key(page, 'Enter'); page.wait_for_timeout(800); shot(page, '19_divises')
    # 7 El temps
    openapp(7); page.wait_for_timeout(1200); shot(page, '20_temps'); page.mouse.wheel(0, 400); page.wait_for_timeout(200); shot(page, '21_temps_dies')
    # 8 Notícies
    openapp(8); key(page, 'Enter'); page.wait_for_timeout(1000); shot(page, '22_noticies'); key(page, 'ArrowDown', 'Enter'); shot(page, '23_article')
    # 9 Bus AMB
    openapp(9); page.wait_for_function('document.querySelector("#screen").innerText.includes("Cerca una parada")', timeout=20000); shot(page, '24_bus')
    key(page, 'Enter'); page.keyboard.type('pl catalunya'); key(page, 'Enter'); page.wait_for_timeout(400); shot(page, '25_bus_cerca')
    key(page, 'Enter'); page.wait_for_timeout(400); shot(page, '26_bus_parada')
    if 'Cerca:' not in page.evaluate('document.title') and 'Codi' not in page.inner_text('#screen'): errors.append('bus: no s\'ha obert la parada')
    key(page, 'Enter'); key(page, 'Escape'); page.wait_for_timeout(300); shot(page, '27_bus_pref')
    # 10 Sudoku (via tecla OK al menú, desplaçant-se fins a la icona 10)
    while page.evaluate('esc.stack.length') > 1: key(page, 'Escape')
    page.evaluate('esc.openApp("sudoku")'); page.wait_for_timeout(300); key(page, 'Enter'); page.wait_for_timeout(1500)
    shot(page, '28_sudoku'); key(page, 'Digit5', 'ArrowRight', 'Digit3'); shot(page, '29_sudoku_jugant')
    # Buscamines amb tocs
    page.evaluate('esc.back(); esc.openApp("buscamines")'); page.wait_for_timeout(300)
    page.locator('.board .cell').nth(40).tap(); page.wait_for_timeout(300); shot(page, '30_buscamines')
    # Serp
    page.evaluate('esc.back(); esc.openApp("serp")'); page.wait_for_timeout(300); key(page, 'ArrowDown'); page.wait_for_timeout(1500); key(page, 'ArrowRight'); page.wait_for_timeout(600); shot(page, '31_serp')
    page.evaluate('document.body.dataset.theme="lcd"'); page.wait_for_timeout(500); shot(page, '32_serp_lcd')
    page.evaluate('document.body.dataset.theme="ginger"; esc.settings.theme="ginger"'); page.evaluate('esc.back(); esc.openApp("noticies")'); page.wait_for_timeout(500); shot(page, '32b_noticies_ginger')
    page.evaluate('esc.back(); esc.openApp("calculadora")'); page.wait_for_timeout(400); shot(page, '32c_calc_ginger')
    page.evaluate('esc.back(); esc.openApp("agenda")'); page.wait_for_timeout(400); shot(page, '32d_agenda_ginger')
    if not page.evaluate('document.querySelector("#gb-bat").naturalWidth > 0 && document.querySelector("#gb-sig").naturalWidth > 0'): errors.append('ginger: no es veuen les icones AOSP')
    page.evaluate('document.body.dataset.theme="xperia"; esc.settings.theme="xperia"'); page.evaluate('esc.back(); esc.openApp("temps")'); page.wait_for_timeout(500); shot(page, '32e_temps_xperia')
    page.evaluate('esc.back(); esc.openApp("tasques")'); page.wait_for_timeout(400); shot(page, '32f_tasques_xperia')
    page.evaluate('document.body.dataset.theme="java"; esc.settings.theme="java"'); page.evaluate('esc.back(); esc.openApp("temps")'); page.wait_for_timeout(800); shot(page, '33_temps_java')
    page.evaluate('esc.back(); esc.openApp("calculadora")'); page.wait_for_timeout(300); shot(page, '34_calc_java')
    page.evaluate('document.body.dataset.theme="lcd"'); page.evaluate('esc.back(); esc.openApp("tasques")'); page.wait_for_timeout(300); shot(page, '35_tasques_lcd')
    page.evaluate('esc.back(); esc.openApp("config")'); page.wait_for_timeout(300); shot(page, '36_config_lcd')

    # Actualització: surt la v1.1; la instal·lem des de Configuració › Obre el gestor i després tornem a la v1.0
    page.evaluate('document.body.dataset.theme="bada"')
    RELEASES.insert(0, {'tag_name': 'v1.1', 'name': 'Escriptori 1.1', 'body': 'Versió de prova.', 'draft': False, 'prerelease': False, 'published_at': '2026-12-10T00:00:00Z'})
    page.evaluate('esc.openApp("config")'); page.wait_for_timeout(300)
    page.locator('.item', has_text='Versió del sistema').click(); page.wait_for_timeout(200)
    page.locator('.item', has_text='Comprova si hi ha').click(); page.wait_for_function('document.querySelector("#screen").textContent.includes("Versió nova")', timeout=10000)
    shot(page, '38_sistema_nova')
    page.locator('.item', has_text='Obre el gestor').click(); page.wait_for_url('**/?gestor=1', timeout=10000)
    page.locator('button', has_text='Comprova').click(); page.wait_for_function('document.body.innerText.includes("v1.1")', timeout=10000)
    shot(page, '39_gestor_nova')
    page.locator('button', has_text='(v1.1)').click()
    page.wait_for_function('JSON.parse(localStorage["esc.sys"]).tag === "v1.1"', timeout=30000); page.wait_for_timeout(300)
    shot(page, '40_gestor_v11')
    page.locator('button', has_text='Torna a la').filter(has_text='(v1.0)').click(); page.wait_for_timeout(500)
    if page.evaluate('JSON.parse(localStorage["esc.sys"]).tag') != 'v1.0': errors.append('gestor: no ha tornat a la v1.0')
    shot(page, '41_gestor_tornada')
    page.locator('button', has_text="Obre l'Escriptori").click(); page.wait_for_url('**/app/', timeout=10000); page.wait_for_timeout(600)
    if page.evaluate('Object.keys(JSON.parse(localStorage["esc.inst"])).length') != 12: errors.append('actualització: s\'han perdut paquets')

    # Estat del dispositiu, tocant la barra de dalt (simulem dades mòbils 3G)
    page.evaluate('''Object.defineProperty(navigator.connection, "type", {value: "cellular", configurable: true});
                     Object.defineProperty(navigator.connection, "effectiveType", {value: "3g", configurable: true});
                     esc.settings.pct = true; navigator.connection.dispatchEvent(new Event("change"))''')
    page.locator('#status').click(); page.wait_for_timeout(400); shot(page, '42_estat')
    if 'Dades mòbils' not in page.inner_text('#screen'): errors.append('estat: no surt el tipus de connexió')
    key(page, 'Escape')

    # Torna a carregar sense xarxa: ha de funcionar des de la memòria cau
    ctx.set_offline(True); page.goto(BASE); page.wait_for_url('**/app/', timeout=10000); page.wait_for_timeout(1500); shot(page, '37_sense_xarxa')
    if page.evaluate('Object.keys(JSON.parse(localStorage["esc.inst"])).length') != 12: errors.append('sense xarxa: s\'han perdut paquets')
    key(page, 'F1', 'Digit3'); page.wait_for_timeout(500)
    if 'Comprar pa' not in page.inner_text('#screen'): errors.append('sense xarxa: Notes no obre')
    b.close()

errors = [e for e in errors if 'Failed to load resource' not in e or 'offline' not in e]
print('\n'.join(errors) if errors else 'CAP ERROR')
