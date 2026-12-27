import { defineExtension, type FeatureContracts } from '@golden/sdk';
import { resolveArguments } from './arguments.ts';

type Motion = FeatureContracts['studio.previs.motion@1'];
type Track = Motion['output']['tracks'][number];

const inputs = [
	{
		kind: 'number',
		key: 'travel',
		label: 'Travel from centre',
		required: true,
		unit: 'deg',
		min: 0,
		max: 180,
		default: 30
	},
	{
		kind: 'number',
		key: 'stagger',
		label: 'Phase offset per joint',
		required: true,
		unit: 'scalar',
		min: 0,
		max: 1,
		default: 0.25
	}
] as const;

function euler(axis: readonly number[], degrees: number) {
	const norm = Math.hypot(...axis);
	if (norm === 0) throw Error('A joint axis must have a direction');
	const half = (degrees * Math.PI) / 360;
	const factor = Math.sin(half) / norm;
	const [x, y, z] = axis.map((lane) => lane * factor) as [number, number, number];
	const w = Math.cos(half);
	const sinY = Math.max(-1, Math.min(1, 2 * (w * y - z * x)));
	const values =
		Math.abs(sinY) > 1 - 1e-10
			? [2 * Math.atan2(x, w), (Math.sign(sinY) * Math.PI) / 2, 0]
			: [
					Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)),
					Math.asin(sinY),
					Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z))
				];
	return values.map((lane) => Math.round(((lane * 180) / Math.PI) * 1e6) / 1e6 || 0);
}

function phased(request: Motion['input']): Motion['output'] {
	const args = resolveArguments(inputs, request.args);
	const travel = args.get('travel');
	const stagger = args.get('stagger');
	if (travel?.kind !== 'number' || stagger?.kind !== 'number')
		throw Error('Expected joint travel and phase offset');
	const { interval, fps, remaining } = request;
	const first = Math.round(interval.startS * fps);
	const last = Math.round(interval.endS * fps);
	if (last <= first) throw Error('Joint motion needs at least one frame');
	const frames = [
		...new Set(
			[0, 0.25, 0.5, 0.75, 1].map((fraction) => Math.round(first + (last - first) * fraction))
		)
	];
	const joints = request.targets.flatMap((target) =>
		target.joint && target.properties.includes('rotation') ? [{ target, joint: target.joint }] : []
	);
	if (!joints.length) throw Error('Select an assembly with declared joints');
	if (
		remaining.components < joints.length ||
		remaining.tracks < (frames.length - 1) * joints.length ||
		remaining.keys < frames.length * joints.length
	)
		throw Error('Insufficient allowance for phased joint motion');

	const tracks: Track[] = joints.map(({ target, joint }, index) => {
		const { minDeg, maxDeg } = joint;
		if (minDeg > maxDeg) throw Error('Joint limits are reversed');
		const centre = (maxDeg + minDeg) / 2;
		const amplitude = Math.min(travel.value, (maxDeg - minDeg) / 2);
		return {
			kind: 'track',
			id: 'phase-' + index,
			label: 'Phased joint',
			enabled: true,
			target: { role: 'row', entity: target.handle },
			property: 'rotation',
			space: 'local',
			interval: { ...interval },
			blend: 'add',
			loop: false,
			channel: 'rotation',
			unit: 'deg',
			interpolation: 'rotation',
			keys: frames.map((frame) => {
				const phase = (frame - first) / (last - first) + request.phase + index * stagger.value;
				const degrees = centre + amplitude * Math.sin(phase * 2 * Math.PI);
				return { timeS: frame / fps, value: euler(joint.axis, degrees) };
			})
		};
	});
	return { tracks };
}

export default defineExtension({
	id: 'lab.joint-motion',
	name: 'Previs - Phased Joint Motion',
	version: '1.0.0-alpha.3',
	presentation: {
		author: 'MapGyver',
		summary: 'Animate declared joints with limited travel and staggered phase.',
		tags: ['Previsualization', 'Animation', 'Joints'],
		icon: 'assets/icon.png'
	},
	assets: ['assets/icon.png'],
	dependencies: [{ id: 'studio.previs', range: '^0.30.0-alpha.22', source: { kind: 'official' } }],
	requires: [{ owner: 'studio.previs', id: 'studio.previs.motion', major: 1, minMinor: 1 }],
	contributes: [
		{
			id: 'phase-joints',
			contract: 'studio.previs.motion',
			major: 1,
			kind: 'provide',
			handler: 'phased',
			data: {
				label: 'Phased joints',
				summary:
					'Animate the declared axes of an assembly with bounded travel and staggered phase.',
				capabilities: ['oscillate', 'joint'],
				search: ['hinge', 'phase', 'joint'],
				inputs,
				outputs: ['rotation'],
				attachments: [],
				requires: ['rotation', 'joint'],
				estimate: { transforms: 0, drawables: 0, components: 1, tracks: 4, keys: 5 }
			}
		}
	],
	activate(ctx) {
		ctx.features.bind('phased', phased);
	}
});
