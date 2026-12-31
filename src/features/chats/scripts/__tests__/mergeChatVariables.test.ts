import { describe, expect, it } from 'vitest';

import { mergeChatVariables } from '../mergeChatVariables';

describe('mergeChatVariables', () => {
	it('merges the task and thread variables, the thread winning a shared key', () => {
		expect(
			mergeChatVariables({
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
		expect(mergeChatVariables({})).toEqual({});
	});
});
