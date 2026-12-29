/** Leaves for the auth app, which brings the user back to this page afterwards. */
export const redirectToLogin = () => {
	const desiredUrl = encodeURIComponent(window.location.href);
	const authUrl = import.meta.env.VITE_AUTH_URL;
	window.location.href = `${authUrl}?redirectTo=${desiredUrl}`;
};
