import { onScopeDispose, type Ref, watch } from 'vue';

import { createSound } from '../../sound/utils/createSound';
import connectionLostSound from '../assets/connection-lost.wav';

/** Written by the user's settings page, shared with cc-workspaces. */
const SOUND_SETTING_KEY = 'settings/socketCloseSound';

/** Loops while the popup is shown, for a user who has turned the sound on. */
export function useConnectionLostSound(isShown: Ref<boolean>) {
	if (localStorage.getItem(SOUND_SETTING_KEY) !== 'true') return;

	const sound = createSound(connectionLostSound, {
		loop: true,
	});
	// by the time it is needed there is no network to load it over
	sound.preload().catch((err) => {
		console.warn('[connection-lost] sound load failed', err);
	});

	watch(
		isShown,
		(shown) => {
			if (!shown) {
				sound.stop();
				return;
			}
			sound.play().catch((err) => {
				console.warn('[connection-lost] sound playback failed', err);
			});
		},
		{
			immediate: true,
		},
	);

	onScopeDispose(() => sound.stop());
}
