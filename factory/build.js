#!/usr/bin/env node
'use strict';

/*
 * Builds the Battle Factory page into dist/factory, a self-contained folder that can be hosted
 * as is. Only the files the page refers to are copied.
 *
 *   node factory/build        compile calc/ and build the page
 *   node factory/build view   build the page only
 */
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist', 'factory');

if (process.argv[2] !== 'view') {
	require('child_process').execSync('npm --prefix calc/ run compile', {cwd: root, stdio: 'inherit'});
}

// ./calc/* comes from the compiled calc, ./css, ./img and ./js from upstream's UI, the rest from here
function source(file) {
	if (file.startsWith('calc/')) return path.join(root, 'calc', 'dist', file.slice('calc/'.length));
	if (/^(css|img|js)\//.test(file)) return path.join(root, 'src', file);
	return path.join(__dirname, file);
}

function copy(file) {
	let contents = fs.readFileSync(source(file));
	if (file.endsWith('.js')) {
		contents = Buffer.from(contents.toString('utf8').replace(/^exports.* = void 0;\r?$/gm, ''));
	} else if (file.endsWith('.css')) {
		for (const [, url] of contents.toString('utf8').matchAll(/url\(['"]?([^'")]+)['"]?\)/g)) {
			if (!/^(data:|https?:|\/\/|#)/.test(url)) copy(path.posix.join(path.posix.dirname(file), url.replace(/[?#].*/, '')));
		}
	}
	const dest = path.join(out, file);
	fs.mkdirSync(path.dirname(dest), {recursive: true});
	fs.writeFileSync(dest, contents);
	return crypto.createHash('md5').update(contents).digest('hex').slice(0, 8);
}

fs.rmSync(out, {recursive: true, force: true});
fs.mkdirSync(out, {recursive: true});
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8')
	.replace(/(src|href)="\.\/([^"?]+)\??"/g, (_, attr, file) => `${attr}="./${file}?${copy(file)}"`);
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('Built ' + path.relative(root, path.join(out, 'index.html')));
