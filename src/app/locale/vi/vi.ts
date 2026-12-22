import { CallDirection, DeviceNotAllowPermissionError } from 'webitel-sdk';

export default {
	ui: {
		header: {
			sip: 'SIP',
			dnd: {
				label: 'DnD',
				tooltip: 'Bạn sẽ chỉ nhận cuộc gọi từ hàng đợi',
			},
		},
		chatPreview: {
			onlyUnread: 'Chỉ hiện cuộc trò chuyện chưa đọc',
		},
		chatList: {
			tabs: {
				active: 'Đang hoạt động',
				snoozed: 'Đã tạm hoãn',
			},
			snooze: {
				action: 'Tạm hoãn',
				error: 'Không thể tạm hoãn cuộc trò chuyện',
			},
		},
		notifications: {
			offer: {
				title: {
					call: 'Yêu cầu cuộc gọi đến',
					chat: 'Yêu cầu trò chuyện đến',
				},
				channel: 'Kênh',
				timeToAccept: 'Thời gian để chấp nhận',
				accept: 'Chấp nhận',
				decline: 'Từ chối',
			},
			flows: {
				runFlowSuccess: 'Khởi chạy sơ đồ thành công',
				runFlowError: 'Không thể khởi chạy sơ đồ',
			},
			connectionQuality: {
				low: 'Đã phát hiện chất lượng mạng kém trong cuộc gọi',
				medium: 'Đã phát hiện độ trễ mạng trong cuộc gọi',
			},
		},
		reusable: {
			run: 'Chạy',
			nothingToShowHere: 'Không có gì để hiển thị ở đây',
			started: 'Bắt đầu',
			startedAt: 'Bắt đầu lúc',
			endedAt: 'Kết thúc lúc',
			username: 'Tên người dùng',
			message: 'Tin nhắn',
			phoneNumber: 'Số điện thoại',
			waitTime: 'Thời gian chờ',
			select: 'Chọn',
			unknownContact: 'Liên hệ không xác định',
			info: 'Thông tin',
			interactions: 'Tương tác',
			moreCount: '+ {count} khác',
		},
		numpad: {
			call: 'Gọi',
		},
		processing: {
			postProcessing: {
				title: 'Xử lý sau',
				extend: 'Gia hạn xử lý sau',
				extensionsLeft: 'Số lần gia hạn còn lại: {count}',
			},
			reporting: {
				isSuccess: 'Nhiệm vụ này có thành công không?',
				nextDistributeAtTitle: 'Lên lịch nhiệm vụ tiếp theo?',
				nextDistributeAt: 'Thời gian nhiệm vụ tiếp theo',
			},
		},
		variables: {
			empty: 'Không có biến',
			loadError: 'Không thể tải các biến',
		},
		sidebar: {
			contact: {
				selectContact: {
					title: 'Chọn một liên hệ',
					text: 'Chọn một bản ghi trong danh sách lịch sử để xem thông tin chi tiết của liên hệ',
				},
				selectOrCreateContact: {
					title: 'Chọn một liên hệ hoặc tạo mới',
					text: 'Chọn một liên hệ trong danh sách để xem thông tin chi tiết hoặc tạo liên hệ mới.',
				},
				createContact: 'Tạo liên hệ',
				addContacts: 'Thêm liên hệ',
				profile: 'Hồ sơ',
				groups: 'Nhóm',
				attributes: 'Thuộc tính',
				noAttributes: 'Chưa xác định biến tùy chỉnh',
				communicationOptions: 'Tùy chọn liên lạc',
				contactPosition: '{current} trong {count} liên hệ',
				search: {
					title: 'Tìm liên hệ',
					noResults: 'Không tìm thấy kết quả',
					modes: {
						name: 'Tên',
						destination: 'Số hoặc email',
						variables: 'Thuộc tính',
					},
				},
			},
		},
		pages: {
			calls: {
				pageTabs: {
					missed: 'Cuộc gọi nhỡ',
					offline: 'Ngoại tuyến',
					selfAssigned: 'Tự gán',
				},
				searchByNumber: 'Tìm theo số',
				tabs: {
					iframe: 'iFrame',
				},
			},
			chats: {
				pageTabs: {
					closed: 'Đã đóng',
				},
				tabs: {
					iframe: 'Iframe',
				},
				topBar: {
					pin: 'Ghim cuộc trò chuyện',
					transfer: 'Chuyển cuộc trò chuyện',
					end: 'Kết thúc cuộc trò chuyện',
				},
				endPopup: {
					title: 'Xác nhận hành động',
					message: 'Bạn có chắc chắn muốn đóng chat đang hoạt động không?',
				},
				transfer: {
					bots: 'Bot',
					submit: 'Chuyển',
				},
				closed: {
					notFound: 'Không tìm thấy cuộc trò chuyện',
					loadError: 'Không thể tải cuộc trò chuyện',
					retry: 'Thử lại',
					taskVariablesUnavailable:
						'Biến của trung tâm liên lạc không khả dụng cho các cuộc trò chuyện đã đóng',
				},
			},
			history: {
				tabs: {
					calls: 'Cuộc gọi',
				},
				calls: {
					table: {
						mos: 'MOS',
					},
					recordings: {
						unavailable: 'Bản ghi không khả dụng',
						playAudio: 'Phát âm thanh',
						playVideo: 'Phát video',
					},
					actions: {
						showCallInfo: 'Xem thông tin',
					},
					callInfo: {
						title: 'Thông tin',
						agentDescription: 'Nhận xét của nhân viên',
					},
				},
			},
			contacts: {
				phones: {
					call: 'Gọi {number}',
					noPhone: 'Không có số điện thoại',
				},
				chats: {
					noChat: 'Không có chat',
				},
				emails: {
					noEmail: 'Không có email',
				},
				groups: {
					noGroup: 'Không có nhóm',
				},
			},
		},
		call: {
			ringing: 'Đang đổ chuông',
			activeCall: {
				inCall: 'Đang gọi',
				onHold: 'Đang giữ máy',
				hungUp: 'Đã cúp máy',
				actions: {
					numpad: 'Bàn phím',
					mute: 'Tắt micrô',
					hold: 'Giữ máy',
					camera: 'Camera',
					transfer: 'Chuyển cuộc gọi',
					bridge: 'Kết nối cuộc gọi',
					hangup: 'Kết thúc cuộc gọi',
					openFullView: 'Mở chế độ xem đầy đủ',
				},
			},
			bridge: {
				title: 'Kết nối cuộc gọi',
				connect: 'Kết nối',
			},
			transfer: {
				title: 'Chuyển cuộc gọi',
				emptyList: 'Không tìm thấy gì',
				columns: {
					name: 'Tên',
				},
				phoneLabel: 'Chuyển đến số',
				phonePlaceholder: 'Nhập số điện thoại',
				modes: {
					blind: 'Chuyển thẳng',
					consult: 'Chuyển có tham vấn',
				},
			},
			outboundCall: {
				noAnswer: 'Không trả lời',
				noAnswerDescription: 'Điện thoại người nhận không trả lời cuộc gọi.',
				retryCall: 'Gọi lại',
				backToDialpad: 'Quay lại bàn phím',
			},
			direction: {
				[CallDirection.Inbound]: 'Cuộc gọi đến',
				[CallDirection.Outbound]: 'Cuộc gọi đi',
			},
		},
	},
	error: {
		calls: {
			outboundCallFailed: 'Không thể thực hiện cuộc gọi. Vui lòng thử lại.',
			holdToggleFailed:
				'Không thể giữ máy hoặc tiếp tục cuộc gọi. Vui lòng thử lại.',
			dtmfFailed: 'Không thể gửi chữ số. Vui lòng thử lại.',
			transferFailed: 'Không thể chuyển cuộc gọi. Vui lòng thử lại.',
			bridgeFailed: 'Không thể kết nối các cuộc gọi. Vui lòng thử lại.',
		},
		chats: {
			transferFailed: 'Không thể chuyển cuộc trò chuyện. Vui lòng thử lại.',
		},
		websocket: {
			[DeviceNotAllowPermissionError.id]:
				'Quyền truy cập micrô bị từ chối. Không thể thực hiện hành động.',
		},
	},
};
