export const LOGIN_ENDPOINTS = {
    LOGIN: `auth/login`,
    GENERATE_OTP: `public/otpgenerate`,
    OTP_LOGIN_GENERATE_OTP: `public/loginOtpGenerate`,
    OTP_VERIFY: `public/verify-otp`,
    NEW_PASSWORD: `public/forgot-password`,
    CHANGE_PASSWORD: 'user/change-password',
    ADMIN_CHANGE_PASSWORD: 'user/admin-user-change-password',
    UPDATE_USER_PROFILE: 'user/update-user',
    GET_USER_PROFILE_DETAILS: 'user/details-user',
    PROFILE_PIC_GET: 'user/signed-url?path=',
    SWITCH_ROLE: 'auth/switch-role',
    NEW_MPIN: 'public/forgot-mpin',
    CHANGE_LANGUAGE: 'auth/change-language',
    UI_LABEL: 'auth/ui-labels',
    CHANGE_MPIN: 'user/change-mpin',
    SET_MPIN: 'user/set-mpin',
    LOGOUT_SESSION_BY_TOKEN: 'auth/logout-session-by-token'// POST
}

export const LOGOUT_ENDPOINTS = {
    LOGOUT: `auth/logout`,
    ACTIVE_SESSIONS: `auth/active-sessions`,
    LOGOUT_SESSION: `auth/logout-session`,
    LOGOUT_ALL_SESSIONS: `auth/logout-all-sessions`,
    /** Server-Sent Events endpoint for server-triggered logout. Auth users only. */
    SSE_EVENTS: `auth/events`
}

export const REGION_ENDPOINTS = {
    ADD: `region/add-region`,
    GET_ALL: `region/search-region`,
    UPDATE: `region/update-region`,
    DELETE: `region/delete-region`,
    GET_DETAIL: `region/details-region`
};

export const UTILITIES_ENDPOINTS = {
    AI_API_LOGS: `aiApiLog/search-aiApiLog`,
    AI_API_LOGS_DETAILS: `aiApiLog/details-aiApiLog`,
    ROUTE_OPTIMIZE: `ai/route-optimize`,
    API_DOCS: `public/api-docs/elogistics`,
    USER_GUIDE: `public/api-docs/userGuide`,
    // API_DOCS_DOWNLOAD: `public/api-docs/elogistics/download`,
    EXTRACT_TYRE_NUMBER: `ai/extract-tyre-number`,
    DETECT_PERSON_WITH_LOGO: `ai/detect-person-with-logo-and-uniform`,
    EXTRACT_CONTAINER_NUMBER: `ai/extract-container-number`,
    RECOGNIZE_LICENSE_PLATE: `ai/recognize-license-plate`,
    CLASSIFY_DOCUMENT: `ai/classify-document`,
    VALIDATE_NUMBER_PLATE_WITH_HUMAN_DETECT: `ai/validate-number-plate-with-human-detect`,
    CHECK_DUPLICATE_IMAGE: `ai/check-duplicate-image`,
    EXTRACT_GC_DETAILS: `ai/extract-gc-details`,
    EXTRACT_CONTRACT_CLAUSES: `ai/extract-contract-clauses`,
    SEARCH_VOICE_CALL_LOGS: `voiceCallLog/search-voice-call-logs`,
    UPDATE_VOICE_CALL_LOGS: 'voiceCallLog/update-voice-call-log-feedback',
    CLASSIFICATION_DOCUMENT: `ai/document-classification/extract`
};

export const DUPLICATE_IMAGE_DASHBOARD_ENDPOINTS = {
    SUMMARY_FOLDER: `ai/folder-duplicate-summary`,

    SUMMARY_USER_FOLDER: `ai/user-folder-duplicate-summary`,
    DETAIL_LIST: `ai/user-folder-duplicate-details`
};

export const CALL_ANALYTICS_ENDPOINTS = {
    GET_SUMMARY: `voiceCallLog/voice-call-log-summary-dashboard`
};


export const COUNTRY_ENDPOINTS = {
    ADD: `country/add-country`,
    GET_ALL: `country/search-country`,
    UPDATE: `country/update-country`,
    DELETE: `country/delete-country`,
    GET_DETAIL: `country/details-country`
};

export const STATE_ENDPOINTS = {
    ADD: `state/add-state`,
    GET_ALL: `state/search-state`,
    UPDATE: `state/update-state`,
    DELETE: `state/delete-state`,
    GET_DETAIL: `state/details-state`
};

export const DISTRICT_ENDPOINTS = {
    ADD: `district/add-district`,
    GET_ALL: `district/search-district`,
    UPDATE: `district/update-district`,
    DELETE: `district/delete-district`,
    GET_DETAIL: `district/details-district`
};

export const CITY_ENDPOINTS = {
    ADD: `city/add-city`,
    GET_ALL: `city/search-city`,
    UPDATE: `city/update-city`,
    DELETE: `city/delete-city`,
    GET_DETAIL: `city/details-city`,
    FACILITY: `city/upsert-city-control`
};

export const ZONE_ENDPOINTS = {
    ADD: `zone/add-zone`,
    GET_ALL: `zone/search-zone`,
    UPDATE: `zone/update-zone`,
    DELETE: `zone/delete-zone`,
    GET_DETAIL: `zone/details-zone`
};

export const SUB_ZONE_ENDPOINTS = {
    ADD: `subzone/add-subzone`,
    GET_ALL: `subzone/search-subzone`,
    UPDATE: `subzone/update-subzone`,
    DELETE: `subzone/delete-subzone`,
    GET_DETAIL: `subzone/details-subzone`
};

export const CALL_LOG_AGENT_ENDPOINTS = {
    GET_ALL: 'ai/agent-audit/search'
}
export const SUBURB_ENDPOINTS = {
    ADD: `suburb/add-suburb`,
    GET_ALL: `suburb/search-suburb`,
    UPDATE: `suburb/update-suburb`,
    DELETE: `suburb/delete-suburb`,
    GET_DETAIL: `suburb/details-suburb`,
    FACILITY: `suburb/upsert-suburb-control`
};

export const POSTALCODE_ENDPOINTS = {
    ADD: `postalCode/add-postalCode`,
    GET_ALL: `postalCode/search-postalCode`,
    UPDATE: `postalCode/update-postalCode`,
    DELETE: `postalCode/delete-postalCode`,
    GET_DETAIL: `postalCode/details-postalCode`,
    FACILITY: `postalCode/upsert-postalCode-control`
};

export const ROLE_ENDPOINTS = {
    ADD: `role/add-role`,
    GET_ROLE_COMPONENT_MAP: `roleComponent/search-roleComponent`,
    SAVE_ROLE_COMPONENT_MAP: `roleComponent/save-roleComponent`,
    GET_ALL: `role/search-role`,
    UPDATE: `role/update-role`,
    DELETE: `role/delete-role`,
    GET_DETAIL: `role/details-role`
};

export const PRODUCT_MODEL_ENDPOINTS = {
    ADD: `productModel/add-productModel`,
    GET_ALL: `productModel/search-productModel`,
    UPDATE: `productModel/update-productModel`,
    DELETE: `productModel/delete-productModel`,
    GET_DETAIL: `productModel/details-productModel`
};

export const TYRE_MODEL_CONFIGURE_ENDPOINTS = {
    ADD: `tyreModelConfigure/add-tyreModelConfigure`,
    GET_ALL: `tyreModelConfigure/search-tyreModelConfigure`,
    UPDATE: `tyreModelConfigure/update-tyreModelConfigure`,
    DELETE: `tyreModelConfigure/delete-tyreModelConfigure`,
    GET_DETAIL: `tyreModelConfigure/details-tyreModelConfigure`
};
export const LEDGER_CONFIG_ENDPOINTS = {
    ADD: `/ledgerConfiguration/add-ledgerConfiguration`,
    GET_ALL: `/ledgerConfiguration/search-ledgerConfiguration`,
    UPDATE: `/ledgerConfiguration/update-ledgerConfiguration`,
    DELETE: `/ledgerConfiguration/delete-ledgerConfiguration`,
    GET_DETAIL: `/ledgerConfiguration/details-ledgerConfiguration`
}

export const ROLE_COMPONENT_ENDPOINTS = {
    ADD: `RoleComponent/add-roleComponent`,
    GET_ALL: `roleComponent/search-roleComponent`,
    UPDATE: `roleComponent/update-roleComponent`,
    DELETE: `roleComponent/delete-roleComponent`,
    GET_DETAIL: `roleComponent/details-roleComponent`
};

export const COMPONENT_ENDPOINTS = {
    ADD: `component/add-component`,
    GET_ALL: `component/search-component`,
    UPDATE: `component/update-component`,
    DELETE: `component/delete-component`,
    GET_DETAIL: `component/details-component`
};

export const SYSTEM_LEVEL_ENDPOINTS = {
    ADD: `systemLevel/add-systemLevel`,
    GET_ALL: `systemLevel/search-systemLevel`,
    UPDATE: `systemLevel/update-systemLevel`,
    DELETE: `systemLevel/delete-systemLevel`,
    GET_DETAIL: `systemLevel/details-systemLevel`
};

export const TABLE_SETTING_ENDPOINTS = {
    SAVE: `tableSetting/save-tableSetting`,
    SEARCH: `tableSetting/search-tableSetting`,
    GET_EFFECTIVE_SETTING: `tableSetting/get-effective-setting`
};

export const PROCESS_LEVEL_ENDPOINTS = {
    ADD: `processLevel/add-processLevel`,
    GET_ALL: `processLevel/search-processLevel`,
    UPDATE: `processLevel/update-processLevel`,
    DELETE: `processLevel/delete-processLevel`,
    GET_DETAIL: `processLevel/details-processLevel`
};

