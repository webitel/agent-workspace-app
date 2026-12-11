// biome-ignore-all lint/suspicious/noTemplateCurlyInString: `${name}` is the quick replies' placeholder syntax, written literally on purpose
import { describe, expect, it } from 'vitest';

import { fillQuickReplyVariables } from '../fillQuickReplyVariables';

describe('fillQuickReplyVariables', () => {
	it('fills every placeholder the chat has a value for', () => {
		expect(
			fillQuickReplyVariables('Hi ${name}, order ${order_id} for ${name}', {
				name: 'Emily',
				order_id: 42,
			}),
		).toBe('Hi Emily, order 42 for Emily');
	});

	it('leaves a placeholder without a value as written', () => {
		expect(
			fillQuickReplyVariables('Hi ${name} from ${agent_name}', {
				name: 'Emily',
				agent_name: null,
			}),
		).toBe('Hi Emily from ${agent_name}');
	});

	it('reads a dotted name as one key, not a path', () => {
		expect(
			fillQuickReplyVariables('${user.city} ${user}', {
				'user.city': 'Kyiv',
				user: {
					city: 'Lviv',
				},
			}),
		).toBe('Kyiv {"city":"Lviv"}');
	});

	it('ignores other placeholder syntaxes and inherited keys', () => {
		expect(
			fillQuickReplyVariables('$(from) {{name}} ${toString}', {
				from: 'x',
				name: 'y',
			}),
		).toBe('$(from) {{name}} ${toString}');
	});
});
