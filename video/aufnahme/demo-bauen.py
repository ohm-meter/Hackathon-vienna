#!/usr/bin/env python3
"""Baut index.html und die Stimme. Sprechertext hier pflegen. Stimme: Petra (Premium), lokal, kein Netz."""
import subprocess
from pathlib import Path

STIMME = "Petra (Premium)"
TEMPO = "138"
PAUSE = 0.9

INTRO = (
    "intro",
    "Zuerst, was wir machen. Rechnung-Röntgen prüft PDF-Rechnungen. "
    "Eine TypeScript-Engine liest die Rechnungsdaten aus und schreibt einen Bericht. "
    "Der Orchestrator arbeitet die Inbox ab. Die Weboberfläche legt dir die Befunde zur Prüfung vor. "
    "Verglichen wird, was du auf der Rechnung siehst, mit dem eingebetteten XML. "
    "Dabei suchen wir nach abweichenden IBANs. "
    "Die Ampel sagt: vorschlagen, zweite Prüfung oder anhalten. Du entscheidest. "
    "Gezahlt und versendet wird nie. Alles hier sind erfundene Belege.",
)
OUTRO = (
    "outro",
    "Du entscheidest. Gezahlt wird nie.",
)
SZENEN = [
    # Datei, Schritt, Titel, Zeile, Fokus x %, Fokus y %, Stimme
    (
        "01-uebersicht.png", "01", "Übersicht",
        "Zwei zum Vorschlagen, eine zur zweiten Prüfung, eine zum Anhalten.",
        13, 22,
        "Hier siehst du den Bericht in der Weboberfläche. Vier Dateien aus der Inbox. "
        "Zwei zum Vorschlagen, eine zur zweiten Prüfung, eine zum Anhalten. "
        "Das ist das Urteil der Engine. Dein späterer Klick ändert diese Zahlen nicht.",
    ),
    (
        "02-angehalten.png", "02", "Die angehaltene Rechnung",
        "INV-2026-0099 ist vorausgewählt.",
        15, 66,
        "Vorausgewählt ist die Rechnung INV-2026-0099. Sie ist die eine, die angehalten wird. "
        "Der Betrag von 1.190,00 € steht als nicht ausgezahlt.",
    ),
    (
        "03-zwei-ibans.png", "03", "Zwei IBANs",
        "Links die IBAN, die du liest. Rechts eine andere im XML.",
        46, 72,
        "Links steht die IBAN, die du auf dem Blatt liest. Rechts steht eine andere, aus dem XML. "
        "Der Vergleich markiert die Stellen, die sich unterscheiden. Deshalb rot, und die Lieferantenliste schlägt ebenfalls an. Bezahlt wird daraus nichts.",
    ),
    (
        "06-rot-gesperrt.png", "04", "Auf Rot gesperrt",
        "Zur Zahlung vorschlagen bleibt zu.",
        82, 48,
        "Solange die Prüfung rot ist, bleibt Zur Zahlung vorschlagen gesperrt. Rot ist ein Hardstop. "
        "Du kannst die Rechnung anhalten. Hinaus geht dabei nichts.",
    ),
    (
        "07-orange.png", "05", "Zweite Prüfung",
        "INV-2026-0077. Die USt-Id weicht ab. Die IBAN stimmt.",
        78, 46,
        "INV-2026-0077 ist orange, zweite Prüfung. Die IBAN ist auf beiden Seiten dieselbe. "
        "Nur die USt-Id weicht ab. Vorschlagen ist hier erlaubt. Die Ampel bleibt orange.",
    ),
    (
        "04-gruen-vorschlagen.png", "06", "Zur Zahlung vorschlagen",
        "Diese Rechnung ist grün. Du schlägst sie vor.",
        86, 74,
        "Diese Rechnung ist grün, INV-2026-0042. IBAN und Lieferant stimmen. "
        "Hier ist Zur Zahlung vorschlagen offen. Der Name Ada Beispiel steht nur im Audit-Log, ohne Anmeldung.",
    ),
    (
        "05-nur-status.png", "07", "Nur der Status",
        "Der Klick sendet nichts und zahlt nichts.",
        84, 78,
        "Der Klick setzt nur den Status auf Vorgeschlagen. Die Ampel bleibt zwei, eins und eins. "
        "Kein Versand, keine Zahlung. Der Entwurf wird nicht gesendet.",
    ),
    (
        "08-pruefstufe.png", "08", "Prüfstufe",
        "Orange nur bei der USt-Id. IBAN und Lieferantenliste immer rot.",
        18, 68,
        "Die Prüfstufe gilt nur in diesem Browser. Orange, eine zweite Prüfung, stellst du nur bei der USt-Id ein. "
        "IBAN und Lieferantenliste bleiben immer rot. Eine Einstellung macht nichts grün.",
    ),
    (
        "09-audit.png", "09", "Audit-Log",
        "Die Kette hält die Entscheidung fest. Gezahlt wird nicht.",
        50, 38,
        "Im Audit-Log steht der Prüflauf und danach diese Entscheidung, unter dem Namen Ada Beispiel. "
        "Der Prüflauf schreibt das Code-Urteil, deshalb steht die zweite Prüfung dort als Anhalten. "
        "Die Kette ist intakt. Gezahlt oder versendet wird auch hier nichts.",
    ),
]

