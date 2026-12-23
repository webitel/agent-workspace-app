import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, KeepAlive, nextTick, ref } from 'vue';

import { HotkeyAction } from '../../enums/HotkeyAction.enum';
import { useHotkey } from '../useHotkey';

const mounted: VueWrapper[] = [];

/** Mounts a component that subscribes `handler` to Alt+N. */
function mountSubscriber(
	handler: () => void,
	options?: Parameters<typeof useHotkey>[2],
) {
	const wrapper = mount(
		defineComponent({
			setup() {
				useHotkey(HotkeyAction.ToggleNumpad, handler, options);
				return () => h('div');
			},
		}),
		{
			attachTo: document.body,
		},
	);
	mounted.push(wrapper);
	return wrapper;
}

function pressAltN(target: EventTarget = document.body) {
	const event = new KeyboardEvent('keydown', {
		code: 'KeyN',
		altKey: true,
		bubbles: true,
		cancelable: true,
	});
	target.dispatchEvent(event);
	return event;
}

describe('useHotkey', () => {
	afterEach(() => {
		for (const wrapper of mounted.splice(0)) wrapper.unmount();
	});

	it('calls the subscriber and keeps the key from the browser', () => {
		const handler = vi.fn();
		mountSubscriber(handler);

		const event = pressAltN();

		expect(handler).toHaveBeenCalledOnce();
		expect(event.defaultPrevented).toBe(true);
	});

	it('leaves the key to the browser while nobody subscribes', () => {
		const event = pressAltN();

		expect(event.defaultPrevented).toBe(false);
	});

	it('works while a text field has focus', () => {
		const handler = vi.fn();
		mountSubscriber(handler);
		const textarea = document.createElement('textarea');
		textarea.addEventListener('keydown', (event) => event.stopPropagation());
		document.body.append(textarea);

		pressAltN(textarea);

		expect(handler).toHaveBeenCalledOnce();
		textarea.remove();
	});

	it('goes to the latest subscriber only', () => {
		const first = vi.fn();
		const latest = vi.fn();
		mountSubscriber(first);
		mountSubscriber(latest);

		pressAltN();

		expect(latest).toHaveBeenCalledOnce();
		expect(first).not.toHaveBeenCalled();
	});

	it('goes back to the previous subscriber once the latest is gone', () => {
		const first = vi.fn();
		const latest = vi.fn();
		mountSubscriber(first);
		mountSubscriber(latest).unmount();

		pressAltN();

		expect(first).toHaveBeenCalledOnce();
		expect(latest).not.toHaveBeenCalled();
	});

	it('prefers a regular subscriber to a fallback mounted after it', () => {
		const regular = vi.fn();
		const fallback = vi.fn();
		mountSubscriber(regular);
		mountSubscriber(fallback, {
			fallback: true,
		});

		pressAltN();

		expect(regular).toHaveBeenCalledOnce();
		expect(fallback).not.toHaveBeenCalled();
	});

	it('goes to a fallback while no regular subscriber is on screen', () => {
		const fallback = vi.fn();
		mountSubscriber(fallback, {
			fallback: true,
		});

		pressAltN();

		expect(fallback).toHaveBeenCalledOnce();
	});

	it('leaves a declined press to the browser, and to no other subscriber', () => {
		const earlier = vi.fn();
		const fallback = vi.fn();
		mountSubscriber(fallback, {
			fallback: true,
		});
		mountSubscriber(earlier);
		mountSubscriber(() => false);

		const event = pressAltN();

		expect(event.defaultPrevented).toBe(false);
		expect(earlier).not.toHaveBeenCalled();
		expect(fallback).not.toHaveBeenCalled();
	});

	describe('under KeepAlive', () => {
		const Kept = defineComponent({
			props: {
				handler: {
					type: Function,
					required: true,
				},
			},
			setup(props) {
				useHotkey(HotkeyAction.ToggleNumpad, () => props.handler());
				return () => h('div');
			},
		});
		const Other = defineComponent({
			render: () => h('div'),
		});

		function mountKept(kept: () => void) {
			const isShown = ref(true);
			const wrapper = mount(
				defineComponent({
					setup: () => () =>
						h(KeepAlive, () =>
							isShown.value
								? h(Kept, {
										handler: kept,
									})
								: h(Other),
						),
				}),
			);
			mounted.push(wrapper);
			return isShown;
		}

		it('does not reach a component kept alive but hidden', async () => {
			const earlier = vi.fn();
			const kept = vi.fn();
			mountSubscriber(earlier);
			const isShown = mountKept(kept);

			isShown.value = false;
			await nextTick();
			pressAltN();

			expect(kept).not.toHaveBeenCalled();
			expect(earlier).toHaveBeenCalledOnce();
		});

		it('puts a component shown again on top', async () => {
			const kept = vi.fn();
			const later = vi.fn();
			const isShown = mountKept(kept);
			isShown.value = false;
			await nextTick();
			mountSubscriber(later);

			isShown.value = true;
			await nextTick();
			pressAltN();

			expect(kept).toHaveBeenCalledOnce();
			expect(later).not.toHaveBeenCalled();
		});
	});
});
