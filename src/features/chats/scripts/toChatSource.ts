import type { WebitelImApiGatewayV1ThreadChannel } from '@webitel/api-services/gen/models';

import type { ChatSource } from '../types/ChatSource.types';
import { toChatChannelType } from './toChatChannelType';

/** The source of a thread, absent for one with no channel (an internal chat). */
export function toChatSource(
	channel?: WebitelImApiGatewayV1ThreadChannel | null,
): ChatSource | undefined {
	if (!channel) return undefined;
	return {
		name: channel.name || undefined,
		type: toChatChannelType(channel.type),
	};
}