export const QUICK_CODE_ENDPOINTS = {
    ADD: `quick/add-generalCode`,
    GET_ALL: `quick/search-generalCode`,
    UPDATE: `quick/update-generalCode`,
    DELETE: `quick/delete-generalCode`,
    GET_DETAIL: `quick/details-generalCode`,
    UPSERT_ALIAS: `quick/upsert-alias`
};

export const FORMULA_MASTER_ENDPOINTS = {
    GET_ALL: 'rateFormula/search-rateFormula',
    ADD: 'rateFormula/add-rateFormula',
    UPDATE: 'rateFormula/update-rateFormula',
    DELETE: 'rateFormula/delete-rateFormula',
    GET_DETAIL: 'rateFormula/details-rateFormula'
};

export const ROLE_BASED_DATA_SECURITY_ENDPOINTS = {
    ADD: `roleBaseDataSecurity/add-role-base-data-security`,
    GET_ALL: `roleBaseDataSecurity/search-role-base-data-security`,
    UPDATE: `roleBaseDataSecurity/update-role-base-data-security`,
    DELETE: `roleBaseDataSecurity/delete-role-base-data-security`,
    GET_DETAIL: `roleBaseDataSecurity/details-role-base-data-security`
};

export const CLIENT_ENDPOINTS = {
    ADD: `client/add-Client`,
    GET_ALL: `client/search-client`,
    UPDATE: `client/update-client`,
    DELETE: `client/delete-client`,
    GET_DETAIL: `client/details-client`,
    STATUS: `client/active-inactive-client`,
    UPLOAD_LOGO: `client/upload-logo`,
    LOGO_SIGNED_URL: `client/logo-signed-url`
};

export const COMPANY_ENDPOINTS = {
    ADD: `company/add-company`,
    GET_ALL: `company/search-company`,
    UPDATE: `company/update-company`,
    DELETE: `company/delete-company`,
    GET_DETAIL: `company/details-company`
};

export const LOCATION_ENDPOINTS = {
    ADD: `location/add-location`,
    GET_ALL: `location/search-location`,
    UPDATE: `location/update-location`,
    DELETE: `location/delete-location`,
    GET_DETAIL: `location/details-location`
};
export const GN = {
    ADD: `gc/add-gc`,
    GET_ALL: `gc/search-gc`,
    UPDATE: `gc/update-gc`,
    DELETE: `gc/delete-gc`,
    GET_DETAIL: `gc/details-gc`,
    CONFIRM: `gc/confirm`

};
export const DYNAMIC_FORM_CONFIG_ENDPOINTS = {
    ADD: `formConfig/add-formConfig`,
    GET_ALL: `formConfig/search-formConfig`,
    UPDATE: `formConfig/update-formConfig`,
    DELETE: `formConfig/delete-formConfig`

};

export const FORM_CONFIG_ENDPOINTS = {
    ADD: `questionaryConfig/add-questionaryConfig`,
    GET_ALL: `questionaryConfig/search-questionaryConfig`,
    UPDATE: `questionaryConfig/update-questionaryConfig`,
    DELETE: `questionaryConfig/delete-questionaryConfig`,
    LAUNCH: `questionaryConfig/launch-questionaryConfig`
};

export const INSPECTION_FORM_ENDPOINTS = {
    ADD: `questionaryResponse/add-questionaryResponse`,
    GET_ALL: `questionaryResponse/search-questionaryResponse`,
    DELETE: `questionaryResponse/delete-questionaryResponse`,
    GET_DETAIL: `questionaryResponse/details-questionaryResponse`
};


export const CUSTOMER_ENDPOINTS = {
    ADD: `customer/add-customer`,
    GET_ALL: `customer/search-customer`,
    UPDATE: `customer/update-customer`,
    DELETE: `customer/delete-customer`,
    GET_DETAIL: `customer/details-customer`
};

export const CUSTOMER_GROUP_ENDPOINTS = {
    ADD: `customerGroup/add-customerGroup`,
    GET_ALL: `customerGroup/search-customerGroup`,
    UPDATE: `customerGroup/update-customerGroup`,
    DELETE: `customerGroup/delete-customerGroup`,
    GET_DETAIL: `customerGroup/details-customerGroup`
};

export const SLA_MASTER_ENDPOINTS = {
    ADD: `slaMaster/add-slaMaster`,
    GET_ALL: `slaMaster/search-slaMaster`,
    UPDATE: `slaMaster/update-slaMaster`,
    DELETE: `slaMaster/delete-slaMaster`,
    GET_DETAIL: `slaMaster/details-slaMaster`
};

export const USER_ENDPOINTS = {
    ADD: `user/add-user`,
    GET_ALL: `user/search-user`,
    UPDATE: `user/update-user`,
    DELETE: `user/delete-user`,
    GET_DETAIL: `user/details-user`,
    UPDATE_STATUS: `user/active-inactive-user`
};

export const VENDOR_ENDPOINTS = {
    ADD: `vendor/add-vendor`,
    GET_ALL: `vendor/search-vendor`,
    UPDATE: `vendor/update-vendor`,
    DELETE: `vendor/delete-vendor`,
    GET_DETAIL: `vendor/details-vendor`
};

export const TRANSPORT_ROUTE_ENDPOINTS = {
    ADD: `transportRoute/add-transport`,
    GET_ALL: `transportRoute/search-transport`,
    UPDATE: `transportRoute/update-transport`,
    DELETE: `transportRoute/delete-transport`,
    GET_DETAIL: `transportRoute/details-transport`
};

export const SERVICE_NETWORK_ENDPOINTS = {
    ADD: `serviceNetwork/add-serviceNetwork`,
    GET_ALL: `serviceNetwork/search-serviceNetwork`,
    UPDATE: `serviceNetwork/update-serviceNetwork`,
    DELETE: `serviceNetwork/delete-serviceNetwork`,
    GET_DETAIL: `serviceNetwork/details-serviceNetwork`
};

export const SHIP_POINT_ENDPOINTS = {
    ADD: `shipPoint/add-shipPoint`,
    GET_ALL: `shipPoint/search-shipPoint`,
    UPDATE: `shipPoint/update-shipPoint`,
    DELETE: `shipPoint/delete-shipPoint`,
    GET_DETAIL: `shipPoint/details-shipPoint`
};

export const ARTICLE_ENDPOINTS = {
    ADD: `article/add-article`,
    GET_ALL: `article/search-article`,
    UPDATE: `article/update-article`,
    DELETE: `article/delete-article`,
    GET_DETAIL: `article/details-article`
};

export const ITEM_ENDPOINTS = {
    ADD: `item/add-item`,
    GET_ALL: `item/search-item`,
    UPDATE: `item/update-item`,
    DELETE: `item/delete-item`,
    GET_DETAIL: `item/details-item`,
    GET_INVENTORY_STATUS: `inventoryStatus/search-inventoryStatus`,
    GET_STOCK_STATUS: `stockStatus/search-stockStatus`,
};

export const OEM_ENDPOINTS = {
    ADD: `oem/add-oem`,
    GET_ALL: `oem/search-oem`,
    UPDATE: `oem/update-oem`,
    DELETE: `oem/delete-oem`,
    GET_DETAIL: `oem/details-oem`
};

export const OEM_PRODUCT_ENDPOINTS = {
    ADD: `oem-product/add-oem-product`,
    GET_ALL: `oem-product/search-oem-product`,
    UPDATE: `oem-product/update-oem-product`,
    DELETE: `oem-product/delete-oem-product`,
    GET_DETAIL: `oem-product/details-oem-product`
};

export const JOB_ENDPOINTS = {
    ADD: `job/add-job`,
    GET_ALL: `job/search-job`,
    UPDATE: `job/update-job`,
    DELETE: `job/delete-job`,
    GET_DETAIL: `job/details-job`
};

export const JOB_MASTER_ENDPOINTS = {
    ADD: `jobMaster/add-jobMaster`,
    GET_ALL: `jobMaster/search-jobMaster`,
    UPDATE: `jobMaster/update-jobMaster`,
    DELETE: `jobMaster/delete-jobMaster`,
    GET_DETAIL: `jobMaster/details-jobMaster`
}

export const GHU_ENDPOINTS = {
    ADD: `GHU/add-GHU`,
    GET_ALL: `GHU/search-GHU`,
    UPDATE: `GHU/update-GHU`,
    DELETE: `GHU/delete-GHU`,
    GET_DETAIL: `GHU/details-GHU`
};

export const CUS_GHU_MAP_ENDPOINTS = {
    ADD: `cusGHUMap/add-cusGHUMap`,
    GET_ALL: `cusGHUMap/search-cusGHUMap`,
    UPDATE: `cusGHUMap/update-cusGHUMap`,
    DELETE: `cusGHUMap/delete-cusGHUMap`,
    GET_DETAIL: `cusGHUMap/details-cusGHUMap`
};

export const TRANSLATION_ENDPOINTS = {
    ADD: `translation/add-translation`,
    GET_ALL: `translation/search-translation`,
    UPDATE: `translation/update-translation`,
    DELETE: `translation/delete-translation`,
    GET_DETAIL: `translation/details-translation`
};

export const NOTIFICATION_ENDPOINTS = {
    ADD: `notification/add-notification`,
    GET_ALL: `notification/search-notification`,
    UPDATE: `notification/update-notification`,
    DELETE: `notification/delete-notification`,
    GET_DETAIL: `notification/details-notification`,
    RETRY: `notification/retry`,
};

// Web push (FCM) token registration.
// Update these paths to match your Node.js backend endpoints.
export const PUSH_NOTIFICATION_ENDPOINTS = {
    REGISTER_WEB_TOKEN: `user/update-user`,
    UNREGISTER_WEB_TOKEN: `user/unregister-web-token`,
};

