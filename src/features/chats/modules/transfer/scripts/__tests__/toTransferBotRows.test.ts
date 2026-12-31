import { describe, expect, it } from 'vitest';

import type { IContact } from '../../../../types/ChatSession.types';
import { toTransferBotRows } from '../toTransferBotRows';

const asContacts = (contacts: Partial<IContact>[]) => contacts as IContact[];

describe('toTransferBotRows', () => {
	it('maps the name, the description and the identity of a bot', () => {
		expect(
			toTransferBotRows(
				asContacts([
					{
						id: 'c-1',
						name: 'Support bot',
						iss: 'bot-issuer',
						sub: 'bot-1',
						metadata: {
							description: 'Answers billing questions',
						},
					},
				]),
			),
		).toEqual([
			{
				id: 'c-1',
				name: 'Support bot',
				description: 'Answers billing questions',
				iss: 'bot-issuer',
				sub: 'bot-1',
			},
		]);
	});

	it('keeps a row for a bot without a name or a description', () => {
		expect(
			toTransferBotRows(
				asContacts([
					{
						id: 'c-1',
						iss: 'bot-issuer',
						sub: 'bot-1',
					},
				]),
			),
		).toEqual([
			{
				id: 'c-1',
				name: '',
				description: '',
				iss: 'bot-issuer',
				sub: 'bot-1',
			},
		]);
	});

	it('leaves out a contact it cannot add to a thread', () => {
		expect(
			toTransferBotRows(
				asContacts([
					{
						iss: 'bot-issuer',
						sub: 'bot-1',
					},
					{
						id: 'c-2',
						sub: 'bot-2',
					},
					{
						id: 'c-3',
						iss: 'bot-issuer',
					},
				]),
			),
		).toEqual([]);
	});
});
