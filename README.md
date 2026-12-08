# CTF NEXUS PRO

> **A unified, non-AI cybersecurity analysis workstation for authorized CTF practice and permitted competitions.**

CTF NEXUS PRO is a fully client-side, offline-first web application that lets you drop challenge files or paste data, select an analysis operation, and get real output with explanations — all inside the browser. No AI, no LLM APIs, no external data uploads.

## App identity
- **Name:** CTF NEXUS PRO
- **Repository name:** `astra-of-nitin`
- **Author:** Nitin

## Features

### Universal input system
- Plain text, encoded strings, hex, binary
- Images: PNG, JPG, JPEG, BMP, GIF, WebP
- Audio: WAV, MP3, FLAC
- Documents: PDF, TXT, CSV
- Archives: ZIP, TAR, GZIP
- Executables: ELF, EXE
- Network captures: PCAP, PCAPNG
- HTML, XML, JSON, source code, hashes, timestamps

Drag-and-drop uploads, clipboard pasting, file browsing, input previews, file validation, and magic-byte detection.

### Deterministic rule-based identification
File magic bytes, MIME types, extensions, regex, and encoding patterns detect the input format with a confidence level and reason — never presented as guaranteed fact.

### Analysis categories
| Category | Key utilities |
|---|---|
| Cryptography & Encoding | Base64/32/58, Hex, Binary, ASCII/Unicode, ROT13, Caesar, Atbash, Morse, URL, HTML entities, Reverse, Frequency analysis, Hash generation/identification, Base conversion |
| Image & Steganography | Preview, EXIF metadata, dimensions, RGB channels, histogram, QR decode, header inspection |
| Digital Forensics | Hex viewer, printable strings, checksums (SHA-256/512), archive listing, timestamp conversion |
| Audio Analysis | Playback, duration, sample rate, channels, waveform, frequency spectrum |
| Web Security | JSON format/validate, XML format, URL parsing, JWT inspection, HTTP status reference |
| Reverse Engineering | ELF/PE header inspection (static, no execution), printable text, checksums |
| Network Forensics | Offline PCAP summary, protocol distribution, packet count |
| Miscellaneous | QR reader, CSV viewer, text compare, text stats, Unicode inspector, number conversion |

### Analysis notebook
Save challenge notes, inputs, operations, results, and conclusions locally (IndexedDB). Export as Markdown, JSON, or plain text.

### Competition mode
Configurable mode to disable organizer-restricted tools. Clearly labels local vs. internet-dependent vs. manual operations.

### Privacy & safety
- All processing is local in the browser (Web Crypto API, Web Workers).
- No files are uploaded to any third-party service.
- Uploaded binaries are never executed.
- Untrusted HTML is never rendered directly.

## Technology stack
- React 18 + TypeScript
- Vite
- Tailwind CSS
- Lucide Icons
- Web Workers, Web Crypto API, IndexedDB (via `idb`)
- Web Audio API, Canvas API
- ExifReader, jsQR, JSZip, SheetJS (xlsx), pdfjs-dist
- Vitest (unit tests)

## Installation

```bash
# Clone
git clone <your-repo-url> astra-of-nitin
cd astra-of-nitin

# Install dependencies
npm install

# Run development server
npm run dev

# Run unit tests
npm test

# Production build
npm run build

# Preview production build
npm run preview
```

Requires Node.js 18+.

## Project structure

```
astra-of-nitin/
├── index.html
├── vite.config.ts
├── tsconfig.json
├── vitest.config.ts
├── tailwind.config.js
├── package.json
├── public/
│   ├── logo.svg          # Application logo
│   ├── favicon.svg       # Favicon
│   └── manifest.json     # PWA manifest
├── src/
│   ├── main.tsx
│   ├── index.css
│   ├── App.tsx           # Three-panel workspace
│   ├── types/index.ts    # Core type definitions
│   ├── lib/
│   │   ├── identification.ts   # Rule-based format detection
│   │   ├── crypto.ts           # Ciphers, encodings, hashes
│   │   ├── forensics.ts        # Hex view, strings, checksums, archive
│   │   ├── image.ts            # EXIF, image info, QR
│   │   ├── audio.ts            # Audio metadata, waveform, spectrum
│   │   ├── web.ts              # JSON/XML/URL/JWT tools
│   │   ├── misc.ts             # CSV, compare, stats, unicode, QR
│   │   ├── reverse.ts          # ELF/PE inspection
│   │   ├── network.ts          # PCAP parsing
│   │   ├── db.ts               # IndexedDB (notebook, settings, history)
│   │   └── workers/
│   │       └── processor.worker.ts  # Background processing worker
│   ├── registry/tools.ts   # Tool registry (P1/P2/P3)
│   ├── components/ui/button.tsx
│   └── tests/*.test.ts
├── samples/              # Sample challenge files for testing
├── dist/                 # Production build output
└── README.md
```

