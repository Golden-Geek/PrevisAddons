import { defineExtension, schema, type FeatureContracts } from '@golden/sdk';
import { resolveArguments } from './arguments.ts';

const owner = 'lab.mechanisms';
const profile = 'lab.mechanisms.profile@1';
const sectionProfile = {
	kind: 'enum',
	key: 'profile',
	label: 'Section profile',
	required: false,
	choices: ['standard', 'tall-folded'],
	default: 'standard'
} as const;
const inputs = [
	{
		kind: 'number',
		key: 'width',
		label: 'Panel width',
		required: true,
		unit: 'm',
		min: 0.25,
		max: 5,
		default: 1.5
	},
	{
		kind: 'integer',
		key: 'panels',
		label: 'Panel count',
		required: true,
		unit: 'scalar',
		min: 1,
		max: 3,
		default: 1
	},
	sectionProfile
] as const;
type Fragment = FeatureContracts['studio.previs.recipe@1']['output'];
type Row = Fragment['rows'][number];

export default defineExtension({
	id: owner,
	name: 'Previs - Mechanism Kit',
	version: '1.0.0-alpha.3',
	presentation: {
		author: 'MapGyver',
		summary: 'Build hinged panels with standard or tall folded sections, pivots, and sockets.',
		tags: ['Previsualization', 'Mechanical', 'Recipes'],
		icon: 'assets/icon.png'
	},
	assets: ['assets/icon.png'],
	dependencies: [{ id: 'studio.previs', range: '^0.30.0-alpha.21', source: { kind: 'official' } }],
	requires: [{ owner: 'studio.previs', id: 'studio.previs.recipe', major: 1 }],
	publishes: [
		{
			owner,
			key: profile,
			minor: 0,
			documentation: 'Size an editable mechanical panel section from its width in metres.',
			input: schema.document(schema.record([schema.field('widthM', schema.number(0.25, 5))])),
			output: schema.document(
				schema.record([
					schema.field('heightM', schema.number(0.1, 10)),
					schema.field('thicknessM', schema.number(0.005, 0.5))
				])
			),
			contribution: schema.document(schema.record([schema.field('label', schema.string(80))])),
			participation: ['provide'],
			cardinality: 'single',
			selection: 'none',
			classes: ['quickJs'],
			permissions: [],
			budget: { maxInputBytes: 512, maxOutputBytes: 512, timeoutMs: 300 },
			defaultImplementation: null,
			fallback: 'rejectInvocation',
			preparation: 'prepare',
			retirement: 'cancel'
		}
	],
	contributes: [
		{
			id: 'hinged-panels',
			contract: 'studio.previs.recipe',
			major: 1,
			kind: 'provide',
			handler: 'panels',
			children: [{ input: 'section', contract: profile }],
			data: {
				label: 'Hinged panel bank',
				summary: 'Up to three hinged panels with tip sockets and a standard or tall folded section.',
				capabilities: ['hinge', 'panel', 'mechanical'],
				search: ['panels', 'rail', 'pivot', 'tall', 'folded'],
				inputs,
				outputs: ['entity', 'surface', 'socket', 'joint', 'control'],
				attachments: [{ key: 'tip-1', label: 'First panel tip' }],
				requires: [],
				estimate: { transforms: 7, drawables: 3, components: 14, tracks: 0, keys: 0 }
			}
		}
	],
	activate(ctx) {
		ctx.features.bindComposite('panels', async (request, children): Promise<Fragment> => {
			const args = resolveArguments(inputs, request.args, request.references);
			const width = args.get('width');
			const panels = args.get('panels');
			const preset = args.get(sectionProfile.key);
			if (width?.kind !== 'number' || panels?.kind !== 'integer' || preset?.kind !== 'enum')
				throw Error('Expected panel width, count, and section profile');
			const count = panels.value;
			const { remaining } = request;
			if (
				remaining.transforms < 1 + 2 * count ||
				remaining.drawables < count ||
				remaining.components < 5 + 3 * count ||
				remaining.depth < 3
			)
				throw Error('Insufficient allowance for the panel bank');

			const selected = children.selected('section');
			let section = { heightM: 2, thicknessM: 0.06 };
			if (selected !== null) {
				section = await children.invoke('section', selected, { widthM: width.value });
			} else if (preset.value === 'tall-folded') {
				section = { heightM: 1.5 * width.value, thicknessM: Math.max(0.012, width.value / 50) };
			}
			const dimensions = [width.value, section.heightM, section.thicknessM];
			const rows: Row[] = [
				{
					kind: 'entity',
					id: 'mount',
					label: 'Panel mount',
					enabled: true,
					position: [...request.attachment.position],
					rotation: [...request.attachment.rotation],
					pivot: [0, 0, 0],
					scale: 1
				},
				{
					kind: 'geometry',
					id: 'section',
					label: 'Panel section',
					enabled: true,
					shape: { kind: 'box' },
					bounds: { center: [0, 0, 0], size: dimensions }
				},
				{
					kind: 'material',
					id: 'enamel',
					label: 'Blue enamel',
					enabled: true,
					color: [0.12, 0.38, 0.66, 1],
					roughness: 0.56,
					emission: 0
				},
				{
					kind: 'control',
					id: 'width',
					label: 'Panel width',
					enabled: true,
					input: { kind: 'number', unit: 'm', min: 0.25, max: 5, value: width.value },
					binding: { mode: 'rebuild', argument: 'width' }
				},
				{
					kind: 'control',
					id: 'panels',
					label: 'Panel count',
					enabled: true,
					input: { kind: 'integer', unit: 'scalar', min: 1, max: 3, value: count },
					binding: { mode: 'rebuild', argument: 'panels' }
				},
				{
					kind: 'control',
					id: sectionProfile.key,
					label: sectionProfile.label,
					enabled: true,
					input: { kind: 'enum', choices: [...sectionProfile.choices], value: preset.value },
					binding: { mode: 'rebuild', argument: sectionProfile.key }
				}
			];
			for (let i = 1; i <= count; i++) {
				const pin = `pin-${i}`;
				const panel = `panel-${i}`;
				const position = [(i - 1) * (width.value + section.thicknessM), 0, 0];
				rows.push(
					{
						kind: 'entity',
						id: pin,
						label: `Pivot ${i}`,
						enabled: true,
						parent: 'mount',
						position,
						rotation: [0, 0, 0],
						pivot: [0, 0, 0],
						scale: 1
					},
					{
						kind: 'entity',
						id: panel,
						label: `Panel ${i}`,
						enabled: true,
						parent: pin,
						position: [width.value / 2, 0, 0],
						rotation: [0, 0, 0],
						pivot: [0, 0, 0],
						scale: 1
					},
					{
						kind: 'surface',
						id: `face-${i}`,
						label: `Panel face ${i}`,
						enabled: true,
						entity: panel,
						geometry: 'section',
						material: 'enamel',
						dimensions,
						visible: true,
						castsShadow: true,
						receivesShadow: true
					},
					{
						kind: 'joint',
						id: `hinge-${i}`,
						label: `Hinge ${i}`,
						enabled: true,
						owner: 'mount',
						child: pin,
						position,
						rotation: [0, 0, 0],
						axis: [0, 1, 0],
						minDeg: -85,
						maxDeg: 85
					},
					{
						kind: 'socket',
						id: `tip-${i}`,
						label: `Panel tip ${i}`,
						enabled: true,
						owner: panel,
						position: [width.value / 2, 0, 0],
						rotation: [0, 0, 0]
					}
				);
			}
			return { kind: 'fragment', root: 'mount', rows, tracks: [] };
		});
	}
});
