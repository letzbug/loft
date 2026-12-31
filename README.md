# Frank G’s Loft

Ein begehbares 3D-Loft im New Yorker Industriestil am Bergsee. Jahreszeit, Uhrzeit und Wetter wechseln, die Jukebox legt Platten auf und spielt Spotify, im 86-Zoll-Fernseher und im 32-Zoll-Monitor laufen Filme, YouTube und eigene Seiten.

![Blick ins Loft](vorschau.jpg)

## 1. Auf GitHub Pages stellen

1. Neues Repository anlegen (öffentlich, wenn du den kostenlosen Tarif nutzt).
2. **Add file → Upload files** wählen und den **Inhalt** dieses Ordners hineinziehen, samt Unterordnern. `index.html` muss ganz oben im Repository liegen.
3. **Commit changes** drücken.
4. **Settings → Pages**: Quelle **Deploy from a branch**, dann `main` und `/ (root)`, und speichern.
5. Nach ein, zwei Minuten steht das Loft unter `https://DEINNAME.github.io/REPOSITORY/`.

Ein Doppelklick auf `index.html` am eigenen Rechner reicht nicht, der Browser blockiert dabei das Laden der Dateien.

## 2. Jukebox mit Spotify verbinden (einmalig)

1. [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) öffnen, mit dem Premium-Konto anmelden, **Create app** wählen.
2. Als **Redirect URI** genau die Adresse des Lofts eintragen, mit Schrägstrich am Ende: `https://DEINNAME.github.io/REPOSITORY/`. Im Loft steht sie unter **Platten → Jukebox fest mit Spotify verbinden** zum Kopieren.
3. **Web API** und **Web Playback SDK** anhaken, speichern.
4. Die **Client ID** kopieren und im Loft an derselben Stelle einfügen, dann **Mit Spotify verbinden**.

Die Client ID ist kein Geheimnis und darf ins öffentliche Repository. Das **Client Secret** gehört niemals dorthin, das Loft braucht es nicht. Das Passwort wird nur auf der Seite von Spotify eingegeben.

Spotify lässt für private Apps höchstens fünf Personen zu, jede muss im Dashboard unter **User Management** stehen. Wer nicht eingetragen ist, bekommt Spotifys eigenen Einbett-Spieler und drückt dort selbst auf Play.

## 3. Playlists, Seiten und Filme fest hinterlegen

Alles, was du im Loft einträgst, merkt sich zuerst nur dein Browser. Damit es überall da ist, gibt es im Loft zwei Knöpfe, die fertige Dateien erzeugen. Leg sie im Repository neben `index.html` und ersetz die alten:

- `playlists.json`: dein Plattenregal
- `einstellungen.json`: Client ID, Adressen deiner Seiten, YouTube-Favoriten, Ort fürs Wetter

`playlists.json` lässt sich auch von Hand schreiben:

```json
{ "playlists": [ { "titel": "Jukebox-Abend", "notiz": "Rock’n’Roll", "link": "https://open.spotify.com/playlist/…" } ] }
```

Eigene Filme, die du veröffentlichen darfst, legst du als MP4 in einen Ordner `filme/` und trägst sie in `einstellungen.json` ein. GitHub nimmt je Datei höchstens 100 MB, beim Hochladen im Browser 25 MB:

```json
"filme": [ { "titel": "Werkstatt-Rundgang", "adresse": "filme/werkstatt.mp4" } ]
```

Mit `"wetterOrt": null` fragt das Loft kein echtes Wetter mehr ab. Sonst holt es die aktuelle Lage für den eingetragenen Ort bei [Open-Meteo](https://open-meteo.com).

## iPad und Handy als Fenster in den Raum

Auf dem iPad, iPhone oder Android-Gerät gibt es den Knopf **Schwenken**, auf der Startseite heißt er **Eintreten und schwenken**. Danach schaust du dorthin, wohin du das Gerät hältst: nach rechts, links, oben, unten oder einmal ganz herum.

1. Beim ersten Mal fragt Safari, ob die Seite Bewegung und Ausrichtung lesen darf. Tippe auf **Erlauben**. Die Adresse muss mit `https://` anfangen.
2. Das Bild, das du beim Start siehst, bleibt vor dir, egal wie schräg du das Gerät gerade hältst.
3. Mit einem Finger ziehst du den Raum weiter, ohne dich selbst zu drehen. Zwei Finger auseinander: ein paar Schritte vorwärts.
4. Über **Umsehen** springst du an einen anderen Ort und schwenkst dort weiter. Noch einmal **Schwenken** beendet es.

Am ruhigsten ist das Bild, wenn du am Gerät die Ausrichtungssperre einschaltest. Der Knopf erscheint nur auf Geräten mit Lagesensor.

## Mit der VR-Brille

Das Loft läuft im Browser der Meta Quest, ohne App und ohne Installation:

1. In der Brille den Browser öffnen und die Adresse des Lofts eingeben. Sie muss mit `https://` anfangen, bei GitHub Pages ist das so.
2. **Mit der VR-Brille eintreten** drücken und erlauben, wenn der Browser fragt. Der Knopf erscheint nur, wenn eine Brille da ist.

| Was | Controller | Hände |
| --- | --- | --- |
| Hingehen | auf den Boden zeigen, Trigger drücken und loslassen | zeigen und Finger zusammenkneifen |
| Gehen und Drehen | linker Stick, rechter Stick | |
| Nächste Platte, Kamin, Licht, Hinsetzen | auf das Ding zeigen und Trigger | zeigen und kneifen |
| Tafel mit allem | Taste A, B, X oder Y | nach oben in die Luft kneifen |

Filme vom Gerät wählst du im Browser aus, bevor du in VR eintrittst, dann laufen sie auf dem Fernseher weiter. Webseiten und YouTube kann der Browser in VR nicht im Raum zeigen, die Bank am See gibt es nur ohne Brille. Am Rechner geht es auch mit einer Brille, die per Kabel oder Funk verbunden ist.

## Bedienung

Ziehen dreht, Mausrad oder zwei Finger zoomen. Antippen geht bei Jukebox, Kamin, Lampen, Sofa, Fernseher, Schreibtisch, Bild, Balkontür und vom Balkon aus bei der Bank.

| Taste | Wirkung |
| --- | --- |
| Leertaste | Jukebox anhalten und weiter, beim Filmschauen den Film |
| Esc | Tafel schließen, aufstehen |

**DVD:** Am Rechner in einem Player abspielen, dann im Loft **Bildschirme → Fenster vom Rechner zeigen**. Kopiergeschützte Dienste zeigen dabei oft nur Schwarz.

**Eigene Seiten im Bildschirm:** Sie müssen das Einbetten erlauben. Seiten auf deinem GitHub tun das von selbst, viele große Portale verbieten es.

## Dateien

- `index.html`, `app.js`: Oberfläche und Bedienung
- `loft.js`, `loft.json`: 3D-Szene
- `ton.js`: Raumklang, Kamin, Wetter, Plattenwechsler
- `spotify.js`: Anmeldung und Lautsprecher
- `schirme.js`: Fernseher und Monitor
- `bild/`, `licht/`, `sicht/`: Oberflächen, berechnetes Licht, Aussicht
- `ton/`: die fünf Hausplatten
- `bibliothek/`, `schrift/`: three.js und Schriften, lokal

## Quellen

Siehe [LIZENZEN.md](LIZENZEN.md).