export const LANGUAGE_ENDPOINTS = {
    ADD: `language/add-language`,
    GET_ALL: `language/search-language`,
    UPDATE: `language/update-language`,
    DELETE: `language/delete-language`,
    GET_DETAIL: `language/details-language`
}

export const FINANCIAL_YEAR = {
    ADD: `financialYear/add-financialYear`,
    GET_ALL: `financialYear/search-financialYear`,
    UPDATE: `financialYear/update-financialYear`,
    DELETE: `financialYear/delete-financialYear`,
    GET_DETAIL: `financialYear/details-financialYear`
}

export const CHANGE_AUDIT_LOG = {
    GET_ALL: `changeAudit/search-changeAudit`
}

export const DEFAULT_COMPONENT_ENDPOINTS = {
    ADD: `componentDefaultPermission/add-defaultPermission`,
    GET_ALL: `componentDefaultPermission/search-defaultPermission`,
    UPDATE: `componentDefaultPermission/update-defaultPermission`,
    DELETE: `componentDefaultPermission/delete-defaultPermission`,
    GET_DETAIL: `componentDefaultPermission/details-defaultPermission`
}

export const CUSTOMER_CONTRACT_ENDPOINTS = {
    ADD: `contract/add-contract`,
    GET_ALL: `contract/search-contract`,
    UPDATE: `contract/update-contract`,
    DELETE: `contract/delete-contract`,
    GET_DETAIL: `contract/details-contract`
};

export const CONSIGNOR_CONSIGNEE_ENDPOINTS = {
    ADD: `consignorConsignee/add-consignorConsignee`,
    GET_ALL: `consignorConsignee/search-consignorConsignee`,
    UPDATE: `consignorConsignee/update-consignorConsignee`,
    DELETE: `consignorConsignee/delete-consignorConsignee`,
    GET_DETAIL: `consignorConsignee/details-consignorConsignee`
};

export const LONGITUDE_LATITUDE_ENDPOINTS = {
    LOCATION: `public/getLocation`
};

export const BILLING_PARTY_ENDPOINTS = {
    ADD: `billingParty/add-billingParty`,
    GET_ALL: `billingParty/search-billingParty`,
    UPDATE: `billingParty/update-billingParty`,
    DELETE: `billingParty/delete-billingParty`,
    GET_DETAIL: `billingParty/details-billingParty`
};

export const MATERIAL_ENDPOINTS = {
    ADD: 'material/add-material',
    GET_ALL: 'material/search-material',
    UPDATE: 'material/update-material',
    DELETE: 'material/delete-material',
    GET_DETAIL: 'material/details-material'
};

export const STATIONARY_ENDPOINTS = {
    ADD: 'stationary/add-stationary',
    GET_ALL: 'stationary/search-stationary',
    UPDATE: 'stationary/update-stationary',
    DELETE: 'stationary/delete-stationary',
    GET_DETAIL: 'stationary/details-stationary',
    SEARCH_UNUSED: 'stationary/search-unused',
    BLOCK_UNUSED: 'stationary/block-unused',
    EXTEND_VALIDITY: 'stationary/extend-validity'
};
export const PAYMENT_TERMS_ENDPOINTS = {
    ADD: 'paymentTerm/add-paymentTerm',
    GET_ALL: 'paymentTerm/search-paymentTerm',
    UPDATE: 'paymentTerm/update-paymentTerm',
    DELETE: 'paymentTerm/delete-paymentTerm',
    GET_DETAIL: 'paymentTerm/details-paymentTerm'
};
export const BOOKING_ENDPOINTS = {
    ADD: 'booking/add-booking',
    GET_ALL: 'booking/search-booking',
    GET_ALL_BR_EXECUTION_PLAN: 'booking/brExecutionPlan',
    UPDATE: 'booking/update-booking',
    DELETE: 'booking/delete-booking',
    GET_DETAIL: 'booking/details-booking',
    GET_BY_ID: 'booking/details-booking',
    CONFIRM: 'booking/confirm',
    INPROGRESS: 'bookingJob/inProgress',
    COMPLETE: 'bookingJob/complete',
    ASSIGN_RESOURCE: 'bookingJob/assign-resource',
    TASK_START: 'bookingJob/task-start',
    TASK_END: 'bookingJob/task-end',
    ACTION_COMPLETE: 'bookingJob/action-complete',
    GET_ALL_BOOKINGJOBS: 'bookingJob/search-bookingJob',
    ALLOCATE_BOOKINGJOBS: 'trip/allocateTrip',
    GET_BOOKINGJOBS_BY_ID: 'bookingJob/details-bookingJob',
    GENERATE_ISSUE_SLIP: 'bookingJob/generate-issueSlip',
    SAVE_ISSUE_SLIP: 'bookingJob/save-issueSlip',
    UPDATE_BOOKING_JOBS: 'bookingJob/update-sequence',
    DELETE_BOOKING_JOBS: 'bookingJob/delete-job',
    ADD_BOOKING_JOBS: 'bookingJob/add-bookingJob',
};
export const PACKING_MATERIAL_ISSUE_ENDPOINTS = {
    ADD: 'packingMaterialIssueagainstjob/add-packing-material-issue',
    UPDATE: 'packingMaterialIssueagainstjob/update-packing-material-issue',
};
export const CNMANAGEMENT_ENDPOINTS = {
    ADD: 'cnManagement/add-cnManagement',
    GET_ALL: 'cnManagement/search-cnManagement',
    UPDATE: 'cnManagement/update-cnManagement',
    DELETE: 'cnManagement/delete-cnManagement',
    GET_DETAIL: 'cnManagement/details-cnManagement',
    GET_BY_ID: 'cnManagement/details-cnManagement',
};
export const SERVICE_ENDPOINTS = {
    GET_ALL: 'service/search-service',
    ADD: 'service/add-service',
    UPDATE: 'service/update-service',
    DELETE: 'service/delete-service'
};
export const SUB_SERVICE_ENDPOINTS = {
    GET_ALL: 'subService/search-subService',
}
export const SERVICE_JOB_MAPPING_ENDPOINTS = {
    GET_ALL: 'serviceJobMap/search-serviceJobMap',
    DELETE: 'serviceJobMap/delete-serviceJobMap',
    UPDATE: 'serviceJoBMap/update-serviceJobMap',
    ADD: 'serviceJobMap/add-serviceJobMap',
};
export const TRACKING_ENDPOINTS = {
    GET_ALL: 'tracking/live',
    PLAYBACK: 'tracking/playback',
    JOURNEY_DETAILS: 'tracking/playback-detail'
};
export const KILOMETER_ENDPOINTS = {
    GET_KILOMETERS: 'public/getKilometer'
};
export const SERVICE_TYPE_ENDPOINTS = {
    ADD: `service/add-service`,
    GET_ALL: `service/search-service`,
    UPDATE: `service/update-service`,
    DELETE: `service/delete-service`,
    GET_DETAIL: `service/details-service`
};
export const PREFIX_ENDPOINTS = {
    ADD: `prefix/add-prefix`,
    GET_ALL: `prefix/search-prefix`,
    UPDATE: `prefix/update-prefix`,
    DELETE: `prefix/delete-prefix`,
    GET_DETAIL: `prefix/details-prefix`
};
export const VEHICLE_TYPE_ENDPOINTS = {
    ADD: `vehicleType/add-vehicleType`,
    GET_ALL: `vehicleType/search-vehicleType`,
    UPDATE: `vehicleType/update-vehicleType`,
    DELETE: `vehicleType/delete-vehicleType`,
    GET_DETAIL: `vehicleType/details-vehicleType`
};
export const DRIVER_MASTER_ENDPOINTS = {
    ADD: `driverMaster/add-driverMaster`,
    GET_ALL: `driverMaster/search-driverMaster`,
    UPDATE: `driverMaster/update-driverMaster`,
    DELETE: `driverMaster/delete-driverMaster`,
    GET_DETAIL: `driverMaster/details-driverMaster`
};
export const VEHICLE_ENDPOINTS = {
    ADD: `vehicle/add-vehicle`,
    GET_ALL: `vehicle/search-vehicle`,
    UPDATE: `vehicle/update-vehicle`,
    DELETE: `vehicle/delete-vehicle`,
    GET_DETAIL: `vehicle/details-vehicle`,
    ATTACH_VEHICLE: `vehicle/attach-trailer`,
    DETACH_VEHICLE: `vehicle/detach-trailer`
};
export const INSTRUCTION_ENDPOINTS = {
    ADD: `instruction/add-instruction`,
    GET_ALL: `instruction/search-instruction`,
    UPDATE: `instruction/update-instruction`,
    DELETE: `instruction/delete-instruction`,
    GET_DETAIL: `instruction/details-instruction`
};
export const TRIP_ADVANCE_MASTER_ENDPOINTS = {
    ADD: `advanceType/add-advanceType`,
    GET_ALL: `advanceType/search-advanceType`,
    UPDATE: `advanceType/update-advanceType`,
    DELETE: `advanceType/delete-advanceType`,
    GET_DETAIL: `advanceType/details-advanceType`
};
export const SUB_ADVANCE_TYPE_ENDPOINTS = {
    ADD: `subAdvanceType/add-subAdvanceType`,
    GET_ALL: `subAdvanceType/search-subAdvanceType`,
    UPDATE: `subAdvanceType/update-subAdvanceType`,
    DELETE: `subAdvanceType/delete-subAdvanceType`,
    GET_DETAIL: `subAdvanceType/details-subAdvanceType`
};
export const ITEM_GROUP_ENDPOINTS = {
    ADD: 'itemGroup/add-itemGroup',
    GET_ALL: 'itemGroup/search-itemGroup',
    DELETE: 'itemGroup/delete-itemGroup',
    // CREATE: 'itemGroup/create-itemGroup',
    UPDATE: 'itemGroup/update-itemGroup',
    GET_DETAIL: 'itemGroup/details-itemGroup'
};
export const ITEM_SUB_GROUP_ENDPOINTS = {
    ADD: 'itemSubGroup/add-itemSubGroup',
    GET_ALL: 'itemSubGroup/search-itemSubGroup',
    UPDATE: 'itemSubGroup/update-itemSubGroup',
    DELETE: 'itemSubGroup/delete-itemSubGroup',
    GET_DETAIL: 'itemSubGroup/details-itemSubGroup'
};
export const DEPARTMENT_ENDPOINTS = {
    ADD: 'department/add-department',
    GET_ALL: 'department/search-department',
    UPDATE: 'department/update-department',
    DELETE: 'department/delete-department',
    GET_DETAIL: 'department/details-department'
};


