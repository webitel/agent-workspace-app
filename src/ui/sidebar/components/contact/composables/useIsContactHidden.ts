import { EngineSystemSettingName } from '@webitel/api-services/gen/models';
import { type ComputedRef, computed } from 'vue';

import { useSystemSettingsStore } from '../../../../../features/system-settings/store/systemSettings';

/**
 * Whether the system setting hides contacts from the agent: a panel then shows
 * an unknown contact in place of the one behind its row or chat.
 */
export function useIsContactHidden(): ComputedRef<boolean> {
	const systemSettingsStore = useSystemSettingsStore();

	return computed(() =>
		Boolean(
			systemSettingsStore.settings[EngineSystemSettingName.WbtHideContact],
		),
	);
}
