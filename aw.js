#!/usr/bin/env node

const LOGO = `
    _  _   _ _____ _____      _____ _  _ ___  
   /_\\| | | |_   _/ _ \\ \\    / /_ _| \\| |   \\ 
  / _ \\ |_| | | || (_) \\ \\/\\/ / | || .\` | |) |
 /_/ \\_\\___/  |_| \\___/ \\_/\\_/ |___|_|\\_|___/

`;

const fs   = require("fs");
const path = require("path");
const args = process.argv.slice(2);

let SRC_DIR  = "src";
let DIST_DIR = "dist";
let CSS_FILE = "autowind.css";
let CLASS_PREFIX = "a";

const SUCCESS_COLOR = "\x1b[32m";
const RESET_COLOR   = "\x1b[0m";
const CHECKMARK     = `${SUCCESS_COLOR}✔${RESET_COLOR}`;
const SEPARATOR     = "────────────────────────────────────────────────────────";

let atom_map  = new Map();
let atom_list = [];

const flag_map = {
  "--src": (val) => SRC_DIR = val,
  "--out": (val) => DIST_DIR = val,
  "--css": (val) => CSS_FILE = val,
  "--class": (val) => CLASS_PREFIX = val
};

for (let i = 0; i < args.length; i++) {
  const flag_handler = flag_map[args[i]];
  const next_arg = args[i + 1];
  if (flag_handler && next_arg) {
    flag_handler(next_arg);
    i++;
  }
}


/**
 * @param {string} dir - The directory to walk.
 * @param {string[]} files - The list of files to return.
 * @returns {string[]} A list of HTML files.
 * @description 
 * Walk the directory and return a list of HTML files, 
 * skipping directories that start with an underscore.
 */
function walk(dir, files = []) {
  for (const file of fs.readdirSync(dir)) {
    const full = path.join(dir, file);
    const stat = fs.statSync(full);

    if (stat.isDirectory()) {
      walk(full, files);
    } else if (file.endsWith(".html")) {
      files.push(full);
    }
  }
  return files;
}


/**
 * @param {string} style - The style to parse.
 * @returns {string[]} A list of declarations.
 * @description
 * Parse the style string and return a list of declarations.
 * For example, "display:flex;gap:8px;" will return ["display:flex", "gap:8px"].
 */
function parseStyle(style) {
  return style
    .split(";")
    .map(s => s.trim())
    .filter(Boolean);
}


/**
 * @param {string} decl - The declaration to get.
 * @returns {string} The atom class.
 * @description
 * Get the atom class for a declaration.
 * If the declaration is not in the map, add it and return the new atom class.
 */
function getAtom(decl) {
  if (!atom_map.has(decl)) {
    const id = CLASS_PREFIX + atom_list.length;
    atom_map.set(decl, id);
    atom_list.push(decl);
  }
  return atom_map.get(decl);
}


/**
 * @param {string} html - The HTML to process.
 * @returns {object} An object with the HTML, critical atoms, and all atoms.
 * @description
 * Process the HTML and return an object with the HTML, critical atoms, and all atoms.
 */
function processHTML(html) {
  let critical_atoms = new Set();
  let all_atoms = new Set();

  const style_regex = /<([a-zA-Z0-9-]+)([^>]*?)style="([^"]+)"([^>]*)>/g;

  html = html.replace(
    style_regex,
    (full, tag, before, style, after) => {
      const decls = parseStyle(style);
      const classes = decls.map(getAtom);

      const is_critical = full.includes("critical");

      classes.forEach(c => {
        all_atoms.add(c);
        if (is_critical) {
          critical_atoms.add(c);
        }
      });

      const existing_class_regex = /class="([^"]*)"/;
      const existing_class_match = (before + after).match(existing_class_regex);
      
      if (existing_class_match) {
        const existing_classes = existing_class_match[1].trim();
        const combined_classes = existing_classes 
          ? `${existing_classes} ${classes.join(" ")}`
          : classes.join(" ");

        const cleaned_before = before.replace(existing_class_regex, "");
        const cleaned_after  = after.replace(existing_class_regex, "");
        
        return `<${tag}${cleaned_before}class="${combined_classes}"${cleaned_after}>`;
      } else {
        return `<${tag}${before}class="${classes.join(" ")}"${after}>`;
      }
    }
  );
  return { html, critical_atoms, all_atoms };
}


/**
 * @param {Set<string>} set - The set of critical atoms.
 * @returns {string} The critical CSS.
 * @description
 * Build the critical CSS from the set of critical atoms.
 */
function buildCriticalCSS(set) {
  return [...set]
    .map(c => {
      const i = parseInt(c.slice(CLASS_PREFIX.length));
      return `.${c}{${atom_list[i]}}`;
    })
    .join("");
}