export const PR_ENDPOINTS = {
    ADD: 'pr/add-pr',
    GET_ALL: 'pr/search-pr',
    UPDATE: 'pr/update-pr',
    DELETE: 'pr/delete-pr',
    GET_DETAIL: 'pr/details-pr',
    GET_UNIQUE_ITEM_GROUP: 'pr/uniqueItemGroup',
    GET_APPROVED_PR: 'pr/approved-pr'

};
export const INTERNAL_STOCK_TRANSFER_ENDPOINTS = {
    GET_ALL: 'internalStockTransfer/search-internalStockTransfer',
    GET_ALL_RECEIVE: 'internalStockTransfer/search-receive-internalStockTransfer',
    GET_ALL_DISPATCH: 'internalStockTransfer/search-dispatch-internalStockTransfer',
    ADD: 'internalStockTransfer/add-internalStockTransfer',
    UPDATE: 'internalStockTransfer/update-internalStockTransfer',
    DELETE: 'internalStockTransfer/delete-internalStockTransfer',
    GET_DETAIL: 'internalStockTransfer/details-internalStockTransfer',
    GET_DISPATCH_DETAILS: 'internalStockTransfer/details-dispatch-internalStockTransfer',
    GET_RECEIVE_DETAILS: 'internalStockTransfer/details-receive-internalStockTransfer',
    DISPATCH: 'internalStockTransfer/dispatch-internalStockTransfer',
    RECEIVE: 'internalStockTransfer/receive-internalStockTransfer'
};
export const RFQ_ENDPOINTS = {
    GET_ALL: 'rfq/search-rfq',
    ADD: 'rfq/add-rfq',
    UPDATE: 'rfq/update-rfq',
    DELETE: 'rfq/delete-rfq',
    GET_DETAIL: 'rfq/details-rfq',
    SEND_VENDOR: 'rfq/sendVendor'
};
export const ACCOUNT_HEAD_ENDPOINTS = {
    GET_ALL: 'accountHead/search-account-head',
    ADD: 'accountHead/add-account-head',
    UPDATE: 'accountHead/update-account-head',
    DELETE: 'accountHead/delete-account-head',
    GET_DETAIL: 'accountHead/details-account-head'
}
export const ACCOUNT_GROUP_ENDPOINTS = {
    GET_ALL: 'accountGroup/search-account-group',
    ADD: 'accountGroup/add-account-group',
    UPDATE: 'accountGroup/update-account-group',
    DELETE: 'accountGroup/delete-account-group',
    GET_DETAIL: 'accountGroup/details-account-group'
}
export const ACCOUNT_SUB_GROUP_ENDPOINTS = {
    GET_ALL: 'accountSubGroup/search-account-sub-group',
    ADD: 'accountSubGroup/add-account-sub-group',
    UPDATE: 'accountSubGroup/update-account-sub-group',
    DELETE: 'accountSubGroup/delete-account-sub-group',
    GET_DETAIL: 'accountSubGroup/details-account-sub-group'
}
export const ACCOUNT_MASTER_ENDPOINTS = {
    GET_ALL: 'accountMaster/search-account-master',
    ADD: 'accountMaster/add-account-master',
    UPDATE: 'accountMaster/update-account-master',
    DELETE: 'accountMaster/delete-account-master',
    GET_DETAIL: 'accountMaster/details-account-master'
}
export const ACCOUNT_LEDGER_TRANSACTION_MASTER_ENDPOINTS = {
    GET_ALL: 'accountLedger/search-account-ledger',
    GET_DETAIL: 'accountLedger/details-account-ledger'
}
export const ISTN_DISPATCH_ENDPOINTS = {
    GET_ALL: 'istnDispatch/search-istnDispatch',
    ADD: 'istnDispatch/add-istnDispatch',
    UPDATE: 'istnDispatch/update-istnDispatch',
    DELETE: 'istnDispatch/delete-istnDispatch',
    GET_DETAIL: 'istnDispatch/details-istnDispatch'
};
export const ISTN_RECEIVE_ENDPOINTS = {
    GET_ALL: 'istnReceived/search-istnReceived',
    ADD: 'istnReceived/add-istnReceived',
    UPDATE: 'istnReceived/update-istnReceived',
    DELETE: 'istnReceived/delete-istnReceived',
    GET_DETAIL: 'istnReceived/details-istnReceived'
};
export const STORE_ENDPOINTS = {
    GET_ALL: 'store/search-store',
    ADD: 'store/add-store',
    UPDATE: 'store/update-store',
    DELETE: 'store/delete-store',
    GET_DETAIL: 'store/details-store'
};
export const INVENTORY_TRANSACTION_ENDPOINTS = {
    GET_ALL: 'inventoryTransaction/search-inventoryTransaction',
    ADD: 'inventoryTransaction/add-inventoryTransaction',
    UPDATE: 'inventoryTransaction/update-inventoryTransaction',
    DELETE: 'inventoryTransaction/delete-inventoryTransaction',
    GET_DETAIL: 'inventoryTransaction/details-inventoryTransaction'
};
export const INVENTORY_STATUS_ENDPOINTS = {
    GET_ALL: 'inventoryStatus/search-inventoryStatus',
    ADD: 'inventoryStatus/add-inventoryStatus',
    UPDATE: 'inventoryStatus/update-inventoryStatus',
    DELETE: 'inventoryStatus/delete-inventoryStatus',
    GET_DETAIL: 'inventoryStatus/details-inventoryStatus'
}
export const STOCK_STATUS_ENDPOINTS = {
    GET_ALL: 'stockStatus/search-stockStatus',
    ADD: 'stockStatus/add-stockStatus',
    UPDATE: 'stockStatus/update-stockStatus',
    DELETE: 'stockStatus/delete-stockStatus',
    GET_DETAIL: 'stockStatus/details-stockStatus'
}
export const ON_HAND_INVENTORY_ENDPOINTS = {
    GET_ALL: 'onHandInventory/search-OnHandInventory',
    GET_DETAIL: 'onHandInventory/details-OnHandInventory',
    GET_CO_ITEM: 'onHandInventory/item-inventory-by-company',
    DOWN_REPORT: 'onHandInventory/qty-match-report'
};
export const WORK_ENGINE_ENDPOINTS = {
    GET_ALL: 'WorkEngine/search-WorkEngine',
    ADD: 'WorkEngine/add-WorkEngine',
    UPDATE: 'WorkEngine/update-WorkEngine',
    DELETE: 'WorkEngine/delete-WorkEngine',
    GET_DETAIL: 'WorkEngine/details-WorkEngine'
};
export const BAY_TRANSFER_ENDPOINTS = {
    ADD: 'bayMaster/add-bayMaster',
    GET_ALL: 'bayMaster/search-bayMaster',
    UPDATE: 'bayMaster/update-bayMaster',
    DELETE: 'bayMaster/delete-bayMaster',
    GET_DETAIL: 'bayMaster/details-bayMaster'
};
export const HUB_INVENTORY_ENDPOINTS = {
    GET_ALL: 'hubCNInv/search-HubCNInv',
    GET_DETAIL: 'hubCNInv/details-HubCNInv',
    SCAN: 'hubCNInv/scan',
    DAMAGE: 'hubCNInv/damage',
    PILFERAGE: 'hubCNInv/pilferage',
    DEPS_HISTORY: 'deps/by-cn'
};
export const HUB_LOADING_ENDPOINTS = {
    LOADING: 'hubLoading/loading'
};
export const HUB_FREIGHT_CONSOLIDATE_ENDPOINTS = {
    BRANCH_GCS: 'hubFreightConsolidate/branch-gcs',
    SEARCH_FC: 'hubFreightConsolidate/search-fc',
    DETAILS_FC: 'hubFreightConsolidate/details-fc',
    DECONSOLIDATE: 'hubFreightConsolidate/deconsolidate',
    CONSOLIDATE: 'hubFreightConsolidate/consolidate'
};
export const PO_ENDPOINTS = {
    GET_ALL: 'po/search-po',
    ADD: 'po/add-po',
    UPDATE: 'po/update-po',
    DELETE: 'po/delete-po',
    GET_DETAIL: 'po/details-po'
};

export const VENDOR_TEAMS_ENDPOINTS = {
    GET_ALL: 'vendorTeam/search-vendorTeam',
    ADD: 'vendorTeam/add-vendorTeam',
    UPDATE: 'vendorTeam/update-vendorTeam',
    DELETE: 'vendorTeam/delete-vendorTeam',
    GET_DETAIL: 'vendorTeam/details-vendorTeam'
}

export const VENDOR_EQUIPMENT_ENDPOINTS = {
    GET_ALL: 'vendorEquipment/search-vendorEquipment',
    ADD: 'vendorEquipment/add-vendorEquipment',
    UPDATE: 'vendorEquipment/update-vendorEquipment',
    DELETE: 'vendorEquipment/delete-vendorEquipment',
    GET_DETAIL: 'vendorEquipment/details-vendorEquipment'
}

