import { CallDirection, DeviceNotAllowPermissionError } from 'webitel-sdk';

export default {
	ui: {
		header: {
			sip: 'SIP',
			dnd: {
				label: 'DnD',
				tooltip: 'You will receive calls from queues only',
			},
		},
		chatPreview: {
			onlyUnread: 'Show only unread chats',
		},
		chatList: {
			tabs: {
				active: 'Active',
				snoozed: 'Snoozed',
			},
			snooze: {
				action: 'Snooze',
				error: "Couldn't snooze the chat",
			},
		},
		notifications: {
			offer: {
				title: {
					call: 'Incoming Call Request',
					chat: 'Incoming Chat Request',
				},
				channel: 'Channel',
				timeToAccept: 'Time to accept',
				accept: 'Accept',
				decline: 'Decline',
			},
			flows: {
				runFlowSuccess: 'Schema launched successfully',
				runFlowError: 'Failed to run the schema',
			},
			connectionQuality: {
				low: 'Low network quality was detected during the call',
				medium: 'Network delay was detected during the call',
			},
		},
		reusable: {
			run: 'Run',
			nothingToShowHere: 'Nothing to show here',
			started: 'Started',
			startedAt: 'Started at',
			endedAt: 'Ended at',
			username: 'Username',
			message: 'Message',
			phoneNumber: 'Phone number',
			waitTime: 'Wait time',
			select: 'Select',
			unknownContact: 'Unknown contact',
			info: 'Info',
			interactions: 'Interactions',
			moreCount: '+ {count} more',
		},
		numpad: {
			call: 'Call',
		},
		processing: {
			postProcessing: {
				title: 'Post-processing',
				extend: 'Extend post-processing',
				extensionsLeft: 'Extensions left: {count}',
			},
			reporting: {
				isSuccess: 'Was this task successful?',
				nextDistributeAtTitle: 'Schedule next task?',
				nextDistributeAt: 'Next task time',
			},
		},
		variables: {
			empty: 'No variables',
			loadError: "Couldn't load the variables",
		},
		sidebar: {
			contact: {
				selectContact: {
					title: 'Select a contact',
					text: "Choose a record from the history list to view the contact's details",
				},
				selectOrCreateContact: {
					title: 'Select a contact or create one',
					text: 'Choose a contact from the list to view their details, or create a new one.',
				},
				createContact: 'Create a contact',
				addContacts: 'Add contacts',
				profile: 'Profile',
				groups: 'Groups',
				attributes: 'Attributes',
				noAttributes: 'No custom variables defined',
				communicationOptions: 'Communication options',
				contactPosition: '{current} of {count} contacts',
				search: {
					title: 'Search contact',
					noResults: 'No results were found',
					modes: {
						name: 'Name',
						destination: 'Destination',
						variables: 'Attribute',
					},
				},
			},
		},
		pages: {
			calls: {
				pageTabs: {
					missed: 'Missed',
					offline: 'Offline',
					selfAssigned: 'Self-assigned',
				},
				searchByNumber: 'Search by number',
				tabs: {
					iframe: 'iFrame',
				},
			},
			chats: {
				pageTabs: {
					closed: 'Closed',
				},
				tabs: {
					iframe: 'Iframe',
				},
				topBar: {
					pin: 'Pin chat',
					transfer: 'Transfer chat',
					end: 'End chat',
				},
				endPopup: {
					title: 'Confirm action',
					message: 'Are you sure you want to close active chat?',
				},
				transfer: {
					bots: 'Bots',
					submit: 'Transfer',
				},
				closed: {
					notFound: 'Chat not found',
					loadError: "Couldn't load the chat",
					retry: 'Try again',
					taskVariablesUnavailable:
						'Contact center variables are not available for closed chats',
				},
			},
			history: {
				tabs: {
					calls: 'Calls',
				},
				calls: {
					table: {
						mos: 'MOS',
					},
					recordings: {
						unavailable: 'Recording unavailable',
						playAudio: 'Audio Recording',
						playVideo: 'Video Recording',
					},
					actions: {
						showCallInfo: 'Show info',
					},
					callInfo: {
						title: 'Information',
						agentDescription: "Agent's comment",
					},
				},
			},
			contacts: {
				phones: {
					call: 'Call {number}',
					noPhone: 'No phone',
				},
				chats: {
					noChat: 'No chat',
				},
				emails: {
					noEmail: 'No email',
				},
				groups: {
					noGroup: 'No group',
				},
			},
		},
		call: {
			ringing: 'Ringing',
			activeCall: {
				inCall: 'In call',
				onHold: 'On hold',
				hungUp: 'Hung up',
				actions: {
					numpad: 'Numpad',
					mute: 'Mute',
					hold: 'Hold',
					camera: 'Camera',
					transfer: 'Transfer',
					bridge: 'Connect calls',
					hangup: 'End call',
					openFullView: 'Open full view',
				},
			},
			bridge: {
				title: 'Bridge calls',
				connect: 'Connect',
			},
			transfer: {
				title: 'Transfer Call',
				emptyList: 'Nothing found',
				columns: {
					name: 'Name',
				},
				phoneLabel: 'Transfer to number',
				phonePlaceholder: 'Enter phone number',
				modes: {
					blind: 'Blind',
					consult: 'Consult',
				},
			},
			outboundCall: {
				noAnswer: 'No answer',
				noAnswerDescription:
					"The recipient's phone did not answer the request.",
				retryCall: 'Retry call',
				backToDialpad: 'Back to dialpad',
			},
			direction: {
				[CallDirection.Inbound]: 'Inbound Call',
				[CallDirection.Outbound]: 'Outbound Call',
			},
		},
	},
	error: {
		calls: {
			outboundCallFailed: 'The call could not be placed. Please try again.',
			holdToggleFailed:
				'The call could not be put on hold or resumed. Please try again.',
			dtmfFailed: 'The digit could not be sent. Please try again.',
			transferFailed: 'The call could not be transferred. Please try again.',
			bridgeFailed: 'The calls could not be connected. Please try again.',
		},
		chats: {
			transferFailed: 'The chat could not be transferred. Please try again.',
		},
		websocket: {
			[DeviceNotAllowPermissionError.id]:
				'Microphone access is denied. Cannot perform action.',
		},
	},
};