wurzel = Path(__file__).resolve().parents[1]
stimme_ordner = wurzel / "assets" / "stimme"
stimme_ordner.mkdir(parents=True, exist_ok=True)


def clip(name, text):
    aiff = stimme_ordner / f"{name}.aiff"
    wav = stimme_ordner / f"{name}.wav"
    subprocess.run(["say", "-v", STIMME, "-r", TEMPO, "-o", str(aiff), text], check=True)
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-i", str(aiff), "-ac", "1", "-ar", "48000", str(wav)],
        check=True,
    )
    aiff.unlink()
    dauer = float(subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(wav)],
        text=True,
    ).strip())
    return dauer


intro_spruch_dauer = clip(*INTRO)
outro_spruch_dauer = clip(*OUTRO)
INTRO_DAUER = round(intro_spruch_dauer + PAUSE, 2)
OUTRO_DAUER = round(max(outro_spruch_dauer + PAUSE, 6.0), 2)
szenen_dauer = [round(clip(f"s{i+1}", szene[6]) + PAUSE, 2) for i, szene in enumerate(SZENEN)]
dauer = round(INTRO_DAUER + sum(szenen_dauer) + OUTRO_DAUER, 2)

szenen_html, anim, audio = [], [], []
audio.append(
    f'      <audio id="stimme-intro" class="stimme" src="assets/stimme/intro.wav" data-start="0" data-duration="{intro_spruch_dauer:.2f}" data-track-index="8" data-volume="1"></audio>'
)
t = INTRO_DAUER
iban_mitte = None
for i, (bild, nr, titel, zeile, fx, fy, _spruch) in enumerate(SZENEN):
    d = szenen_dauer[i]
    sid = f"s{i+1}"
    if bild.startswith("03-"):
        iban_mitte = round(t + d / 2, 2)
    szenen_html.append(
        f'''      <section id="{sid}" class="clip szene" data-start="{t}" data-duration="{d}" data-track-index="{i+1}">
        <div class="text"><span class="nr">{nr}</span><h2>{titel}</h2><p>{zeile}</p></div>
        <div class="rahmen"><img src="assets/app/{bild}" alt="" style="transform-origin:{fx}% {fy}%" /></div>
      </section>'''
    )
    audio.append(
        f'      <audio id="stimme-{sid}" class="stimme" src="assets/stimme/{sid}.wav" data-start="{t}" data-duration="{d - PAUSE:.2f}" data-track-index="8" data-volume="1"></audio>'
    )
    anim.append(f"      tl.fromTo('#{sid}', {{ opacity: 0 }}, {{ opacity: 1, duration: 0.45 }}, {t});")
    anim.append(
        f"      tl.fromTo('#{sid} .text > *', {{ opacity: 0, y: 24 }}, {{ opacity: 1, y: 0, duration: 0.6, stagger: 0.12, ease: 'power3.out' }}, {t + 0.2});"
    )
    anim.append(
        f"      tl.fromTo('#{sid} img', {{ scale: 1 }}, {{ scale: 1.18, duration: {d}, ease: 'power1.inOut' }}, {t});"
    )
    anim.append(f"      tl.to('#{sid}', {{ opacity: 0, duration: 0.4 }}, {t + d - 0.4});")
    t = round(t + d, 2)