export const VENDOR_PORTAL_ENDPOINTS = {
    GET_ALL: 'vendorPortal/list-rfq',
    GET_SCORED_RANKING: 'vendorPortal/scoreRating',
    GET_LIST_SUPPLIERS: 'bid/list-bids',
    GET_DETAILS_SUPPLIERS: 'bid/details-bids',
    SHOW_INTEREST_VEHICLE_BIDDING: `bid/update-supplier-response`,
    GET_BID_SUMMARY: `bid/bid-summary`,
    SELECT_SUPPLIER: `bid/select-supplier`
};
export const ACTIVITY_MASTER_ENDPOINTS = {
    GET_ALL: 'task/search-task',
    ADD: 'task/add-task',
    UPDATE: 'task/update-task',
    DELETE: 'task/delete-task'
};
export const GSRN_ENDPOINTS = {
    GET_ALL: 'gsrn/search-gsrn',
    ADD: 'gsrn/add-gsrn',
    UPDATE: 'gsrn/update-gsrn',
    DELETE: 'gsrn/delete-gsrn',
    GET_DETAIL: 'gsrn/details-gsrn'
};
export const TYRE_ORDER_TRANSACTION_ENDPOINTS = {
    SEARCH_ORDER_TYRE: 'tyreOrderTransaction/search-orderTyre',
    GET_DETAIL: 'tyreOrderTransaction/details-orderTyre'
};
export const APPROVAL_ENDPOINTS = {
    GET_ALL: 'approval/search-approval',
    APPROVE: 'approval/approve/',
    REJECT: 'approval/reject/'
}
export const TRANSPORT_ROUTE_LEG_ENDPOINTS = {
    GET_ALL: 'transportRoute/search-transport',
    GET_DETAIL: 'transportRoute/details-transport',
    ADD: 'transportRoute/add-transport',
    UPDATE: 'transportRoute/update-transport',
    DELETE: 'transportRoute/delete-transport'
}
export const TRIP_ENDPOINTS = {
    GET_ALL: 'trip/search-trip',
    ADD: 'trip/add-trip',
    UPDATE: 'trip/edit-trip',
    DELETE: 'trip/delete-trip',
    ADD_EVENT: `trip/add-tripEvent`,
    GET_DETAIL: `trip/details-trip`,
    CANCEL_TRIP: `trip/cancel-trip`,
    START_TRIP: `trip/start-date`,
    END_TRIP: `trip/end-date`,
    FETCH_TRIP_JOBS: `trip/fetch-jobs`,
    TRANSHIPMENT: 'trip/transhipment',
    ADD_CNS_TO_TRIP: 'trip/add-cns'
}
export const TRIP_EXECUTION_ENDPOINTS = {
    ADD: 'trip/route-segment',
    UPDATE: 'trip/route-segment',
    POD_STATUS: 'gc/pod-status',
}
export const EMPTY_TRIP_ENDPOINTS = {
    ADD: `trip/allocateTrip`,
    UPDATE_EMPTY_TRIP: `trip/edit-trip`,
    UPDATE: `trip/edit-trip`,
}
export const CODETYPE_ENDPOINTS = {
    ADD: 'codeType/add-codeType',
    GET_ALL: 'codeType/search-codeType',
    UPDATE: 'codeType/update-codeType',
    DELETE: 'codeType/delete-codeType',
    GET_DETAIL: 'codeType/details-codeType'
}
export const Fleet_TRAFFIC_ENDPOINTS = {
    GET_ALL: 'fleetTraffic/search-fleetTraffic',
    ADD: 'fleetTraffic/add-fleetTraffic',
    UPDATE: 'fleetTraffic/update-fleetTraffic',
    DELETE: 'fleetTraffic/delete-fleetTraffic',
    GET_DETAIL: 'fleetTraffic/details-fleetTraffic'
}
export const HAPPAY_MASTER_ENDPOINTS = {
    SEARCH: `happyDownloadMaster/search-happyDownloadMaster`,
    DETAILS: `happyDownloadMaster/details-happyDownloadMaster`,
    ADD: `happyDownloadMaster/add-happyDownloadMaster`,
    UPDATE: `happyDownloadMaster/update-happyDownloadMaster`,
    DELETE: `happyDownloadMaster/delete-happyDownloadMaster`
};
export const ACCESS_MANAGEMENT_TABLE_ENDPOINTS = {
    ADD: 'accessManagementTable/add-accessManagementTable',
    UPDATE: 'accessManagementTable/update-accessManagementTable',
    DELETE: 'accessManagementTable/delete-accessManagementTable'
}
export const ACCESS_MANAGEMENT_ENDPOINTS = {
    ADD: `accessManagement/add-accessManagement`,
    UPDATE: `accessManagement/update-accessManagement`,
    DELETE: `accessManagement/delete-accessManagement`
}
export const HSN_CODE_ENDPOINTS = {
    ADD: `hsnCode/add-hsnCode`,
    GET_ALL: `hsnCode/search-hsnCode`,
    UPDATE: `hsnCode/update-hsnCode`,
    DELETE: `hsnCode/delete-hsnCode`,
    GET_DETAIL: `hsnCode/details-hsnCode`
};
export const EMPLOYEE_ENDPOINTS = {
    ADD: `employee/add-employee`,
    GET_ALL: `employee/search-employee`,
    UPDATE: `employee/update-employee`,
    DELETE: `employee/delete-employee`,
    GET_DETAIL: `employee/details-employee`,
    ACTIVE_INACTIVE_EMPLOYEE: `employee/active-inactive-employee`
};
export const CHANGE_LOG_CONFIG_ENDPOINTS = {
    ADD: `changeLogConfig/save-changeLogConfig`,
    GET_ALL: `changeLogConfig/search-changeLogConfig`,
    GET_DETAIL: `changeLogConfig/details-changeLogConfig`
};
export const GET_TABLE_SETTINGS = {
    GET_ALL: `tableSetting/search-tableSetting`,
    GET_DETAIL: `tableSetting/get-effective-setting`
}

