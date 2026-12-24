import { BadgeColor } from '@webitel/ui-sdk/enums';

import { TransferAgentStatus } from '../enums/TransferAgentStatus.enum';

export const TRANSFER_AGENT_BADGE_COLORS: Record<
	TransferAgentStatus,
	BadgeColor
> = {
	[TransferAgentStatus.Online]: BadgeColor.ONLINE,
	[TransferAgentStatus.Pause]: BadgeColor.PAUSE,
	[TransferAgentStatus.BreakOut]: BadgeColor.INFO,
	[TransferAgentStatus.Offline]: BadgeColor.OFFLINE,
	[TransferAgentStatus.Dnd]: BadgeColor.DND,
};
