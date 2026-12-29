import { describe, expect, it } from 'vitest';

import { matchesChatSearch } from '../matchesChatSearch';

const buildTask = (overrides: Record<string, unknown> = {}) =>
	({
		displayName: 'Jane Doe',
		displayNumber: '592951161',
		...overrides,
	}) as never;

const buildClient = (overrides: Record<string, unknown> = {}) => ({
	name: 'Jane Doe',
	username: 'jane_d',
	sub: '592951161',
	type: 'telegram',
	phone: '+380501112233',
	...overrides,
});

describe('matchesChatSearch', () => {
	it('matches a part of the client’s name, whatever its case', () => {
		expect(
			matchesChatSearch({
				task: buildTask(),
				client: buildClient(),
				query: 'jane',
			}),
		).toBe(true);
		expect(
			matchesChatSearch({
				task: buildTask(),
				client: buildClient(),
				query: 'DOE',
			}),
		).toBe(true);
	});

	// the row shows the username, else the name, else the phone: any can be typed
	it('matches a part of the username too', () => {
		expect(
			matchesChatSearch({
				task: buildTask({
					displayName: '',
				}),
				client: buildClient({
					name: '',
				}),
				query: 'jane_',
			}),
		).toBe(true);
	});

	it('matches a part of the phone', () => {
		expect(
			matchesChatSearch({
				task: buildTask(),
				client: buildClient(),
				query: '50111',
			}),
		).toBe(true);
	});

	// WS-239: no row shows the client's id in the messenger
	it('does not match the client’s id in the messenger', () => {
		expect(
			matchesChatSearch({
				task: buildTask(),
				client: buildClient(),
				query: '5929511',
			}),
		).toBe(false);
	});

	it('does not match a username no row shows', () => {
		expect(
			matchesChatSearch({
				task: buildTask(),
				client: buildClient({
					type: 'whatsapp',
					username: 'hidden_wa_id',
				}),
				query: 'hidden',
			}),
		).toBe(false);
	});

	// the client of a chat not read yet is unknown; the task still names it
	it('matches the task’s name before the client is read', () => {
		expect(
			matchesChatSearch({
				task: buildTask(),
				query: 'jane',
			}),
		).toBe(true);
	});

	it('does not match what is in none of them', () => {
		expect(
			matchesChatSearch({
				task: buildTask(),
				client: buildClient(),
				query: 'john',
			}),
		).toBe(false);
	});

	it('matches everything while nothing is searched for', () => {
		expect(
			matchesChatSearch({
				task: buildTask(),
				client: buildClient(),
				query: '',
			}),
		).toBe(true);
		expect(
			matchesChatSearch({
				task: buildTask(),
				client: buildClient(),
				query: '   ',
			}),
		).toBe(true);
	});

	it('ignores spaces around what was typed', () => {
		expect(
			matchesChatSearch({
				task: buildTask(),
				client: buildClient(),
				query: '  doe ',
			}),
		).toBe(true);
	});

	it('copes with a chat that has no name at all', () => {
		const task = buildTask({
			displayName: undefined,
			displayNumber: undefined,
		});

		expect(
			matchesChatSearch({
				task,
				query: 'jane',
			}),
		).toBe(false);
		expect(
			matchesChatSearch({
				task,
				query: '',
			}),
		).toBe(true);
	});
});