export const ORM_ENDPOINTS = {
    GET_ALL: 'orm/search-orm',
    ADD: 'orm/add-orm',
    UPDATE: 'orm/update-orm',
    DELETE: 'orm/delete-orm',
    GET_DETAIL: 'orm/details-orm',
    ORM_COMPLETE: 'onRoadMaintenance/complete-onRoadMaintenance', // PUT /{ORM.ID},
    UPDATE_REMARK: 'onRoadMaintenance/update-remark', // onRoadMaintenance/update-remark/{id}
    REMARK_HISTORY: 'onRoadMaintenance/remark-history',// onRoadMaintenance/remark-history/{id}
};
export const DAILY_FUEL_RATE_ENDPOINTS = {
    GET_ALL: 'dailyFuelRate/search-dailyFuelRate',
    ADD: 'dailyFuelRate/add-dailyFuelRate',
    UPDATE: 'dailyFuelRate/update-dailyFuelRate',
    DELETE: 'dailyFuelRate/delete-dailyFuelRate',
    GET_DETAIL: 'dailyFuelRate/details-dailyFuelRate'
};
export const TRIP_ADVANCE_BUDGET_MATRIX_ENDPOINTS = {
    GET_ALL: 'tripAdvanceBudgetMatrix/search-tripAdvanceBudgetMatrix',
    ADD: 'tripAdvanceBudgetMatrix/add-tripAdvanceBudgetMatrix',
    UPDATE: 'tripAdvanceBudgetMatrix/update-tripAdvanceBudgetMatrix',
    DELETE: 'tripAdvanceBudgetMatrix/delete-tripAdvanceBudgetMatrix',
    GET_DETAIL: 'tripAdvanceBudgetMatrix/details-tripAdvanceBudgetMatrix'
};
export const EVENT_ENDPOINTS = {
    ADD: `event/add-event`,
    GET_ALL: `event/search-event`,
    UPDATE: `event/update-event`,
    DELETE: `event/delete-event`,
    GET_DETAIL: `event/details-event`
};
export const SCHEDULE_ENDPOINTS = {
    ADD: `schedule/add-schedule`,
    GET_ALL: `schedule/search-schedule`,
    UPDATE: `schedule/update-schedule`,
    DELETE: `schedule/delete-schedule`,
    GET_DETAIL: `schedule/details-schedule`
}
export const CFR_EVENT_ENDPOINTS = {
    GET_ALL: `cfrEvent/search-cfrEvent`,
    GET_DETAIL: `cfrEvent/details-cfrEvent`
}
export const TRIPSHEET_ENDPOINTS = {
    ADD: `tripSheet/add-tripSheet`,
    GET_ALL: `tripSheet/search-tripSheet`,
    UPDATE: `tripSheet/update-tripSheet`,
    DELETE: `tripSheet/delete-tripSheet`,
    GET_DETAIL: `tripSheet/details-tripSheet`,
    ALLOCATE_TRIP: `trip/allocate-resource`,
    BIDDING_VEHICLE: `tripSheet/biddingVehicle`,
    RELEASE_TRIP: `trip/release-trip`,
    OPERATIONAL_CLOSE: `tripSheet/operational-close`,
    FINANCIAL_CLOSE: `tripSheet/financial-close`
}
export const VEHICLE_WITHOUT_CHALLAN = {
    GET_VEHICLE: 'vehicleWithoutChallan/search-history',
    LATEST_VEHICLE: 'vehicleWithoutChallan/search-lastStatus'
}
export const SUB_EVENT_ENDPOINTS = {
    ADD: `subEvent/add-subEvent`,
    GET_ALL: `subEvent/search-subEvent`,
    UPDATE: `subEvent/update-subEvent`,
    DELETE: `subEvent/delete-subEvent`,
    GET_DETAIL: `subEvent/details-subEvent`
}
export const ODA_ENDPOINTS = {
    ADD: `oda/add-oda`,
    GET_ALL: `oda/search-oda`,
    UPDATE: `oda/update-oda`,
    DELETE: `oda/delete-oda`,
    GET_DETAIL: `oda/details-oda`
}
export const TYRE_MASTER_ENDPOINTS = {
    GET_ALL: 'tyreMaster/search-tyreMaster',
    GET_DETAIL: 'tyreMaster/details-tyreMaster',
    ISSUED: 'tyreMaster/issue-to-vehicle',
    RECEIPT: 'tyreMaster/receipt-from-vehicle',
    UPDATE: 'tyreMaster/edit-tyreMaster',
    STATUS: 'tyreMaster/update-stock-status'
}
export const TYRE_FLEET_ORDER_BILL_ENDPOINTS = {
    ADD: 'tyreOrderTransaction/create-tyre-order',
    GET_ALL: 'tyreOrderTransaction/search-orderTyre',
    UPDATE: 'tyreOrderTransaction/update-tyre-order',
    GET_DETAIL: 'tyreOrderTransaction/details-orderTyre',
    CLOSE_TYRE_ORDER: "tyreOrderTransaction/close-tyre-order",
    DELETE: 'tyreOrderTransaction/delete-orderTyre',
}
export const API_LOG_ENDPOINTS = {
    GET_ALL: 'apiLog/search-apiLog',
    GET_DETAIL: 'apiLog/details-apiLog'
}
export const APPLICATION_ENDPOINTS = {
    ADD: `applicationMaster/add-applicationMaster`,
    GET_ALL: `applicationMaster/search-applicationMaster`,
    UPDATE: `applicationMaster/update-applicationMaster`,
    DELETE: `applicationMaster/delete-applicationMaster`,
    GET_DETAIL: `applicationMaster/details-applicationMaster`
}
export const SUB_PROCESS_ENDPOINTS = {
    ADD: `subProcess/add-subProcess`,
    GET_ALL: `subProcess/search-subProcess`,
    UPDATE: `subProcess/update-subProcess`,
    DELETE: `subProcess/delete-subProcess`,
    GET_DETAIL: `subProcess/details-subProcess`
}
export const ON_HAND_INVENTORY_DAY_WISE_ENDPOINTS = {
    GET_ALL: 'onHandInventoryDayWise/search-onHandInventoryDayWise'
}
export const SUPPORT_TICKET_ENDPOINTS = {
    ADD: `ticket/add-ticket`,
    GET_ALL: `ticket/search-ticket`,
    DASHBOARD: `ticket/dashboard-ticket`,
    UPDATE: `ticket/update-ticket`,
    DELETE: `ticket/delete-ticket`,
    GET_DETAIL: `ticket/details-ticket`
}
export const PROCESS_MASTER_ENDPOINTS = {
    ADD: `process/add-process`,
    GET_ALL: `process/search-process`,
    UPDATE: `process/update-process`,
    DELETE: `process/delete-process`,
    GET_DETAIL: `process/details-process`
}
export const SUB_PROCESS_FORM_ENDPOINTS = {
    ADD: `sub-Process/add-sub-Process`,
    GET_ALL: `sub-Process/search-sub-Process`,
    UPDATE: `sub-Process/update-sub-Process`,
    DELETE: `sub-Process/delete-sub-Process`,
    GET_DETAIL: `sub-Process/details-sub-Process`
}
export const BULK_UPLOAD_ENDPOINTS = {
    UPLOAD: `bulkUpload/upload-excel`,
    SAMPLE_FILE: `bulkUpload/sample-download`,
    UPLOAD_EXCEL: `bulkUpload/upload-excel`,
    DOWNLOAD_TEMP: `bulkUpload/download/temp`,
    UPLOAD_DATA: `bulkUpload/process-batch`,
    GET_ALL: `bulkUpload/search-bulkUpload`,
    UPDATE_TEMP_DATA: `bulkUpload/temp/update-and-process-rows`,
    DELETE_TEMP_DATA: `bulkUpload/temp/rows`,
    DOWNLOAD_UPLOAD_FILE: `bulkUpload/download/file`
}
export const STATUS_MANAGEMENT_ENDPOINTS = {
    ADD: `statusHandler/add-status-handler`,
    GET_ALL: `statusHandler/search-status-handler`,
    UPDATE: `statusHandler/update-status-handler`,
    DELETE: `statusHandler/delete-status-handler`,
    GET_DETAIL: `statusHandler/details-status-handler`
}
export const CARRIER_ENDPOINTS = {
    ADD: `carrier/add-carrier`,
    GET_ALL: `carrier/search-carrier`,
    UPDATE: `carrier/update-carrier`,
    DELETE: `carrier/delete-carrier`,
    GET_DETAIL: `carrier/details-carrier`
}
export const CHATBOT_ADMIN_ENDPOINTS = {
    FAQS: `chatbot/admin/faqs`,
    AI_CHAT: `chatBot/ai-chat`,
    AI_CHAT_STREAM: `chatBot/ai-chat-stream`,
    SEARCH_CHAT_SESSION: `chatBot/search-chat-session`,
    DETAILS_CHAT_SESSION: `chatBot/details-chat-session`
}
export const DOCTYPE_STATUS_ENDPOINTS = {
    ADD: `docTypeStatusLink/add-docTypeStatusLink`,
    GET_ALL: `docTypeStatusLink/search-docTypeStatusLink`,
    UPDATE: `docTypeStatusLink/update-docTypeStatusLink`,
    DELETE: `docTypeStatusLink/delete-docTypeStatusLink`,
    GET_DETAIL: `docTypeStatusLink/details-docTypeStatusLink`
}
export const CHARGE_HIERARCHY_ENDPOINTS = {
    ADD: `chargeHierarchy/save-hierarchy`,
    GET_ALL: `chargeHierarchy/get-hierarchy`
}
export const API_MODULE_ENDPOINTS = {
    ADD: `apiModule/add-apiModule`,
    GET_ALL: `apiModule/search-apiModule`,
    DASHBOARD: `apiModule/dashboard-apiModule`,
    UPDATE: `apiModule/update-apiModule`,
    DELETE: `apiModule/delete-apiModule`,
    GET_DETAIL: `apiModule/details-apiModule`
}
export const CLIENT_API_ASSIGNMENT_ENDPOINTS = {
    ADD: `clientApiAssignment/add-clientApiAssignment`,
    GET_ALL: `clientApiAssignment/search-clientApiAssignment`,
    UPDATE: `clientApiAssignment/update-clientApiAssignment`,
    DELETE: `clientApiAssignment/delete-clientApiAssignment`,
    GET_DETAIL: `clientApiAssignment/details-clientApiAssignment`
}
export const CLIENT_API_CONFIG_ENDPOINTS = {
    ADD: `clientApiConfig/add-clientApiConfig`,
    UPDATE: `clientApiConfig/update-clientApiConfig`
}
export const CLIENT_API_SCHEDULE_ENDPOINTS = {
    ADD: `clientApiSchedule/add-clientApiSchedule`,
    UPDATE: `clientApiSchedule/update-clientApiSchedule`
}
export const PROBLEM_TYPE_ENDPOINTS = {
    ADD: `problemType/add-problemType`,
    GET_ALL: `problemType/search-problemType`,
    UPDATE: `problemType/update-problemType`,
    DELETE: `problemType/delete-problemType`,
    GET_DETAIL: `problemType/details-problemType`
}
export const VEHICLE_EVENT_ENDPOINTS = {
    ADD: `vehicleEvent/add-vehicleEvent`,
    GET_ALL: `vehicleEvent/search-vehicleEvent`,
    UPDATE: `vehicleEvent/update-vehicleEvent`,
    DELETE: `vehicleEvent/delete-vehicleEvent`,
    GET_DETAIL: `vehicleEvent/details-vehicleEvent`
}
export const DOCUMENT_TYPE_ENDPOINTS = {
    ADD: `documentType/add-documentType`,
    GET_ALL: `documentType/search-documentType`,
    UPDATE: `documentType/update-documentType`,
    DELETE: `documentType/delete-documentType`,
    GET_DETAIL: `documentType/details-documentType`
}
export const TRANSACTION_ENDPOINTS = {
    ADD: `transactionConfiguration/add-transactionConfiguration`,
    GET_ALL: `transactionConfiguration/search-transactionConfiguration`,
    UPDATE: `transactionConfiguration/update-transactionConfiguration`,
    DELETE: `transactionConfiguration/delete-transactionConfiguration`,
    GET_DETAIL: `transactionConfiguration/details-transactionConfiguration`
}
export const UOM_ENDPOINTS = {
    ADD: `uom/add-uom`,
    GET_ALL: `uom/search-uom`,
    UPDATE: `uom/update-uom`,
    DELETE: `uom/delete-uom`,
    GET_DETAIL: `uom/details-uom`,
    UPSERT_ALIAS: `uom/upsert-alias`
}
export const VEHICLE_MAPPING_ENDPOINTS = {
    ADD: `customerVendorVehMap/add-customerVendorVehMap`,
    GET_ALL: `customerVendorVehMap/search-customerVendorVehMap`,
    UPDATE: `customerVendorVehMap/update-customerVendorVehMap`,
    DELETE: `customerVendorVehMap/delete-customerVendorVehMap`,
    GET_DETAIL: `customerVendorVehMap/details-customerVendorVehMap`
}
export const FACE_LOG_ENDPOINTS = {
    GET_ALL: `faceLog/search-faceLog`,
    GET_DETAIL: `faceLog/details-faceLog`
}
export const GPS_ENDPOINTS = {
    GPS_DATA: `gpsData/search-gpsData`,
    GPS_POV: `gpsData/search-point-of-interest`
}
export const VENDOR_DASHBOARD_ENDPOINTS = {
    GET_DASHBOARD_DATA: `bid/status-count`
}
export const API_LOG_EXECUTION_ENDPOINTS = {
    LOG_DATA: `apiExecutionLog/search-apiExecutionLog`,
}
export const VEHICLE_LAST_STATUS = {
    GET_ALL: 'gpsVehicleStatus/search-vehicleLastStatus',
    GET_DETAIL: 'gpsVehicleStatus/details-vehicleLastStatus'
}
export const VISIBILITY_ENDPOINTS = {
    CN_TRACKING: `cnTracking/search-cnTracking`,
    CN_TRACKING_DETAIL: `cnTracking/details-cnTracking`,
    ORDER_TRACKING: `orderTracking/search-orderTracking`,
    ORDER_TRACKING_DETAIL: `orderTracking/details-orderTracking`,
    TRIP_TRACKING: `tripTracking/search-tripTracking`,
    TRIP_TRACKING_DETAIL: `tripTracking/details-tripTracking`,
    PACKAGE_TRACKING: `packageTracking/search-packageTracking`,
    PACKAGE_TRACKING_DETAIL: `packageTracking/details-packageTracking`
}
export const ACCOUNT_VOUCHER_ENDPOINTS = {
    GET: `accountVoucher/search-account-voucher`,
    GET_DETAIL: `accountVoucher/details-account-voucher`
}
export const FIXED_ASSET_ENDPOINTS = {
    GET: `fixedAssetRegister/search-fixed-asset-register`,
    GET_DETAIL: `fixedAssetRegister/details-fixed-asset-register`,
    ASSIGN_FAR: `fixedAssetRegister/assign-fixed-asset`
}
export const HUB_RECEIPT_ENDPOINTS = {
    ADD: `hubReceipt/receipt`,
    GET_DETAIL: `hubReceipt/details-receipt`,
    GET: `hubReceipt/search-receipt`,
    GET_TRIP_GCS: `hubReceipt/trip-gcs`,
    SCAN: `hubCNInv/scan`,
    DAMAGE: `hubCNInv/Damage`
}
export const DRIVER_COUNSELLING_ENDPOINTS = {
    ADD: `driverCounselling/add-driverCounselling`,
    GET_ALL: `driverCounselling/search-driverCounselling`,
    UPDATE: `driverCounselling/update-driverCounselling`,
    DELETE: `driverCounselling/delete-driverCounselling`,
    GET_DETAIL: `driverCounselling/details-driverCounselling`
}
export const AUTO_MAIL_CONFIG_ENDPOINTS = {
    ADD: `autoMailConfig/add-autoMailConfig`,
    GET_ALL: `autoMailConfig/search-autoMailConfig`,
    UPDATE: `autoMailConfig/update-autoMailConfig`,
    DELETE: `autoMailConfig/delete-autoMailConfig`,
    GET_DETAIL: `autoMailConfig/details-autoMailConfig`,
    STATUS: `autoMailConfig/status-autoMailConfig`
}
export const MY_TICKETS_ENDPOINTS = {
    GET_ALL: `ticket/search-ticket-history-assigned`,
    CHAT: `ticket/ticket-chat`
}
export const MASTER_ADMIN_SKILL = {
    GET_ALL: `skillMaster/search-skillMaster`,
    GET_DETAIL: `skillMaster/details-skillMaster`,
    ADD: `skillMaster/add-skillMaster`,
    UPDATE: `skillMaster/update-skillMaster`,
    DELETE: `skillMaster/delete-skillMaster`
};
export const MASTER_MECHANIC = {
    GET_ALL: `mechanicMaster/search-mechanicMaster`,
    GET_DETAIL: `mechanicMaster/details-mechanicMaster`,
    ADD: `mechanicMaster/add-mechanicMaster`,
    UPDATE: `mechanicMaster/update-mechanicMaster`,
    DELETE: `mechanicMaster/delete-mechanicMaster`
};
export const MASTER_MAINTENANCE = {
    GET_ALL: `workItemSkillMapping/search-workItemSkillMapping`,
    GET_DETAIL: `workItemSkillMapping/details-workItemSkillMapping`,
    ADD: `workItemSkillMapping/add-workItemSkillMapping`,
    UPDATE: `workItemSkillMapping/update-workItemSkillMapping`,
    DELETE: `workItemSkillMapping/delete-workItemSkillMapping`
};
export const WORK_ITEM_DETAIL_SKILL_MAPPING = {
    ADD: `workItemDetailskillMapping/add-workitem`,
    UPDATE: `workItemDetailskillMapping/update-workitem`,
    DELETE: `workItemDetailskillMapping/delete-workitem`
};
export const MASTER_PREVENTIVE = {
    GET_ALL: `pmScheduleHeader/search-pmScheduleHeader`,
    GET_DETAIL: `pmScheduleHeader/details-pmScheduleHeader`,
    ADD: `pmScheduleHeader/add-pmScheduleHeader`,
    UPDATE: `pmScheduleHeader/update-pmScheduleHeader`,
    DELETE: `pmScheduleHeader/delete-pmScheduleHeader`,
    COPY: `pmScheduleHeader/copy-pmScheduleHeader`
}
export const ORM_FLEET_MAINTENANCE = {
    GET_ALL: `onRoadMaintenance/search-onRoadMaintenance`,
    GET_DETAIL: `onRoadMaintenance/details-onRoadMaintenance`,
    ADD: `onRoadMaintenance/add-onRoadMaintenance`,
    UPDATE: `onRoadMaintenance/update-onRoadMaintenance`,
    DELETE: `onRoadMaintenance/delete-onRoadMaintenance`,
    VERIFY: 'onRoadMaintenance/verify-onRoadMaintenance',

}
export const JOB_SHEET_MANAGMENT_ENDPOINTS = {
    GET_ALL: `jobSheet/search-jobSheet`,
    GET_DETAIL: `jobSheet/details-jobSheet`,
    ADD: `jobSheet/add-jobSheet`,
    UPDATE: `jobSheet/update-jobSheet`,
    DELETE: `jobSheet/delete-jobSheet`,
    CLOSE_JOB_SHEET: `jobSheet/close-jobSheet`,
    CANCEL_JOB_SHEET: `jobSheet/cancel-jobSheet`,
    PREVENTIVE_WORK_ITEMS: 'jobSheet/preventive-work-items' //METHOD:POST PAYLOAD : {"vehicleId": "1cbbd97b-9b92-44bb-8de7-7cc536a68e35","currentKm": 3500,"currentDate": "2026-08-31"} currentDate = VehicleInDate  
}
export const JOB_SHEET_DETAIL_ENDPOINTS = {
    GET_ALL: `jobSheet/search-work-items`
}

