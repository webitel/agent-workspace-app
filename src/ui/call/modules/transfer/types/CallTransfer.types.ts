import type { Component } from 'vue';

import type { TransferTab } from '../../../../transfer/enums/TransferTab.enum';
import type { TransferMode } from '../enums/TransferMode.enum';

export type TransferDestination =
	| {
			kind: 'phone';
			phone: string;
	  }
	| {
			kind: 'row';
			tab: TransferTab;
			rowId: string;
	  };

export interface TransferRequest {
	mode: TransferMode;
	destination: TransferDestination;
}

export interface TransferTabConfig {
	value: TransferTab;
	text: string;
	component?: Component;
}

export type TransferModeAvailability = Record<TransferMode, boolean>;

export interface TransferActionAvailability {
	byPhone: TransferModeAvailability;
	bySelection: TransferModeAvailability;
}
