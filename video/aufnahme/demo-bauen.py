#!/usr/bin/env python3
"""Baut index.html (Demovideo) aus den Aufnahmen in assets/app. Texte und Szenen hier pflegen."""
from pathlib import Path

SZENEN = [
    # Datei, Schritt, Titel, Zeile, Fokus x %, Fokus y %
    ('01-uebersicht.png', '01', 'Übersicht', 'Zwei zum Vorschlagen, eine zum Anhalten.', 13, 20),
    ('02-angehalten.png', '02', 'Die angehaltene Rechnung', 'INV-2026-0099 ist vorausgewählt.', 15, 66),
    ('03-zwei-ibans.png', '03', 'Zwei IBANs', 'Links die IBAN, die du liest. Rechts eine andere im XML.', 46, 72),
    ('04-gruen-vorschlagen.png', '04', 'Zur Zahlung vorschlagen', 'Diese Rechnung ist grün. Du schlägst sie vor.', 86, 74),
    ('05-nur-status.png', '05', 'Nur der Status', 'Der Klick sendet nichts und zahlt nichts.', 84, 78),
]
INTRO, PRO, OUTRO = 4.0, 5.0, 5.0
dauer = INTRO + PRO * len(SZENEN) + OUTRO

szenen_html, anim = [], []
for i, (bild, nr, titel, zeile, fx, fy) in enumerate(SZENEN):
    t0 = INTRO + i * PRO
    sid = f's{i+1}'
    szenen_html.append(f'''      <section id="{sid}" class="clip szene" data-start="{t0}" data-duration="{PRO}" data-track-index="{i+1}">
        <div class="text"><span class="nr">{nr}</span><h2>{titel}</h2><p>{zeile}</p></div>
        <div class="rahmen"><img src="assets/app/{bild}" alt="" style="transform-origin:{fx}% {fy}%" /></div>
      </section>''')
    anim.append(f"      tl.fromTo('#{sid}', {{ opacity: 0 }}, {{ opacity: 1, duration: 0.45 }}, {t0});")
    anim.append(f"      tl.fromTo('#{sid} .text > *', {{ opacity: 0, y: 24 }}, {{ opacity: 1, y: 0, duration: 0.6, stagger: 0.12, ease: 'power3.out' }}, {t0 + 0.2});")
    anim.append(f"      tl.fromTo('#{sid} img', {{ scale: 1 }}, {{ scale: 1.35, duration: {PRO}, ease: 'power1.inOut' }}, {t0});")
    anim.append(f"      tl.to('#{sid}', {{ opacity: 0, duration: 0.4 }}, {t0 + PRO - 0.4});")

t_out = INTRO + PRO * len(SZENEN)
html = f'''<!doctype html>
<html lang="de" data-resolution="landscape">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
    <style>
      @font-face {{ font-family: "IBM Plex Sans"; src: url(assets/ibm-plex-sans-400.woff2) format("woff2"); font-weight: 400; font-style: normal; }}
      @font-face {{ font-family: "IBM Plex Sans"; src: url(assets/ibm-plex-sans-600.woff2) format("woff2"); font-weight: 600; font-style: normal; }}
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ width: 1920px; height: 1080px; overflow: hidden; background: #101614; }}
      #root {{ position: relative; width: 100%; height: 100%; font-family: "IBM Plex Sans", sans-serif; color: #f4f1ea; }}
      .clip {{ position: absolute; inset: 0; }}
      .wortmarke {{ position: absolute; left: 150px; top: 180px; font-size: 28px; letter-spacing: 0.08em; text-transform: uppercase; color: #9aa89a; }}
      .titel {{ position: absolute; left: 150px; top: 360px; font-size: 104px; line-height: 1.02; font-weight: 600; letter-spacing: -0.04em; }}
      .unterzeile {{ position: absolute; left: 150px; top: 680px; width: 1400px; font-size: 40px; color: #9aa89a; letter-spacing: -0.02em; }}
      .szene .text {{ position: absolute; left: 80px; top: 0; bottom: 0; width: 460px; display: flex; flex-direction: column; justify-content: center; }}
      .szene .nr {{ font-size: 26px; letter-spacing: .1em; color: #9aa89a; border-top: 2px solid #3d9b8f; padding-top: 22px; margin-bottom: 26px; display: block; width: 90px; }}
      .szene h2 {{ font-size: 52px; line-height: 1.08; font-weight: 600; letter-spacing: -0.03em; }}
      .szene p {{ font-size: 30px; line-height: 1.4; color: #9aa89a; margin-top: 26px; }}
      .szene .rahmen {{ position: absolute; left: 580px; top: 163px; width: 1260px; height: 753px; border-radius: 22px; overflow: hidden; background: #18211c; border: 1px solid rgba(244, 241, 234, 0.12); box-shadow: 0 30px 80px rgb(0 0 0 / 35%); }}
      .szene .rahmen img {{ width: 100%; height: 100%; object-fit: cover; object-position: 0 0; display: block; }}
      .schluss {{ position: absolute; left: 150px; top: 330px; font-size: 96px; font-weight: 600; letter-spacing: -0.04em; line-height: 1.05; }}
      .marke {{ position: absolute; left: 150px; bottom: 150px; font-size: 40px; font-weight: 600; }}
      .hinweis {{ position: absolute; right: 150px; bottom: 150px; font-size: 24px; color: #9aa89a; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{dauer}" data-width="1920" data-height="1080">
      <section id="intro" class="clip" data-start="0" data-duration="{INTRO}" data-track-index="0">
        <p class="wortmarke">Rechnung-Röntgen</p>
        <h1 class="titel">Die Rechnung<br />unter der Lupe.</h1>
        <p class="unterzeile">So prüfst du eine E-Rechnung. Ein Beispiel mit erfundenen Daten.</p>
      </section>
{chr(10).join(szenen_html)}
      <section id="outro" class="clip" data-start="{t_out}" data-duration="{OUTRO}" data-track-index="{len(SZENEN)+1}">
        <h2 class="schluss">Du entscheidest.<br />Gezahlt wird nie.</h2>
        <div class="marke">Rechnung-Röntgen</div>
        <div class="hinweis">Ein Beispiel mit erfundenen Daten.</div>
      </section>
    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      const tl = gsap.timeline({{ paused: true }});
      tl.fromTo('#intro .wortmarke', {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }}, 0.2);
      tl.fromTo('#intro .titel', {{ opacity: 0, y: 40 }}, {{ opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }}, 0.5);
      tl.fromTo('#intro .unterzeile', {{ opacity: 0 }}, {{ opacity: 1, duration: 0.6 }}, 1.3);
      tl.to('#intro', {{ opacity: 0, duration: 0.4 }}, {INTRO - 0.4});
{chr(10).join(anim)}
      tl.fromTo('#outro .schluss', {{ opacity: 0, y: 40 }}, {{ opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }}, {t_out + 0.2});
      tl.fromTo('#outro .marke, #outro .hinweis', {{ opacity: 0 }}, {{ opacity: 1, duration: 0.6, stagger: 0.15 }}, {t_out + 1.0});
      window.__timelines['main'] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
'''
Path(__file__).resolve().parents[1].joinpath('index.html').write_text(html, encoding='utf-8')
print(f'{dauer} s')