export const EXTERNAL_JOB_SHEET_ENDPOINTS = {
    GET_ALL: 'externalJobSheet/search-externalJobSheet',
    GET_DETAIL: 'externalJobSheet/details-externalJobSheet',
    ADD: 'externalJobSheet/add-externalJobSheet',
    UPDATE: 'externalJobSheet/update-externalJobSheet',
    DELETE: 'externalJobSheet/delete-externalJobSheet',
    UPLOAD_PDF: 'ai/extract-invoice',
}

export const ITEM_WORK_GROUP = {
    GET_ALL: `itemWorkGroup/search-itemWorkGroup`,
    GET_DETAIL: `itemWorkGroup/details-itemWorkGroup`,
    ADD: `itemWorkGroup/add-itemWorkGroup`,
    UPDATE: `itemWorkGroup/update-itemWorkGroup`,
    DELETE: `itemWorkGroup/delete-itemWorkGroup`
}
export const ITEM_WORK_SUB_GROUP = {
    GET_ALL: `itemWorkSubGroup/search-itemWorkSubGroup`,
    GET_DETAIL: `itemWorkSubGroup/details-itemWorkSubGroup`,
    ADD: `itemWorkSubGroup/add-itemWorkSubGroup`,
    UPDATE: `itemWorkSubGroup/update-itemWorkSubGroup`,
    DELETE: `itemWorkSubGroup/delete-itemWorkSubGroup`
}
export const ITEM_SEARCH_ENDPOINTS = {
    GET_ALL: `item/search-item`,
    GET_DETAIL: `item/details-item`
}
export const TRIP_ADVANCE_REQUEST_ENDPOINTS = {
    ADD: `tripAdvanceRequest/add-tripAdvanceRequest`,
    GET_ALL: `tripAdvanceRequest/search-tripAdvanceRequest`,
    UPDATE: `tripAdvanceRequest/update-tripAdvanceRequest`,
    DELETE: `tripAdvanceRequest/delete-tripAdvanceRequest`,
    GET_DETAIL: `tripAdvanceRequest/details-tripAdvanceRequest`,
    UPDATE_STATUS: `tripAdvanceRequest/update-status`,
    PROCESS_DISBURSEMENT: `tripAdvanceRequest/process-disbursement`,
    UNSETTLED_ADVANCE: `tripAdvanceRequest/unsettled-advance`,
    CANCEL: `tripAdvanceRequest/cancel-tripAdvanceRequest`
};
export const BUDGET_ASSIGNMENT_ENDPOINTS = {
    GET_BY_VEHICLE: `budgetAssignment/get-by-vehicle`,
    SEARCH: `tripBudgetAssignment/search-tripBudgetAssignment`
};
export const TRIP_ADVANCE_DISBURSE_ENDPOINTS = {
    ADD: `tripAdvanceRequest/add-disburse`,
    GET_ALL: `tripAdvanceRequest/search-disburse`,
    HAPPAY_DOWNLOAD: `tripAdvanceRequest/happay-download`,
    HSD_DOWNLOAD: `tripAdvanceRequest/hsd-download`,
    HAPPAY_UPLOAD: `tripAdvanceRequest/happay-upload`,
    HSD_UPLOAD: `tripAdvanceRequest/hsd-upload`
};
export const TRIP_EXPENSES_ENDPOINTS = {
    ADD: 'tripExpenseRequest/add-tripExpenseRequest',
    GET_ALL: 'tripExpenseRequest/search-tripExpenseRequest',
    UPDATE: 'tripExpenseRequest/edit-tripExpenseRequest',
    DELETE: 'tripExpenseRequest/delete-tripExpenseRequest',
    GET_DETAIL: 'tripExpenseRequest/details-tripExpenseRequest'
};
export const FLEET_OPERATIONS_ENDPOINTS = {
    GET_ALL: 'fleetTraffic/search-fleetTraffic',
    ADD: 'fleetTraffic/add-fleetTraffic',
    UPDATE: 'fleetTraffic/update-fleetTraffic',
    REFRESH_BUDGET: 'tripBudgetAssignment/refresh-budget',
    DELETE: 'fleetTraffic/delete-fleetTraffic',
    GET_DETAIL: 'fleetTraffic/details-fleetTraffic'
}
export const VEHICLE_DAILY_KILOMETER_ENDPOINTS = {
    GET_ALL: `vehicleDailyKilometer/search-vehicleDailyKilometer`,
    ADD: `vehicleDailyKilometer/add-vehicleDailyKilometer`,
    UPDATE: `vehicleDailyKilometer/update-vehicleDailyKilometer`,
    DELETE: `vehicleDailyKilometer/delete-vehicleDailyKilometer`,
    GET_DETAIL: `vehicleDailyKilometer/details-vehicleDailyKilometer`
}
export const TRIP_BUDGET_ASSIGNMENT_ENDPOINTS = {
    GET_ALL: `tripBudgetAssignment/search-tripBudgetAssignment`,
    GET_DETAIL: `tripBudgetAssignment/details-tripBudgetAssignment`,
}
export const VEHICLE_STATUS_LOG_ENDPOINTS = {
    GET_ALL: `vehicleStatusLog/search-vehicleStatusLog`
}
// MaterialAgainstJobsheet
export const MATERIAL_AGAINST_JOBSHEET_ENDPOINTS = {
    GET_ALL: `materialAgainstJobsheet/search-material-against-jobSheet`,
    GET_DETAIL: `materialAgainstJobsheet/details--material-against-jobSheet`,
    ISSUE_MATERIAL: `materialAgainstJobsheet/issue-material`,
    RETURN_MATERIAL: `materialAgainstJobsheet/return-material`,
    CONSUME_MATERIAL: `jobSheet/consume-material`

}
// MaterialAgainstJobsheet
export const JOBSHEET_MECHANIC_WORK = {
    GET_ALL: `jobSheetMechanics/search-jobsheets`,
    START: `jobSheetMechanics/start`,
    END: `jobSheetMechanics/end`,
    HOLD: `jobSheetMechanics/hold`,
    RESUME: `jobSheetMechanics/resume`,
    WORK_ITEM_MATERIALS: `jobSheetMechanics/work-item-materials`,
}

