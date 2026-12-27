import { defineExtension, type FeatureContracts } from '@golden/sdk';

type Check = FeatureContracts['studio.previs.check@1'];
type Camera = Check['input']['samples'][number]['camera'];
type Bounds = Check['input']['samples'][number]['targets'][number]['bounds'];
type Diagnostic = Check['output']['diagnostics'][number];
type Vec = readonly number[];
const dot = (a: Vec, b: Vec) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const subtract = (a: Vec, b: Vec) => a.map((n, i) => n - b[i]!);
const cross = (a: Vec, b: Vec) => [
	a[1]! * b[2]! - a[2]! * b[1]!,
	a[2]! * b[0]! - a[0]! * b[2]!,
	a[0]! * b[1]! - a[1]! * b[0]!
];
const unit = (v: Vec) => {
	const length = Math.hypot(...v);
	return length > 0 ? v.map((n) => n / length) : undefined;
};

function project(camera: Camera, bounds: Bounds, margin: number) {
	const forward = unit(subtract(camera.aim, camera.eye));
	if (!forward) return { kind: 'degenerate' } as const;
	const upAxis = Math.abs(forward[1]!) < 0.999 ? [0, 1, 0] : [0, 0, 1];
	const right = unit(cross(upAxis, forward))!;
	const up = cross(forward, right);
	const slope = Math.tan((camera.fovYDeg * Math.PI) / 360);
	const halfSafeFrame = 1 - 2 * margin;
	let horizontal = 0;
	let vertical = 0;
	let depth = Infinity;
	for (const x of [-1, 1]) {
		for (const y of [-1, 1]) {
			for (const z of [-1, 1]) {
				const offset = [x, y, z].map(
					(sign, i) => bounds.center[i]! + (sign * bounds.size[i]!) / 2 - camera.eye[i]!
				);
				const distance = dot(offset, forward);
				depth = Math.min(depth, distance);
				if (distance <= 0) continue;
				const halfHeight = distance * slope;
				horizontal = Math.max(
					horizontal,
					Math.abs(dot(offset, right)) / (halfHeight * camera.aspect)
				);
				vertical = Math.max(vertical, Math.abs(dot(offset, up)) / halfHeight);
			}
		}
	}
	if (depth <= 0) return { kind: 'eye-plane', depth } as const;
	return {
		kind: 'frame',
		horizontal: horizontal - halfSafeFrame,
		vertical: vertical - halfSafeFrame
	} as const;
}

function inspect(request: Check['input']): Check['output'] {
	const selectedHandles = new Set(request.targets.map(({ handle }) => handle));
	const worst = new Map<string, { severity: number; score: number; diagnostic: Diagnostic }>();
	const rounded = (value: number) => Math.round(Math.max(-1e6, Math.min(1e6, value)) * 1e4) / 1e4;

	for (const goal of request.goals) {
		if (goal.key !== 'screen-margin') continue;
		const targets = new Set(goal.targets);
		for (const sample of request.samples) {
			if (sample.atS < request.interval.startS || sample.atS > request.interval.endS) continue;
			for (const { handle, bounds } of sample.targets) {
				if (!selectedHandles.has(handle) || !targets.has(handle)) continue;
				const extent = project(sample.camera, bounds, goal.margin ?? 0.1);
				const interval = { startS: sample.atS, endS: sample.atS };
				const common = { severity: 'warning' as const, targets: [handle], interval };
				let diagnostic: Diagnostic;
				let severity: number;
				let score: number;
				if (extent.kind === 'degenerate') {
					severity = 3;
					score = 0;
					diagnostic = {
						...common,
						code: 'camera-direction',
						message: 'Camera eye and aim coincide.',
						metrics: [],
						suggestion: 'Choose a distinct aim point.'
					};
				} else if (extent.kind === 'eye-plane') {
					severity = 2;
					score = -extent.depth;
					diagnostic = {
						...common,
						code: 'eye-plane',
						message: 'Sampled bounds cross or sit behind the eye plane.',
						metrics: [
							{
								key: 'nearest-depth',
								value: rounded(extent.depth * request.metersPerUnit),
								unit: 'm'
							}
						],
						suggestion: 'Move the camera back or aim at the selected subject.'
					};
				} else {
					severity = 1;
					score = Math.max(extent.horizontal, extent.vertical);
					if (score <= 1e-8) continue;
					diagnostic = {
						...common,
						code: 'screen-margin',
						message: 'Sampled bounds cross the safe frame.',
						metrics: [
							{
								key: 'horizontal-overflow',
								value: rounded(Math.max(0, extent.horizontal)),
								unit: 'scalar'
							},
							{
								key: 'vertical-overflow',
								value: rounded(Math.max(0, extent.vertical)),
								unit: 'scalar'
							}
						],
						suggestion: 'Widen the frame or reposition the output camera.'
					};
				}
				const previous = worst.get(handle);
				if (
					!previous ||
					severity > previous.severity ||
					(severity === previous.severity && score > previous.score)
				)
					worst.set(handle, { severity, score, diagnostic });
			}
		}
	}
	return {
		diagnostics: request.targets.flatMap(({ handle }) => {
			const report = worst.get(handle);
			return report ? [report.diagnostic] : [];
		})
	};
}

export default defineExtension({
	id: 'lab.safe-frame',
	name: 'Previs - Safe Frame Check',
	version: '1.0.0-alpha.3',
	presentation: {
		author: 'MapGyver',
		summary: 'Review camera margins and eye-plane crossings at sampled poses.',
		tags: ['Previsualization', 'Camera', 'Framing'],
		icon: 'assets/icon.png'
	},
	assets: ['assets/icon.png'],
	dependencies: [{ id: 'studio.previs', range: '^0.30.0-alpha.21', source: { kind: 'official' } }],
	requires: [{ owner: 'studio.previs', id: 'studio.previs.check', major: 1 }],
	contributes: [
		{
			id: 'framing',
			contract: 'studio.previs.check',
			major: 1,
			kind: 'provide',
			handler: 'inspect',
			data: {
				label: 'Safe frame',
				summary: 'Check horizontal and vertical margins and eye-plane crossings at sampled poses.',
				capabilities: ['screen-margin'],
				search: ['framing', 'safe-area', 'camera'],
				inputs: [],
				outputs: ['diagnostic'],
				attachments: [],
				requires: ['sampled-bounds'],
				estimate: { transforms: 0, drawables: 0, components: 0, tracks: 0, keys: 0 }
			}
		}
	],
	activate(ctx) {
		ctx.features.bind('inspect', inspect);
	}
});
