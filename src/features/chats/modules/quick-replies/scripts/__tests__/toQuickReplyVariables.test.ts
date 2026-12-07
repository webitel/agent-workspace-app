import { describe, expect, it } from 'vitest';

import { toQuickReplyVariables } from '../toQuickReplyVariables';

describe('toQuickReplyVariables', () => {
	it('merges the task and thread variables, the thread winning a shared key', () => {
		expect(
			toQuickReplyVariables({
				taskVariables: {
					Language: 'EN',
					Region: 'EU',
				},
				threadVariables: {
					Language: {
						value: {
							value: 'UK',
						},
					},
				} as never,
			}),
		).toEqual({
			Language: 'UK',
			Region: 'EU',
		});
	});

	it('is empty when the chat has no variables', () => {
		expect(toQuickReplyVariables({})).toEqual({});
	});
});
