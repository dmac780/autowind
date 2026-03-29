# Autowind

Autowind is a CLI tool that extracts inline style attributes into atomic CSS classes and emits a deduplicated CSS bundle. It is designed to keep developers in the 
familiarity of CSS while outputting extremely lean optimized code. It enables lightning-fast development for landing pages, documentation sites, and static sites.

Autowind integrates seamlessly with preprocessor tools in your build step such as Vite, or any tool that outputs HTML. It processes your HTML by cleaning up inline 
styles, deduplicating them into atomic CSS classes, minifying the output, and allowing asynchronous loading. You can optionally mark critical atoms with the `critical` 
attribute, which inlines them in a page-level `<style>` tag without polluting the main CSS bundle.

## Features

- **Zero dependencies**     - Pure Node.js, no external packages
- **Atomic CSS extraction** - Converts inline styles to deduplicated atomic classes
- **Critical CSS**          - Mark elements as `critical` to inline their styles per-page
- **Smart deduplication**   - Excludes critical-only atoms from the main CSS bundle
- **Flexible CLI**          - Configure source, output, and CSS filename via flags

## Installation

```bash
npm install autowind-js
```

Or use directly with npx:

```bash
npx autowind
```

## Usage

### Basic usage

```bash
npx autowind
```

This processes HTML files in `src/` and outputs to `dist/` with `autowind.css`.

### Custom directories

```bash
npx autowind --src src --out dist
```

### Post-process existing build output

```bash
npx autowind --src dist --out dist
```

This processes HTML in place (useful after Vite/webpack builds).

### Custom CSS filename

```bash
npx autowind --src src --out dist --css styles.css
```

### Customize Atomic Class Prefix

```bash
npx autowind --src dist --out dist --class myclassname
```

### Integration with build tools

Add to your `package.json`:

```json
{
  "scripts": {
    "build": "vite build && autowind --src dist --out dist"
  }
}
```

## Configuration

| Flag      | Default         | Description                                                      |
|-----------|-----------------|------------------------------------------------------------------|
| `--src`   | `src`           | Source directory to process HTML files.                          |
| `--out`   | `dist`          | Output directory where processed files and CSS are written.      |
| `--css`   | `autowind.css`  | Output filename for the generated CSS bundle.                    |
| `--class` | `a`             | Generated atomic class prexfix (example: a0, a1, a2)             |

## Critical CSS

Mark any element as critical to inline its styles in a page-level `<style>` tag:

```html
<header style="background:#000; padding:20px;" critical>
  <!-- This element's styles will be inlined in <head> -->
</header>
```

**Smart deduplication:** Atoms used exclusively in critical contexts are **inlined** per page, per definition, and removed from `autowind.css`. Atoms that are also used non-critically on other pages remain in `autowind.css` to ensure those pages render correctly, even if they are duplicated in the critical inline CSS.

## How it works

1. **Scan** - Walks your source directory for HTML files
2. **Extract** - Finds all `style="..."` attributes and parses declarations
3. **Atomize** - Creates atomic classes (e.g., `a0`, `a1`) for each unique declaration
4. **Deduplicate** - Generates a single CSS bundle with no duplicate rules
5. **Inline critical** - Inlines critical styles per-page for instant render
6. **Optimize** - Removes critical-only atoms from the main bundle

### Example transformation

**Before (source):**

```html
<div style="display:flex; gap:16px;">
  <button style="padding:10px; background:blue;">Click</button>
  <button style="padding:10px; background:red;">Cancel</button>
</div>
```

**After (dist):**

```html
<div class="a0 a1">
  <button class="a2 a3">Click</button>
  <button class="a2 a4">Cancel</button>
</div>
```

**Generated CSS:**

```css
.a0{display:flex}.a1{gap:16px}.a2{padding:10px}.a3{background:blue}.a4{background:red}
```

Notice `padding:10px` is only defined once as `.a2` and reused.


## License

MIT