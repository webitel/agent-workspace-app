import type { NavigationGuardNext, RouteLocationNormalized } from 'vue-router';

import { redirectToLogin } from '../scripts/redirectToLogin';

export const createAuthGuard =
	({ onUnauthorized = () => {} } = {}) =>
	(
		to: RouteLocationNormalized,
		_from: RouteLocationNormalized,
		next: NavigationGuardNext,
	) => {
		// [https://webitel.atlassian.net/browse/WTEL-10705]
		// only the stored token counts: `?accessToken=` is never trusted
		if (!localStorage.getItem('access-token')) {
			// @author @Lear24
			// remove flag about shown notifications from localStorage
			onUnauthorized();
			redirectToLogin();
			return;
		}
		if (to.query.accessToken) {
			// old links may still carry the token: drop it from the url
			const newQuery = {
				...to.query,
			};
			delete newQuery.accessToken;
			return next({
				...to,
				query: newQuery,
			});
		}
		next();
	};