/**
 * @param {string} dir - The directory to ensure.
 * @returns {void}
 * @description
 * Ensure the directory exists.
 */
function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}


/**
 * @param {string} srcDir - The source directory.
 * @param {string} destDir - The destination directory.
 * @returns {void}
 * @description
 * Copy all files from the source directory to the destination directory.
 */
function copyAllFiles(srcDir, destDir) {
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  
  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    
    if (entry.isDirectory()) {
      ensureDir(destPath);
      copyAllFiles(srcPath, destPath);
    } else if (!entry.name.endsWith(".html")) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}


/**
 * @param {number} bytes - The number of bytes to format.
 * @returns {string} The formatted bytes.
 * @description
 * Format the bytes to a readable format.
 */
function formatBytes(bytes) {
  return (bytes / 1024).toFixed(1) + " kB";
}


/**
 * @returns {void}
 * @description
 * Autowind - build the project.
 * @example
 * autowind --src src --out dist --css autowind.css
 * autowind --src src --out dist
 * autowind --src dist --out dist
 */
function main() {
  console.log(SEPARATOR);
  console.log(LOGO);
  console.log(SEPARATOR);

  const t0 = performance.now();

  ensureDir(DIST_DIR);

  if (SRC_DIR !== DIST_DIR) {
    copyAllFiles(SRC_DIR, DIST_DIR);
  }

  console.log(`${CHECKMARK} Walking HTML files…`);

  const files = walk(SRC_DIR);

  let outputs = [];
  let all_critical_atoms = new Set();
  let all_non_critical_atoms = new Set();
  let totalDeclarations = 0;

  for (const file of files) {
    const html = fs.readFileSync(file, "utf8");
    const style_regex = /style=['"]([^'"]+)['"]/g;
    let match;
    
    while ((match = style_regex.exec(html)) !== null) {
      const style = match[1];
      totalDeclarations += parseStyle(style).length;
    }
    
    const result = processHTML(html);

    outputs.push({
      file,
      ...result
    });

    result.critical_atoms.forEach(atom => all_critical_atoms.add(atom));
    result.all_atoms.forEach(atom => {
      if (!result.critical_atoms.has(atom)) {
        all_non_critical_atoms.add(atom);
      }
    });
  }

  console.log(`${CHECKMARK} ${files.length} files processed`);
  console.log(`${CHECKMARK} ${totalDeclarations} declarations → ${SUCCESS_COLOR}${atom_list.length} atoms${RESET_COLOR}`);

  const only_critical_atoms = new Set(
    [...all_critical_atoms].filter(atom => !all_non_critical_atoms.has(atom))
  );

  const fullCSS = atom_list
    .map((decl, i) => {
      const atomClass = CLASS_PREFIX + i;
      if (only_critical_atoms.has(atomClass)) {
        return "";
      }
      return `.${atomClass}{${decl}}`;
    })
    .filter(Boolean)
    .join("");

  const cssPath = path.join(DIST_DIR, CSS_FILE);
  fs.writeFileSync(cssPath, fullCSS);
  
  const cssSize = fs.statSync(cssPath).size;

  let pagesWithCritical = 0;

  for (const out of outputs) {
    const rel = path.relative(SRC_DIR, out.file);
    const distFile = path.join(DIST_DIR, rel);

    ensureDir(path.dirname(distFile));

    const critical = buildCriticalCSS(out.critical_atoms);
    
    if (critical) {
      pagesWithCritical++;
    }
    
    const inject = critical 
      ? `<style>${critical}</style>
    <link rel="preload" href="/${CSS_FILE}" as="style" onload="this.onload=null;this.rel='stylesheet'">
    <noscript><link rel="stylesheet" href="/${CSS_FILE}"></noscript>`
      : `<link rel="preload" href="/${CSS_FILE}" as="style" onload="this.onload=null;this.rel='stylesheet'">
    <noscript><link rel="stylesheet" href="/${CSS_FILE}"></noscript>`;

    const finalHTML = out.html.replace(
      "</head>",
      inject + "\n</head>"
    );

    fs.writeFileSync(distFile, finalHTML);
  }

  const elapsedSec = (performance.now() - t0) / 1000;

  if (pagesWithCritical > 0) {
    console.log(`${CHECKMARK} Critical CSS inlined: ${SUCCESS_COLOR}${pagesWithCritical} pages${RESET_COLOR}`);
  }

  console.log(`${CHECKMARK} ${CSS_FILE} → ${SUCCESS_COLOR}${formatBytes(cssSize)}${RESET_COLOR}`);
  console.log(SEPARATOR);
  console.log(`${CHECKMARK} AUTOWIND build complete - finished in: ${SUCCESS_COLOR}${elapsedSec.toFixed(4)}s${RESET_COLOR}`);
  console.log(SEPARATOR);
}

main();