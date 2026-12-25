import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdtempDisposableSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [name, authorTool, host, publisher, publisherSdk, output, mechanisms] = process.argv.slice(2);
const packages = ['mechanisms', 'organic-growth', 'safe-frame', 'joint-motion', 'sections'];
assert(
	packages.includes(name) && authorTool && host && publisher && publisherSdk && output,
	'Pass the package name, Golden CLI, host SDK JSON, Previs archive, Previs SDK directory and archive output'
);

using isolated = mkdtempDisposableSync(join(tmpdir(), 'previs-addon-'));
cpSync(join(import.meta.dirname, '..', 'packages', name), isolated.path, { recursive: true });

const args = ['--host', resolve(host), '--dependency', resolve(publisher)];
if (name === 'sections') {
	assert(
		mechanisms,
		'Provide the Mechanism Kit archive as the final argument when packing sections'
	);
	args.push('--dependency', resolve(mechanisms));
} else if (name !== 'safe-frame') {
	copyFileSync(join(resolve(publisherSdk), 'arguments.ts'), join(isolated.path, 'arguments.ts'));
}

function run(argv) {
	execFileSync(process.execPath, [resolve(authorTool), ...argv, ...args], { stdio: 'inherit' });
}

run(['pack', isolated.path, '--out', resolve(output)]);
if (existsSync(join(isolated.path, 'tests', 'cases.json'))) run(['test', isolated.path]);