export const JOB_SHEET_WORK_ITEMS_ENDPOINTS = {
    LIST: `jobSheetWorkItems/SearchList`,
    JOB_SHEETS: `jobSheetWorkItems/detailList`,
    // JOB_SHEETS_REASSIGN_MECHANIC: `jobSheetWorkItems/search-assignedMechanics`,

    ASSIGN_MECHANIC: `jobSheetWorkItems/assign-mechanic`,
    REASSIGN_MECHANIC: `jobSheetWorkItems/reassign-mechanic`,
    ADD_MECHANIC: 'jobSheetWorkItems/add-mechanic'
}

export const REPAIR_ORDER_MANAGMENT_ENDPOINTS = {
    GET_ALL: `repairOrder/search-repair-order`,
    GET_DETAIL: `repairOrder/details-repair-order`,
    ADD: `repairOrder/add-repair-order`,
    UPDATE: `repairOrder/update-repair-order`,
    DELETE: `repairOrder/delete-repair-order`,
    DISPATCH: `repairOrder/dispatch-repair-order`,
}

export const GATE_PASS_ENDPOINTS = {
    GET_ALL: `gatePass/search-gatepass`,
    GET_DETAIL: `gatePass/details-gatepass`,
    ADD: 'gatePass/add-gatePass',
    UPDATE: 'gatePass/update-gatePass'
}

export const AI_DOCUMENT_TYPE = {
    GET_ALL: 'aiDocumentType/search-documentType',
    ADD: 'aiDocumentType/add-documentType',
    UPDATE: 'aiDocumentType/update-documentType',
    GET_DETAIL: 'aiDocumentType/details-documentType',
    DELETE: 'aiDocumentType/delete-documentType',
}
export const AI_SUB_DOCUMENT_TYPE = {
    GET_ALL: 'aiDocumentSubType/search-documentSubType',
    ADD: 'aiDocumentSubType/add-documentSubType',
    UPDATE: 'aiDocumentSubType/update-documentSubType',
    GET_DETAIL: 'aiDocumentSubType/details-documentSubType',
    DELETE: 'aiDocumentSubType/delete-documentSubType',
}

export const TYRE_JOBSHEET_ENDPOINTS = {
    GET_ALL: 'tyreJobSheet/search-tyreJobSheet',
    GET_DETAIL: 'tyreJobSheet/details-tyreJobSheet',
    ADD: 'tyreJobSheet/add-tyreJobSheet',
    UPDATE: 'tyreJobSheet/update-tyreJobSheet',
    UPDATE_READING: 'tyreJobSheet/update-tyre-reading',
    DELETE: 'tyreJobSheet/delete-tyreJobSheet'
};

export const TYRE_JOBSHEET = TYRE_JOBSHEET_ENDPOINTS;

export const DEPS_ENDPOINTS = {
    GET_ALL: 'deps/search-deps',
    GET_DETAIL: 'deps/details-deps',
    BY_CN: 'deps/by-cn',
    ADD: 'deps/add-deps',
    UPDATE: 'deps/update-deps',
    DELETE: 'deps/delete-deps',
    SAVE_INVESTIGATION: 'deps/save-investigation'
}

export const MATERIAL_REQUEST_ENDPOINTS = {
    ADD: 'materialRequest/add-mr',
    GET_ALL: 'materialRequest/search-mr',
    UPDATE: 'materialRequest/update-mr',
    GET_DETAIL: 'materialRequest/details-mr',
    DELETE: 'materialRequest/delete-mr',
    ISSUE_MATERIAL: 'materialRequest/issue-mr-material',
    CONSUME_MATERIAL: 'materialRequest/consume-mr-material',
    RETURN_MATERIAL: 'materialRequest/return-mr-material',

}

export const SUPPLIER_RETURN_ENDPOINTS = {
    GET_ALL: 'gsrnReturn/search-gsrn-return',
    ADD: 'gsrnReturn/add-gsrn-return',
    UPDATE: 'gsrnReturn/update-gsrn-return',
    DELETE: 'gsrnReturn/delete-gsrn-return',
    GET_DETAIL: 'gsrnReturn/details-gsrn-return'
};

export const VEHICLE_TOOLS = {
    GET_ALL_ACTIVE_TOOLS: 'vehicleTool/active-tools-by-vehicle',
    VERIFY_TOOLS: 'vehicleTool/verify-tools',
    VERIFICATION_HISTORY: 'vehicleTool/verification-history',
    TOOLS_BY_VEHICLE_NUMBER: 'vehicleTool/tools-by-vehicle-number'
};

export const PROCUREMENT_FLOW_ENDPOINTS = {
    FLOW_COUNT: 'pr/procurement-flow-count'
};

export const TRIP_ADVANCE_ENDPOINTS = {
    ADVANCE_TYPE_SUMMARY: 'tripAdvanceRequest/advance-type-summary'
};

export const STANDARD_API = {
    GET_ALL: 'standardApi/search-standardApiTemp',
    GET_DETAIL: 'standardApi/details-standardApiTemp',
    UPDATE: 'standardApi/resubmit-standardApiTemp'
}
export const MAIN_PARAMETER_ENDPOINTS = {
    ADD: 'mainParameter/add-mainParameter',
    GET_ALL: 'mainParameter/search-mainParameter',
    UPDATE: 'mainParameter/update-mainParameter',
    DELETE: 'mainParameter/delete-mainParameter',
    GET_DETAIL: 'mainParameter/details-mainParameter'
};
export const ASSESMENT_REQUEST_ENDPOINTS = {
    ADD: 'assessment/add-assessment',
    UPDATE: 'assessment/update-assessment',
    GET_DETAIL: 'assessment/details-assessment',
    DELETE: 'assessment/delete-assessment',
    GET_ALL: 'assessment/search-assessment',
    ASSIGN_AUDITOR: 'assessment/assign-auditor',
    AUDIT_PARAMETERS: 'assessment/audit-parameters',
    LSP_REPORT: 'assessment/reports/lsp-assessment',
    LSP_GAP_REPORT: 'assessment/reports/lsp-gap',
    LSP_CERTIFICATE_REPORT: 'assessment/reports/lsp-certificate',
    SHIPPER_REPORT: 'assessment/reports/shipper',
    DASHBOARD: 'assessment/dashboard',
    ASSIGNED_CLIENTS: 'assessment/assigned-clients'
};
export const PRODUCT_ENDPOINTS = {
    ADD: 'product/add-product',
    GET_ALL: 'product/search-product',
    UPDATE: 'product/update-product',
    DELETE: 'product/delete-product',
    GET_DETAIL: 'product/details-product'
}
export const SHIPPER_ENDPOINTS = {
    ADD: `shipper/add-shipper`,
    GET_ALL: `shipper/search-shipper`,
    UPDATE: `shipper/update-shipper`,
    DELETE: `shipper/delete-shipper`,
    GET_DETAIL: `shipper/details-shipper`
};