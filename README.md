# Pipe organ workshop

Design a pipe organ from leftover PVC pipe, hear it, then print a cut sheet and build it.

![The workshop with the starter organ](docs/workshop.png)

It runs in a web browser, with no build step and nothing to install. Change a pipe and the 3D view, the note, the airflow and the cut list all follow.

A nine-step tour opens on your first visit and shows you where everything is. The **Tour** button runs it again.

## What you can do

- **Start from a design** or build your own, up to 30 pipes. There are six to try, including deep folded bass, every semitone, and a pentatonic one with no wrong notes.
- **Add a pipe by note or by size.** Pick a note from C1 to C7 and it chooses the diameter, the length, whether to cap it, and how many bends it needs. Or pick a common Australian PVC size.
- **Fold long pipes** up to three times with 90° elbows, so low notes fit under a ceiling.
- **Shape the mouth.** Set the cut-up, air slot and mouth width, and see whether the pipe should speak, sound breathy or overblow.
- **Add key holes** so one pipe can play several notes.
- **Set up the wind.** Enter your blower's figures, then size the spill hole or weighted flap.
- **Play it** with the on-screen keys, by tapping the pipes, or on a computer keyboard. Q is the lowest note, and the notes rise along that row, then along the A and Z rows. Each on-screen key shows its letter.
- **See the air** inside each sounding pipe.

| Folded bass pipes with the air showing | Adding a pipe on a phone | The tour |
| --- | --- | --- |
| ![Folded pipes with the air column visible](docs/folded-air.png) | ![Choosing a pipe by its note](docs/add-a-pipe.png) | ![A step of the guided tour](docs/tour.png) |

## Print a cut sheet

Open **Cut list** and choose **Save the PDF cut sheet**. The A4 PDF is made from your design and has:

- a scale drawing, shopping list and wind box measurements
- every piece to cut, with 3% extra on each pipe for tuning
- a page for each pipe, with marks to measure and full-size paper templates for the mouth and the slot plate

Print at 100%, not "fit to page". Each pipe page has a 100 mm line to check with a ruler.

![Pages from a cut sheet](docs/cut-sheet.png)

## Run it

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

Then go to <http://localhost:8000>. You need an internet connection, because three.js, jsPDF and the fonts load from public CDNs. Your designs are saved in your own browser. To move one to another device, copy its text from the **Designs** tab.

## What to trust

No pipe from this simulator has been built and measured yet.

| Result | How it is worked out | How far to trust it |
| --- | --- | --- |
| Pitch | Standard pipe acoustics, with corrections for the mouth, open end and key holes | Expect about half a semitone before trimming |
| Airflow and box pressure | Standard jet and fan formulas | Good if your blower's figures are right |
| Bends | A small correction for air cutting the corner | Calculated only. Elbow radius is assumed to be 0.75 × the pipe's outside diameter, so measure yours |
| Whether it speaks, tone, loudness | Rules of thumb | A guide. Build one test pipe first |

Outside diameters are for Australian DWV (drain and waste) and pressure pipe. Makers vary, so measure your offcuts and enter the real sizes.

## Building safely

- Wear a mask and eye protection when you cut, drill or file PVC, and don't heat it.
- Use solvent cement somewhere well ventilated, and only after the pipe speaks.
- Keep fingers, hair and cords away from the blower inlet, and unplug it before you work on the box.
- Give spare air a way out. A blower feeding a sealed box can overheat.
- Strap folded and tall pipes to the frame.

## The code

Plain JavaScript, loaded in this order:

| File | What it does |
| --- | --- |
| `physics.js` | All the formulas and pipe geometry. No page code, so it also runs in Node |
| `audio.js` | Makes the pipe sounds with Web Audio |
| `scene.js` | The 3D view, using three.js r128 |
| `cutsheet.js` | Turns a design into a PDF, using jsPDF 2.5.1 |
| `app.js` | The design itself, the controls, the keys and saving |
| `tools/pages.mjs` | Makes `guide.html`, `sitemap.xml`, `llms.txt` and `robots.txt`. Run `node tools/pages.mjs` after changing `physics.js` |
| `tour.js` | The guided tour. Its steps are a list at the top of the file |

## Licence

[MIT](LICENSE)
