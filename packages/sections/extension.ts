import { defineExtension } from '@golden/sdk';

export default defineExtension({
	id: 'lab.sections',
	name: 'Tall Panel Sections',
	version: '1.0.0-alpha.1',
	presentation: {
		author: 'MapGyver',
		summary: 'Size tall folded sections for the Mechanism Kit.',
		tags: ['Previsualization', 'Mechanical', 'Profiles'],
		icon: 'assets/icon.png'
	},
	assets: ['assets/icon.png'],
	dependencies: [
		{
			id: 'lab.mechanisms',
			range: '^1.0.0-alpha.1',
			source: { kind: 'git', url: 'https://github.com/Golden-Geek/PrevisMechanisms' }
		}
	],
	requires: [{ owner: 'lab.mechanisms', id: 'lab.mechanisms.profile', major: 1 }],
	contributes: [
		{
			id: 'tall',
			contract: 'lab.mechanisms.profile',
			major: 1,
			kind: 'provide',
			handler: 'tall',
			data: { label: 'Tall folded section' }
		}
	],
	activate(ctx) {
		ctx.features.bind('tall', ({ widthM }) => ({
			heightM: 1.5 * widthM,
			thicknessM: Math.max(0.012, widthM / 50)
		}));
	}
});
