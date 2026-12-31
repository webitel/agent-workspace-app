import { createTestingPinia } from '@pinia/testing';
import { setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';

import { OutboundCallStatus } from '../../../../features/calls/enums/OutboundCallStatus.enum';
import type { OutboundCallAttemptView } from '../../../../features/calls/types/OutboundCallAttempt.types';
import { useNumpadStore } from '../numpad';

const outboundCallAttemptsStore = reactive({
	attempts: [] as OutboundCallAttemptView[],
});

vi.mock('../../../../features/calls/store/outboundCallAttempts', () => ({
	useOutboundCallAttemptsStore: () => outboundCallAttemptsStore,
}));

function buildAttempt(
	id: string,
	status: OutboundCallStatus,
): OutboundCallAttemptView {
	return {
		id,
		destination: '0671234567',
		placedCall: null,
		status,
		preview: {
			number: '0671234567',
		},
		isMuted: false,
	};
}

const toIds = (attempts: OutboundCallAttemptView[]): string[] =>
	attempts.map(({ id }) => id);

describe('useNumpadStore', () => {
	beforeEach(() => {
		outboundCallAttemptsStore.attempts = [];
		setActivePinia(
			createTestingPinia({
				stubActions: false,
			}),
		);
	});

	it('is closed by default', () => {
		const store = useNumpadStore();

		expect(store.isOpen).toBe(false);
	});

	it('opens and closes explicitly', () => {
		const store = useNumpadStore();

		store.open();
		expect(store.isOpen).toBe(true);

		store.close();
		expect(store.isOpen).toBe(false);
	});

	it('toggles between open and closed', () => {
		const store = useNumpadStore();

		store.toggle();
		expect(store.isOpen).toBe(true);

		store.toggle();
		expect(store.isOpen).toBe(false);
	});

	describe('outbound call cards', () => {
		it('has a card for a dialing, ringing or unanswered attempt only', () => {
			outboundCallAttemptsStore.attempts = [
				buildAttempt('dialing', OutboundCallStatus.Dialing),
				buildAttempt('ringing', OutboundCallStatus.Ringing),
				buildAttempt('no-answer', OutboundCallStatus.NoAnswer),
				buildAttempt('answered', OutboundCallStatus.Answered),
			];
			const store = useNumpadStore();

			expect(toIds(store.shownOutboundCallCards)).toEqual([
				'dialing',
				'ringing',
				'no-answer',
			]);
		});

		it('hides the cards it collapses and shows them again on expand', () => {
			outboundCallAttemptsStore.attempts = [
				buildAttempt('ringing', OutboundCallStatus.Ringing),
			];
			const store = useNumpadStore();

			store.collapseOutboundCallCards();
			expect(store.shownOutboundCallCards).toEqual([]);
			expect(toIds(store.collapsedOutboundCallCards)).toEqual([
				'ringing',
			]);
			expect(store.hasCollapsedOutboundCallCards).toBe(true);

			store.expandOutboundCallCards();
			expect(toIds(store.shownOutboundCallCards)).toEqual([
				'ringing',
			]);
			expect(store.hasCollapsedOutboundCallCards).toBe(false);
		});

		it('shows the card of an attempt started after the collapse', () => {
			outboundCallAttemptsStore.attempts = [
				buildAttempt('first', OutboundCallStatus.Ringing),
			];
			const store = useNumpadStore();
			store.collapseOutboundCallCards();

			outboundCallAttemptsStore.attempts = [
				...outboundCallAttemptsStore.attempts,
				buildAttempt('second', OutboundCallStatus.Dialing),
			];

			expect(toIds(store.shownOutboundCallCards)).toEqual([
				'second',
			]);
		});

		it('has nothing collapsed once the collapsed attempt is answered', () => {
			outboundCallAttemptsStore.attempts = [
				buildAttempt('ringing', OutboundCallStatus.Ringing),
			];
			const store = useNumpadStore();
			store.collapseOutboundCallCards();
			expect(store.hasCollapsedOutboundCallCards).toBe(true);

			outboundCallAttemptsStore.attempts = [
				buildAttempt('ringing', OutboundCallStatus.Answered),
			];

			expect(store.hasCollapsedOutboundCallCards).toBe(false);
		});

		it('keeps a collapsed card collapsed when its ringing call is not answered', () => {
			outboundCallAttemptsStore.attempts = [
				buildAttempt('attempt-1', OutboundCallStatus.Ringing),
			];
			const store = useNumpadStore();
			store.collapseOutboundCallCards();

			outboundCallAttemptsStore.attempts = [
				buildAttempt('attempt-1', OutboundCallStatus.NoAnswer),
			];

			expect(toIds(store.collapsedOutboundCallCards)).toEqual([
				'attempt-1',
			]);
			expect(store.shownOutboundCallCards).toEqual([]);
		});
	});
});
