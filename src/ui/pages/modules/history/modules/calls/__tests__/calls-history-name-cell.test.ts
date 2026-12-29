import { mount } from '@vue/test-utils';
import type { EngineHistoryCall } from '@webitel/api-services/gen/models';
import { describe, expect, it } from 'vitest';
import { CallDirection } from 'webitel-sdk';

import unknownContactAvatar from '../../../../../../../app/assets/ws-unknown-user-avatar.svg';
import CallsHistoryNameCell from '../calls-history-name-cell.vue';

const stubs = {
	'wt-avatar': {
		props: [
			'src',
			'username',
		],
		template: '<i class="avatar" :data-src="src">{{ username }}</i>',
	},
	'wt-icon': {
		props: [
			'icon',
			'color',
		],
		template: '<i class="icon" :data-icon="icon" :data-color="color" />',
	},
};

const queue = {
	id: '335',
	name: 'Support queue',
};

const mountCell = (item: EngineHistoryCall) =>
	mount(CallsHistoryNameCell, {
		props: {
			item,
		},
		global: {
			stubs,
		},
	});

const getName = (item: EngineHistoryCall) =>
	mountCell(item).find('.calls-history-name-cell__name').text();

describe('calls-history-name-cell', () => {
	describe('outbound call name', () => {
		it('shows the callee name first', () => {
			expect(
				getName({
					direction: CallDirection.Outbound,
					to: {
						name: 'John',
						number: '380501112233',
					},
					destination: '0501112233',
				}),
			).toBe('John');
		});

		it('falls back to the callee number', () => {
			expect(
				getName({
					direction: CallDirection.Outbound,
					to: {
						number: '380501112233',
					},
					destination: '0501112233',
				}),
			).toBe('380501112233');
		});

		it('falls back to the dialed destination', () => {
			expect(
				getName({
					direction: CallDirection.Outbound,
					destination: '0501112233',
				}),
			).toBe('0501112233');
		});

		it('shows the contact name first', () => {
			expect(
				getName({
					direction: CallDirection.Outbound,
					contact: {
						name: 'Contact',
					},
					to: {
						name: '0501112233',
						number: '0501112233',
					},
					destination: '+380501112233',
				}),
			).toBe('Contact');
		});
	});

	describe('inbound call name', () => {
		it('shows the contact name first', () => {
			expect(
				getName({
					direction: CallDirection.Inbound,
					contact: {
						name: 'Contact',
					},
					from: {
						name: 'Caller',
						number: '380501112233',
					},
				}),
			).toBe('Contact');
		});

		it('falls back to the caller name', () => {
			expect(
				getName({
					direction: CallDirection.Inbound,
					from: {
						name: 'Caller',
						number: '380501112233',
					},
				}),
			).toBe('Caller');
		});

		it('falls back to the caller number', () => {
			expect(
				getName({
					direction: CallDirection.Inbound,
					from: {
						number: '380501112233',
					},
				}),
			).toBe('380501112233');
		});
	});

	describe('avatar', () => {
		it('shows the letter avatar by the name', () => {
			const avatar = mountCell({
				direction: CallDirection.Inbound,
				from: {
					name: 'Caller',
					number: '380501112233',
				},
			}).find('.avatar');

			expect(avatar.text()).toBe('Caller');
			expect(avatar.attributes('data-src')).toBeUndefined();
		});

		it('shows the unknown contact avatar without the name', () => {
			const avatar = mountCell({
				direction: CallDirection.Inbound,
				from: {
					number: '380501112233',
				},
			}).find('.avatar');

			expect(avatar.text()).toBe('');
			expect(avatar.attributes('data-src')).toBe(unknownContactAvatar);
		});

		it.each([
			[
				'outbound',
				{
					direction: CallDirection.Outbound,
					to: {
						name: '0501112233',
						number: '0501112233',
					},
				},
			],
			[
				'inbound',
				{
					direction: CallDirection.Inbound,
					from: {
						name: '0501112233',
						number: '0501112233',
					},
				},
			],
		])('treats the %s counterpart name equal to its number as no name', (_, item) => {
			const wrapper = mountCell(item);

			expect(wrapper.find('.calls-history-name-cell__name').text()).toBe(
				'0501112233',
			);
			expect(wrapper.find('.avatar').text()).toBe('');
			expect(wrapper.find('.avatar').attributes('data-src')).toBe(
				unknownContactAvatar,
			);
		});

		it('prefers the queue avatar over the unknown contact one', () => {
			const avatar = mountCell({
				direction: CallDirection.Outbound,
				queue,
				destination: '0501112233',
			}).find('.avatar');

			expect(avatar.attributes('data-src')).toContain('ws-queue-avatar');
		});
	});

	it.each([
		[
			'outbound',
			{
				direction: CallDirection.Outbound,
			},
			'ws-outbound-call',
			'info',
		],
		[
			'missed inbound',
			{
				direction: CallDirection.Inbound,
			},
			'ws-missed-call',
			'error',
		],
		[
			'answered inbound',
			{
				direction: CallDirection.Inbound,
				answeredAt: '1790947707140',
			},
			'ws-inbound-call',
			'success',
		],
	])('shows the %s call icon', (_, item, icon, color) => {
		const iconEl = mountCell(item).find('.icon');

		expect(iconEl.attributes('data-icon')).toBe(icon);
		expect(iconEl.attributes('data-color')).toBe(color);
	});

	it('shows the queue avatar for an unanswered outbound queue call', () => {
		const wrapper = mountCell({
			direction: CallDirection.Outbound,
			queue,
		});

		expect(wrapper.classes()).toContain('calls-history-name-cell--queue');
		expect(wrapper.find('.avatar').attributes('data-src')).toContain(
			'ws-queue-avatar',
		);
	});

	it('shows a regular avatar once the queue call is answered', () => {
		const wrapper = mountCell({
			direction: CallDirection.Outbound,
			queue,
			bridgedAt: '1790947707140',
			to: {
				name: 'John',
			},
		});

		expect(wrapper.classes()).not.toContain('calls-history-name-cell--queue');
		expect(wrapper.find('.avatar').attributes('data-src')).toBeUndefined();
	});

	it('emits click when the cell is clicked', async () => {
		const wrapper = mountCell({
			direction: CallDirection.Inbound,
		});

		await wrapper.trigger('click');

		expect(wrapper.emitted('click')).toHaveLength(1);
	});
});
