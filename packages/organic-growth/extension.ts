import { defineExtension, type FeatureContracts } from '@golden/sdk';
import { resolveArguments } from './arguments.ts';

const inputs = [
	{
		kind: 'number',
		key: 'length',
		label: 'Section length',
		required: true,
		unit: 'm',
		min: 0.25,
		max: 2,
		default: 0.6
	},
	{
		kind: 'integer',
		key: 'sections',
		label: 'Stem sections',
		required: true,
		unit: 'scalar',
		min: 1,
		max: 4,
		default: 2
	},
	{
		kind: 'integer',
		key: 'branches',
		label: 'Branches',
		required: true,
		unit: 'scalar',
		min: 1,
		max: 4,
		default: 3
	}
] as const;
type Fragment = FeatureContracts['studio.previs.recipe@1']['output'];
type Row = Fragment['rows'][number];

export default defineExtension({
	id: 'lab.organic-growth',
	name: 'Previs - Branching Growth Kit',
	version: '1.0.0-alpha.2',
	presentation: {
		author: 'MapGyver',
		summary: 'Build editable stems with repeatable sections and articulated branches.',
		tags: ['Previsualization', 'Organic', 'Recipes'],
		icon: 'assets/icon.png'
	},
	assets: ['assets/icon.png'],
	dependencies: [{ id: 'studio.previs', range: '^0.30.0-alpha.21', source: { kind: 'official' } }],
	requires: [{ owner: 'studio.previs', id: 'studio.previs.recipe', major: 1 }],
	contributes: [
		{
			id: 'branching-stem',
			contract: 'studio.previs.recipe',
			major: 1,
			kind: 'provide',
			handler: 'stem',
			data: {
				label: 'Branching stem',
				summary:
					'A segmented stem with articulated lateral branches and sockets at each growing tip.',
				capabilities: ['branch', 'stem', 'organic'],
				search: ['plant', 'branching', 'sections'],
				inputs,
				outputs: ['entity', 'surface', 'socket', 'joint', 'control'],
				attachments: [
					{ key: 'crown', label: 'Stem crown' },
					{ key: 'branch-1-tip', label: 'First branch tip' }
				],
				requires: [],
				estimate: { transforms: 13, drawables: 12, components: 27, tracks: 0, keys: 0 }
			}
		}
	],
	activate(ctx) {
		ctx.features.bind('stem', (request): Fragment => {
			const args = resolveArguments(inputs, request.args, request.references);
			const length = args.get('length');
			const sections = args.get('sections');
			const branches = args.get('branches');
			if (length?.kind !== 'number' || sections?.kind !== 'integer' || branches?.kind !== 'integer')
				throw Error('Expected the stem dimensions and counts');
			const segments = sections.value + 2 * branches.value;
			const { remaining } = request;
			if (
				remaining.transforms < 1 + segments ||
				remaining.drawables < segments ||
				remaining.depth < 3 + sections.value ||
				remaining.components < 7 + segments + 2 * branches.value
			)
				throw Error('Insufficient allowance for the branching stem');

			const unit = length.value;
			const rows: Row[] = [
				{
					kind: 'entity',
					id: 'root',
					label: 'Stem root',
					enabled: true,
					position: [...request.attachment.position],
					rotation: [...request.attachment.rotation],
					pivot: [0, 0, 0],
					scale: 1
				},
				{
					kind: 'geometry',
					id: 'segment',
					label: 'Rounded section',
					enabled: true,
					shape: { kind: 'capsule' },
					bounds: { center: [0, 0, 0], size: [1, 1, 1] }
				},
				{
					kind: 'material',
					id: 'stem-color',
					label: 'Stem green',
					enabled: true,
					color: [0.19, 0.4, 0.17, 1],
					roughness: 0.78,
					emission: 0
				},
				{
					kind: 'material',
					id: 'shoot-color',
					label: 'Shoot green',
					enabled: true,
					color: [0.36, 0.61, 0.24, 1],
					roughness: 0.65,
					emission: 0
				},
				{
					kind: 'control',
					id: 'length',
					label: 'Section length',
					enabled: true,
					input: { kind: 'number', unit: 'm', min: 0.25, max: 2, value: unit },
					binding: { mode: 'rebuild', argument: 'length' }
				},
				{
					kind: 'control',
					id: 'sections',
					label: 'Stem sections',
					enabled: true,
					input: { kind: 'integer', unit: 'scalar', min: 1, max: 4, value: sections.value },
					binding: { mode: 'rebuild', argument: 'sections' }
				},
				{
					kind: 'control',
					id: 'branches',
					label: 'Branches',
					enabled: true,
					input: { kind: 'integer', unit: 'scalar', min: 1, max: 4, value: branches.value },
					binding: { mode: 'rebuild', argument: 'branches' }
				}
			];
			const segment = (
				id: string,
				label: string,
				parent: string,
				position: number[],
				rotation: number[],
				dimensions: number[],
				material: string
			) => {
				rows.push(
					{
						kind: 'entity',
						id,
						label,
						enabled: true,
						parent,
						position,
						rotation,
						pivot: [0, 0, 0],
						scale: 1
					},
					{
						kind: 'surface',
						id: id + '-skin',
						label: label + ' skin',
						enabled: true,
						entity: id,
						geometry: 'segment',
						material,
						dimensions,
						visible: true,
						castsShadow: true,
						receivesShadow: true
					}
				);
			};
			for (let i = 1; i <= sections.value; i++) {
				const radius = unit * (0.25 - 0.025 * (i - 1));
				segment(
					`stem-${i}`,
					`Stem section ${i}`,
					i === 1 ? 'root' : `stem-${i - 1}`,
					[0, i === 1 ? unit / 2 : unit, 0],
					[0, 0, 0],
					[radius, unit, radius],
					'stem-color'
				);
			}
			const crown = `stem-${sections.value}`;
			rows.push({
				kind: 'socket',
				id: 'crown',
				label: 'Stem crown',
				enabled: true,
				owner: crown,
				position: [0, unit / 2, 0],
				rotation: [0, 0, 0]
			});
			const branchUnit = unit * 0.65;
			for (let i = 1; i <= branches.value; i++) {
				const azimuth = ((request.seed % 360) + 137.5 * (i - 1)) % 360;
				const shoot = `branch-${i}`;
				const tip = shoot + '-shoot';
				const parent = `stem-${Math.max(1, sections.value - i + 1)}`;
				const elbow = [0, unit * 0.24, 0];
				segment(
					shoot,
					`Branch ${i}`,
					parent,
					elbow,
					[45, azimuth, 0],
					[unit * 0.18, branchUnit, unit * 0.18],
					'shoot-color'
				);
				segment(
					tip,
					`Shoot ${i}`,
					shoot,
					[0, branchUnit * 0.78, 0],
					[-16, 0, 0],
					[unit * 0.1, branchUnit, unit * 0.1],
					'shoot-color'
				);
				rows.push(
					{
						kind: 'joint',
						id: shoot + '-joint',
						label: `Branch pivot ${i}`,
						enabled: true,
						owner: parent,
						child: shoot,
						position: elbow,
						rotation: [0, 0, 0],
						axis: [1, 0, 0],
						minDeg: -28,
						maxDeg: 28
					},
					{
						kind: 'socket',
						id: shoot + '-tip',
						label: `Branch tip ${i}`,
						enabled: true,
						owner: tip,
						position: [0, branchUnit / 2, 0],
						rotation: [0, 0, 0]
					}
				);
			}
			return { kind: 'fragment', root: 'root', rows, tracks: [] };
		});
	}
});
