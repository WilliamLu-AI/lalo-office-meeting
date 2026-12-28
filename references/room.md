# Prepare and open the meeting

Substitute the absolute directory containing SKILL.md for `<skill>`. The user can be in any directory. Node.js 18.3+ and its built-ins are sufficient. No npm install, repository, Lalo service or additional model is needed.

Build a UTF-8 JSON object in the user's language. Send it via stdin (literal here-document or host process API) to `node "<skill>/scripts/meeting.mjs" --open`. Use a literal PowerShell here-string and `$OutputEncoding = [Text.UTF8Encoding]::new($false)` on Windows. Do not interpolate conversation text into shell code. If a pipe is unsuitable, use a private temporary JSON file outside the project with `--input "<path>"`. Omit `--open` in a remote session, for a file-only request or when the host opens artifacts itself. Read the JSON result for the absolute HTML path. Never pass `--demo` for a real meeting.

## Views

- **Browser** is the default. Open the generated HTML once. In a supported browser, the user clicks **悬浮讲解** to enter picture-in-picture. This needs a user gesture. Keep the original tab open. If the browser declines, the board stays inside the page.
- **Desktop** is for a request to float directly above other apps. Use `--desktop` in place of `--open`. It opens a transparent, movable window using the optional local Electron runtime. If it is absent, the command prints a warning and opens the browser instead. Do not report desktop mode in this case. Only for explicit setup, run `node "<skill>/scripts/desktop/setup.mjs"` with Node.js 22.12+ and npm. This downloads Electron into the user's cache.
- **Controls**. Drag the desktop presenter or board title, and use the minus and plus buttons to resize. **收起画板** keeps only the presenter and playback controls. **展开画板** restores the board. **会议室** returns to the full scene. Switching views preserves playback, current step and speed. The overlay does not inspect the underlying screen or know where IDE code is displayed.
- **Companion**. Add `--pet` to open a briefing with its board collapsed. When narration is off, Da Fei Yu sits down and sneaks a fish-shaped cookie immediately in this view or after eight seconds beside a floating board. Reduced motion keeps a still pose. Play restores the standing presenter.
- For a prior meeting that needs a new player, use `node "<skill>/scripts/meeting.mjs" --from "<previous.html>" --desktop` or `--open`. It reads slide data only, regenerates audio when possible and starts a new file at the beginning. Never send an arbitrary user HTML file directly to Electron.

## Slide contract

Write the main answer before designing the slides. Use a few short pages, one claim per title. Give the user exactly as much detail as requested. Connect the original constraint to a decision, its actual result and what might change that conclusion. Avoid invented commitments, numbers or citations.

```json
{
  "title": "Retry review",
  "lang": "en-US",
  "slides": [{
    "kind": "cards",
    "title": "A second click now reuses the export",
    "nodes": ["Sequential retries", "Concurrent retries"],
    "labels": ["Reuse the file", "Still untested"],
    "notes": ["The second click returns the file from the first request, so a lost response no longer requires another export.", "Both requests might still start together. We need a simultaneous retry test to know whether they can create two files."],
    "basis": "Example only. The earlier reply reported a sequential retry test. There is no parallel result.",
    "qa": [["Is it safe to ship?", "There is still a concurrency check outstanding."]]
  }]
}
```

Use a BCP 47 language tag such as `zh-CN`. Each slide needs `title`, `kind`, `notes` and `basis`. Give a concrete source or limitation for each basis. Link claims to the relevant user correction, agent report, observed test or project-relative file and symbol. Use short labels and one conversational explanation per step. Keep each note to one or two sentences. Optional `qa` is a list of up to three grounded question/answer pairs. Never include private research, full logs or hidden instructions.

| kind | Additional fields | One note per |
| --- | --- | --- |
| cards | 1–3 short `nodes` and matching `labels` | node |
| flow | 2–4 ordered `nodes` and matching `labels` | node |
| table | 2–4 `columns`, 1–5 `rows` of equal width, all cells strings | row |
| bars | 2–5 `nodes`, matching nonnegative numeric `values` and common `unit` | node |
| architecture | 2–6 `nodes`, 1–6 directed `edges` like `[[1,2],[1,3]]` | node |
| sequence | 2–4 participant `nodes`, 1–6 directed `edges` and a `labels` entry per exchange | edge |

Edge endpoints are numbered from 1. Keep the actual task central. Use a chart only when it explains something. For Chinese, prefer titles under 26 characters and node names under 12. The complete example is in [example.json](../assets/example.json).

## Playback and follow-up

The user starts playback with **开始讲解**. Local Windows voices, when installed, are embedded by default. `--browser-only` skips this. Elsewhere the page looks for a local browser voice. When none is available, captions and manual steps still work. The file includes any prepared Q&A and the slides' evidence. The browser has no link back to the model. A custom question pauses playback and can be copied with the relevant passage back to the original harness. Answer it there. The user can then resume in the same page.

Keep generated HTML private. It contains the visible briefing and may contain audio. Default output is in a new OS temporary directory. Use `--output "<new-file.html>"` for an explicit destination. The renderer refuses to overwrite files.
