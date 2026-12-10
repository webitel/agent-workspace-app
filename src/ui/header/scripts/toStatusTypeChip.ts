import { AgentStatus, ChipColor } from '@webitel/ui-sdk/enums';

export interface StatusTypeChip {
	text: string;
	color: ChipColor;
}

/**
 * @author Polina Sukhorukova
 * the status type is what the agent's status is about: the activity type when
 * Online, the pause cause on Pause, a fixed "Break out" on break out. Offline
 * has no status type, and an Online without an activity type or a Pause
 * without a cause shows none either, so there is no chip at all
 * [WS-112](https://webitel.atlassian.net/browse/WS-112) [NWS][FE] Оновлення вигляду Хедеру
 */
export function toStatusTypeChip({
	status,
	onlineSkill,
	pauseCause,
	breakOutText,
}: {
	status?: string;
	onlineSkill?: {
		name?: string;
	};
	pauseCause?: string | null;
	breakOutText: string;
}): StatusTypeChip | null {
	if (status === AgentStatus.ONLINE && onlineSkill?.name)
		return {
			text: onlineSkill.name,
			color: ChipColor.SUCCESS,
		};

	if (status === AgentStatus.PAUSE && pauseCause)
		return {
			text: pauseCause,
			color: ChipColor.WARNING,
		};

	if (status === AgentStatus.BREAK_OUT)
		return {
			text: breakOutText,
			color: ChipColor.ERROR,
		};

	return null;
}