t_out = t
audio.append(
    f'      <audio id="stimme-outro" class="stimme" src="assets/stimme/outro.wav" data-start="{t_out}" data-duration="{outro_spruch_dauer:.2f}" data-track-index="8" data-volume="1"></audio>'
)
(stimme_ordner / "poster-sekunde.txt").write_text(f"{iban_mitte:.2f}\n", encoding="utf-8")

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
      audio.stimme {{ position: absolute; width: 0; height: 0; }}
      .wortmarke {{ position: absolute; left: 150px; top: 180px; font-size: 28px; letter-spacing: 0.08em; text-transform: uppercase; color: #9aa89a; }}
      .titel {{ position: absolute; left: 150px; top: 360px; font-size: 104px; line-height: 1.02; font-weight: 600; letter-spacing: -0.04em; }}
      .unterzeile {{ position: absolute; left: 150px; top: 640px; width: 1560px; font-size: 36px; line-height: 1.35; color: #9aa89a; letter-spacing: -0.02em; }}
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
      <section id="intro" class="clip" data-start="0" data-duration="{INTRO_DAUER}" data-track-index="0">
        <p class="wortmarke">Rechnung-Röntgen</p>
        <h1 class="titel">Die Rechnung<br />unter der Lupe.</h1>
        <p class="unterzeile">Wir prüfen PDF-Rechnungen.<br />Die Engine schreibt den Bericht, der Orchestrator arbeitet die Inbox ab.<br />Die Weboberfläche legt dir den Befund vor. Sichtbares und XML, vor allem die IBAN.</p>
      </section>
{chr(10).join(szenen_html)}
      <section id="outro" class="clip" data-start="{t_out}" data-duration="{OUTRO_DAUER}" data-track-index="{len(SZENEN)+1}">
        <h2 class="schluss">Du entscheidest.<br />Gezahlt wird nie.</h2>
        <div class="marke">Rechnung-Röntgen</div>
        <div class="hinweis">Ein Beispiel mit erfundenen Daten.</div>
      </section>
{chr(10).join(audio)}
    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      const tl = gsap.timeline({{ paused: true }});
      tl.fromTo('#intro .wortmarke', {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }}, 0.2);
      tl.fromTo('#intro .titel', {{ opacity: 0, y: 40 }}, {{ opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }}, 0.5);
      tl.fromTo('#intro .unterzeile', {{ opacity: 0 }}, {{ opacity: 1, duration: 0.6 }}, 1.3);
      tl.to('#intro', {{ opacity: 0, duration: 0.4 }}, {max(INTRO_DAUER - 0.4, 0.2)});
{chr(10).join(anim)}
      tl.fromTo('#outro .schluss', {{ opacity: 0, y: 40 }}, {{ opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }}, {t_out + 0.2});
      tl.fromTo('#outro .marke, #outro .hinweis', {{ opacity: 0 }}, {{ opacity: 1, duration: 0.6, stagger: 0.15 }}, {t_out + 1.0});
      window.__timelines['main'] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
'''
(wurzel / "index.html").write_text(html, encoding="utf-8")
print(f"{dauer:.1f} s, Poster bei {iban_mitte:.1f} s")
