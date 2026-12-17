import { formatVariableValue } from '../../../../variables/scripts/formatVariableValue';

// `${name}`; a dotted name is one flat key, not a path into a structure
const PLACEHOLDER = /\$\{([\w.]+)\}/g;

/**
 * Fills a quick reply's `${name}` placeholders with the chat's variables. A
 * placeholder the chat has no value for stays as written, so the agent sees
 * what is missing before sending.
 */
export function fillQuickReplyVariables(
	text: string,
	variables: Record<string, unknown>,
): string {
	return text.replace(PLACEHOLDER, (placeholder, name: string) => {
		const value = Object.hasOwn(variables, name) ? variables[name] : undefined;
		return value === null || value === undefined
			? placeholder
			: formatVariableValue(value);
	});
}