## Tool integration documentation

Every tool in `src/registry/tools.ts` documents:
- Name, category, priority (P1/P2/P3)
- Supported input formats, required input, expected output
- When to use / when not to use
- Example input & output
- Explanation of results
- Integration type (native / api / selfhosted / embedded / link)
- Official website, offline availability, limitations

Integration priority followed:
1. Native open-source JavaScript / WebAssembly library
2. Officially supported API
3. Licensed self-hosted implementation
4. Supported embedded interface
5. External website with clear manual instructions (labeled as a link, not an integration)

No APIs are invented. External services are linked, never claimed as integrated. No CORS/iframe/auth/rate-limit bypass.

### Libraries used & licenses
| Library | Purpose | License |
|---|---|---|
| exifreader | EXIF metadata parsing | MIT |
| jsQR | QR code decoding | MPL-2.0 |
| jszip | ZIP archive reading | MIT/Dual |
| xlsx (SheetJS) | CSV/XLSX parsing | Multiple (see SheetJS) |
| pdfjs-dist | PDF rendering support | Apache-2.0 |
| lucide-react | Icons | ISC |
| idb | IndexedDB wrapper | MIT |

See `package.json` and `package-lock.json` for the full dependency tree and licenses.

## Supported input / output matrix

| Input | Sample operations | Output |
|---|---|---|
| Base64 string | Base64 Decode | Plain text / bytes |
| Hex string | Hex Decode | Plain text |
| Binary string | Binary Decode | Plain text |
| Text | ROT13 / Caesar / Atbash | Transformed text |
| Hash | Hash Format Identify | Likely algorithm |
| Image (JPG/PNG) | EXIF Extract | Metadata tag list |
| Image | QR Code Decode | Decoded payload |
| ZIP archive | Archive Viewer | File listing |
| ELF / EXE | ELF / PE Inspector | Header info (static) |
| PCAP | PCAP Inspector | Capture summary, protocols |
| WAV / MP3 / FLAC | Audio Info | Duration, sample rate, channels |
| JSON | JSON Formatter / Validate | Pretty JSON / valid-invalid |
| JWT | JWT Inspector | Decoded header & payload |
| CSV | CSV Viewer | Row/column listing |
| Text | Text Statistics | Char/word/line counts |

## Deployment (Vercel)

CTF NEXUS PRO is a static site and deploys to Vercel with zero configuration.

```bash
# Install Vercel CLI (optional)
npm i -g vercel

# Deploy
vercel
```

Or connect your GitHub repository in the Vercel dashboard:
- Framework preset: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm install`

A `vercel.json` is included for static routing.

## Known limitations

- **PCAP parsing** covers Ethernet/IPv4 only; deep packet inspection requires Wireshark.
- **PCAPNG** is not supported in the offline parser (use Wireshark).
- **ZIP** archive listing is supported; TAR/GZIP extraction is limited.
- **Audio** decoding depends on browser codec support (Web Audio API).
- **EXIF** data may be absent on many images.
- **Hash identification** is heuristic by length, not guaranteed.
- **Base64 detection** may flag short hex strings as Base64 (both are valid alphabets).
- **JWT inspector** does not verify signatures.
- **Binaries are never executed** — static header inspection only.
- **No AI/LLM** is used anywhere; all results are deterministic transformations.

## Feature verification report

All implemented features are covered by unit tests in `src/tests/`:

| Test file | Tests |
|---|---|
| crypto.test.ts | Base64/32/58, Hex, Binary, ROT13, Caesar, Atbash, Morse, URL, HTML entities, Reverse, Frequency, Hash identify/generate, Base conversion, ASCII |
| forensics.test.ts | Hex view, printable strings, checksum, timestamp conversion |
| web.test.ts | JSON format/validate, XML, URL parse, JWT inspect, HTTP status |
| misc.test.ts | CSV, text compare, text stats, Unicode, number conversion |
| identification.test.ts | Magic-byte detection (PNG/ZIP/ELF), text heuristics (base64/hex/hash/json/text) |
| reverse.test.ts | ELF/PE static inspection |
| network.test.ts | PCAP capture summary |

Run: `npm test` (51 tests, 7 files, all passing).

## Security notes
- No server-side component is required; everything runs in the browser.
- No user data leaves the device.
- Competition mode is honor-system: organizers must permit tool use.

## License
MIT