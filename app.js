// ============================================================================
// MIRS — MonoInsurance Refill System (Core Application Logic)
// Default Language: English (Bilingual EN/AR) | 28-Day Month (Max 3 Months = 84d)
// ============================================================================

let patients = [];
let queueHistory = [];
let qrSessions = [];
let attachmentsByPatient = {};
let activeAttachPatientId = null;
let pendingFormPatientId = null;
let attachPreviewScale = 1;
let currentFilter = 'today'; // Always opens on Due Today
let selectedRefillDays = 28; // 28 days = 1 month (max 84 days = 3 months)
let formDrugsList = [];
let drugPickerTarget = { type: 'form', patientId: null };
let drugsFuse = null;
let supabaseClient = null;
let currentUser = null; // { id, pharmacy_code, pharmacy_name }
let authMode = 'login';
let pendingImportRows = [];
let currentLang = localStorage.getItem('mirs_lang') || 'en';

// ==================== 1. Bilingual Dictionary (EN Default / AR) ====================
const I18N = {
  en: {
    authLoginTab: 'Sign In',
    authRegisterTab: 'Register Pharmacy',
    authPharmacyCode: 'Pharmacy Code *',
    authPharmacyName: 'Pharmacy Name *',
    authPassword: 'Password *',
    authSubmitLogin: 'Enter System',
    authSubmitRegister: 'Create & Enter Pharmacy',
    logout: 'Logout',
    navTracker: 'Due Today & Refills',
    navAdd: 'Add / Edit Approval',
    navQueue: 'Dispensing Queue',
    navQrData: 'QR Data Hub',
    navHistory: 'History (1 Yr)',
    navData: 'Refill Files',
    navWrite: 'Write Print',
    navScanner: 'Grouped QR Scanner',
    statTotal: 'Total Insurance Cases',
    statToday: 'Due Today',
    statUpcoming: 'Upcoming (7 Days)',
    statOverdue: 'Overdue Refill',
    statPolicyAlert: 'Policy Expired / Soon',
    statMilk: 'Milk',
    searchLabel: 'Quick Search (ID / Approval # / Policy # / Name / Phone / Note)',
    fromDate: 'Refill From',
    toDate: 'Refill To',
    filterAll: 'All',
    filterToday: '🔔 Due Today',
    filterUpcoming: '📅 Upcoming (7d)',
    filterOverdue: '⚠️ Overdue',
    filterPolExpSoon: '⏳ Policy Expiring',
    filterPolExpired: '🚫 Policy Expired',
    filterImported: '📥 Imported',
    filterMilk: '🥛 Milk',
    filterBlocked: '⛔ Blocked',
    btnDueToQueue: 'Send Due Today to Queue',
    btnClearFilters: 'Reset Filters',
    btnDeleteAllAcute: 'Delete All-Acute',
    formNewTitle: 'New Insurance Approval & Refill',
    btnResetForm: 'Clear Form',
    policySectionTitle: 'Policy & Coverage Verification',
    btnVerifyPolicy: 'Check Policy API',
    lblNationalId: 'National / Iqama ID *',
    lblPolicyNumber: 'Policy Number (Optional)',
    lblCompany: 'Insurance Company',
    lblPolicyStart: 'Policy Start Date',
    lblPolicyEnd: 'Policy End Date',
    lblPatientName: 'Patient Name',
    lblPhone: 'Mobile Number',
    lblApproval: 'Main Approval # (Optional)',
    lblInvoice: 'Invoice # (Optional)',
    lblExtraApprovals: 'Additional Approvals / Notes (Optional)',
    btnAddApproval: 'Add Approval',
    lblDispensingDate: 'Dispensing Date',
    lblNextRefill: 'Next Refill Date (Auto)',
    btnToday: 'Today',
    lblRefillDuration: 'Refill Duration (28 Days / Month — Max 3 Months)',
    month1: '1 Month (28d)',
    month2: '2 Months (56d)',
    month3: '3 Months Max (84d)',
    lblAttachedDrugs: 'Attached Medications & Scanned QRs',
    btnPickDrug: 'Pick Drug',
    btnScanDrugs: 'Scan QR',
    lblNotes: 'General Notes',
    btnSaveRecord: 'Save Insurance Record',
    btnSaveAndQueue: 'Save & Add to Queue',
    queueTitle: 'Insurance Dispensing Queue',
    btnQueueHistory: 'Queue History',
    btnPrintLabels: 'Print Labels',
    btnPrint80mm: '80mm Roll',
    lblQueueSearch: 'Quick Add to Queue (ID / Approval # / Policy # / Name)',
    thPatient: 'Patient & ID',
    thPolicy: 'Approval & Policy',
    thDrugs: 'Drugs & QRs',
    thColor: 'Color',
    thActions: 'Actions',
    dataHubTitle: 'Refill Files & Data Hub',
    dropzoneTitle: 'Drop Refill File Here or Click to Browse',
    dropzoneSub: 'Supports Excel (.xlsx, .xls) & JSON with National ID, Approval #, Policy #, Company & Dates',
    exportTitle: 'Export & Backup',
    exportSub: 'Export all insurance records, refill schedules, and scanned QRs.',
    btnExportExcel: 'Export Excel (.xlsx)',
    btnExportJson: 'Export JSON Backup',
    btnTemplate: 'Download Excel Template',
    scanPromptTitle: 'Scan Session Info (Optional)',
    scanPromptDesc: 'Optionally enter Invoice # and National ID to tag scanned QRs, or skip directly to scanning.',
    btnSkipScan: 'Skip & Open Scanner',
    btnStartScan: 'Start Scanning',
    scannerSub: 'Grouped Drug & Full-QR Scanner',
    btnReactivateCam: 'Activate Cam',
    btnSaveSession: 'Save Session',
    phSearchMain: 'Search by ID, Approval #, Policy #, Name, or Note (e.g. milk)...',
    phNationalId: '10xxxxxxxx',
    phPolicyNum: 'e.g. POL-2026-88412',
    phCompany: 'Tawuniya / Bupa / Medgulf...',
    phPatientName: 'Full Name...',
    phPhone: '05xxxxxxxx',
    phApproval: 'APR-99201',
    phInvoice: 'INV-...',
    phNotes: 'Pharmacist notes...',
    phQueueSearch: 'Search by ID, Approval #, Policy #, or Name to add to Queue...',
    phQueueTableFilter: 'Filter current queue...',
    phColName: 'Name / ID...',
    phColApproval: 'Approval...',
    phColPolicy: 'Policy...',
    phColInvoice: 'Invoice...',
    phColCompany: 'Company...',
    phQrDataSearch: 'Search by Invoice #, National ID, Drug, or raw QR...',
    phHistorySearch: 'Search anything across 1 year...',
    phDmSearch: '🔍 Search drug by name, active ingredient, or code...',
    phBlockReason: 'e.g. Refused dispensing at branch...',
    phWriteName: 'Patient name...',
    phWriteCode: 'APR-...',
    phWriteNotes: 'Write any instructions or medications...',
    phPromptInv: 'e.g. INV-10452',
    phPromptId: 'e.g. 10xxxxxxxx',
    phManualQr: 'Scan or paste QR / Barcode / Drug Name...',
    lblAprShort: 'Apr:',
    lblPolShort: 'Pol:',
    lblIdShort: 'ID:',
    lblInvShort: 'Inv:',
    lblQueueHash: 'Queue #',
    lblPolicyStartCaps: 'POLICY START',
    lblPolicyEndCaps: 'POLICY END',
    lblDispShort: 'Disp:',
    lblRefillShort: 'Refill:',
    lblDaysUnit: 'Days',
    lblMonthsShort1: '1M',
    lblMonthsShort2: '2M',
    lblMonthsShort3: '3M',
    btnConfirm: 'Confirm',
    btnRevert: 'Revert',
    btnQueue: 'Queue',
    btnInQueue: 'In Queue',
    btnCheckPolicy: 'Check Policy',
    btnDrugs: 'Drugs',
    btnQR: 'QR',
    btnFiles: 'Files',
    btnEdit: 'Edit',
    btnBlock: 'Block',
    btnUnblock: 'Unblock',
    btnSaveInline: 'Save',
    btnCancel: 'Cancel',
    btnClose: 'Close',
    btnDone: 'Done',
    btnDelete: 'Delete',
    btnCopy: 'Copy',
    btnShow: 'Show',
    btnRestore: 'Restore',
    btnAddPlus: '+ Add',
    lblItems: 'items',
    lblItem: 'item',
    lblBlocked: 'BLOCKED',
    lblImported: 'Imported',
    lblReviewed: 'Reviewed',
    lblNoPatients: 'No matching insurance records found.',
    lblPolActive: 'Active',
    lblPolExpired: 'Expired',
    lblPolExpSoon: 'Expiring',
    lblPolUnknown: 'No End Date',
    lblLeftShort: 'left',
    lblDaysAgo: 'd ago',
    liveLastAdded: 'Last Added to Queue:',
    btnJumpToLast: 'Jump to last',
    thApproval: 'Approval #',
    thPolicyNum: 'Policy #',
    thInvoice: 'Invoice #',
    thCompany: 'Insurance Co.',
    queueEmpty: 'Dispensing queue is empty. Add patients from Tracker or search above.',
    queueSwipeHint: 'Swipe table left/right to see more columns (Queue # stays pinned)',
    btnDispense: 'Dispense',
    btnAddDrugs: '+ Drugs',
    lblNoQueueHistory: 'No Queue History yet.',
    lblDispensedStatus: 'Dispensed',
    lblRemovedStatus: 'Removed',
    lblUnknownPatient: 'Unknown',
    lblInsurancePatient: 'Insurance Patient',
    qrDataTitle: 'QR Data Hub (Saved Insurance QRs & Invoices)',
    btnNewQrScan: 'New QR Scan Session',
    qrSearchLabel: 'Search QR Data (Invoice # / National ID / Drug Name / Active Ingredient / QR)',
    qrEmpty: 'No saved QR scan sessions found.',
    historyTitle: '1-Year Insurance & Queue History',
    historySearchLabel: 'Universal Search (Invoice # / National ID / Policy # / Approval # / Drug / QR)',
    historyRangeLabel: 'Time Range',
    rangeToday: 'Today',
    range7d: 'Last 7 Days',
    range30d: 'Last 30 Days',
    range90d: 'Last 3 Months',
    range365d: 'Last 1 Year (365 Days)',
    historyEmpty: 'No history records in this date range.',
    lblQrInvoiceScan: 'QR Invoice Scan',
    lblActiveDispense: 'Active / Refill',
    lblTapToViewDrugs: 'Tap to view drugs & QRs',
    lblTodayTag: 'Today',
    lblYesterdayTag: 'Yesterday',
    chiModalTitle: 'CHI Policy Verification & Update',
    chiPolicyLbl: 'CHI Policy #',
    chiCompLbl: 'CHI Insurance Company',
    chiStartLbl: 'CHI Start Date',
    chiEndLbl: 'CHI End Date',
    chiKeepBtn: 'Keep Current',
    chiUpdateBtn: 'Update Policy Data',
    chiCurrentLbl: 'Current:',
    chiDiffWarn: '⚠️ Policy details differ from current record!',
    chiReviewOk: '✅ Review policy details',
    qhTitle: 'Dispensing Queue History',
    rcTitle: 'Confirm Dispense & Schedule Next Refill',
    rcDispDate: 'Actual Dispense Date',
    rcDuration: 'Refill Duration (Max 3 Months)',
    rcNextDate: 'Next Refill Date (Auto)',
    rcConfirmBtn: 'Confirm & Save',
    wpTitle: 'Free-Form Thermal Print (Write)',
    wpNameLbl: 'Patient Name / Title',
    wpCodeLbl: 'Approval / Policy / ID',
    wpNotesLbl: 'Notes / Instructions',
    wpPrintBtn: 'Print Label',
    attHeader: 'MIRS ATTACHMENTS',
    attBadge: '1-YEAR ARCHIVE',
    attSub: 'Images & PDF Documents',
    attDropTitle: 'Drop Images or PDFs Here',
    attDropSub: 'Saved in Cloud for 1 Year (365 Days)',
    attListLbl: 'Attached Files',
    attSelectPreview: 'Select a file to preview',
    attEmptyHint: 'Click any image or PDF on the left to preview & zoom here.',
    attEmptyList: 'No attachments yet.',
    btnShareFiles: 'Share Files Link',
    extBannerTitle: 'Install MIRS IA Portal Auto-Sync Extension',
    extBannerSub: 'Download to auto-copy insurance results, fill MIRS automatically, and close the IA tab. (chrome://extensions → Developer mode → Load unpacked)',
    extBtnDownload: 'Download Extension (.zip)',
    extBtnBookmarklet: '📌 MIRS Copy (Drag to Bookmarks)',
    extBtnNever: "Don't show again",
    lbTitle: 'Product Image',
    lbZoomOut: '➖ Zoom Out',
    lbZoomIn: '➕ Zoom In',
    dmTitle: 'Patient Medications (Drugs)',
    dmAttachedLbl: 'Attached Drugs',
    dmEmpty: 'No drugs attached yet. Search above or tap Scan QR.',
    tpTitle: 'Thermal Label Preview',
    tpDelivery: '🚚 Delivery:',
    tpWatermark: '💧 Watermark:',
    tpYes: 'Yes',
    tpNo: 'No',
    tpLabelPrinter: '🏷️ Label Printer',
    tpRollPrinter: '🧾 80mm Roll',
    tpPrintNow: 'Print Now',
    qrDispTitle: 'Scannable Product QR',
    blockTitle: 'Block Patient',
    blockDesc: 'This prevents adding the patient to the dispensing queue until unblocked.',
    blockReasonLbl: 'Block Reason (Shown on card)',
    blockConfirmBtn: '⛔ Confirm Block',
    confirmActionTitle: 'Confirm Action',
    confirmBtn: 'Confirm',
    scannerSearchMode: '🔍 Search Mode',
    scannerScanMode: '📷 Scan Mode',
    scannerTorch: '🔦 Flash',
    scannerClearAll: 'Clear',
    scannerEmptyList: 'No drugs scanned yet. Point camera at GS1 DataMatrix / Barcode or search manually.',
    scannerManualAddBtn: 'Add',
    lblActiveIngredientUnk: 'Unknown Ingredient',
    lblCodeShort: 'Code:',
    lblClickToZoom: 'Click to zoom',
    btnAddNewAndQueue: '➕ Add New Patient & Add to Queue',
    btnEditAndQueue: '✏️ Edit & Queue',
    qqpTitleNew: 'New Patient — Add to Queue & Print',
    qqpTitleEdit: 'Edit Patient — Add to Queue & Print',
    qqpSaveAndPrint: '✅ Save, Add to Queue & Print Label',
    btnPrintSelected: 'Print Selected',
    thPhone: 'Mobile',
    phColPhone: 'Mobile...',
    thFridge: 'Fridge',
    lblFridge: '❄️ Fridge',
    lblNormal: '⚪ Normal',
    qqpFridgeLabel: 'Fridge / Insulin Item (Light Orange Highlight)',
    lblAllCompanies: 'All Companies',
    btnOpenIaPortal: 'Open IA Portal (Auto-Copy ID)',
    btnSmartPasteIa: 'Smart Paste Result'
  },
  ar: {
    authLoginTab: 'تسجيل الدخول',
    authRegisterTab: 'تسجيل صيدلية جديدة',
    authPharmacyCode: 'كود الصيدلية *',
    authPharmacyName: 'اسم الصيدلية *',
    authPassword: 'كلمة المرور *',
    authSubmitLogin: 'دخول للنظام',
    authSubmitRegister: 'تسجيل الصيدلية والدخول',
    logout: 'خروج',
    navTracker: 'مستحق اليوم والـ Refill',
    navAdd: 'إضافة / تعديل موافقة',
    navQueue: 'طابور الصرف',
    navData: 'ملفات الـ Refill والبيانات',
    navWrite: 'طباعة حرة',
    navScanner: 'ماسح QR المجمّع',
    statTotal: 'إجمالي حالات التأمين',
    statToday: 'مستحق الصرف اليوم',
    statUpcoming: 'قادم (7 أيام)',
    statOverdue: 'متأخر عن الـ Refill',
    statPolicyAlert: 'بوليصة منتهية / قاربت',
    statMilk: 'حليب (Milk)',
    searchLabel: 'بحث سريع (الهوية / الموافقة / البوليصة / الاسم / الجوال / الملاحظة)',
    fromDate: 'من تاريخ Refill',
    toDate: 'إلى تاريخ Refill',
    filterAll: 'الكل',
    filterToday: '🔔 مستحق اليوم',
    filterUpcoming: '📅 قادم (7 أيام)',
    filterOverdue: '⚠️ متأخر',
    filterPolExpSoon: '⏳ بوليصة تنتهي قريباً',
    filterPolExpired: '🚫 بوليصة منتهية',
    filterImported: '📥 مستورد',
    filterMilk: '🥛 حليب (Milk)',
    filterBlocked: '⛔ محظور',
    btnDueToQueue: 'تحويل مستحقي اليوم للطابور',
    btnClearFilters: 'مسح الفلاتر',
    btnDeleteAllAcute: 'مسح فواتير الـ Acute',
    formNewTitle: 'تسجيل موافقة تأمين و Refill جديدة',
    btnResetForm: 'تفريغ النموذج',
    policySectionTitle: 'بيانات البوليصة والتحقق',
    btnVerifyPolicy: 'استعلام البوليصة (API)',
    lblNationalId: 'رقم الهوية / الإقامة *',
    lblPolicyNumber: 'رقم البوليصة (اختياري)',
    lblCompany: 'شركة التأمين',
    lblPolicyStart: 'تاريخ بداية البوليصة',
    lblPolicyEnd: 'تاريخ انتهاء البوليصة',
    lblPatientName: 'اسم المريض',
    lblPhone: 'رقم الجوال',
    lblApproval: 'رقم الموافقة الرئيسي (اختياري)',
    lblInvoice: 'رقم الفاتورة (اختياري)',
    lblExtraApprovals: 'موافقات إضافية / ملاحظات (اختياري)',
    btnAddApproval: 'إضافة موافقة',
    lblDispensingDate: 'تاريخ الصرف',
    lblNextRefill: 'تاريخ الـ Refill القادم (تلقائي)',
    btnToday: 'اليوم',
    lblRefillDuration: 'مدة الـ Refill (الشهر = 28 يوم — أقصى مدة 3 شهور)',
    month1: 'شهر (28 يوم)',
    month2: 'شهرين (56 يوم)',
    month3: '3 شهور كحد أقصى (84 يوم)',
    lblAttachedDrugs: 'الأدوية والـ QRs المرفقة',
    btnPickDrug: 'اختيار دواء',
    btnScanDrugs: 'مسح QR',
    lblNotes: 'ملاحظات عامة',
    btnSaveRecord: 'حفظ حالة التأمين',
    btnSaveAndQueue: 'حفظ وإضافة للطابور فوراً',
    queueTitle: 'طابور استلام أدوية التأمين',
    btnQueueHistory: 'سجل الطابور',
    btnPrintLabels: 'طباعة ملصقات',
    btnPrint80mm: 'رول 80mm',
    lblQueueSearch: 'إضافة سريعة للطابور (الهوية / الموافقة / البوليصة / الاسم)',
    thPatient: 'المريض والهوية',
    thPolicy: 'الموافقة والبوليصة',
    thDrugs: 'الأدوية والـ QRs',
    thColor: 'اللون',
    thActions: 'إجراءات',
    dataHubTitle: 'مركز ملفات الـ Refill والبيانات',
    dropzoneTitle: 'اسحب ملف الـ Refill هنا أو اضغط للاختيار',
    dropzoneSub: 'يدعم Excel (.xlsx, .xls) و JSON بأعمدة الهوية والموافقة والبوليصة والشركة والتواريخ',
    exportTitle: 'التصدير والنسخ الاحتياطي',
    exportSub: 'تصدير جميع سجلات التأمين ومواعيد الـ Refill والـ QRs الممسوحة.',
    btnExportExcel: 'تصدير Excel (.xlsx)',
    btnExportJson: 'تصدير نسخة JSON',
    btnTemplate: 'تحميل نموذج Excel جاهز',
    scanPromptTitle: 'بيانات جلسة المسح (اختياري)',
    scanPromptDesc: 'يمكنك إدخال رقم الفاتورة والهوية لربطها بالـ QRs الممسوحة أو التخطي للمسح مباشرة.',
    btnSkipScan: 'تخطي وفتح الماسح',
    btnStartScan: 'بدء المسح',
    scannerSub: 'ماسح الأدوية والـ QR المجمّع',
    btnReactivateCam: 'تنشيط الكاميرا',
    btnSaveSession: 'حفظ الجلسة',
    phSearchMain: 'ابحث بالهوية، الموافقة، البوليصة، الاسم، أو الملاحظة (مثلاً milk)...',
    phNationalId: '10xxxxxxxx',
    phPolicyNum: 'مثال: POL-2026-88412',
    phCompany: 'التعاونية / بوبا / ميدغلف...',
    phPatientName: 'الاسم الكامل...',
    phPhone: '05xxxxxxxx',
    phApproval: 'APR-99201',
    phInvoice: 'INV-...',
    phNotes: 'ملاحظات الصيدلي...',
    phQueueSearch: 'ابحث بالهوية أو الموافقة أو البوليصة أو الاسم للإضافة للطابور...',
    phQueueTableFilter: 'فلترة الطابور الحالي...',
    phColName: 'الاسم / الهوية...',
    phColApproval: 'الموافقة...',
    phColPolicy: 'البوليصة...',
    phColInvoice: 'الفاتورة...',
    phColCompany: 'الشركة...',
    phQrDataSearch: 'ابحث برقم الفاتورة، الهوية، الدواء، أو كود QR...',
    phHistorySearch: 'ابحث في سجل السنة الكاملة...',
    phDmSearch: '🔍 ابحث عن الدواء بالاسم أو المادة الفعالة أو الكود...',
    phBlockReason: 'مثال: رافض الصرف من الفرع...',
    phWriteName: 'اسم المريض...',
    phWriteCode: 'APR-...',
    phWriteNotes: 'اكتب التعليمات أو الأدوية...',
    phPromptInv: 'مثال: INV-10452',
    phPromptId: 'مثال: 10xxxxxxxx',
    phManualQr: 'امسح أو الصق الـ QR / الباركود / اسم الدواء...',
    lblAprShort: 'موافقة:',
    lblPolShort: 'بوليصة:',
    lblIdShort: 'هوية:',
    lblInvShort: 'فاتورة:',
    lblQueueHash: 'طابور #',
    lblPolicyStartCaps: 'بداية البوليصة',
    lblPolicyEndCaps: 'نهاية البوليصة',
    lblDispShort: 'الصرف:',
    lblRefillShort: 'الـ Refill:',
    lblDaysUnit: 'يوم',
    lblMonthsShort1: 'شهر',
    lblMonthsShort2: 'شهرين',
    lblMonthsShort3: '3 شهور',
    btnConfirm: 'تأكيد التعديل',
    btnRevert: 'تراجع',
    btnQueue: 'للطابور',
    btnInQueue: 'في الطابور',
    btnCheckPolicy: 'فحص البوليصة',
    btnDrugs: 'الأدوية',
    btnQR: 'QR',
    btnFiles: 'المرفقات',
    btnEdit: 'تعديل',
    btnBlock: 'حظر',
    btnUnblock: 'فك الحظر',
    btnSaveInline: 'حفظ',
    btnCancel: 'إلغاء',
    btnClose: 'إغلاق',
    btnDone: 'تم',
    btnDelete: 'حذف',
    btnCopy: 'نسخ',
    btnShow: 'عرض',
    btnRestore: 'استرجاع',
    btnAddPlus: '+ إضافة',
    lblItems: 'أصناف',
    lblItem: 'صنف',
    lblBlocked: 'محظور',
    lblImported: 'مستورد',
    lblReviewed: 'تمت المراجعة',
    lblNoPatients: 'لا توجد سجلات تأمين مطابقة.',
    lblPolActive: 'سارية',
    lblPolExpired: 'منتهية',
    lblPolExpSoon: 'قاربت على الانتهاء',
    lblPolUnknown: 'بدون تاريخ انتهاء',
    lblLeftShort: 'متبقي',
    lblDaysAgo: 'يوم مضى',
    liveLastAdded: 'آخر رقم تم إضافته للطابور:',
    btnJumpToLast: 'انتقل للأخير',
    thApproval: 'رقم الموافقة',
    thPolicyNum: 'رقم البوليصة',
    thInvoice: 'رقم الفاتورة',
    thCompany: 'شركة التأمين',
    queueEmpty: 'طابور الصرف فارغ. أضف مرضى من المتابعة أو من البحث بالأعلى.',
    queueSwipeHint: 'اسحب الجدول يميناً ويساراً لعرض باقي الأعمدة (رقم الانتظار ثابت)',
    btnDispense: 'تم الصرف',
    btnAddDrugs: '+ أدوية',
    lblNoQueueHistory: 'لا يوجد سجل طابور بعد.',
    lblDispensedStatus: 'تم الصرف',
    lblRemovedStatus: 'تمت الإزالة',
    lblUnknownPatient: 'غير معروف',
    lblInsurancePatient: 'مريض تأمين',
    qrDataTitle: 'مركز بيانات الـ QR والفواتير المحفوظة',
    btnNewQrScan: 'جلسة مسح QR جديدة',
    qrSearchLabel: 'ابحث في بيانات QR (الفاتورة / الهوية / الدواء / المادة الفعالة / QR)',
    qrEmpty: 'لا توجد جلسات مسح QR محفوظة.',
    historyTitle: 'سجل التأمين والطابور (سنة كاملة)',
    historySearchLabel: 'بحث شامل (فاتورة / هوية / بوليصة / موافقة / دواء / QR)',
    historyRangeLabel: 'الفترة الزمنية',
    rangeToday: 'اليوم',
    range7d: 'آخر 7 أيام',
    range30d: 'آخر 30 يوم',
    range90d: 'آخر 3 شهور',
    range365d: 'آخر سنة (365 يوم)',
    historyEmpty: 'لا توجد سجلات في هذه الفترة.',
    lblQrInvoiceScan: 'مسح فاتورة QR',
    lblActiveDispense: 'نشط / Refill',
    lblTapToViewDrugs: 'اضغط لعرض الأدوية والـ QRs',
    lblTodayTag: 'اليوم',
    lblYesterdayTag: 'أمس',
    chiModalTitle: 'التحقق من البوليصة وتحديثها (CHI)',
    chiPolicyLbl: 'رقم البوليصة (CHI)',
    chiCompLbl: 'شركة التأمين (CHI)',
    chiStartLbl: 'تاريخ البداية (CHI)',
    chiEndLbl: 'تاريخ الانتهاء (CHI)',
    chiKeepBtn: 'إبقاء الحالي',
    chiUpdateBtn: 'تحديث بيانات البوليصة',
    chiCurrentLbl: 'الحالي:',
    chiDiffWarn: '⚠️ توجد بيانات بوليصة مختلفة عن المسجل حالياً!',
    chiReviewOk: '✅ مراجعة بيانات البوليصة',
    qhTitle: 'سجل طابور الصرف',
    rcTitle: 'تأكيد الصرف وجدولة الـ Refill القادم',
    rcDispDate: 'تاريخ الصرف الفعلي',
    rcDuration: 'مدة الـ Refill (أقصى 3 شهور)',
    rcNextDate: 'تاريخ الـ Refill القادم (تلقائي)',
    rcConfirmBtn: 'تأكيد وحفظ',
    wpTitle: 'طباعة ملصق حر (Write)',
    wpNameLbl: 'اسم المريض / العنوان',
    wpCodeLbl: 'الموافقة / البوليصة / الهوية',
    wpNotesLbl: 'ملاحظات / تعليمات',
    wpPrintBtn: 'طباعة الملصق',
    attHeader: 'مرفقات MIRS',
    attBadge: 'أرشيف سنة كاملة',
    attSub: 'صور وملفات PDF',
    attDropTitle: 'اسحب الصور أو ملفات PDF هنا',
    attDropSub: 'محفوظة سحابياً لمدة سنة (365 يوم)',
    attListLbl: 'الملفات المرفقة',
    attSelectPreview: 'اختر ملفاً للمعاينة',
    attEmptyHint: 'اضغط على أي صورة أو PDF للمعاينة والتكبير هنا.',
    attEmptyList: 'لا توجد مرفقات بعد.',
    btnShareFiles: 'مشاركة رابط الملفات',
    extBannerTitle: 'تفعيل إضافة MIRS للنسخ التلقائي من هيئة التأمين',
    extBannerSub: 'حمّل الإضافة لتنسخ نتيجة التأمين وتعبّئها في المنصة وتُغلق صفحة الهيئة تلقائياً. (chrome://extensions ← Developer mode ← Load unpacked)',
    extBtnDownload: 'تحميل الإضافة (.zip)',
    extBtnBookmarklet: '📌 MIRS Copy (اسحبني للمفضلة)',
    extBtnNever: 'لا تظهر مرة أخرى',
    lbTitle: 'صورة الصنف',
    lbZoomOut: '➖ تصغير',
    lbZoomIn: '➕ تكبير',
    dmTitle: 'أدوية المريض',
    dmAttachedLbl: 'الأدوية المرفقة',
    dmEmpty: 'لا توجد أدوية مرفقة بعد. ابحث بالأعلى أو اضغط مسح QR.',
    tpTitle: 'معاينة الطباعة الحرارية',
    tpDelivery: '🚚 توصيل:',
    tpWatermark: '💧 علامة مائية:',
    tpYes: 'نعم',
    tpNo: 'لا',
    tpLabelPrinter: '🏷️ طابعة ملصقات',
    tpRollPrinter: '🧾 رول 80mm',
    tpPrintNow: 'طباعة الآن',
    qrDispTitle: 'كود QR قابل للمسح',
    blockTitle: 'حظر المريض',
    blockDesc: 'سيمنع هذا إضافة المريض لطابور الصرف حتى يتم فك الحظر.',
    blockReasonLbl: 'سبب الحظر (يظهر على الكارت)',
    blockConfirmBtn: '⛔ تأكيد الحظر',
    confirmActionTitle: 'تأكيد الإجراء',
    confirmBtn: 'تأكيد',
    scannerSearchMode: '🔍 وضع البحث',
    scannerScanMode: '📷 وضع المسح',
    scannerTorch: '🔦 فلاش',
    scannerClearAll: 'مسح الكل',
    scannerEmptyList: 'لم يتم مسح أي دواء بعد. وجّه الكاميرا للـ QR / الباركود أو ابحث يدوياً.',
    scannerManualAddBtn: 'إضافة',
    lblActiveIngredientUnk: 'مادة فعالة غير محددة',
    lblCodeShort: 'كود:',
    lblClickToZoom: 'اضغط للتكبير',
    btnAddNewAndQueue: '➕ إضافة مريض جديد وإضافته للطابور',
    btnEditAndQueue: '✏️ تعديل وإضافة للطابور',
    qqpTitleNew: 'مريض جديد — إضافة للطابور وطباعة ملصق',
    qqpTitleEdit: 'تعديل بيانات المريض — إضافة للطابور وطباعة',
    qqpSaveAndPrint: '✅ حفظ وإضافة للطابور وطباعة الملصق',
    btnPrintSelected: 'طباعة المحدد',
    thPhone: 'رقم الجوال',
    phColPhone: 'الجوال...',
    thFridge: 'ثلاجة',
    lblFridge: '❄️ ثلاجة',
    lblNormal: '⚪ عادي',
    qqpFridgeLabel: 'صنف ثلاجة / أنسولين (تمييز برتقالي فاتح)',
    lblAllCompanies: 'جميع الشركات',
    btnOpenIaPortal: 'فتح بوابة هيئة التأمين (نسخ الهوية)',
    btnSmartPasteIa: 'لصق ذكي من النتيجة'
  }
};

function t(key) {
  return (I18N[currentLang] && I18N[currentLang][key]) || I18N.en[key] || key;
}

function applyLanguage() {
  const dict = I18N[currentLang] || I18N.en;
  document.documentElement.lang = currentLang;
  document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
  const langBtn = document.getElementById('langToggleBtn');
  if (langBtn) langBtn.textContent = currentLang === 'ar' ? '🌐 English' : '🌐 العربية';

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.textContent = dict[key];
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (dict[key]) el.setAttribute('placeholder', dict[key]);
  });

  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const key = el.getAttribute('data-i18n-title');
    if (dict[key]) el.setAttribute('title', dict[key]);
  });

  const tpDel = document.getElementById('tpDeliveryBtn');
  if (tpDel) tpDel.textContent = `${t('tpDelivery')} ${tpState.delivery ? t('tpYes') : t('tpNo')}`;
  const tpWm = document.getElementById('tpWatermarkBtn');
  if (tpWm) tpWm.textContent = `${t('tpWatermark')} ${tpState.watermark ? t('tpYes') : t('tpNo')}`;

  renderFormDrugsPreview();
  if (typeof renderAttachGallery === 'function' && activeAttachPatientId) renderAttachGallery();
  if (typeof renderDmAttachedList === 'function' && document.getElementById('drugsManagerModal')?.classList.contains('open')) renderDmAttachedList();
  if (typeof renderThermalPreview === 'function' && document.getElementById('thermalPrintModal')?.classList.contains('open')) renderThermalPreview();
  if (typeof renderScannedGroups === 'function') renderScannedGroups();
}

function toggleLanguage() {
  currentLang = currentLang === 'en' ? 'ar' : 'en';
  localStorage.setItem('mirs_lang', currentLang);
  applyLanguage();
  refreshAllViews();
}

let cardLayoutMode = localStorage.getItem('mirs_card_layout') || 'grid';
function setCardLayout(mode) {
  cardLayoutMode = mode === 'full' ? 'full' : 'grid';
  localStorage.setItem('mirs_card_layout', cardLayoutMode);
  const grid = document.getElementById('patientsContainer');
  if (grid) grid.classList.toggle('full-width', cardLayoutMode === 'full');
  document.getElementById('btnViewGrid')?.classList.toggle('active', cardLayoutMode === 'grid');
  document.getElementById('btnViewFull')?.classList.toggle('active', cardLayoutMode === 'full');
}

// ==================== 2. Initialization & Animated Favicon ====================
document.addEventListener('DOMContentLoaded', async () => {
  window._pendingDeepLink = parseMirsRouteFromUrl();
  initMirsRouter();
  applyLanguage();
  setCardLayout(cardLayoutMode);
  startAnimatedFavicon();
  registerServiceWorker();
  initSupabaseClient();
  setTodayDate('dispensingDate', true);
  await initScannerDatabases();
  await checkAuthSession();
  initUniversalDateTodayButtons();
  initUniversalModalDismiss();
});

function startAnimatedFavicon() {
  const link = document.getElementById('dynamicFavicon');
  if (!link) return;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  let phase = 0;

  setInterval(() => {
    phase = (phase + 0.14) % (Math.PI * 2);
    const pulse = 0.5 + 0.5 * Math.sin(phase);
    ctx.clearRect(0, 0, 32, 32);

    ctx.beginPath();
    ctx.arc(16, 16, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#0f294a';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(16, 16, 13.5, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(249, 115, 22, ${0.55 + 0.45 * pulse})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(14, 8, 4, 16);
    ctx.fillRect(8, 14, 16, 4);

    ctx.beginPath();
    ctx.arc(25, 7, 3 + pulse * 1.2, 0, Math.PI * 2);
    ctx.fillStyle = '#f97316';
    ctx.fill();

    link.href = canvas.toDataURL('image/png');
  }, 120);
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

// ==================== 3. Pharmacy Login / Register (Isolated per Pharmacy) ====================
function createProxyClient() {
  const callProxy = async (payload) => {
    const res = await fetch('/api/sb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    let parsed = null;
    try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
    if (!res.ok) return { data: null, error: { message: parsed?.error || parsed?.message || text || `HTTP ${res.status}` } };
    return { data: parsed, error: null };
  };

  return {
    from(table) {
      const state = { table, action: 'select', select: '*', match: {}, gte: {}, inFilter: {}, order: null, limit: null, data: null, singleMode: null };
      const builder = {
        select(cols = '*') { state.select = cols; return builder; },
        insert(rows) { state.action = 'insert'; state.data = rows; return builder; },
        upsert(rows) { state.action = 'upsert'; state.data = rows; return builder; },
        update(rows) { state.action = 'update'; state.data = rows; return builder; },
        delete() { state.action = 'delete'; return builder; },
        eq(k, v) { state.match[k] = v; return builder; },
        gte(k, v) { state.gte[k] = v; return builder; },
        in(k, arr) { state.inFilter[k] = Array.isArray(arr) ? arr : []; return builder; },
        order(col, opts = {}) { state.order = `${col}.${opts.ascending === false ? 'desc' : 'asc'}`; return builder; },
        limit(n) { state.limit = n; return builder; },
        single() { state.singleMode = 'single'; return builder; },
        maybeSingle() { state.singleMode = 'maybeSingle'; return builder; },
        async then(resolve, reject) {
          try {
            const res = await callProxy(state);
            if (!res.error && state.singleMode && Array.isArray(res.data)) {
              res.data = res.data[0] || null;
            }
            resolve(res);
          } catch (err) {
            if (reject) reject(err);
            else resolve({ data: null, error: err });
          }
        }
      };
      return builder;
    },
    storage: {
      from(bucket) {
        return {
          async upload(path, file, opts = {}) {
            const base64 = await new Promise((res, rej) => {
              const r = new FileReader();
              r.onload = () => res(String(r.result).split(',')[1] || '');
              r.onerror = rej;
              r.readAsDataURL(file);
            });
            const r = await callProxy({ action: 'storage_upload', bucket, path, base64, contentType: opts.contentType || file.type });
            if (r.error) return { data: null, error: r.error };
            window._lastProxyFileUrl = r.data?.publicUrl || '';
            return { data: r.data, error: null };
          },
          getPublicUrl(path) {
            return { data: { publicUrl: `/api/sb?file=1&bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(path)}` } };
          },
          async remove(paths = []) {
            for (const p of paths) {
              await callProxy({ action: 'storage_remove', bucket, path: p });
            }
            return { data: true, error: null };
          }
        };
      }
    },
    channel() {
      const sub = {
        on() { return sub; },
        subscribe() {
          if (!window._mirsProxyPoll) {
            window._mirsProxyPoll = setInterval(() => {
              if (!currentUser || document.hidden) return;
              if (typeof isUserActivelyEditingCard === 'function' && isUserActivelyEditingCard()) return;
              loadFromSupabase();
            }, 8000);
          }
          return sub;
        }
      };
      return sub;
    }
  };
}

function initSupabaseClient() {
  const cfg = window.MIRS_CONFIG || {};
  if (cfg.PROXY_MODE && window.location.protocol !== 'file:') {
    supabaseClient = createProxyClient();
    return;
  }
  if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && typeof supabase !== 'undefined') {
    try {
      supabaseClient = supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    } catch (e) {
      supabaseClient = null;
    }
  }
}

function switchAuthMode(mode) {
  authMode = mode;
  document.getElementById('authTabLogin').classList.toggle('active', mode === 'login');
  document.getElementById('authTabRegister').classList.toggle('active', mode === 'register');
  document.getElementById('authPharmacyNameGroup').style.display = mode === 'register' ? 'flex' : 'none';
  document.getElementById('authSubmitBtn').setAttribute('data-i18n', mode === 'register' ? 'authSubmitRegister' : 'authSubmitLogin');
  document.getElementById('authStatusMsg').textContent = '';
  applyLanguage();
}

async function checkAuthSession() {
  const saved = localStorage.getItem('mirs_current_pharmacy');
  if (saved) {
    try {
      currentUser = JSON.parse(saved);
      if (currentUser && currentUser.pharmacy_code) {
        enterAuthenticatedApp();
        return;
      }
    } catch {}
  }
  document.getElementById('authOverlay').classList.remove('hidden');
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const code = document.getElementById('authPharmacyCode').value.trim().toUpperCase();
  const password = document.getElementById('authPassword').value.trim();
  const name = document.getElementById('authPharmacyName').value.trim() || code;
  const msgEl = document.getElementById('authStatusMsg');
  msgEl.textContent = '';

  if (!code || !password) return;

  if (supabaseClient) {
    try {
      if (authMode === 'register') {
        const { data: exists } = await supabaseClient.from('mirs_pharmacies').select('id').eq('pharmacy_code', code).maybeSingle();
        if (exists) {
          msgEl.textContent = currentLang === 'ar' ? 'كود الصيدلية مسجل بالفعل!' : 'Pharmacy code already registered!';
          return;
        }
        const { data: created, error } = await supabaseClient
          .from('mirs_pharmacies')
          .insert({ pharmacy_code: code, pharmacy_name: name, password_hash: password })
          .select().single();
        if (error) throw error;
        currentUser = created;
      } else {
        const { data: found, error } = await supabaseClient
          .from('mirs_pharmacies')
          .select('*')
          .eq('pharmacy_code', code)
          .maybeSingle();
        if (error) throw error;
        if (!found || found.password_hash !== password) {
          msgEl.textContent = currentLang === 'ar' ? 'كود الصيدلية أو كلمة المرور غير صحيحة' : 'Invalid Pharmacy Code or Password';
          return;
        }
        currentUser = found;
      }
    } catch (err) {
      msgEl.textContent = `Supabase Error: ${err.message || 'Connection failed'}`;
      return;
    }
  } else {
    // Local offline pharmacy registry
    const localUsers = JSON.parse(localStorage.getItem('mirs_local_pharmacies') || '{}');
    if (authMode === 'register') {
      if (localUsers[code]) {
        msgEl.textContent = currentLang === 'ar' ? 'كود الصيدلية مسجل بالفعل!' : 'Pharmacy code already exists!';
        return;
      }
      localUsers[code] = { id: `local_${code}`, pharmacy_code: code, pharmacy_name: name, password_hash: password };
      localStorage.setItem('mirs_local_pharmacies', JSON.stringify(localUsers));
      currentUser = localUsers[code];
    } else {
      if (!localUsers[code]) {
        // Auto-create PH1 default on first local run or reject unknown
        if (code === 'PH1' && password === '1234') {
          localUsers[code] = { id: 'local_PH1', pharmacy_code: 'PH1', pharmacy_name: 'MONO Insurance Pharmacy', password_hash: '1234' };
          localStorage.setItem('mirs_local_pharmacies', JSON.stringify(localUsers));
        } else {
          msgEl.textContent = currentLang === 'ar' ? 'الصيدلية غير مسجلة — اضغط "تسجيل صيدلية جديدة"' : 'Pharmacy not found — use Register Pharmacy tab';
          return;
        }
      }
      if (localUsers[code].password_hash !== password) {
        msgEl.textContent = currentLang === 'ar' ? 'كلمة المرور غير صحيحة' : 'Incorrect password';
        return;
      }
      currentUser = localUsers[code];
    }
  }

  localStorage.setItem('mirs_current_pharmacy', JSON.stringify(currentUser));
  enterAuthenticatedApp();
}

async function enterAuthenticatedApp() {
  document.getElementById('authOverlay').classList.add('hidden');
  document.getElementById('pharmacyNameDisplay').textContent = `${currentUser.pharmacy_code} (${currentUser.pharmacy_name || ''})`;

  const dot = document.getElementById('syncStatusDot');
  const pill = document.getElementById('syncStatusPill');

  if (supabaseClient) {
    dot.classList.remove('local');
    if (pill) pill.title = 'Cloud Sync Active';
    await loadFromSupabase();
    subscribeSupabaseRealtime();
  } else {
    dot.classList.add('local');
    if (pill) pill.title = 'Supabase Not Connected';
    patients = [];
    queueHistory = [];
    qrSessions = [];
    refreshAllViews();
    showToast('⚠️ Supabase غير متصل');
  }

  applyHistoryPreset();
  if (window._pendingDeepLink && hasNonDefaultMirsRoute(window._pendingDeepLink)) {
    const targetRoute = window._pendingDeepLink;
    window._pendingDeepLink = null;
    applyMirsRoute(targetRoute, { replace: true });
  } else {
    window._isRestoringRoute = true;
    setFilter('today');
    switchTab('patients');
    window._isRestoringRoute = false;
    pushMirsRoute({ tab: 'patients', filter: 'today' }, true);
  }
  setTimeout(checkAndShowExtensionBanner, 500);
}

const MIRS_REQUIRED_EXT_VERSION = '1.5.0';

function compareSemver(a, b) {
  const pa = String(a || '0').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '0').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

function checkAndShowExtensionBanner() {
  const banner = document.getElementById('mirsExtBanner');
  if (!banner) return;
  const isExtActive = document.documentElement.dataset.mirsExtActive === '1';
  const installedVer = document.documentElement.dataset.mirsExtVersion || '0.0.0';
  const needsUpdate = isExtActive && compareSemver(installedVer, MIRS_REQUIRED_EXT_VERSION) < 0;
  const dismissedVer = localStorage.getItem('mirs_dismissed_ext_version') || '';
  const isDismissedForCurrent = dismissedVer === MIRS_REQUIRED_EXT_VERSION;

  if (isDismissedForCurrent && !needsUpdate) {
    banner.style.display = 'none';
    return;
  }

  const titleEl = banner.querySelector('.mirs-ext-title');
  const subEl = banner.querySelector('.mirs-ext-sub');
  if (needsUpdate) {
    if (titleEl) {
      titleEl.textContent = currentLang === 'ar'
        ? `تحديث جديد متاح لإضافة MIRS (v${MIRS_REQUIRED_EXT_VERSION})`
        : `New Update Available for MIRS Extension (v${MIRS_REQUIRED_EXT_VERSION})`;
    }
    if (subEl) {
      subEl.innerHTML = currentLang === 'ar'
        ? `نسختك الحالية (${escapeHtml(installedVer)}) قديمة. حمّل النسخة الجديدة واستبدل المجلد ثم اضغط <span class="ltr-code" style="color:#fde68a;">↻ Reload</span> في <span class="ltr-code" style="color:#fde68a;">chrome://extensions</span>.`
        : `Your installed version (${escapeHtml(installedVer)}) is outdated. Download the new zip, replace folder, and click <span class="ltr-code" style="color:#fde68a;">↻ Reload</span> in <span class="ltr-code" style="color:#fde68a;">chrome://extensions</span>.`;
    }
  } else if (isExtActive) {
    if (titleEl) {
      titleEl.textContent = currentLang === 'ar'
        ? `✅ إضافة MIRS مفعّلة وتعمل بنجاح (v${installedVer})`
        : `✅ MIRS Extension Active (v${installedVer})`;
    }
    if (subEl) {
      subEl.textContent = t('extBannerSub');
    }
  } else {
    if (titleEl) titleEl.textContent = t('extBannerTitle');
    if (subEl) subEl.textContent = t('extBannerSub');
  }

  initMirsBookmarklet();
  banner.style.display = 'flex';
}

function initMirsBookmarklet() {
  const link = document.getElementById('mirsBookmarkletLink');
  if (!link || link.dataset.ready === '1') return;
  const code = "(function(){var t=(document.body&&(document.body.innerText||document.body.textContent)||'').trim();if(!/رقم الوثيقة|Policy Number/i.test(t)||!/شركة التأمين|Insurance Company/i.test(t)){alert('افتح نتيجة الاستعلام على صفحة هيئة التأمين أولاً');return;}try{if(window.opener&&!window.opener.closed){window.opener.postMessage({type:'MIRS_IA_RESULT_CAPTURED',text:t},'*');}}catch(e){}try{var a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.focus();a.select();document.execCommand('copy');a.remove();}catch(e){}try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(function(){});}}catch(e){}try{sessionStorage.clear();localStorage.clear();}catch(e){}try{var bs=Array.prototype.slice.call(document.querySelectorAll('button,a'));var nb=bs.find(function(b){return /استعلام جديد|New Inquiry|New Search/i.test((b.innerText||b.textContent||'').trim());});if(nb)nb.click();}catch(e){}setTimeout(function(){try{window.close();}catch(e){}},350);})();";
  link.setAttribute('href', 'javascript:' + code);
  link.dataset.ready = '1';
}

function dismissExtBanner(permanent = false) {
  if (permanent) {
    localStorage.setItem('mirs_dismissed_ext_version', MIRS_REQUIRED_EXT_VERSION);
  }
  const banner = document.getElementById('mirsExtBanner');
  if (banner) banner.style.display = 'none';
}

window.addEventListener('MIRS_EXT_READY', () => {
  checkAndShowExtensionBanner();
});

function handleLogout() {
  localStorage.removeItem('mirs_current_pharmacy');
  currentUser = null;
  patients = [];
  queueHistory = [];
  qrSessions = [];
  document.getElementById('authOverlay').classList.remove('hidden');
}

// ==================== 4. Supabase & Local Persistence ====================
function isUserActivelyEditingCard() {
  if (window._lastCardInteractionAt && (Date.now() - window._lastCardInteractionAt) < 10000) return true;
  if (document.querySelector('.inline-edit-drawer.open, [id^="card-revert-"][style*="inline-flex"]')) return true;
  if (document.querySelector('.mirs-modal-backdrop.open, #attachmentsModal.open, #cssArtConfirmModal.open')) return true;
  const activeTag = document.activeElement?.tagName;
  if ((activeTag === 'INPUT' || activeTag === 'TEXTAREA') && document.activeElement.closest('#patientsContainer')) return true;
  return false;
}

async function loadFromSupabase() {
  if (!supabaseClient || !currentUser) return;
  if (isUserActivelyEditingCard() && window._mirsInitialLoaded) return;
  const oneYearAgo = new Date(Date.now() - 365 * 86400000).toISOString();
  const [{ data: pData, error: pErr }, { data: hData }, { data: qData }, { data: aData }, { data: phData }] = await Promise.all([
    supabaseClient.from('mirs_patients').select('*').eq('pharmacy_id', currentUser.id).order('created_at', { ascending: false }),
    supabaseClient.from('mirs_queue_history').select('*').eq('pharmacy_id', currentUser.id).gte('created_at', oneYearAgo).order('created_at', { ascending: false }).limit(2000),
    supabaseClient.from('mirs_qr_sessions').select('*').eq('pharmacy_id', currentUser.id).order('created_at', { ascending: false }).limit(1000),
    supabaseClient.from('mirs_attachments').select('*').eq('pharmacy_id', currentUser.id).gte('created_at', oneYearAgo).order('created_at', { ascending: false }),
    supabaseClient.from('mirs_pharmacies').select('acute_blocked_codes, acute_auto_skip').eq('id', currentUser.id).maybeSingle()
  ]);
  if (phData) {
    if (Array.isArray(phData.acute_blocked_codes)) {
      localStorage.setItem(getAcuteCodesStorageKey(), JSON.stringify(phData.acute_blocked_codes));
    }
    if (typeof phData.acute_auto_skip === 'boolean') {
      localStorage.setItem(getAcuteAutoSkipStorageKey(), phData.acute_auto_skip ? 'true' : 'false');
    }
  }
  if (pErr) {
    showToast(`⚠️ Sync Error: ${pErr.message}`);
  }
  if (window._mirsInitialLoaded && isUserActivelyEditingCard()) {
    return;
  }
  window._mirsInitialLoaded = true;
  if (Array.isArray(pData)) patients = pData.map(mapDbPatient);
  if (Array.isArray(hData)) queueHistory = hData;
  syncQueueHighWaterMark();
  if (Array.isArray(qData)) {
    qrSessions = qData.map(r => ({
      id: r.id,
      invoiceNumber: r.invoice_number || '',
      nationalId: r.national_id || '',
      items: r.items || [],
      createdAt: r.created_at
    }));
  }
  attachmentsByPatient = {};
  if (Array.isArray(aData)) {
    for (const att of aData) {
      if (!attachmentsByPatient[att.patient_id]) attachmentsByPatient[att.patient_id] = [];
      attachmentsByPatient[att.patient_id].push(att);
    }
  }
  refreshAllViews();
  if (activeAttachPatientId) renderAttachGallery();
}

function subscribeSupabaseRealtime() {
  if (!supabaseClient || !currentUser) return;
  supabaseClient.channel(`mirs-realtime-${currentUser.id}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'mirs_patients', filter: `pharmacy_id=eq.${currentUser.id}` }, () => loadFromSupabase())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'mirs_queue_history', filter: `pharmacy_id=eq.${currentUser.id}` }, () => loadFromSupabase())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'mirs_qr_sessions', filter: `pharmacy_id=eq.${currentUser.id}` }, () => loadFromSupabase())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'mirs_attachments', filter: `pharmacy_id=eq.${currentUser.id}` }, () => loadFromSupabase())
    .subscribe();
}

function mapDbPatient(row) {
  return {
    id: row.id,
    nationalId: row.national_id || '',
    patientName: row.patient_name || '',
    phoneNumber: row.phone_number || '',
    approvalNumber: row.approval_number || '',
    policyNumber: row.policy_number || '',
    insuranceCompany: typeof normalizeInsuranceCompanyName === 'function' ? normalizeInsuranceCompanyName(row.insurance_company || '') : (row.insurance_company || ''),
    policyStartDate: row.policy_start_date || '',
    policyEndDate: row.policy_end_date || '',
    policyBeneficiary: row.policy_beneficiary || '',
    policyBeneficiaryNumber: row.policy_beneficiary_number || '',
    policyClass: row.policy_class || '',
    policyNetwork: row.policy_network || '',
    policyDeductible: row.policy_deductible || '',
    policyMaxLimit: row.policy_max_limit || '',
    policyUploadDate: row.policy_upload_date || '',
    invoiceNumber: row.invoice_number || '',
    dispensingDate: row.dispensing_date || '',
    refillPeriod: row.refill_period || 28,
    nextRefillDate: row.next_refill_date || '',
    generalNote: row.general_note || '',
    approvalsList: row.approvals_list || [],
    drugsList: row.drugs_list || [],
    inQueue: !!row.in_queue,
    queueNumber: row.queue_number || null,
    cardColor: row.cardcolor || '#ffffff',
    sensorReminder: row.sensor_reminder || '',
    imported: !!row.imported,
    isBlocked: !!row.is_blocked,
    createdAt: row.created_at || new Date().toISOString()
  };
}

function buildPatientPayload(p) {
  return {
    id: p.id,
    pharmacy_id: currentUser.id,
    national_id: p.nationalId,
    patient_name: p.patientName,
    phone_number: p.phoneNumber,
    approval_number: p.approvalNumber,
    policy_number: p.policyNumber,
    insurance_company: p.insuranceCompany,
    policy_start_date: p.policyStartDate || null,
    policy_end_date: p.policyEndDate || null,
    policy_beneficiary: p.policyBeneficiary || '',
    policy_beneficiary_number: p.policyBeneficiaryNumber || '',
    policy_class: p.policyClass || '',
    policy_network: p.policyNetwork || '',
    policy_deductible: p.policyDeductible || '',
    policy_max_limit: p.policyMaxLimit || '',
    policy_upload_date: p.policyUploadDate || '',
    invoice_number: p.invoiceNumber,
    dispensing_date: p.dispensingDate || null,
    refill_period: Math.min(84, Number(p.refillPeriod) || 28),
    next_refill_date: p.nextRefillDate || null,
    general_note: p.generalNote,
    approvals_list: p.approvalsList || [],
    drugs_list: p.drugsList || [],
    in_queue: !!p.inQueue,
    queue_number: p.queueNumber || null,
    cardcolor: p.cardColor || '#ffffff',
    sensor_reminder: p.sensorReminder || '',
    imported: !!p.imported,
    is_blocked: !!p.isBlocked,
    updated_at: new Date().toISOString()
  };
}

async function persistPatient(p) {
  if (!currentUser || !supabaseClient) return;
  await supabaseClient.from('mirs_patients').upsert(buildPatientPayload(p), { onConflict: 'id' });
}

async function persistPatientsBatch(records) {
  if (!currentUser || !supabaseClient || !records.length) return;
  const payloads = records.map(buildPatientPayload);
  const { error } = await supabaseClient.from('mirs_patients').upsert(payloads, { onConflict: 'id' });
  if (error) throw error;
}

async function removePatientFromStorage(id) {
  patients = patients.filter(p => p.id !== id);
  if (supabaseClient) await supabaseClient.from('mirs_patients').delete().eq('id', id);
}

// ==================== 5. Navigation, Deep-Link Router & 1-Step Back ====================
const MIRS_VALID_TABS = new Set(['patients', 'add', 'dispensed', 'qrdata', 'history', 'data', 'acute']);

function getActiveTabName() {
  const activeBtn = document.querySelector('.nav-btn.active[data-tab]');
  if (activeBtn?.dataset?.tab) return activeBtn.dataset.tab;
  const activeSec = document.querySelector('.tab-content.active');
  return activeSec ? activeSec.id.replace(/-tab$/, '') : 'patients';
}

function parseMirsRouteFromUrl() {
  try {
    const sp = new URLSearchParams(window.location.search || '');
    let tab = (sp.get('tab') || '').trim().toLowerCase();
    let modal = (sp.get('modal') || '').trim().toLowerCase();
    const pid = (sp.get('pid') || '').trim();
    const nid = (sp.get('nid') || '').trim();
    const att = (sp.get('att') || '').trim();
    const filter = (sp.get('filter') || '').trim().toLowerCase();
    const q = (sp.get('q') || '').trim();
    const scanner = sp.get('scanner');

    if (tab === 'attachments' || (tab === 'files' && (nid || pid || att))) {
      modal = 'files';
      tab = 'patients';
    } else if (tab === 'files' || tab === 'refill-files') {
      tab = 'data';
    } else if (tab === 'queue') {
      tab = 'dispensed';
    } else if (tab === 'qrhub') {
      tab = 'qrdata';
    }
    if (scanner === '1' || tab === 'scanner') {
      modal = 'scanner';
      if (!MIRS_VALID_TABS.has(tab)) tab = 'patients';
    }
    if (tab && !MIRS_VALID_TABS.has(tab)) tab = 'patients';
    return { tab, filter, modal, pid, nid, att, q };
  } catch {
    return { tab: '', filter: '', modal: '', pid: '', nid: '', att: '', q: '' };
  }
}

function hasNonDefaultMirsRoute(route) {
  if (!route) return false;
  return !!(route.tab || route.filter || route.modal || route.pid || route.nid || route.att || route.q);
}

function buildMirsUrl(state = {}) {
  const sp = new URLSearchParams();
  const tab = state.tab || getActiveTabName() || 'patients';
  if (state.modal === 'files') {
    sp.set('tab', 'files');
    if (state.nid) sp.set('nid', state.nid);
    else if (state.pid) sp.set('pid', state.pid);
    if (state.att) sp.set('att', state.att);
  } else {
    sp.set('tab', tab);
    if (tab === 'patients' && state.filter) sp.set('filter', state.filter);
    if (state.modal) sp.set('modal', state.modal);
    if (state.pid) sp.set('pid', state.pid);
    if (state.nid) sp.set('nid', state.nid);
  }
  if (state.q) sp.set('q', state.q);
  const qs = sp.toString();
  return `${window.location.pathname}${qs ? '?' + qs : ''}`;
}

function pushMirsRoute(state = {}, replace = false) {
  if (window._isRestoringRoute || !window.history) return;
  const normalized = {
    tab: state.tab || getActiveTabName() || 'patients',
    filter: state.filter !== undefined ? state.filter : (state.tab === 'patients' ? currentFilter : ''),
    modal: state.modal || '',
    pid: state.pid || '',
    nid: state.nid || '',
    att: state.att || '',
    q: state.q || ''
  };
  const url = buildMirsUrl(normalized);
  const currentUrl = window.location.pathname + window.location.search;
  if (replace) {
    window.history.replaceState(normalized, '', url);
  } else if (url !== currentUrl) {
    window.history.pushState(normalized, '', url);
  }
}

function closeRoutedModalsSilently() {
  ['attachmentsModal', 'drugsManagerModal', 'chiCompareModal', 'imageLightboxModal'].forEach(id => {
    document.getElementById(id)?.classList.remove('open');
  });
  const scannerEl = document.getElementById('scannerModalOverlay');
  if (scannerEl?.classList.contains('open')) {
    if (typeof closeScannerModal === 'function') closeScannerModal();
    else scannerEl.classList.remove('open');
  }
}

function applyMirsRoute(route, opts = {}) {
  if (!route) return;
  window._isRestoringRoute = true;
  try {
    closeRoutedModalsSilently();
    const tab = MIRS_VALID_TABS.has(route.tab) ? route.tab : 'patients';
    if (tab === 'patients') {
      if (route.q !== undefined && route.q !== '') {
        const sEl = document.getElementById('searchInput');
        if (sEl) sEl.value = route.q;
      }
      if (route.pid && !route.modal && tab === 'patients') {
        window._mirsSharedPid = route.pid;
        const sEl = document.getElementById('searchInput');
        if (sEl && sEl.value) sEl.value = '';
        setFilter('all');
      } else {
        if (!route.pid) window._mirsSharedPid = '';
        setFilter(route.filter || 'today');
      }
    } else if (tab === 'qrdata' && route.q) {
      const qEl = document.getElementById('qrHubSearchInput');
      if (qEl) qEl.value = route.q;
    } else if (tab === 'history' && route.q) {
      const hEl = document.getElementById('historySearchInput');
      if (hEl) hEl.value = route.q;
    }
    switchTab(tab);

    if (route.modal === 'files') {
      let targetPid = route.pid;
      if (!targetPid && route.nid) {
        const matched = patients.find(x => (x.nationalId || '').trim() === route.nid);
        if (matched) targetPid = matched.id;
      }
      if (!targetPid && route.att) {
        for (const [pidKey, list] of Object.entries(attachmentsByPatient)) {
          if ((list || []).some(a => a.id === route.att)) { targetPid = pidKey; break; }
        }
      }
      if (targetPid || route.nid) {
        openAttachmentsModal(targetPid || `NID:${route.nid}`, '', { nationalId: route.nid, attId: route.att });
      }
    } else if (route.modal === 'drugs' && route.pid && typeof openDrugsManager === 'function') {
      openDrugsManager('patient', route.pid);
    } else if (route.modal === 'policy' && route.pid) {
      checkPatientPolicyFromCard(route.pid);
    } else if (route.modal === 'scanner' && typeof openScannerForTarget === 'function') {
      openScannerForTarget(route.pid ? 'patient' : 'standalone', route.pid || null);
    } else if (route.pid && !route.modal && tab === 'patients') {
      highlightSharedPatientCard(route.pid);
    }
  } finally {
    window._isRestoringRoute = false;
  }
  if (opts.replace) pushMirsRoute(route, true);
}

function initMirsRouter() {
  if (window._mirsRouterInit) return;
  window._mirsRouterInit = true;
  window.addEventListener('popstate', (ev) => {
    const state = ev.state && ev.state.tab ? ev.state : parseMirsRouteFromUrl();
    applyMirsRoute(state);
  });
}

window._dirtyTabs = { patients: true, dispensed: true, qrdata: true, history: true, acute: true };

function switchTab(tabName, opts = {}) {
  const safeTab = MIRS_VALID_TABS.has(tabName) ? tabName : 'patients';
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-btn[data-tab]').forEach(el => el.classList.remove('active'));
  document.getElementById(`${safeTab}-tab`)?.classList.add('active');
  document.querySelector(`.nav-btn[data-tab="${safeTab}"]`)?.classList.add('active');

  if (!window._isRestoringRoute) {
    pushMirsRoute({ tab: safeTab, filter: safeTab === 'patients' ? currentFilter : '' }, !!opts.replace);
  }

  if (window._dirtyTabs[safeTab] !== false) {
    window._dirtyTabs[safeTab] = false;
    requestAnimationFrame(() => {
      if (safeTab === 'dispensed') renderQueue();
      else if (safeTab === 'patients') renderPatients();
      else if (safeTab === 'qrdata') renderQrDataHub();
      else if (safeTab === 'history') renderHistoryTab();
      else if (safeTab === 'acute' && typeof renderAcuteTab === 'function') renderAcuteTab();
    });
  }
}

function closeModal(id) {
  const el = document.getElementById(id);
  const wasOpen = !!el?.classList.contains('open');
  el?.classList.remove('open');
  if (wasOpen && !window._isRestoringRoute && ['attachmentsModal', 'drugsManagerModal', 'chiCompareModal', 'scannerModalOverlay'].includes(id)) {
    const activeTab = getActiveTabName();
    pushMirsRoute({ tab: activeTab, filter: activeTab === 'patients' ? currentFilter : '' }, false);
  }
}

function initUniversalModalDismiss() {
  if (window._mirsUniversalModalDismissInit) return;
  window._mirsUniversalModalDismissInit = true;

  let mouseDownTarget = null;
  document.addEventListener('mousedown', (e) => {
    mouseDownTarget = e.target;
  });

  document.addEventListener('click', (e) => {
    const target = e.target;
    if (!target || target !== mouseDownTarget) return;
    if (target.id === 'scannerModalOverlay' && target.classList.contains('open')) {
      if (typeof closeScannerModal === 'function') closeScannerModal();
      else closeModal('scannerModalOverlay');
      return;
    }
    if ((target.classList.contains('mirs-modal-backdrop') || target.id === 'attachmentsModal') && target.classList.contains('open')) {
      closeModal(target.id);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const openModals = Array.from(document.querySelectorAll('.mirs-modal-backdrop.open, #attachmentsModal.open, #scannerModalOverlay.open'));
    if (!openModals.length) return;
    openModals.sort((a, b) => {
      const za = parseInt(getComputedStyle(a).zIndex, 10) || 0;
      const zb = parseInt(getComputedStyle(b).zIndex, 10) || 0;
      return zb - za;
    });
    const top = openModals[0];
    e.preventDefault();
    if (top.id === 'scannerModalOverlay' && typeof closeScannerModal === 'function') {
      closeScannerModal();
    } else if (top.id) {
      closeModal(top.id);
    }
  });
}

function showToast(msg) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'mirs-toast';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

function createProgressToast(initialMsg) {
  const container = document.getElementById('toastContainer') || document.body;
  if (!document.getElementById('mirsProgToastStyle')) {
    const st = document.createElement('style');
    st.id = 'mirsProgToastStyle';
    st.textContent = `
      @keyframes mirsSpin { to { transform: rotate(360deg); } }
      .mirs-prog-toast { display:flex; align-items:center; gap:12px; padding:12px 16px; min-width:260px; box-shadow:0 12px 30px rgba(0,0,0,0.22); transition:background .3s ease, border-color .3s ease; }
      .mirs-prog-ring { width:32px; height:32px; flex-shrink:0; position:relative; display:grid; place-items:center; }
      .mirs-prog-ring svg.spinning { animation: mirsSpin 1s linear infinite; }
    `;
    document.head.appendChild(st);
  }

  const C = 81.68;
  const el = document.createElement('div');
  el.className = 'mirs-toast mirs-prog-toast';
  el.innerHTML = `
    <div class="mirs-prog-ring">
      <svg class="spinning" width="32" height="32" viewBox="0 0 32 32">
        <circle cx="16" cy="16" r="13" fill="none" stroke="rgba(148,163,184,0.28)" stroke-width="3.5"/>
        <circle class="mirs-prog-arc" cx="16" cy="16" r="13" fill="none" stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * 0.75}" style="transition:stroke-dashoffset .3s ease, stroke .3s ease;"/>
      </svg>
      <span class="mirs-prog-icon" style="position:absolute;font-size:10px;font-weight:900;"></span>
    </div>
    <span class="mirs-prog-text" style="font-weight:700;font-size:13px;"></span>
  `;
  el.querySelector('.mirs-prog-text').textContent = initialMsg;
  container.appendChild(el);

  const svg = el.querySelector('svg');
  const arc = el.querySelector('.mirs-prog-arc');
  const icon = el.querySelector('.mirs-prog-icon');
  const txt = el.querySelector('.mirs-prog-text');

  return {
    setProgress(pct, msg) {
      const clamped = Math.max(5, Math.min(98, pct));
      arc.style.strokeDashoffset = String(C * (1 - clamped / 100));
      arc.style.stroke = clamped >= 70 ? '#0ea5e9' : '#f59e0b';
      icon.textContent = `${Math.round(clamped)}%`;
      if (msg) txt.textContent = msg;
    },
    succeed(msg) {
      svg.classList.remove('spinning');
      arc.style.strokeDashoffset = '0';
      arc.style.stroke = '#10b981';
      icon.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>`;
      txt.textContent = msg;
      setTimeout(() => el.remove(), 3500);
    },
    fail(msg) {
      svg.classList.remove('spinning');
      arc.style.strokeDashoffset = '0';
      arc.style.stroke = '#ef4444';
      icon.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>`;
      txt.textContent = msg;
      setTimeout(() => el.remove(), 4500);
    }
  };
}

function showCssArtConfirm(title, message) {
  return new Promise((resolve) => {
    const modal = document.getElementById('cssArtConfirmModal');
    if (!modal) return resolve(window.confirm(message));
    document.getElementById('cssArtConfirmTitle').textContent = title || t('confirmBtn');
    document.getElementById('cssArtConfirmMsg').textContent = message || '';
    modal.classList.add('open');

    const okBtn = document.getElementById('cssArtOkBtn');
    const cancelBtn = document.getElementById('cssArtCancelBtn');
    const cleanup = (result) => {
      modal.classList.remove('open');
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      resolve(result);
    };
    okBtn.onclick = () => cleanup(true);
    cancelBtn.onclick = () => cleanup(false);
  });
}

function getRefillCountdown(nextRefillDate) {
  if (!nextRefillDate) return { cls: 'upcoming', label: '—' };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(nextRefillDate + 'T00:00:00');
  const diff = Math.ceil((target - today) / 86400000);
  if (diff === 0) return { cls: 'due', label: currentLang === 'ar' ? 'مستحق اليوم!' : 'Due Today!' };
  if (diff < 0) return { cls: 'overdue', label: currentLang === 'ar' ? `متأخر ${Math.abs(diff)} يوم` : `Overdue ${Math.abs(diff)}d` };
  return { cls: 'upcoming', label: currentLang === 'ar' ? `باقي ${diff} يوم` : `In ${diff} Days` };
}

// ==================== 6. Insurance Policy CHI Check & Compare (In-Page Vercel API) ====================
function verifyInsurancePolicyAPI() {
  const nationalId = document.getElementById('nationalId').value.trim();
  if (!nationalId) {
    return showToast(currentLang === 'ar' ? 'أدخل رقم الهوية / الإقامة أولاً' : 'Enter National / Iqama ID first');
  }

  chiTargetPatientId = null;
  chiActiveNationalId = nationalId;
  openChiCompareModal({
    policyNumber: document.getElementById('policyNumber').value.trim(),
    insuranceCompany: normalizeInsuranceCompanyName(document.getElementById('insuranceCompany').value.trim()),
    policyStartDate: document.getElementById('policyStartDate').value,
    policyEndDate: document.getElementById('policyEndDate').value,
    nationalId
  }, true, currentLang === 'ar'
    ? 'تم فتح بوابة هيئة التأمين ونسخ رقم الهوية — الصقه ثم انسخ النتيجة واضغط Smart Paste Result:'
    : 'IA Portal opened & National ID copied — paste ID, copy result, then click Smart Paste Result:');
  openIaPortalWithId();
}

let chiTargetPatientId = null;
let chiActiveNationalId = '';
let chiActiveExtraMeta = {};

function showMirsPromptModal({ title = '', message = '', placeholder = '', defaultValue = '', isTextarea = false, inputMode = 'text', confirmText = '' } = {}) {
  return new Promise((resolve) => {
    let modal = document.getElementById('mirsCustomPromptModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'mirsCustomPromptModal';
      modal.className = 'mirs-modal-backdrop';
      modal.style.zIndex = '200070';
      document.body.appendChild(modal);
    }

    const ar = currentLang === 'ar';
    const okLbl = confirmText || (ar ? 'تأكيد' : 'Confirm');
    const cancelLbl = ar ? 'إلغاء' : 'Cancel';

    modal.innerHTML = `
      <div class="mirs-modal" style="max-width:460px; border-top-color: var(--orange-500);">
        <div class="card-header">
          <div class="card-title" style="color:var(--navy-900);">
            <i class="fa-solid fa-shield-halved" style="color:var(--orange-500);"></i>
            <span>${escapeHtml(title || (ar ? 'إدخال بيانات' : 'Input Required'))}</span>
          </div>
          <button type="button" class="btn btn-sm btn-outline" id="mirsPromptCloseBtn">✕</button>
        </div>
        ${message ? `<p style="font-size:0.86rem; color:var(--text-muted); font-weight:700; margin-bottom:10px;" class="bidi-text">${escapeHtml(message)}</p>` : ''}
        ${isTextarea
          ? `<textarea id="mirsPromptField" class="form-textarea ltr-code" rows="4" placeholder="${escapeAttr(placeholder)}">${escapeHtml(defaultValue)}</textarea>`
          : `<input type="text" id="mirsPromptField" class="form-input ltr-code" inputmode="${escapeAttr(inputMode)}" placeholder="${escapeAttr(placeholder)}" value="${escapeAttr(defaultValue)}" />`}
        <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:14px;">
          <button type="button" class="btn btn-outline" id="mirsPromptCancelBtn">${cancelLbl}</button>
          <button type="button" class="btn btn-orange" id="mirsPromptOkBtn">${okLbl}</button>
        </div>
      </div>`;

    const finish = (val) => {
      modal.classList.remove('open');
      resolve(val);
    };

    modal.classList.add('open');
    const field = document.getElementById('mirsPromptField');
    setTimeout(() => field?.focus(), 40);

    document.getElementById('mirsPromptCloseBtn').onclick = () => finish(null);
    document.getElementById('mirsPromptCancelBtn').onclick = () => finish(null);
    document.getElementById('mirsPromptOkBtn').onclick = () => finish(field?.value ?? '');
    if (!isTextarea && field) {
      field.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); finish(field.value); }
        else if (e.key === 'Escape') { e.preventDefault(); finish(null); }
      });
    }
  });
}

async function openQuickIaPolicyCheck() {
  const q = (document.getElementById('searchInput')?.value || '').trim();
  const match = q ? patients.find(p => p.nationalId === q || p.policyNumber === q || (p.patientName || '').toLowerCase() === q.toLowerCase()) : null;
  if (match) {
    checkPatientPolicyFromCard(match.id);
    return;
  }
  const typedRaw = /^\d{6,15}$/.test(q)
    ? q
    : await showMirsPromptModal({
        title: currentLang === 'ar' ? 'استعلام صلاحية البوليصة' : 'Check Insurance Policy',
        message: currentLang === 'ar' ? 'أدخل رقم الهوية / الإقامة للاستعلام:' : 'Enter National / Iqama ID to check:',
        placeholder: '10xxxxxxxx / 2xxxxxxxxx',
        inputMode: 'numeric',
        confirmText: currentLang === 'ar' ? 'استعلام وفتح البوابة' : 'Check & Open Portal'
      });
  const typed = (typedRaw || '').trim();
  if (!typed) return;
  const existing = patients.find(p => p.nationalId === typed);
  if (existing) {
    checkPatientPolicyFromCard(existing.id);
    return;
  }
  chiTargetPatientId = null;
  chiActiveNationalId = typed;
  openChiCompareModal({ policyNumber: '', insuranceCompany: '', policyStartDate: '', policyEndDate: '', nationalId: typed }, true, currentLang === 'ar'
    ? 'تم فتح بوابة هيئة التأمين ونسخ رقم الهوية — الصقه ثم انسخ النتيجة واضغط Smart Paste Result:'
    : 'IA Portal opened & National ID copied — paste ID, copy result, then click Smart Paste Result:', null);
  openIaPortalWithId();
}

let _iaPopupRef = null;
function openIaPortalFallbackWindow(w, h, left, top, hasExt) {
  const features = hasExt ? `popup=yes,width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes` : '';
  try {
    const winName = 'MIRS_IA_' + Date.now();
    _iaPopupRef = features
      ? window.open('https://www.ia.gov.sa/en/CheckHealthInsurance', winName, features)
      : window.open('https://www.ia.gov.sa/en/CheckHealthInsurance', winName);
    if (_iaPopupRef && typeof _iaPopupRef.focus === 'function') {
      _iaPopupRef.focus();
    } else if (!_iaPopupRef) {
      window.open('https://www.ia.gov.sa/en/CheckHealthInsurance', '_blank');
    }
  } catch {
    window.open('https://www.ia.gov.sa/en/CheckHealthInsurance', '_blank');
  }
}

function openIaPortalWithId() {
  const id = (chiActiveNationalId || document.getElementById('nationalId')?.value || '').trim();
  try { window.postMessage({ type: 'MIRS_SET_EXPECTED_ID', nationalId: id }, '*'); } catch {}
  if (id && typeof copyTextToClipboard === 'function') {
    copyTextToClipboard(id);
    showToast(currentLang === 'ar' ? `📋 تم نسخ الهوية (${id}) — الصقها في نافذة هيئة التأمين` : `📋 Copied ID (${id}) — paste in IA Portal`);
  }
  const hasExt = document.documentElement.dataset.mirsExtActive === '1';
  const installedVer = document.documentElement.dataset.mirsExtVersion || '0.0.0';
  const w = Math.min(920, Math.floor((window.screen?.availWidth || 1200) * 0.65));
  const h = Math.min(780, Math.floor((window.screen?.availHeight || 900) * 0.85));
  const left = Math.max(0, Math.floor(((window.screen?.availWidth || 1200) - w) / 2));
  const top = Math.max(0, Math.floor(((window.screen?.availHeight || 900) - h) / 2));

  if (hasExt && compareSemver(installedVer, '1.5.0') >= 0) {
    const requestId = 'ia_open_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    let settled = false;
    const onAck = (event) => {
      if (event?.source !== window || event?.data?.type !== 'MIRS_OPEN_IA_PORTAL_ACK') return;
      if (event.data.requestId !== requestId) return;
      settled = true;
      window.removeEventListener('message', onAck);
      if (!event.data.ok) {
        openIaPortalFallbackWindow(w, h, left, top, hasExt);
      }
    };
    window.addEventListener('message', onAck);
    try {
      window.postMessage({
        type: 'MIRS_OPEN_IA_PORTAL',
        requestId,
        nationalId: id,
        width: w,
        height: h,
        left,
        top
      }, '*');
    } catch {
      settled = true;
      window.removeEventListener('message', onAck);
      openIaPortalFallbackWindow(w, h, left, top, hasExt);
      return;
    }
    setTimeout(() => {
      if (settled) return;
      settled = true;
      window.removeEventListener('message', onAck);
      openIaPortalFallbackWindow(w, h, left, top, hasExt);
    }, 700);
    return;
  }

  openIaPortalFallbackWindow(w, h, left, top, hasExt);
}

function buildIaPolicyCardHtml({ company, policyNumber, nationalId, beneficiaryType, beneficiaryNumber, className, networkNum, deductible, maxLimit, uploadDate, startDate, endDate }) {
  const logoHtml = getInsuranceCompanyLogoHtml(company, 34);
  const ar = currentLang === 'ar';
  return `
    <div class="ia-policy-card">
      <div class="ia-policy-card-header">
        <div style="display:flex; align-items:center; gap:10px;">
          ${logoHtml}
          <div>
            <small style="display:block; font-size:0.7rem; opacity:0.85; font-weight:700;">${ar ? 'شركة التأمين' : 'Insurance Company'}</small>
            <strong style="font-size:1rem; font-weight:900;">${escapeHtml(company || (ar ? 'غير محددة' : 'Not Specified'))}</strong>
          </div>
        </div>
        <span class="badge" style="background:rgba(255,255,255,0.85); color:#14532d; font-weight:800;">MIRS • MonoInsurance</span>
      </div>
      <div class="ia-policy-card-body">
        <div class="ia-info-grid">
          <div class="ia-info-item"><small>${ar ? 'رقم الوثيقة' : 'Policy #'}</small><strong class="ltr-code">${escapeHtml(policyNumber || '—')}</strong></div>
          <div class="ia-info-item"><small>${ar ? 'رقم الشبكة' : 'Network #'}</small><strong class="ltr-code">${escapeHtml(networkNum || '—')}</strong></div>
          <div class="ia-info-item"><small>${ar ? 'نوع المستفيد' : 'Beneficiary'}</small><strong>${escapeHtml(beneficiaryType || 'Primary')}</strong></div>
          <div class="ia-info-item"><small>${ar ? 'نسبة التحمل' : 'Deductible'}</small><strong>${escapeHtml(deductible || '—')}</strong></div>
          <div class="ia-info-item"><small>${ar ? 'رقم المستفيد' : 'Beneficiary #'}</small><strong class="ltr-code">${escapeHtml(beneficiaryNumber || '—')}</strong></div>
          <div class="ia-info-item"><small>${ar ? 'رقم الهوية' : 'National ID'}</small><strong class="ltr-code">${escapeHtml(nationalId || '—')}</strong></div>
          <div class="ia-info-item"><small>${ar ? 'الحد الأقصى' : 'Max Limit'}</small><strong>${escapeHtml(maxLimit || '—')}</strong></div>
          <div class="ia-info-item"><small>${ar ? 'اسم الفئة' : 'Class'}</small><strong>${escapeHtml(className || '—')}</strong></div>
        </div>
        <div class="ia-timeline-box">
          <div style="font-size:0.75rem; color:#6b7280; font-weight:700; text-align:center;">${ar ? 'الجدول الزمني للوثيقة' : 'Policy Timeline'}</div>
          <div class="ia-timeline-track">
            <div class="ia-tl-step">
              <div class="ia-tl-dot">🕒</div>
              <small>${ar ? 'تاريخ الرفع' : 'Uploaded'}</small>
              <strong class="ltr-code">${escapeHtml(uploadDate || '—')}</strong>
            </div>
            <div class="ia-tl-step">
              <div class="ia-tl-dot active">▶</div>
              <small>${ar ? 'تاريخ الإصدار' : 'Start Date'}</small>
              <strong class="ltr-code">${escapeHtml(startDate || '—')}</strong>
            </div>
            <div class="ia-tl-step">
              <div class="ia-tl-dot">📅</div>
              <small>${ar ? 'تاريخ الانتهاء' : 'End Date'}</small>
              <strong class="ltr-code">${escapeHtml(endDate || '—')}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>`;
}

function refreshIaCardPreview() {
  const stage = document.getElementById('iaLiveCardStage');
  if (!stage) return;
  stage.innerHTML = buildIaPolicyCardHtml({
    company: document.getElementById('chiNewCompany')?.value.trim() || '',
    policyNumber: document.getElementById('chiNewPolicy')?.value.trim() || '',
    nationalId: chiActiveNationalId,
    startDate: document.getElementById('chiNewStart')?.value || '',
    endDate: document.getElementById('chiNewEnd')?.value || '',
    ...chiActiveExtraMeta
  });
}

function parseIaDateToIso(str) {
  if (!str) return '';
  const norm = String(str)
    .replace(/[\u0660-\u0669]/g, ch => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, ch => String(ch.charCodeAt(0) - 0x06F0))
    .trim();

  const isoMatch = norm.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;

  const dmyMatch = norm.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/);
  if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;

  const arMonths = {
    'يناير': '01', 'فبراير': '02', 'مارس': '03', 'أبريل': '04', 'ابريل': '04',
    'مايو': '05', 'يونيو': '06', 'يونية': '06', 'يوليو': '07', 'يولية': '07',
    'أغسطس': '08', 'اغسطس': '08', 'سبتمبر': '09', 'أكتوبر': '10', 'اكتوبر': '10',
    'نوفمبر': '11', 'ديسمبر': '12',
    'jan': '01', 'january': '01', 'feb': '02', 'february': '02', 'mar': '03', 'march': '03',
    'apr': '04', 'april': '04', 'may': '05', 'jun': '06', 'june': '06',
    'jul': '07', 'july': '07', 'aug': '08', 'august': '08', 'sep': '09', 'september': '09',
    'oct': '10', 'october': '10', 'nov': '11', 'november': '11', 'dec': '12', 'december': '12'
  };

  const wordMatch = norm.match(/(\d{1,2})\s+([\u0600-\u06FFA-Za-z]+)\s+(\d{4})/);
  if (wordMatch) {
    const mon = arMonths[wordMatch[2].toLowerCase()];
    if (mon) return `${wordMatch[3]}-${mon}-${wordMatch[1].padStart(2, '0')}`;
  }
  return '';
}

function parseIaPortalText(rawText) {
  const lines = String(rawText || '')
    .replace(/[\u0660-\u0669]/g, ch => String(ch.charCodeAt(0) - 0x0660))
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  const pickAfter = (labels) => {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const upperLine = line.toUpperCase();
      for (const lbl of labels) {
        const upperLbl = lbl.toUpperCase();
        if (upperLine === upperLbl || upperLine.startsWith(upperLbl + ':') || upperLine.startsWith(upperLbl + ' :')) {
          const inlineVal = line.slice(lbl.length).replace(/^[\s:]+/, '').trim();
          if (inlineVal) return inlineVal;
          if (i + 1 < lines.length) return lines[i + 1];
        }
      }
    }
    return '';
  };

  const rawCompany = pickAfter(['شركة التأمين', 'Insurance Company']);
  const company = typeof normalizeInsuranceCompanyName === 'function' ? normalizeInsuranceCompanyName(rawCompany) : rawCompany;
  const policyNumber = pickAfter(['رقم الوثيقة', 'Policy Number', 'Policy #']);
  const beneficiaryType = pickAfter(['نوع المستفيد', 'Beneficiary Type']);
  const beneficiaryNumber = pickAfter(['رقم المستفيد', 'Beneficiary Number', 'Beneficiary #']);
  const nationalId = pickAfter(['رقم الهوية', 'Identity Number', 'National ID']);
  const className = pickAfter(['اسم الفئة', 'Class Name', 'Class']);
  const networkNum = pickAfter(['رقم الشبكة', 'Network ID', 'Network Number', 'Network']);
  const deductible = pickAfter(['نسبة التحمل', 'Deductible Rate', 'Deductible']);
  const maxLimit = pickAfter(['الحد الأقصى', 'Max Limit', 'Maximum Limit']);
  const uploadRaw = pickAfter(['تاريخ الرفع', 'Upload Date']);
  const startRaw = pickAfter(['تاريخ الإصدار', 'Issue Date', 'Start Date']);
  const endRaw = pickAfter(['تاريخ الانتهاء', 'Expiry Date', 'End Date']);

  return {
    company,
    policyNumber,
    beneficiaryType,
    beneficiaryNumber,
    nationalId,
    className,
    networkNum,
    deductible,
    maxLimit,
    uploadDate: parseIaDateToIso(uploadRaw) || uploadRaw,
    startDate: parseIaDateToIso(startRaw),
    endDate: parseIaDateToIso(endRaw)
  };
}

async function smartPasteIaResult() {
  let clip = '';
  try {
    if (navigator.clipboard && navigator.clipboard.readText) {
      clip = await navigator.clipboard.readText();
    }
  } catch {}

  if (!clip || !/رقم الوثيقة|شركة التأمين|Policy Number|Insurance Company/i.test(clip)) {
    const pasted = await showMirsPromptModal({
      title: 'Smart Paste Result',
      message: currentLang === 'ar'
        ? 'انسخ الصفحة من بوابة هيئة التأمين (Ctrl+A ثم Ctrl+C) والصقها هنا:'
        : 'Copy the IA Portal result page (Ctrl+A then Ctrl+C) and paste here:',
      placeholder: 'Ctrl+V...',
      defaultValue: clip || '',
      isTextarea: true
    });
    clip = pasted || '';
  }
  if (!clip.trim()) return;

  applyParsedIaTextToModal(clip, false);
}

function applyParsedIaTextToModal(rawText, silent = false) {
  const parsed = parseIaPortalText(rawText);
  if (!parsed.company && !parsed.policyNumber && !parsed.endDate) {
    if (!silent) showToast(currentLang === 'ar' ? '⚠️ لم يتم التعرف على بيانات وثيقة في النص المنسوخ' : '⚠️ Could not detect policy fields in pasted text');
    return false;
  }

  if (parsed.policyNumber) document.getElementById('chiNewPolicy').value = parsed.policyNumber;
  if (parsed.company) document.getElementById('chiNewCompany').value = parsed.company;
  if (parsed.startDate) document.getElementById('chiNewStart').value = parsed.startDate;
  if (parsed.endDate) document.getElementById('chiNewEnd').value = parsed.endDate;
  if (!chiActiveNationalId && parsed.nationalId) chiActiveNationalId = parsed.nationalId;

  chiActiveExtraMeta = {
    beneficiaryType: parsed.beneficiaryType || chiActiveExtraMeta.beneficiaryType || 'Primary',
    beneficiaryNumber: parsed.beneficiaryNumber || chiActiveExtraMeta.beneficiaryNumber || '',
    className: parsed.className || chiActiveExtraMeta.className || '—',
    networkNum: parsed.networkNum || chiActiveExtraMeta.networkNum || '—',
    deductible: parsed.deductible || chiActiveExtraMeta.deductible || '—',
    maxLimit: parsed.maxLimit || chiActiveExtraMeta.maxLimit || '—',
    uploadDate: parsed.uploadDate || chiActiveExtraMeta.uploadDate || ''
  };

  refreshIaCardPreview();
  showToast(currentLang === 'ar' ? '✅ تم استخراج بيانات الوثيقة وتعبئة الحقول بنجاح!' : '✅ Policy details extracted & filled!');
  return true;
}

window.addEventListener('message', (event) => {
  if (event?.data?.type === 'MIRS_IA_RESULT_CAPTURED' && event.data.text) {
    const parsed = parseIaPortalText(event.data.text);
    const expectedId = String(chiActiveNationalId || '').replace(/\D/g, '');
    const incomingId = String(parsed.nationalId || '').replace(/\D/g, '');
    if (chiTargetPatientId && expectedId && incomingId && expectedId !== incomingId) {
      showToast(currentLang === 'ar'
        ? `⚠️ تم تجاهل نتيجة لهوية أخرى (${incomingId}) — المطلوب (${expectedId})`
        : `⚠️ Ignored result for different ID (${incomingId}) — expected (${expectedId})`);
      return;
    }

    const modal = document.getElementById('chiCompareModal');
    if (modal && !modal.classList.contains('open')) {
      if (parsed.nationalId) chiActiveNationalId = parsed.nationalId;
      openChiCompareModal({
        policyNumber: parsed.policyNumber || '',
        insuranceCompany: parsed.company || '',
        policyStartDate: parsed.startDate || '',
        policyEndDate: parsed.endDate || '',
        nationalId: parsed.nationalId || chiActiveNationalId || ''
      }, true, currentLang === 'ar' ? 'تم استلام بيانات الوثيقة تلقائياً من بوابة هيئة التأمين:' : 'Received policy details automatically from IA Portal:');
    }
    const ok = applyParsedIaTextToModal(event.data.text, true);
    if (ok) {
      applyChiPolicyUpdate({ keepOpen: true });
    }
    try { if (_iaPopupRef && !_iaPopupRef.closed) _iaPopupRef.close(); } catch {}
    try { window.focus(); } catch {}
  }
});

let _lastAutoClip = '';
window.addEventListener('focus', async () => {
  const modal = document.getElementById('chiCompareModal');
  if (!modal || !modal.classList.contains('open')) return;
  try {
    if (!navigator.clipboard || !navigator.clipboard.readText) return;
    const clip = await navigator.clipboard.readText();
    if (!clip || clip === _lastAutoClip) return;
    if (/رقم الوثيقة|شركة التأمين|Policy Number|Insurance Company/i.test(clip)) {
      _lastAutoClip = clip;
      const parsed = parseIaPortalText(clip);
      const expectedId = String(chiActiveNationalId || '').replace(/\D/g, '');
      const incomingId = String(parsed.nationalId || '').replace(/\D/g, '');
      if (chiTargetPatientId && expectedId && incomingId && expectedId !== incomingId) {
        showToast(currentLang === 'ar'
          ? `⚠️ النتيجة في الحافظة تخص هوية أخرى (${incomingId}) — المطلوب (${expectedId})`
          : `⚠️ Clipboard result is for different ID (${incomingId}) — expected (${expectedId})`);
        return;
      }
      if (applyParsedIaTextToModal(clip, true)) {
        applyChiPolicyUpdate({ keepOpen: true });
      }
    }
  } catch {}
});

function checkPatientPolicyFromCard(patientId) {
  const p = patients.find(x => x.id === patientId);
  if (!p) return;
  chiTargetPatientId = patientId;
  chiActiveNationalId = p.nationalId || '';
  openChiCompareModal({
    policyNumber: p.policyNumber || '',
    insuranceCompany: p.insuranceCompany || '',
    policyStartDate: p.policyStartDate || '',
    policyEndDate: p.policyEndDate || '',
    nationalId: p.nationalId || ''
  }, true, currentLang === 'ar'
    ? 'تم فتح بوابة هيئة التأمين ونسخ رقم الهوية — الصقه ثم انسخ النتيجة واضغط Smart Paste Result:'
    : 'IA Portal opened & National ID copied — paste ID, copy result, then click Smart Paste Result:', p);
  openIaPortalWithId();
}

function openChiCompareModal(chiData, isManualOrBlocked = false, reason = '', targetPatient = null) {
  if (!targetPatient) chiTargetPatientId = null;
  const curPol = targetPatient ? (targetPatient.policyNumber || '') : (document.getElementById('policyNumber')?.value.trim() || '');
  const curComp = targetPatient ? (targetPatient.insuranceCompany || '') : (document.getElementById('insuranceCompany')?.value.trim() || '');
  const curStart = targetPatient ? (targetPatient.policyStartDate || '') : (document.getElementById('policyStartDate')?.value || '');
  const curEnd = targetPatient ? (targetPatient.policyEndDate || '') : (document.getElementById('policyEndDate')?.value || '');
  chiActiveNationalId = targetPatient ? (targetPatient.nationalId || '') : (chiData.nationalId || document.getElementById('nationalId')?.value.trim() || '');
  chiActiveExtraMeta = {
    beneficiaryType: chiData.beneficiaryType || targetPatient?.policyBeneficiary || 'Primary',
    beneficiaryNumber: chiData.beneficiaryNumber || targetPatient?.policyBeneficiaryNumber || '',
    className: chiData.className || targetPatient?.policyClass || '—',
    networkNum: chiData.networkNum || targetPatient?.policyNetwork || '—',
    deductible: chiData.deductible || targetPatient?.policyDeductible || '—',
    maxLimit: chiData.maxLimit || targetPatient?.policyMaxLimit || '—',
    uploadDate: chiData.uploadDate || targetPatient?.policyUploadDate || ''
  };

  document.getElementById('chiNewPolicy').value = chiData.policyNumber || curPol || '';
  document.getElementById('chiNewCompany').value = chiData.insuranceCompany || curComp || '';
  document.getElementById('chiNewStart').value = chiData.policyStartDate || curStart || '';
  document.getElementById('chiNewEnd').value = chiData.policyEndDate || curEnd || '';

  const isDiff = !isManualOrBlocked && (
    (chiData.policyNumber && chiData.policyNumber !== curPol) ||
    (chiData.insuranceCompany && chiData.insuranceCompany !== curComp) ||
    (chiData.policyEndDate && chiData.policyEndDate !== curEnd)
  );

  document.getElementById('chiCompareBody').innerHTML = `
    <div id="iaLiveCardStage"></div>
    ${!isManualOrBlocked ? `
      <div class="badge ${isDiff ? 'badge-orange' : 'badge-navy'}" style="margin-bottom:6px; white-space:normal; line-height:1.4;">
        ${isDiff ? t('chiDiffWarn') : t('chiReviewOk')}
      </div>` : ''}`;
  refreshIaCardPreview();
  document.getElementById('chiCompareModal').classList.add('open');
}

async function applyChiPolicyUpdate(opts = {}) {
  const keepOpen = !!(opts && opts.keepOpen);
  const newPol = document.getElementById('chiNewPolicy').value.trim();
  const newComp = normalizeInsuranceCompanyName(document.getElementById('chiNewCompany').value.trim());
  const newStart = document.getElementById('chiNewStart').value;
  const newEnd = document.getElementById('chiNewEnd').value;

  if (chiTargetPatientId) {
    const p = patients.find(x => x.id === chiTargetPatientId);
    if (p) {
      p.policyNumber = newPol;
      p.insuranceCompany = newComp;
      p.policyStartDate = newStart;
      p.policyEndDate = newEnd;
      if (chiActiveExtraMeta.beneficiaryType && chiActiveExtraMeta.beneficiaryType !== '—') p.policyBeneficiary = chiActiveExtraMeta.beneficiaryType;
      if (chiActiveExtraMeta.beneficiaryNumber && chiActiveExtraMeta.beneficiaryNumber !== '—') p.policyBeneficiaryNumber = chiActiveExtraMeta.beneficiaryNumber;
      if (chiActiveExtraMeta.className && chiActiveExtraMeta.className !== '—') p.policyClass = chiActiveExtraMeta.className;
      if (chiActiveExtraMeta.networkNum && chiActiveExtraMeta.networkNum !== '—') p.policyNetwork = chiActiveExtraMeta.networkNum;
      if (chiActiveExtraMeta.deductible && chiActiveExtraMeta.deductible !== '—') p.policyDeductible = chiActiveExtraMeta.deductible;
      if (chiActiveExtraMeta.maxLimit && chiActiveExtraMeta.maxLimit !== '—') p.policyMaxLimit = chiActiveExtraMeta.maxLimit;
      if (chiActiveExtraMeta.uploadDate) p.policyUploadDate = chiActiveExtraMeta.uploadDate;
      await persistPatient(p);
      markCardPolicyUpdatedGlow(p.id);
      refreshAllViews();
    }
    if (!keepOpen) chiTargetPatientId = null;
  } else {
    document.getElementById('policyNumber').value = newPol;
    document.getElementById('insuranceCompany').value = newComp;
    document.getElementById('policyStartDate').value = newStart;
    document.getElementById('policyEndDate').value = newEnd;
    window._pendingFormPolicyMeta = { ...chiActiveExtraMeta };
    updatePolicyStatusPreview();
  }
  if (!keepOpen) {
    closeModal('chiCompareModal');
    showToast(currentLang === 'ar' ? '✅ تم تحديث بيانات البوليصة' : '✅ Policy data updated');
  } else {
    showToast(currentLang === 'ar' ? '✅ تم استلام وحفظ بيانات البوليصة تلقائياً!' : '✅ Policy data auto-saved!');
  }
}

function getPolicyStatus(startDate, endDate) {
  if (!endDate) return { state: 'unknown', label: currentLang === 'ar' ? 'غير محدد' : 'Not set', badgeClass: 'badge-navy', daysLeft: null };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(endDate + 'T00:00:00');
  const diffDays = Math.ceil((end - today) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return { state: 'expired', label: currentLang === 'ar' ? `منتهية منذ ${Math.abs(diffDays)} يوم` : `Expired ${Math.abs(diffDays)}d ago`, badgeClass: 'badge-red', daysLeft: diffDays };
  if (diffDays <= 15) return { state: 'expiring', label: currentLang === 'ar' ? `تنتهي خلال ${diffDays} يوم` : `Expires in ${diffDays}d`, badgeClass: 'badge-amber', daysLeft: diffDays };
  return { state: 'active', label: currentLang === 'ar' ? `سارية (${diffDays} يوم)` : `Active (${diffDays}d left)`, badgeClass: 'badge-emerald', daysLeft: diffDays };
}

function updatePolicyStatusPreview() {
  const start = document.getElementById('policyStartDate').value;
  const end = document.getElementById('policyEndDate').value;
  const st = getPolicyStatus(start, end);
  const el = document.getElementById('policyStatusPreview');
  el.className = `badge ${st.badgeClass}`;
  el.textContent = st.label;
}

// ==================== 7. Add / Edit Insurance Form (28d/Month, Max 84d) ====================
function setTodayDate(inputId, triggerRecalc) {
  const el = document.getElementById(inputId);
  if (!el) return;
  el.value = new Date().toISOString().split('T')[0];
  if (triggerRecalc) calculateNextRefill();
}

function selectRefill(days) {
  // Enforce 28-day month steps, max 3 months (84 days)
  const clamped = Math.min(84, Math.max(28, Number(days) || 28));
  selectedRefillDays = clamped;
  document.querySelectorAll('.refill-box').forEach(b => b.classList.remove('active'));
  document.querySelector(`.refill-box[data-days="${clamped}"]`)?.classList.add('active');
  calculateNextRefill();
}

function calculateNextRefill() {
  const disp = document.getElementById('dispensingDate').value;
  if (!disp) return;
  const d = new Date(disp + 'T00:00:00');
  d.setDate(d.getDate() + Math.min(84, Number(selectedRefillDays) || 28));
  document.getElementById('nextRefillDate').value = d.toISOString().split('T')[0];
}

function addApprovalField(num = '', note = '') {
  const box = document.getElementById('extraApprovalsContainer');
  const row = document.createElement('div');
  row.className = 'form-grid extra-approval-row';
  row.style.cssText = 'background:var(--bg-page); padding:8px; border-radius:8px; border:1px solid var(--border);';
  row.innerHTML = `
    <input type="text" class="form-input ltr-code extra-apr-num" placeholder="Additional Approval #" value="${escapeAttr(num)}" />
    <div class="input-with-btn">
      <input type="text" class="form-input bidi-text extra-apr-note" placeholder="Approval Note" value="${escapeAttr(note)}" />
      <button type="button" class="btn btn-sm btn-danger" onclick="this.closest('.extra-approval-row').remove()">✕</button>
    </div>`;
  box.appendChild(row);
}

function renderFormDrugsPreview() {
  const box = document.getElementById('formDrugsPreview');
  if (!box) return;
  if (formDrugsList.length === 0) {
    box.textContent = currentLang === 'ar' ? 'لا توجد أدوية مرفقة بعد.' : 'No medications attached yet.';
    return;
  }
  box.innerHTML = formDrugsList.map((d, idx) => `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; background:#fff; padding:8px 10px; border-radius:8px; border:1px solid var(--border);">
      <div>
        <strong style="color:var(--navy-900);">${escapeHtml(d.name)}</strong>
        ${d.activeIngredient ? `<span class="badge badge-orange">${escapeHtml(d.activeIngredient)}</span>` : ''}
        ${d.qrs?.length ? `<span class="badge badge-navy">${d.qrs.length} QR</span>` : ''}
      </div>
      <button type="button" class="btn btn-sm btn-danger" onclick="formDrugsList.splice(${idx},1); renderFormDrugsPreview();">✕</button>
    </div>`).join('');
}

function resetPatientForm() {
  document.getElementById('patientForm').reset();
  document.getElementById('editingPatientId').value = '';
  pendingFormPatientId = null;
  document.getElementById('extraApprovalsContainer').innerHTML = '';
  formDrugsList = [];
  renderFormDrugsPreview();
  updateFormAttachCount();
  selectRefill(28);
  setTodayDate('dispensingDate', true);
  updatePolicyStatusPreview();
}

async function savePatientForm(e, alsoAddToQueue = false) {
  if (e) e.preventDefault();
  const nationalId = document.getElementById('nationalId').value.trim();
  const approvalNumber = document.getElementById('approvalNumber').value.trim();
  if (!nationalId) return showToast('National ID is required');

  const editId = document.getElementById('editingPatientId').value;
  const existing = editId ? patients.find(p => p.id === editId) : null;

  const extraApprovals = Array.from(document.querySelectorAll('.extra-approval-row')).map(r => ({
    approvalNumber: r.querySelector('.extra-apr-num').value.trim(),
    note: r.querySelector('.extra-apr-note').value.trim()
  })).filter(a => a.approvalNumber);

  const nextQNum = alsoAddToQueue
    ? (existing?.inQueue && existing?.queueNumber ? existing.queueNumber : getNextUniqueQueueNumber())
    : (existing?.queueNumber || null);

  const record = {
    id: existing?.id || pendingFormPatientId || crypto.randomUUID(),
    nationalId,
    patientName: document.getElementById('patientName').value.trim(),
    phoneNumber: document.getElementById('phoneNumber').value.trim(),
    approvalNumber,
    policyNumber: document.getElementById('policyNumber').value.trim(),
    insuranceCompany: normalizeInsuranceCompanyName(document.getElementById('insuranceCompany').value.trim()),
    policyStartDate: document.getElementById('policyStartDate').value,
    policyEndDate: document.getElementById('policyEndDate').value,
    policyBeneficiary: window._pendingFormPolicyMeta?.beneficiaryType || existing?.policyBeneficiary || '',
    policyBeneficiaryNumber: window._pendingFormPolicyMeta?.beneficiaryNumber || existing?.policyBeneficiaryNumber || '',
    policyClass: window._pendingFormPolicyMeta?.className || existing?.policyClass || '',
    policyNetwork: window._pendingFormPolicyMeta?.networkNum || existing?.policyNetwork || '',
    policyDeductible: window._pendingFormPolicyMeta?.deductible || existing?.policyDeductible || '',
    policyMaxLimit: window._pendingFormPolicyMeta?.maxLimit || existing?.policyMaxLimit || '',
    policyUploadDate: window._pendingFormPolicyMeta?.uploadDate || existing?.policyUploadDate || '',
    invoiceNumber: document.getElementById('invoiceNumber').value.trim(),
    dispensingDate: document.getElementById('dispensingDate').value,
    refillPeriod: Math.min(84, selectedRefillDays),
    nextRefillDate: document.getElementById('nextRefillDate').value,
    sensorReminder: '',
    generalNote: ensureMilkNoteIfNeeded(document.getElementById('generalNote').value.trim(), formDrugsList),
    approvalsList: extraApprovals,
    drugsList: [...formDrugsList],
    inQueue: alsoAddToQueue ? true : (existing?.inQueue || false),
    queueNumber: nextQNum,
    cardColor: existing?.cardColor || '#ffffff',
    imported: existing?.imported || false,
    isBlocked: existing?.isBlocked || false,
    createdAt: existing?.createdAt || new Date().toISOString()
  };

  if (existing) {
    patients = patients.map(p => p.id === existing.id ? record : p);
  } else {
    patients.unshift(record);
  }

  await persistPatient(record);
  window._pendingFormPolicyMeta = null;
  showToast(alsoAddToQueue ? `✅ Saved & Added to Queue (#${record.queueNumber})` : '✅ Insurance record saved');
  resetPatientForm();
  refreshAllViews();
  switchTab(alsoAddToQueue ? 'dispensed' : 'patients');
}

function editPatient(id) {
  const p = patients.find(x => x.id === id);
  if (!p) return;
  document.getElementById('editingPatientId').value = p.id;
  document.getElementById('nationalId').value = p.nationalId;
  document.getElementById('patientName').value = p.patientName;
  document.getElementById('phoneNumber').value = p.phoneNumber;
  document.getElementById('approvalNumber').value = p.approvalNumber;
  document.getElementById('policyNumber').value = p.policyNumber;
  document.getElementById('insuranceCompany').value = p.insuranceCompany;
  document.getElementById('policyStartDate').value = p.policyStartDate;
  document.getElementById('policyEndDate').value = p.policyEndDate;
  document.getElementById('invoiceNumber').value = p.invoiceNumber || '';
  renderFormInvoiceBarcode();
  document.getElementById('dispensingDate').value = p.dispensingDate;
  document.getElementById('nextRefillDate').value = p.nextRefillDate;
  document.getElementById('generalNote').value = p.generalNote || '';

  document.getElementById('extraApprovalsContainer').innerHTML = '';
  (p.approvalsList || []).forEach(a => addApprovalField(a.approvalNumber, a.note));
  formDrugsList = JSON.parse(JSON.stringify(p.drugsList || []));
  renderFormDrugsPreview();
  selectRefill(p.refillPeriod || 28);
  updatePolicyStatusPreview();
  switchTab('add');
}

// ==================== 8. Patients Tracker, Filters & Stats ====================
function setFilter(f) {
  currentFilter = f;
  document.querySelectorAll('.filter-chip').forEach(c => c.classList.toggle('active', c.dataset.filter === f));
  renderPatients();
  if (!window._isRestoringRoute && getActiveTabName() === 'patients') {
    pushMirsRoute({ tab: 'patients', filter: f });
  }
}

function clearFilters() {
  document.getElementById('searchInput').value = '';
  const compEl = document.getElementById('filterCompany');
  if (compEl) compEl.value = '';
  document.getElementById('filterDateFrom').value = '';
  document.getElementById('filterDateTo').value = '';
  setFilter('all');
}

function populateCompanyFilterDropdown() {
  const sel = document.getElementById('filterCompany');
  if (!sel) return;
  const prev = sel.value;
  const companies = Array.from(new Set(
    patients.map(p => (p.insuranceCompany || '').trim()).filter(Boolean)
  )).sort((a, b) => a.localeCompare(b));
  sel.innerHTML = `<option value="">${t('lblAllCompanies')}</option>` +
    companies.map(c => `<option value="${escapeAttr(c)}">${escapeHtml(c)}</option>`).join('');
  if (prev && companies.includes(prev)) sel.value = prev;
}

function refreshAllViews() {
  window._dirtyTabs = { patients: true, dispensed: true, qrdata: true, history: true, acute: true };
  const activeTab = typeof getActiveTabName === 'function' ? getActiveTabName() : 'patients';
  window._dirtyTabs[activeTab] = false;
  if (activeTab === 'patients') renderPatients();
  else if (activeTab === 'dispensed') renderQueue();
  else if (activeTab === 'qrdata') renderQrDataHub();
  else if (activeTab === 'history') renderHistoryTab();
  else if (activeTab === 'acute' && typeof renderAcuteTab === 'function') renderAcuteTab();
  else renderPatients();
  if (typeof renderImportBatches === 'function') renderImportBatches();
}

function renderPatients() {
  const todayStr = new Date().toISOString().split('T')[0];
  const weekLater = new Date();
  weekLater.setDate(weekLater.getDate() + 7);
  const weekStr = weekLater.toISOString().split('T')[0];

  document.getElementById('statTotal').textContent = patients.length;
  document.getElementById('statToday').textContent = patients.filter(p => p.nextRefillDate === todayStr && !p.isBlocked).length;
  document.getElementById('statUpcoming').textContent = patients.filter(p => p.nextRefillDate > todayStr && p.nextRefillDate <= weekStr && !p.isBlocked).length;
  document.getElementById('statOverdue').textContent = patients.filter(p => p.nextRefillDate && p.nextRefillDate < todayStr && !p.isBlocked).length;
  document.getElementById('statPolicyAlert').textContent = patients.filter(p => {
    const st = getPolicyStatus(p.policyStartDate, p.policyEndDate).state;
    return st === 'expired' || st === 'expiring';
  }).length;
  const statMilkEl = document.getElementById('statMilk');
  if (statMilkEl) statMilkEl.textContent = patients.filter(p => isMilkPatient(p)).length;

  populateCompanyFilterDropdown();
  const q = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
  const fComp = (document.getElementById('filterCompany')?.value || '').trim().toLowerCase();
  const dFrom = document.getElementById('filterDateFrom')?.value || '';
  const dTo = document.getElementById('filterDateTo')?.value || '';

  const filtered = patients.filter(p => {
    if (q && !patientMatchesSearch(p, q)) return false;
    if (fComp && (p.insuranceCompany || '').trim().toLowerCase() !== fComp) return false;
    if (dFrom && p.nextRefillDate < dFrom) return false;
    if (dTo && p.nextRefillDate > dTo) return false;

    const polState = getPolicyStatus(p.policyStartDate, p.policyEndDate).state;
    if (currentFilter === 'today') return p.nextRefillDate === todayStr && !p.isBlocked;
    if (currentFilter === 'upcoming') return p.nextRefillDate > todayStr && p.nextRefillDate <= weekStr && !p.isBlocked;
    if (currentFilter === 'overdue') return p.nextRefillDate && p.nextRefillDate < todayStr && !p.isBlocked;
    if (currentFilter === 'policy_expiring') return polState === 'expiring';
    if (currentFilter === 'policy_expired') return polState === 'expired';
    if (currentFilter === 'imported') return p.imported;
    if (currentFilter === 'milk') return isMilkPatient(p);
    if (currentFilter === 'blocked') return p.isBlocked;
    return true;
  });

  const container = document.getElementById('patientsContainer');

  if (currentFilter === 'imported') {
    const isAr = currentLang === 'ar';
    const savedBatches = getImportBatches();
    const byId = new Map(patients.map(p => [p.id, p]));
    const matchesSearchAndMeta = (p) => {
      if (!p) return false;
      if (q && !patientMatchesSearch(p, q)) return false;
      if (fComp && (p.insuranceCompany || '').trim().toLowerCase() !== fComp) return false;
      if (dFrom && p.nextRefillDate < dFrom) return false;
      if (dTo && p.nextRefillDate > dTo) return false;
      return true;
    };

    window._renderedImportBatches = {};
    const coveredNewIds = new Set();
    const importedItems = [];

    for (const b of savedBatches) {
      const bNewIds = (b.newIds || b.ids || []).filter(id => byId.has(id));
      const bActiveIds = (b.linkedActiveIds || []).filter(id => byId.has(id));
      const visibleNew = bNewIds.map(id => byId.get(id)).filter(matchesSearchAndMeta);
      const visibleActive = bActiveIds.map(id => byId.get(id)).filter(matchesSearchAndMeta);
      if (visibleNew.length === 0 && visibleActive.length === 0) continue;

      bNewIds.forEach(id => coveredNewIds.add(id));
      window._renderedImportBatches[b.batchId] = { newIds: bNewIds, linkedActiveIds: bActiveIds };

      const totalBatchCards = visibleNew.length + visibleActive.length;
      importedItems.push({
        type: 'header',
        html: `
        <div class="import-batch-group-header">
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span style="font-size:0.9rem; font-weight:900; color:#f8fafc;">📅 ${escapeHtml(b.uploadedAtFormatted || '')}</span>
            <span style="font-size:0.78rem; font-weight:700; color:#94a3b8;">📁 ${escapeHtml(b.fileName || 'Import.xlsx')}</span>
          </div>
          <div class="batch-header-pills">
            <span class="batch-pill-total">${totalBatchCards} ${isAr ? 'كارت' : 'CARDS'}</span>
            <span class="batch-pill-active">⚡ ${visibleActive.length} ${isAr ? 'نشط' : 'Active'}</span>
            <span class="batch-pill-new">✨ ${visibleNew.length} ${isAr ? 'جديد' : 'New'}</span>
            <button type="button" class="batch-btn-delete" onclick="deleteImportBatch('${escapeAttr(b.batchId)}')">
              <i class="fa-solid fa-trash"></i> ${isAr ? 'حذف الباتش' : 'DELETE BATCH'}
            </button>
          </div>
        </div>
      `
      });

      visibleNew.forEach(p => importedItems.push({ type: 'card', patient: p, opts: { isActiveBlue: false, batchRole: 'new' } }));
      visibleActive.forEach(p => importedItems.push({ type: 'card', patient: p, opts: { isActiveBlue: true, batchRole: 'active' } }));
    }

    const orphanImported = filtered.filter(p => p.imported && !coveredNewIds.has(p.id));
    if (orphanImported.length > 0) {
      const orphanIds = orphanImported.map(p => p.id);
      const orphanBatchId = 'AUTO_ORPHAN';
      window._renderedImportBatches[orphanBatchId] = { newIds: orphanIds, linkedActiveIds: [] };
      importedItems.push({
        type: 'header',
        html: `
        <div class="import-batch-group-header">
          <div>
            <div style="font-size:1rem; font-weight:900;">📁 ${isAr ? 'ملفات مستوردة أخرى' : 'Other Imported Records'}</div>
            <div style="font-size:0.75rem; margin-top:4px;"><span class="badge badge-emerald">🆕 ${orphanImported.length}</span></div>
          </div>
          <button type="button" class="btn btn-sm btn-danger" onclick="deleteImportBatch('${orphanBatchId}')">
            <i class="fa-solid fa-trash"></i> ${isAr ? 'مسح المجموعة' : 'Delete Group'}
          </button>
        </div>
      `
      });
      orphanImported.forEach(p => importedItems.push({ type: 'card', patient: p, opts: { isActiveBlue: false } }));
    }

    if (importedItems.length === 0) {
      const emptyMsg = isAr ? 'لا توجد حالات مستوردة مطابقة للفلتر الحالي.' : 'No matching imported records.';
      container.innerHTML = `<div class="card" style="grid-column:1/-1; text-align:center; padding:36px; color:var(--text-muted);">${emptyMsg}</div>`;
      return;
    }

    const IMPORTED_BATCH_SIZE = 30;
    const initialImported = importedItems.slice(0, IMPORTED_BATCH_SIZE);
    window._mirsPendingFiltered = { mode: 'imported', list: importedItems, weekStr, rendered: initialImported.length };

    let importedHtml = initialImported.map(it => it.type === 'header' ? it.html : renderPatientCardHtml(it.patient, weekStr, it.opts)).join('');
    if (importedItems.length > initialImported.length) {
      const rem = importedItems.length - initialImported.length;
      importedHtml += `<div id="mirsLoadMoreWrap" style="grid-column:1/-1; text-align:center; padding:16px;">
        <button type="button" class="btn btn-outline" onclick="loadMorePatientCards()" style="min-width:220px; font-weight:800;">
          ⬇️ ${isAr ? `عرض المزيد (${rem} متبقي)` : `Load More (${rem} remaining)`}
        </button>
      </div>`;
    }

    container.innerHTML = importedHtml;
    renderInlineInvoiceBarcodes();
    setupLoadMoreObserver();
    return;
  }

  if (filtered.length === 0 && !window._mirsSharedPid) {
    const emptyMsg = currentLang === 'ar' ? 'لا توجد حالات مطابقة للفلتر الحالي.' : 'No matching insurance records for current filter.';
    container.innerHTML = `<div class="card" style="grid-column:1/-1; text-align:center; padding:36px; color:var(--text-muted);">${emptyMsg}</div>`;
    return;
  }

  // If a shared ?pid= is active, pin that card to the very top so it renders immediately without loading all 250+ cards
  if (window._mirsSharedPid) {
    const sharedIdx = filtered.findIndex(x => x.id === window._mirsSharedPid);
    if (sharedIdx > 0) {
      const [sharedItem] = filtered.splice(sharedIdx, 1);
      filtered.unshift(sharedItem);
    } else if (sharedIdx === -1) {
      const fallbackItem = (patients || []).find(x => x.id === window._mirsSharedPid);
      if (fallbackItem) filtered.unshift(fallbackItem);
    }
  }

  if (filtered.length === 0) {
    const emptyMsg = currentLang === 'ar' ? 'لا توجد حالات مطابقة للفلتر الحالي.' : 'No matching insurance records for current filter.';
    container.innerHTML = `<div class="card" style="grid-column:1/-1; text-align:center; padding:36px; color:var(--text-muted);">${emptyMsg}</div>`;
    return;
  }

  const BATCH_SIZE = 40;
  const initialSlice = filtered.slice(0, BATCH_SIZE);
  window._mirsPendingFiltered = { list: filtered, weekStr, rendered: initialSlice.length };

  let outHtml = initialSlice.map(p => renderPatientCardHtml(p, weekStr, { isActiveBlue: false })).join('');
  if (filtered.length > initialSlice.length) {
    const rem = filtered.length - initialSlice.length;
    outHtml += `<div id="mirsLoadMoreWrap" style="grid-column:1/-1; text-align:center; padding:16px;">
      <button type="button" class="btn btn-outline" onclick="loadMorePatientCards()" style="min-width:220px; font-weight:800;">
        ⬇️ ${currentLang === 'ar' ? `عرض المزيد (${rem} متبقي)` : `Load More (${rem} remaining)`}
      </button>
    </div>`;
  }
  container.innerHTML = outHtml;
  renderInlineInvoiceBarcodes();
  setupLoadMoreObserver();
}

function loadMorePatientCards(renderAll = false) {
  const st = window._mirsPendingFiltered;
  const container = document.getElementById('patientsContainer');
  if (!st || !container || st.rendered >= st.list.length) return;
  const step = st.mode === 'imported' ? 30 : 40;
  const nextCount = renderAll ? st.list.length : Math.min(st.list.length, st.rendered + step);
  const slice = st.list.slice(st.rendered, nextCount);
  st.rendered = nextCount;

  const wrap = document.getElementById('mirsLoadMoreWrap');
  if (wrap) wrap.remove();

  const temp = document.createElement('div');
  temp.innerHTML = st.mode === 'imported'
    ? slice.map(it => it.type === 'header' ? it.html : renderPatientCardHtml(it.patient, st.weekStr, it.opts)).join('')
    : slice.map(p => renderPatientCardHtml(p, st.weekStr, { isActiveBlue: false })).join('');
  const frag = document.createDocumentFragment();
  while (temp.firstChild) frag.appendChild(temp.firstChild);
  container.appendChild(frag);

  if (st.rendered < st.list.length) {
    const rem = st.list.length - st.rendered;
    const moreDiv = document.createElement('div');
    moreDiv.id = 'mirsLoadMoreWrap';
    moreDiv.style.cssText = 'grid-column:1/-1; text-align:center; padding:16px;';
    moreDiv.innerHTML = `<button type="button" class="btn btn-outline" onclick="loadMorePatientCards()" style="min-width:220px; font-weight:800;">⬇️ ${currentLang === 'ar' ? `عرض المزيد (${rem} متبقي)` : `Load More (${rem} remaining)`}</button>`;
    container.appendChild(moreDiv);
    setupLoadMoreObserver();
  }
  renderInlineInvoiceBarcodes();
}

function setupLoadMoreObserver() {
  if (window._mirsLoadMoreObs) window._mirsLoadMoreObs.disconnect();
  const wrap = document.getElementById('mirsLoadMoreWrap');
  if (!wrap || typeof IntersectionObserver === 'undefined') return;
  window._mirsLoadMoreObs = new IntersectionObserver((entries) => {
    if (entries.some(e => e.isIntersecting)) {
      loadMorePatientCards(false);
    }
  }, { rootMargin: '300px' });
  window._mirsLoadMoreObs.observe(wrap);
}

function renderPatientCardHtml(p, weekStr, opts = {}) {
    const isActiveBlue = !!opts.isActiveBlue;
    const pol = getPolicyStatus(p.policyStartDate, p.policyEndDate);
    const totalQrs = (p.drugsList || []).reduce((s, d) => s + (d.qrs?.length || 0), 0);
    const acuteInfo = typeof analyzeDrugsAcute === 'function' ? analyzeDrugsAcute(p.drugsList || []) : { acuteCount: 0, total: 0, allAcute: false };
    const refillCd = getRefillCountdown(p.nextRefillDate);
    let cardStatusCls = 'card-future';
    if (refillCd.cls === 'due') cardStatusCls = 'card-due-today';
    else if (refillCd.cls === 'overdue') cardStatusCls = 'card-overdue';
    else if (p.nextRefillDate && p.nextRefillDate <= weekStr) cardStatusCls = 'card-upcoming-soon';

    const policyAlertHtml = getPolicyRefillWarning(p, pol);
    const glowMap = window._policyUpdatedGlowMap;
    const glowInfo = glowMap ? glowMap.get(p.id) : null;
    const isPolicyGlowing = !!(glowInfo && glowInfo.expiresAt > Date.now());
    const glowCls = isPolicyGlowing ? `card-policy-glow card-glow-c${glowInfo.colorIdx}` : '';
    const isBlockedRevealed = !!(p.isBlocked && window._revealedBlockedCards?.has(p.id));
    const cleanBlockReason = p.isBlocked
      ? String(p.generalNote || '').replace(/Branch:\s*[^|]+\|\s*Staff:\s*[^|]+(\|\s*)?/gi, '').trim()
      : '';

    const isSharedSpotlight = !!(window._mirsSharedPid && window._mirsSharedPid === p.id);
    const isMilkCard = typeof isMilkPatient === 'function' && isMilkPatient(p);

    return `
      <div class="patient-card ${cardStatusCls} ${p.imported && !isActiveBlue ? 'card-imported' : ''} ${isActiveBlue ? 'card-active-blue' : ''} ${acuteInfo.allAcute ? 'card-acute-all' : ''} ${isMilkCard ? 'card-milk' : ''} ${p.isBlocked ? 'is-blocked' : ''} ${isBlockedRevealed ? 'is-revealed' : ''} ${glowCls} ${isSharedSpotlight ? 'card-share-spotlight' : ''}" data-patient-id="${escapeAttr(p.id)}">
        <div class="patient-card-top">
          <div>
            <div style="font-weight:900; font-size:1.05rem; color:var(--navy-900);" class="bidi-text">
              ${escapeHtml(p.patientName || t('lblInsurancePatient'))}
            </div>
            <div style="font-size:0.8rem; color:var(--text-muted); display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-top:4px;">
              <span class="badge badge-navy copy-chip-btn" onclick="copyTextToClipboard('${escapeAttr(p.nationalId)}')" title="${t('btnCopy')}">
                🪪 <span class="ltr-code">${escapeHtml(p.nationalId)}</span> 📋
              </span>
              ${p.phoneNumber ? `<span class="badge badge-navy copy-chip-btn ltr-code" onclick="copyTextToClipboard('${escapeAttr(p.phoneNumber)}')" title="${t('btnCopy')}">📱 ${escapeHtml(p.phoneNumber)} 📋</span>` : ''}
            </div>
          </div>
          <div style="display:flex; gap:4px; flex-wrap:wrap; align-items:center;">
            ${isMilkCard ? `<span class="milk-card-badge">🥛 ${currentLang === 'ar' ? 'كارت حليب' : 'MILK'}</span>` : ''}
            ${isSharedSpotlight ? `<span class="badge badge-orange" style="border-width:1.5px; box-shadow:0 2px 6px rgba(249,115,22,0.2);">🔗 ${currentLang === 'ar' ? 'الكارت المشار إليه' : 'Shared Card'}</span>` : ''}
            ${isActiveBlue ? `<span class="active-blue-watermark">⚡ ACTIVE</span>` : (opts.batchRole === 'new' ? `<span class="badge" style="background:#16a34a; color:#fff;">✨ NEW</span>` : (p.imported ? `<span class="badge badge-navy">${t('lblImported').toUpperCase()}</span>` : ''))}
            ${isPolicyGlowing ? `<span class="policy-updated-glow-pill">✨ ${currentLang === 'ar' ? 'تم تحديث البوليصة' : 'Policy Updated'}</span>` : ''}
            ${p.inQueue ? `<span class="badge badge-orange">${t('lblQueueHash')}${p.queueNumber}</span>` : ''}
            ${p.isBlocked ? `<span class="badge badge-red">⛔ ${t('lblBlocked')}</span>` : ''}
          </div>
        </div>
        ${p.isBlocked ? `
          <div class="blocked-banner-bar">
            <div class="blocked-banner-reason bidi-text">
              <span>⛔</span>
              <span>${escapeHtml(cleanBlockReason || (currentLang === 'ar' ? 'هذا العميل محظور' : 'Blocked Patient'))}</span>
            </div>
            <div class="blocked-banner-actions">
              <button type="button" class="blocked-show-btn" onclick="toggleRevealBlockedCard('${p.id}')">
                ${isBlockedRevealed
                  ? (currentLang === 'ar' ? '🙈 إخفاء البيانات' : '🙈 Hide Data')
                  : (currentLang === 'ar' ? '👁️ إظهار البيانات' : '👁️ Show Data')}
              </button>
              <button type="button" class="blocked-unblock-btn" onclick="toggleBlockPatient('${p.id}')">
                🔓 ${t('btnUnblock')}
              </button>
            </div>
          </div>` : ''}
        <div class="card-blur-body" style="display:flex; flex-direction:column; gap:10px; flex:1;">

        <!-- Box 1: Distinct Editable Approval / Policy / Invoice Pills (with 1-Click Copy) -->
        <div class="card-codes-grid">
          <span class="apr-pill card-inline-field">
            <span>📋 ${t('lblAprShort')}</span>
            <input type="text" id="card-apr-${p.id}" value="${escapeAttr(p.approvalNumber || '')}" placeholder="—" oninput="markCardDirty('${p.id}')" />
            <span class="copy-chip-btn" onclick="copyTextToClipboard(document.getElementById('card-apr-${p.id}').value)" title="${t('btnCopy')}">📋</span>
          </span>
          <span class="pol-pill card-inline-field">
            <span>🛡️ ${t('lblPolShort')}</span>
            <input type="text" id="card-pol-${p.id}" value="${escapeAttr(p.policyNumber || '')}" placeholder="—" oninput="markCardDirty('${p.id}')" />
            <span class="copy-chip-btn" onclick="copyTextToClipboard(document.getElementById('card-pol-${p.id}').value)" title="${t('btnCopy')}">📋</span>
          </span>
          <span class="inv-pill card-inline-field">
            <span>🧾 ${t('lblInvShort')}</span>
            <input type="text" id="card-inv-${p.id}" value="${escapeAttr(p.invoiceNumber || '')}" placeholder="—" oninput="markCardDirty('${p.id}')" />
            <span class="copy-chip-btn" onclick="openInvoiceBarcodeModal(document.getElementById('card-inv-${p.id}').value, '${escapeAttr(p.patientName || '')}')" title="${currentLang === 'ar' ? 'عرض باركود الفاتورة' : 'Show Invoice Barcode'}"><i class="fa-solid fa-barcode"></i></span>
            <span class="copy-chip-btn" onclick="copyTextToClipboard(document.getElementById('card-inv-${p.id}').value)" title="${t('btnCopy')}">📋</span>
          </span>
        </div>

        <!-- Box 2: Insurance Policy Company + Logo + Check Button + Top-Fixed Days Circle + Capacity Pill + Dates -->
        <div class="mirs-policy-card-box ${pol.state}">
          <div class="mirs-policy-top-row">
            <div class="mirs-policy-left-meta">
              ${getInsuranceCompanyLogoHtml(p.insuranceCompany, 26)}
              <input type="text" id="card-comp-${p.id}" class="form-input bidi-text" autocomplete="off" style="padding:3px 8px; font-size:0.78rem; font-weight:800; width:145px; max-width:100%; background:rgba(255,255,255,0.9);"
                     placeholder="${t('phCompany')}" value="${escapeAttr(p.insuranceCompany || '')}"
                     onfocus="openPremiumCompanyDropdown(this)" oninput="openPremiumCompanyDropdown(this); markCardDirty('${p.id}');" />
              <span class="badge ${pol.badgeClass}">${pol.label}</span>
              <button type="button" class="btn btn-sm btn-primary" style="padding:3px 9px; font-size:0.72rem;" onclick="checkPatientPolicyFromCard('${p.id}')" title="${t('btnCheckPolicy')}">
                <i class="fa-solid fa-shield-halved"></i> ${t('btnCheckPolicy')}
              </button>
            </div>
            <div class="mirs-policy-circle-col">
              <div class="policy-days-circle ${pol.state} ${pol.daysLeft !== null && pol.daysLeft < 28 ? 'under28' : ''}" title="${t('lblDaysUnit')}">
                <span>${pol.daysLeft !== null ? pol.daysLeft : '—'}</span>
                <small>${pol.daysLeft !== null ? t('lblDaysUnit') : ''}</small>
              </div>
              ${(() => {
                if (pol.daysLeft === null) return '';
                const ar = currentLang === 'ar';
                if (pol.daysLeft < 0) return `<span class="pol-cap-pill cap-expired">🚫 ${ar ? 'منتهية' : 'EXPIRED'}</span>`;
                if (pol.daysLeft < 28) return `<span class="pol-cap-pill cap-1m">⏱️ ${ar ? 'شهر واحد فقط' : '1 MONTH ONLY'}</span>`;
                if (pol.daysLeft < 56) return `<span class="pol-cap-pill cap-2m">📅 ${ar ? 'حتى شهرين' : 'UP TO 2 MONTHS'}</span>`;
                return `<span class="pol-cap-pill cap-3m">✅ ${ar ? 'حتى 3 شهور' : 'UP TO 3 MONTHS'}</span>`;
              })()}
            </div>
          </div>
          <div id="card-comp-sug-${p.id}" style="display:flex; flex-wrap:wrap; gap:4px;"></div>
          <div class="policy-dates-grid" style="margin-top:0;">
            <div class="policy-date-box">
              <label>${t('lblPolicyStartCaps')}</label>
              <input type="date" id="card-pstart-${p.id}" value="${p.policyStartDate || ''}" onchange="markCardDirty('${p.id}')" />
            </div>
            <div class="policy-date-box">
              <label>${t('lblPolicyEndCaps')}</label>
              <input type="date" id="card-pend-${p.id}" value="${p.policyEndDate || ''}" onchange="markCardDirty('${p.id}')" />
            </div>
          </div>
          ${(p.policyBeneficiaryNumber || p.policyClass || p.policyDeductible || p.policyNetwork || p.policyMaxLimit) ? `
            <div style="display:flex; gap:5px; flex-wrap:wrap; font-size:0.7rem;">
              ${p.policyBeneficiaryNumber && p.policyBeneficiaryNumber !== '—' ? `<span class="badge badge-navy copy-chip-btn" onclick="copyTextToClipboard('${escapeAttr(p.policyBeneficiaryNumber)}')" title="${t('btnCopy')}">${currentLang === 'ar' ? 'رقم المستفيد:' : 'Ben #:'} <span class="ltr-code">${escapeHtml(p.policyBeneficiaryNumber)}</span> 📋</span>` : ''}
              ${p.policyClass && p.policyClass !== '—' ? `<span class="badge badge-navy">${currentLang === 'ar' ? 'الفئة:' : 'Class:'} ${escapeHtml(p.policyClass)}</span>` : ''}
              ${p.policyDeductible && p.policyDeductible !== '—' ? `<span class="badge badge-orange">${currentLang === 'ar' ? 'التحمل:' : 'Ded:'} ${escapeHtml(p.policyDeductible)}</span>` : ''}
              ${p.policyNetwork && p.policyNetwork !== '—' ? `<span class="badge badge-navy">${currentLang === 'ar' ? 'شبكة:' : 'Net:'} ${escapeHtml(p.policyNetwork)}</span>` : ''}
              ${p.policyMaxLimit && p.policyMaxLimit !== '—' ? `<span class="badge badge-emerald">${currentLang === 'ar' ? 'حد أقصى:' : 'Max:'} ${escapeHtml(p.policyMaxLimit)}</span>` : ''}
            </div>` : ''}
        </div>

        <!-- Box 4: Side-by-Side Dispensing Date & Refill Date + Full-Width 1M/2M/3M -->
        <div class="refill-countdown-box" style="flex-direction:column; align-items:stretch;">
          <div class="card-refill-top-row">
            <div class="card-refill-dates-grid">
              <div class="card-refill-date-col">
                <span>📅 ${t('lblDispShort')}</span>
                <input type="date" id="card-disp-${p.id}" class="form-input" style="padding:3px 6px; font-size:0.76rem; width:100%;" value="${p.dispensingDate || ''}" onchange="recalcCardFromDisp('${p.id}')" />
              </div>
              <div class="card-refill-date-col">
                <span>🔄 ${t('lblRefillShort')}</span>
                <input type="date" id="card-refill-${p.id}" class="form-input" style="padding:3px 6px; font-size:0.76rem; width:100%;" value="${p.nextRefillDate || ''}" onchange="markCardDirty('${p.id}')" />
                <input type="hidden" id="card-dur-${p.id}" value="${p.refillPeriod || 28}" />
              </div>
            </div>
            <span class="refill-days-pill ${refillCd.cls}" style="flex-shrink:0;">${refillCd.label}</span>
          </div>
          <div class="card-duration-pills full-width" id="card-durs-${p.id}">
            <button type="button" class="card-dur-btn ${Number(p.refillPeriod) === 28 ? 'active' : ''}" data-days="28" onclick="previewCardDuration('${p.id}', 28)">${t('lblMonthsShort1')}</button>
            <button type="button" class="card-dur-btn ${Number(p.refillPeriod) === 56 ? 'active' : ''}" data-days="56" onclick="previewCardDuration('${p.id}', 56)">${t('lblMonthsShort2')}</button>
            <button type="button" class="card-dur-btn ${Number(p.refillPeriod) === 84 ? 'active' : ''}" data-days="84" onclick="previewCardDuration('${p.id}', 84)">${t('lblMonthsShort3')}</button>
          </div>
        </div>

        <!-- Box 5: Clear Labeled Inline Quick Note Editor + Presets -->
        <div class="card-note-box">
          <div class="card-note-header">
            <span class="card-note-label">📝 ${currentLang === 'ar' ? 'الملاحظات (Notes):' : 'Pharmacist Note:'}</span>
            <div class="note-presets-bar" style="margin-bottom:0;">
              <button type="button" class="note-preset-chip rejected" onclick="appendCardNotePreset('${p.id}', 'Rejected')">❌ Rejected</button>
              <button type="button" class="note-preset-chip" onclick="appendCardNotePreset('${p.id}', 'Milk')">🥛 Milk</button>
              <button type="button" class="note-preset-chip" onclick="appendCardNotePreset('${p.id}', 'Insulin Sensor')">📟 Insulin Sensor</button>
              <button type="button" class="note-preset-chip" onclick="appendCardNotePreset('${p.id}', 'Insulin Pump')">💉 Insulin Pump</button>
            </div>
          </div>
          <div class="card-note-row">
            <input type="text" id="card-note-${p.id}" class="form-input bidi-text card-note-input"
                   placeholder="📝 ${t('phNotes')}" value="${escapeAttr(p.generalNote || '')}"
                   oninput="markCardDirty('${p.id}')" />
            <button type="button" class="btn btn-sm btn-outline card-note-clear-btn" onclick="clearCardNote('${p.id}')" title="${currentLang === 'ar' ? 'مسح الملاحظة' : 'Clear Note'}">✕</button>
          </div>
        </div>

        <!-- Always-Visible Status-Colored Confirm Bar -->
        ${(() => {
          const ar = currentLang === 'ar';
          let barCls = 'status-future';
          let pillCls = 'future';
          let statusLabel = ar ? 'مجدول' : 'Scheduled';
          if (p.isBlocked) {
            barCls = 'status-blocked';
            pillCls = 'blocked';
            statusLabel = ar ? '⛔ محظور' : '⛔ Blocked';
          } else if (refillCd.cls === 'overdue') {
            barCls = 'status-overdue';
            pillCls = 'overdue';
            statusLabel = ar ? `متأخر (${refillCd.text || 'Overdue'})` : `${refillCd.text || 'Overdue'}`;
          } else if (refillCd.cls === 'due') {
            barCls = 'status-due';
            pillCls = 'due';
            statusLabel = ar ? 'مستحق اليوم' : 'Due Today';
          } else if (p.nextRefillDate && p.nextRefillDate <= weekStr) {
            barCls = 'status-upcoming';
            pillCls = 'upcoming';
            statusLabel = ar ? `قريب (${refillCd.text || 'Upcoming'})` : `Upcoming (${refillCd.text || ''})`;
          }
          return `
        <div class="card-confirm-bar ${barCls}">
          <div class="card-confirm-meta">
            <span class="card-status-pill ${pillCls}">${escapeHtml(statusLabel)}</span>
            ${totalQrs ? `<span class="badge badge-navy">${totalQrs} QR</span>` : ''}
            ${acuteInfo.allAcute ? `<span class="acute-badge-all">🚨 ALL ACUTE (${acuteInfo.acuteCount}/${acuteInfo.total})</span>` : (acuteInfo.acuteCount > 0 ? `<span class="acute-badge-partial">⚠️ Acute: ${acuteInfo.acuteCount}/${acuteInfo.total}</span>` : '')}
          </div>
          <div style="display:flex; gap:6px; align-items:center;">
            <button type="button" class="btn btn-sm btn-outline" id="card-revert-${p.id}" style="display:none;" onclick="revertCardChanges('${p.id}')">↩️ ${t('btnRevert')}</button>
            <button type="button" class="css-art-confirm-btn ${p.imported ? 'pulse-imported' : ''}" id="card-confirm-btn-${p.id}" onclick="confirmCardChanges('${p.id}')">
              ✅ ${p.imported ? (ar ? 'تأكيد واعتماد' : 'Confirm & Verify') : t('btnConfirm')}
            </button>
          </div>
        </div>`;
        })()}

        <!-- Expandable Full Inline Edit Drawer (Name / Mobile / ID) -->
        <div class="inline-edit-drawer" id="inlineEdit-${p.id}">
          <div style="font-size:0.76rem; font-weight:800; color:var(--navy-900);">⚡ ${currentLang === 'ar' ? 'تعديل سريع للاسم / الجوال / الهوية' : 'Quick Edit Name / Mobile / ID'}</div>
          <div class="form-grid" style="grid-template-columns: 1fr 1fr; gap:6px;">
            <input type="text" id="ie-name-${p.id}" class="form-input bidi-text" style="padding:5px 8px; font-size:0.78rem;" placeholder="${t('lblPatientName')}" value="${escapeAttr(p.patientName || '')}" />
            <input type="text" id="ie-phone-${p.id}" class="form-input ltr-code" style="padding:5px 8px; font-size:0.78rem;" placeholder="${t('lblPhone')}" value="${escapeAttr(p.phoneNumber || '')}" />
            <input type="text" id="ie-id-${p.id}" class="form-input ltr-code" style="padding:5px 8px; font-size:0.78rem;" placeholder="${t('lblNationalId')}" value="${escapeAttr(p.nationalId || '')}" />
            <input type="text" id="ie-apr-${p.id}" class="form-input ltr-code" style="padding:5px 8px; font-size:0.78rem;" placeholder="${t('lblApproval')}" value="${escapeAttr(p.approvalNumber || '')}" />
            <input type="text" id="ie-pol-${p.id}" class="form-input ltr-code" style="padding:5px 8px; font-size:0.78rem;" placeholder="${t('lblPolicyNumber')}" value="${escapeAttr(p.policyNumber || '')}" />
            <input type="text" id="ie-inv-${p.id}" class="form-input ltr-code" style="padding:5px 8px; font-size:0.78rem;" placeholder="${t('lblInvoice')}" value="${escapeAttr(p.invoiceNumber || '')}" />
            <input type="text" id="ie-comp-${p.id}" class="form-input bidi-text" autocomplete="off" style="padding:5px 8px; font-size:0.78rem;" placeholder="${t('lblCompany')}" value="${escapeAttr(p.insuranceCompany || '')}" onfocus="openPremiumCompanyDropdown(this)" oninput="openPremiumCompanyDropdown(this)" />
            <div id="ie-comp-sug-${p.id}" style="grid-column:span 2; display:flex; flex-wrap:wrap; gap:4px;"></div>
            <input type="date" id="ie-pstart-${p.id}" class="form-input" style="padding:5px 8px; font-size:0.78rem;" title="${t('lblPolicyStart')}" value="${p.policyStartDate || ''}" />
            <input type="date" id="ie-pend-${p.id}" class="form-input" style="padding:5px 8px; font-size:0.78rem;" title="${t('lblPolicyEnd')}" value="${p.policyEndDate || ''}" />
          </div>
          <div style="display:flex; justify-content:flex-end; gap:6px;">
            <button type="button" class="btn btn-sm btn-outline" onclick="toggleCardInlineEdit('${p.id}')">${t('btnCancel')}</button>
            <button type="button" class="btn btn-sm btn-emerald" onclick="saveCardInlineEdit('${p.id}')">💾 ${t('btnSaveInline')}</button>
          </div>
        </div>

        <div class="card-actions-bar">
          <div class="card-actions-group">
            <button class="card-action-tile btn-card-drugs" onclick="openDrugsManager('patient', '${p.id}')" title="${t('dmTitle')}">
              <i class="fa-solid fa-pills"></i>
              ${(p.drugsList || []).length ? `<span class="tile-count-badge">${(p.drugsList || []).length}</span>` : ''}
            </button>
            <button class="card-action-tile btn-card-qr" onclick="openScannerForTarget('patient', '${p.id}')" title="${t('btnQR')}">
              <i class="fa-solid fa-qrcode"></i>
            </button>
            <button class="card-action-tile btn-card-files" onclick="openAttachmentsModal('${p.id}')" title="${t('attHeader')}">
              <i class="fa-solid fa-paperclip"></i>
              ${(() => { const fc = getAttachmentsForPatientOrNid(p.id, p.nationalId).length; return fc ? `<span class="tile-count-badge">${fc}</span>` : ''; })()}
            </button>
            <button class="card-action-tile ${p.isBlocked ? 'btn-card-unblock' : 'btn-card-block'}" onclick="toggleBlockPatient('${p.id}')" title="${p.isBlocked ? t('btnUnblock') : t('btnBlock')}">
              <i class="fa-solid ${p.isBlocked ? 'fa-unlock' : 'fa-ban'}"></i>
            </button>
            <button class="card-action-tile btn-card-edit" onclick="toggleCardInlineEdit('${p.id}')" title="${t('btnEdit')}">
              <i class="fa-solid fa-pen-to-square"></i>
            </button>
            <button class="card-action-tile btn-card-del" onclick="deletePatient('${p.id}')" title="${t('btnDelete')}">
              <i class="fa-solid fa-trash-can"></i>
            </button>
            <button class="card-action-tile btn-card-share" onclick="sharePatientCardLink('${p.id}')" title="${currentLang === 'ar' ? 'مشاركة الكارت' : 'Share Card'}">
              <i class="fa-solid fa-share-nodes"></i>
            </button>
          </div>
        </div>
        </div>
      </div>`;
}

function appendNotePreset(inputId, presetText) {
  const el = document.getElementById(inputId);
  if (!el) return;
  const cur = el.value.trim();
  if (cur.toLowerCase().includes(presetText.toLowerCase())) return;
  el.value = cur ? `${cur} | ${presetText}` : presetText;
}

// ==================== Milk Classification Helpers ====================
function isMilkDrug(d) {
  if (!d) return false;
  const meta = d.code && typeof resolveProductMeta === 'function' ? resolveProductMeta(d.code, d.name) : {};
  const clsText = [
    d.activeIngredient,
    d.category,
    d.class,
    d.itemClass,
    meta && meta.activeIngredient
  ].filter(Boolean).join(' ').toLowerCase();
  if (!clsText) return false;
  return /\bmilk\b/.test(clsText) || clsText.includes('milk formula');
}

function patientHasMilkDrug(p) {
  return !!(p && Array.isArray(p.drugsList) && p.drugsList.some(isMilkDrug));
}

function patientHasMilkNote(p) {
  if (!p) return false;
  const note = String(p.generalNote || '').toLowerCase();
  return /\bmilk\b/.test(note) || note.includes('حليب');
}

function isMilkPatient(p) {
  return patientHasMilkDrug(p) || patientHasMilkNote(p);
}

function ensureMilkNoteIfNeeded(noteStr, drugsList) {
  const base = String(noteStr || '').trim();
  const hasMilk = Array.isArray(drugsList) && drugsList.some(isMilkDrug);
  if (!hasMilk) return base;
  if (/\bmilk\b/i.test(base)) return base;
  return base ? `${base} | Milk` : 'Milk';
}

function patientMatchesSearch(p, q) {
  const extraNotes = Array.isArray(p.approvalsList)
    ? p.approvalsList.map(a => `${a.approvalNumber || ''} ${a.note || ''}`).join(' ')
    : '';
  const hay = `${p.nationalId || ''} ${p.patientName || ''} ${p.approvalNumber || ''} ${p.policyNumber || ''} ${p.invoiceNumber || ''} ${p.insuranceCompany || ''} ${p.phoneNumber || ''} ${p.generalNote || ''} ${extraNotes}`.toLowerCase();
  if (hay.includes(q)) return true;
  if ((q.includes('milk') || q.includes('حليب')) && patientHasMilkDrug(p)) return true;
  return false;
}

async function appendCardNotePreset(patientId, presetText) {
  const el = document.getElementById(`card-note-${patientId}`);
  const p = patients.find(x => x.id === patientId);
  const cur = (el ? el.value : (p?.generalNote || '')).trim();
  const nextVal = cur.toLowerCase().includes(presetText.toLowerCase())
    ? cur
    : (cur ? `${cur} | ${presetText}` : presetText);
  if (el) el.value = nextVal;
  if (p) {
    p.generalNote = nextVal;
    showToast(`📝 ${presetText}`);
    persistPatient(p).catch(err => console.error('Note sync error:', err));
  }
}

function clearCardNote(patientId) {
  const el = document.getElementById(`card-note-${patientId}`);
  const p = patients.find(x => x.id === patientId);
  if (el) el.value = '';
  if (p) {
    p.generalNote = '';
    showToast(currentLang === 'ar' ? '🗑️ تم مسح الملاحظة' : '🗑️ Note cleared');
    persistPatient(p).catch(err => console.error('Clear note sync error:', err));
  }
}

function renderInlineInvoiceBarcodes() {
  if (typeof JsBarcode === 'undefined') return;
  document.querySelectorAll('svg.inline-inv-barcode[data-inv]').forEach(svg => {
    const val = (svg.dataset.inv || '').trim();
    if (!val) return;
    try {
      JsBarcode(svg, val, {
        format: 'CODE128',
        width: 1.5,
        height: 30,
        displayValue: true,
        fontSize: 11,
        margin: 2,
        background: '#ffffff',
        lineColor: '#0f172a'
      });
    } catch (_) {}
  });
}

function renderFormInvoiceBarcode() {
  const input = document.getElementById('invoiceNumber');
  const wrap = document.getElementById('formInvoiceBarcodeWrap');
  const svg = document.getElementById('formInvoiceBarcode');
  if (!input || !wrap || !svg) return;
  const val = input.value.trim();
  if (!val || typeof JsBarcode === 'undefined') {
    wrap.style.display = 'none';
    return;
  }
  try {
    wrap.style.display = 'block';
    JsBarcode(svg, val, {
      format: 'CODE128',
      width: 1.8,
      height: 44,
      displayValue: true,
      fontSize: 13,
      margin: 4,
      background: '#ffffff',
      lineColor: '#0f172a'
    });
  } catch {
    wrap.style.display = 'none';
  }
}

function openInvoiceBarcodeModal(val, patientName = '') {
  const code = String(val || '').trim();
  if (!code) {
    showToast(currentLang === 'ar' ? '⚠️ لا يوجد رقم فاتورة لعرض الباركود' : '⚠️ No invoice number to generate barcode');
    return;
  }
  const modal = document.getElementById('invoiceBarcodeModal');
  const svg = document.getElementById('invBarcodeModalSvg');
  const nameEl = document.getElementById('invBarcodePatientName');
  const titleEl = document.getElementById('invBarcodeModalTitle');
  if (!modal || !svg) return;

  if (titleEl) titleEl.textContent = currentLang === 'ar' ? 'باركود رقم الفاتورة' : 'Invoice Barcode';
  if (nameEl) nameEl.textContent = patientName ? `👤 ${patientName}` : '';
  svg.dataset.val = code;

  if (typeof JsBarcode !== 'undefined') {
    try {
      JsBarcode(svg, code, {
        format: 'CODE128',
        width: 2.3,
        height: 75,
        displayValue: true,
        fontSize: 16,
        fontOptions: 'bold',
        margin: 8,
        background: '#ffffff',
        lineColor: '#000000'
      });
    } catch (e) {
      showToast('❌ Invalid barcode characters');
      return;
    }
  }
  modal.style.display = 'flex';
}

function closeInvoiceBarcodeModal() {
  const modal = document.getElementById('invoiceBarcodeModal');
  if (modal) modal.style.display = 'none';
}

function getAllowedPolicyMonths(daysLeft) {
  if (daysLeft === null) return 3;
  if (daysLeft <= 0) return 0;
  if (daysLeft <= 28) return 1;
  if (daysLeft <= 56) return 2;
  return 3;
}

function getPolicyRefillWarning(p, pol, overrideDays = null) {
  if (!p.policyEndDate || pol.daysLeft === null) return '';
  const daysLeft = pol.daysLeft;
  const maxMonths = getAllowedPolicyMonths(daysLeft);
  const selDays = Number(overrideDays || p.refillPeriod) || 28;
  const selMonths = Math.min(3, Math.max(1, Math.round(selDays / 28)));

  if (daysLeft <= 0) {
    const msg = currentLang === 'ar'
      ? `⛔ البوليصة منتهية (${p.policyEndDate}) — لا يمكن الصرف بالتأمين!`
      : `⛔ Policy Expired (${p.policyEndDate}) — Renew before dispensing!`;
    return `<div class="policy-capacity-meter warn"><div>${msg}</div></div>`;
  }

  const isOver = selMonths > maxMonths;
  const mLabel = (m) => currentLang === 'ar'
    ? (m === 1 ? 'شهر واحد' : m === 2 ? 'شهرين' : '3 شهور')
    : (m === 1 ? '1 Month' : m === 2 ? '2 Months' : '3 Months');

  const headline = isOver
    ? (currentLang === 'ar'
        ? `⚠️ تنبيه: البوليصة تسمح بـ ${mLabel(maxMonths)} فقط (متبقي ${daysLeft} يوم) — وليس ${mLabel(selMonths)}!`
        : `⚠️ Alert: Policy allows ${mLabel(maxMonths)} ONLY (${daysLeft}d left) — NOT ${mLabel(selMonths)}!`)
    : (currentLang === 'ar'
        ? `✅ متبقي ${daysLeft} يوم — البوليصة تسمح بالصرف حتى ${mLabel(maxMonths)}`
        : `✅ ${daysLeft}d left — Policy allows up to ${mLabel(maxMonths)}`);

  const segHtml = [1, 2, 3].map(m => {
    const allowed = m <= maxMonths;
    const isSelOver = !allowed && m === selMonths;
    const cls = isSelOver ? 'selected-warn' : (allowed ? 'allowed' : 'blocked');
    const icon = isSelOver ? '⚠️' : (allowed ? '✓' : '🔒');
    return `<div class="cap-seg ${cls}">${m}M ${icon}</div>`;
  }).join('');

  return `
    <div class="policy-capacity-meter ${isOver ? 'warn' : 'ok'}">
      <div class="bidi-text">${headline}</div>
      <div class="cap-segments">${segHtml}</div>
    </div>`;
}

function markCardDirty(id) {
  window._lastCardInteractionAt = Date.now();
  const rev = document.getElementById(`card-revert-${id}`);
  if (rev) rev.style.display = 'inline-flex';
  const btn = document.getElementById(`card-confirm-btn-${id}`);
  if (btn) btn.classList.add('pulse-imported');
}

function enhanceSearchInputsWithClearButton(root = document) {
  if (!root || !root.querySelectorAll) return;
  const inputs = root.querySelectorAll('input[type="text"], input[type="search"]');
  inputs.forEach(input => {
    if (input.dataset.hasClearBtn === '1') return;
    const id = (input.id || '').toLowerCase();
    const ph = (input.getAttribute('placeholder') || '').toLowerCase();
    const isSearch = input.type === 'search' || id.includes('search') || ph.includes('search') || ph.includes('بحث');
    if (!isSearch) return;

    input.dataset.hasClearBtn = '1';
    const wrap = document.createElement('div');
    wrap.className = 'mirs-search-clear-wrap' + (input.value ? ' has-value' : '');
    if (input.style.marginBottom) {
      wrap.style.marginBottom = input.style.marginBottom;
      input.style.marginBottom = '0';
    }
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mirs-search-clear-btn';
    btn.title = 'Clear Search';
    btn.setAttribute('aria-label', 'Clear Search');
    btn.textContent = '✕';
    wrap.appendChild(btn);

    const syncState = () => {
      wrap.classList.toggle('has-value', Boolean(input.value && input.value.length > 0));
    };
    input.addEventListener('input', syncState);
    btn.addEventListener('click', () => {
      input.value = '';
      syncState();
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => enhanceSearchInputsWithClearButton(document));
} else {
  enhanceSearchInputsWithClearButton(document);
}

function enhanceDateInputsWithTodayButton(root = document) {
  if (!root || !root.querySelectorAll) return;
  const inputs = root.querySelectorAll('input[type="date"]');
  inputs.forEach(input => {
    if (input.dataset.hasTodayBtn === '1') return;
    if (input.parentElement?.classList?.contains('date-with-today-wrap')) {
      input.dataset.hasTodayBtn = '1';
      return;
    }
    input.dataset.hasTodayBtn = '1';

    const wrap = document.createElement('div');
    wrap.className = 'date-with-today-wrap';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-today-t';
    btn.textContent = 'T';
    btn.title = currentLang === 'ar' ? 'تاريخ اليوم' : 'Today';
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const todayStr = typeof formatLocalYMD === 'function'
        ? formatLocalYMD(new Date())
        : new Date().toISOString().split('T')[0];
      input.value = todayStr;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const parent = input.parentNode;
    if (!parent) return;
    parent.insertBefore(wrap, input);
    wrap.appendChild(input);
    wrap.appendChild(btn);
  });
}

function initUniversalDateTodayButtons() {
  enhanceDateInputsWithTodayButton(document);
  if (window._mirsDateTodayObserver || !document.body) return;
  const obs = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType === 1) {
          if (node.matches && node.matches('input[type="date"]')) {
            enhanceDateInputsWithTodayButton(node.parentElement || document);
          } else if (node.querySelector && node.querySelector('input[type="date"]')) {
            enhanceDateInputsWithTodayButton(node);
          }
        }
      }
    }
  });
  obs.observe(document.body, { childList: true, subtree: true });
  window._mirsDateTodayObserver = obs;
}

function toggleRevealBlockedCard(id) {
  window._revealedBlockedCards = window._revealedBlockedCards || new Set();
  const card = document.querySelector(`.patient-card[data-patient-id="${CSS.escape(id)}"]`);
  if (window._revealedBlockedCards.has(id)) {
    window._revealedBlockedCards.delete(id);
    if (card) {
      card.classList.remove('is-revealed');
      const btn = card.querySelector('.blocked-show-btn');
      if (btn) btn.innerHTML = currentLang === 'ar' ? '👁️ إظهار البيانات' : '👁️ Show Data';
    }
  } else {
    window._revealedBlockedCards.add(id);
    if (card) {
      card.classList.add('is-revealed');
      const btn = card.querySelector('.blocked-show-btn');
      if (btn) btn.innerHTML = currentLang === 'ar' ? '🙈 إخفاء البيانات' : '🙈 Hide Data';
    }
  }
}

function setCardDateToday(id, field) {
  const todayStr = typeof formatLocalYMD === 'function' ? formatLocalYMD(new Date()) : new Date().toISOString().split('T')[0];
  if (field === 'disp') {
    const dispEl = document.getElementById(`card-disp-${id}`);
    if (!dispEl) return;
    dispEl.value = todayStr;
    recalcCardFromDisp(id);
  } else {
    const refillEl = document.getElementById(`card-refill-${id}`);
    if (!refillEl) return;
    refillEl.value = todayStr;
    markCardDirty(id);
  }
}

function recalcCardFromDisp(id) {
  const dispEl = document.getElementById(`card-disp-${id}`);
  const durEl = document.getElementById(`card-dur-${id}`);
  const refillEl = document.getElementById(`card-refill-${id}`);
  if (!dispEl || !dispEl.value || !refillEl) return;
  const days = Math.min(84, Number(durEl?.value) || 28);
  const d = new Date(dispEl.value + 'T00:00:00');
  d.setDate(d.getDate() + days);
  refillEl.value = d.toISOString().split('T')[0];
  markCardDirty(id);
}

function previewCardDuration(id, days) {
  window._lastCardInteractionAt = Date.now();
  const p = patients.find(x => x.id === id);
  if (!p) return;
  const dispVal = document.getElementById(`card-disp-${id}`)?.value || p.dispensingDate || new Date().toISOString().split('T')[0];
  const d = new Date(dispVal + 'T00:00:00');
  d.setDate(d.getDate() + days);

  document.getElementById(`card-refill-${id}`).value = d.toISOString().split('T')[0];
  document.getElementById(`card-dur-${id}`).value = String(days);
  document.querySelectorAll(`#card-durs-${id} .card-dur-btn`).forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.days) === days);
  });

  // Live-update the 3-Month Policy Capacity Meter
  const capEl = document.getElementById(`card-cap-${id}`);
  if (capEl) {
    const endVal = document.getElementById(`card-pend-${id}`)?.value || p.policyEndDate;
    const pol = getPolicyStatus(p.policyStartDate, endVal);
    capEl.innerHTML = getPolicyRefillWarning({ ...p, policyEndDate: endVal }, pol, days);
  }
  markCardDirty(id);
}

function revertCardChanges(id) {
  renderPatients();
  showToast('↩️ تم التراجع عن التعديلات');
}

async function confirmCardChanges(id) {
  const p = patients.find(x => x.id === id);
  if (!p) return;
  p.approvalNumber = document.getElementById(`card-apr-${id}`).value.trim();
  p.policyNumber = document.getElementById(`card-pol-${id}`).value.trim();
  const invEl = document.getElementById(`card-inv-${id}`);
  if (invEl) p.invoiceNumber = invEl.value.trim();
  p.insuranceCompany = document.getElementById(`card-comp-${id}`).value.trim();
  p.policyStartDate = document.getElementById(`card-pstart-${id}`).value;
  p.policyEndDate = document.getElementById(`card-pend-${id}`).value;
  p.dispensingDate = document.getElementById(`card-disp-${id}`).value || p.dispensingDate;
  p.nextRefillDate = document.getElementById(`card-refill-${id}`).value || p.nextRefillDate;
  p.refillPeriod = Math.min(84, Number(document.getElementById(`card-dur-${id}`).value) || p.refillPeriod || 28);
  p.generalNote = document.getElementById(`card-note-${id}`).value.trim();
  p.imported = false;
  await persistPatient(p);
  refreshAllViews();
  showToast('✅ تم تأكيد وحفظ التعديلات');
}

function renderCardCompChips(patientId) {
  const input = document.getElementById(`card-comp-${patientId}`);
  const box = document.getElementById(`card-comp-sug-${patientId}`);
  if (!input || !box) return;
  const q = (input.value || '').trim().toLowerCase();
  const matches = CHI_INSURANCE_COMPANIES.filter(c => !q || c.toLowerCase().includes(q)).slice(0, 6);
  box.innerHTML = matches.map(c => `
    <button type="button" class="card-dur-btn" style="font-size:0.68rem;"
            onclick="document.getElementById('card-comp-${patientId}').value='${escapeAttr(c)}'; document.getElementById('card-comp-sug-${patientId}').innerHTML=''; markCardDirty('${patientId}');">
      ${escapeHtml(c)}
    </button>`).join('');
}

function toggleCardInlineEdit(id) {
  document.getElementById(`inlineEdit-${id}`)?.classList.toggle('open');
}

async function saveCardInlineEdit(id) {
  const p = patients.find(x => x.id === id);
  if (!p) return;
  p.patientName = document.getElementById(`ie-name-${id}`).value.trim();
  p.phoneNumber = document.getElementById(`ie-phone-${id}`).value.trim();
  p.nationalId = document.getElementById(`ie-id-${id}`).value.trim() || p.nationalId;
  p.approvalNumber = document.getElementById(`ie-apr-${id}`).value.trim();
  p.policyNumber = document.getElementById(`ie-pol-${id}`).value.trim();
  const ieInv = document.getElementById(`ie-inv-${id}`);
  if (ieInv) p.invoiceNumber = ieInv.value.trim();
  p.insuranceCompany = document.getElementById(`ie-comp-${id}`).value.trim();
  p.policyStartDate = document.getElementById(`ie-pstart-${id}`).value;
  p.policyEndDate = document.getElementById(`ie-pend-${id}`).value;
  p.imported = false; // Reviewed & updated -> moves to its natural Refill Date color/group
  await persistPatient(p);
  refreshAllViews();
  showToast('✅ Card updated & moved to Refill schedule');
}

async function markImportedReviewed(id) {
  const p = patients.find(x => x.id === id);
  if (!p) return;
  p.imported = false;
  await persistPatient(p);
  refreshAllViews();
  showToast('✅ تم تأكيد المراجعة وتصنيف الكارت حسب موعد الـ Refill');
}

let blockTargetPatientId = null;

async function toggleBlockPatient(id) {
  const p = patients.find(x => x.id === id);
  if (!p) return;
  if (!p.isBlocked) {
    blockTargetPatientId = id;
    const cleanNote = String(p.generalNote || '').replace(/Branch:\s*[^|]+\|\s*Staff:\s*[^|]+(\|\s*)?/gi, '').trim();
    document.getElementById('cssArtBlockReasonInput').value = cleanNote;
    document.getElementById('cssArtBlockModal').classList.add('open');
  } else {
    p.isBlocked = false;
    refreshAllViews();
    showToast('🔓 تم فك الحظر عن العميل');
    persistPatient(p).catch(err => console.error('Unblock sync error:', err));
  }
}

async function confirmCssArtBlock() {
  const p = patients.find(x => x.id === blockTargetPatientId);
  if (!p) return closeModal('cssArtBlockModal');
  const reason = document.getElementById('cssArtBlockReasonInput').value.trim();
  p.isBlocked = true;
  if (reason) p.generalNote = reason;
  // Keep inQueue intact as requested (do NOT remove from Queue!)
  closeModal('cssArtBlockModal');
  blockTargetPatientId = null;
  refreshAllViews();
  showToast('⛔ تم حظر العميل مع بقائه في الطابور');
  persistPatient(p).catch(err => console.error('Block sync error:', err));
}

function showPatientFromQueue(id) {
  switchTab('patients');
  setFilter('all');
  document.getElementById('searchInput').value = patients.find(x => x.id === id)?.nationalId || '';
  renderPatients();
}

async function sharePatientCardLink(pid) {
  const ar = currentLang === 'ar';
  const p = (patients || []).find(x => x.id === pid);
  if (!p) return;

  const origin = window.location.origin;
  const atts = typeof getAttachmentsForPatientOrNid === 'function' ? getAttachmentsForPatientOrNid(p.id, p.nationalId) : [];
  const imgAtt = atts.find(a => {
    const ft = String(a?.fileType || a?.file_type || '').toLowerCase();
    const fn = String(a?.fileName || a?.file_name || a?.url || a?.file_url || '').toLowerCase();
    return ft.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)(\?|$)/i.test(fn);
  });

  let previewImg = imgAtt ? (imgAtt.url || imgAtt.file_url || '') : '';
  if (!previewImg && Array.isArray(p.drugsList) && p.drugsList.length) {
    for (const d of p.drugsList) {
      const meta = typeof resolveProductMeta === 'function' ? resolveProductMeta(d.code, d.name) : {};
      const candidate = d.imageUrl || meta.imageUrl || '';
      if (candidate) { previewImg = candidate; break; }
    }
  }
  if (!previewImg) previewImg = `${origin}/og-logo.png`;
  if (previewImg.startsWith('/')) previewImg = `${origin}${previewImg}`;

  const title = `${p.patientName || p.nationalId}${p.insuranceCompany ? ` (${p.insuranceCompany})` : ''} — MIRS`;
  const desc = [
    p.nationalId ? `ID: ${p.nationalId}` : '',
    p.approvalNumber ? `Apr: ${p.approvalNumber}` : '',
    p.nextRefillDate ? `Refill: ${p.nextRefillDate}` : ''
  ].filter(Boolean).join(' • ');

  const shareUrl = `${origin}/api/share?pid=${encodeURIComponent(p.id)}&title=${encodeURIComponent(title)}&desc=${encodeURIComponent(desc)}&img=${encodeURIComponent(previewImg)}`;

  if (navigator.share) {
    try {
      await navigator.share({ title, text: desc, url: shareUrl });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  try {
    await navigator.clipboard.writeText(shareUrl);
  } catch (_) {
    if (typeof copyTextToClipboard === 'function') copyTextToClipboard(shareUrl);
  }
  showToast(ar ? '🔗 تم نسخ رابط مشاركة الكارت' : '🔗 Card share link copied!');
}

function highlightSharedPatientCard(pid) {
  if (!pid) return;
  window._mirsSharedPid = pid;
  const ar = currentLang === 'ar';
  const target = (patients || []).find(x => x.id === pid);
  if (!target) {
    if (window._mirsInitialLoaded) {
      showToast(ar ? '⚠️ هذا الكارت غير تابع لهذه الصيدلية' : '⚠️ This card does not belong to this pharmacy');
    }
    return;
  }

  const sEl = document.getElementById('searchInput');
  if (sEl && sEl.value) sEl.value = '';
  if (currentFilter !== 'all' && typeof setFilter === 'function') {
    setFilter('all');
  }
  renderPatients();

  if (window._mirsScrolledPid === pid) return;
  window._mirsScrolledPid = pid;

  requestAnimationFrame(() => {
    setTimeout(() => {
      const cardEl = document.querySelector(`.patient-card[data-patient-id="${CSS.escape(pid)}"]`);
      if (cardEl) {
        cardEl.classList.add('card-share-spotlight');
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 60);
  });
}

async function deletePatient(id) {
  const ok = await showCssArtConfirm('Delete Record', 'حذف سجل التأمين هذا نهائياً؟\nDelete this insurance record permanently?');
  if (!ok) return;
  await removePatientFromStorage(id);
  refreshAllViews();
  showToast('🗑️ تم الحذف بنجاح');
}

async function deleteAllAcutePatients() {
  const ar = currentLang === 'ar';
  const acutePatients = (patients || []).filter(p => {
    const info = typeof analyzeDrugsAcute === 'function' ? analyzeDrugsAcute(p.drugsList || []) : { allAcute: false };
    return info.allAcute;
  });

  if (!acutePatients.length) {
    showToast(ar ? 'لا توجد فواتير كل أدويتها Acute حالياً' : 'No 100% Acute invoices found in current data.');
    return;
  }

  const ok = await showCssArtConfirm(
    ar ? 'مسح فواتير الـ Acute' : 'Delete All-Acute Invoices',
    ar
      ? `سيتم حذف ${acutePatients.length} فاتورة/سجل كل أدويتها Acute نهائياً من البيانات.\nهل أنت متأكد من المتابعة؟`
      : `Permanently delete ${acutePatients.length} invoice(s) whose drugs are 100% Acute?\nThis action cannot be undone.`
  );
  if (!ok) return;

  const ids = acutePatients.map(p => p.id).filter(Boolean);
  const idSet = new Set(ids);
  const prevPatients = patients.slice();
  patients = patients.filter(p => !idSet.has(p.id));
  renderPatients();
  if (typeof renderAcuteTab === 'function') renderAcuteTab();
  refreshAllViews();

  const prog = createProgressToast(ar ? `جاري مسح ${ids.length} فاتورة...` : `Deleting ${ids.length} invoice(s)...`);
  prog.setProgress(15);

  try {
    let hasError = false;
    if (supabaseClient && ids.length) {
      const chunkSize = 10;
      const chunks = [];
      for (let i = 0; i < ids.length; i += chunkSize) {
        chunks.push(ids.slice(i, i + chunkSize));
      }
      let doneCount = 0;
      await Promise.all(chunks.map(async (chunk) => {
        const { error } = await supabaseClient.from('mirs_patients').delete().in('id', chunk);
        if (error) {
          console.error('Bulk delete all-acute error:', error);
          hasError = true;
        }
        doneCount += chunk.length;
        const pct = Math.min(95, Math.round((doneCount / ids.length) * 80) + 15);
        prog.setProgress(pct, ar ? `جاري المسح... (${doneCount}/${ids.length})` : `Deleting... (${doneCount}/${ids.length})`);
      }));
    }

    if (hasError) {
      patients = prevPatients;
      refreshAllViews();
      prog.fail(ar ? 'حدث خطأ أثناء المسح من السيرفر' : 'Failed to delete some records from server');
      return;
    }

    prog.succeed(ar ? `تم مسح ${ids.length} فاتورة Acute بنجاح` : `Deleted ${ids.length} all-acute invoice(s)`);
  } catch (err) {
    console.error('deleteAllAcutePatients error:', err);
    patients = prevPatients;
    refreshAllViews();
    prog.fail(ar ? 'فشل المسح: ' + (err.message || 'خطأ غير متوقع') : 'Delete failed: ' + (err.message || 'Unknown error'));
  }
}

// ==================== 9. Dispensing Queue & History ====================
function getQueueHighWaterKey() {
  const pid = currentUser && currentUser.id ? currentUser.id : 'default';
  return `mirs_last_queue_num_${pid}`;
}

function getStoredQueueHighWater() {
  try {
    const v = parseInt(localStorage.getItem(getQueueHighWaterKey()) || '0', 10);
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

function recordQueueHighWater() {
  // High-water mark disabled: queue numbering strictly follows active queue max + 1.
  try {
    localStorage.removeItem(getQueueHighWaterKey());
  } catch {}
}

function syncQueueHighWaterMark() {
  let maxNum = 0;
  for (const x of patients) {
    if (!x.inQueue) continue;
    const qn = Number(x.queueNumber) || 0;
    if (qn > maxNum) maxNum = qn;
  }
  try {
    localStorage.removeItem(getQueueHighWaterKey());
  } catch {}
  return maxNum;
}

function getNextUniqueQueueNumber() {
  const maxNum = syncQueueHighWaterMark();
  return maxNum + 1;
}

async function updateQueueField(id, field, value) {
  const p = patients.find(x => x.id === id);
  if (!p) return;
  const cleanVal = String(value ?? '').trim();
  if (field === 'nationalId' && !cleanVal) {
    showToast(currentLang === 'ar' ? '⚠️ رقم الهوية لا يمكن أن يكون فارغاً' : '⚠️ National ID cannot be empty');
    renderQueue();
    return;
  }
  if ((p[field] || '') === cleanVal) return;
  p[field] = cleanVal;
  await persistPatient(p);
  refreshAllViews();
  showToast(currentLang === 'ar' ? '✅ تم التحديث وحفظ البيانات' : '✅ Updated & saved');
}

async function promptChangeQueueNumber(id) {
  const p = patients.find(x => x.id === id);
  if (!p) return;
  const ar = currentLang === 'ar';
  const oldNum = p.queueNumber;
  const raw = window.prompt(
    ar
      ? `تغيير رقم الانتظار للمريض (${p.patientName || p.nationalId})\nالرقم الحالي: #${oldNum}\nأدخل رقم الانتظار الجديد:`
      : `Change queue number for (${p.patientName || p.nationalId})\nCurrent: #${oldNum}\nEnter new queue number:`,
    String(oldNum || '')
  );
  if (raw === null) return;
  const newNum = parseInt(String(raw).trim(), 10);
  if (!Number.isFinite(newNum) || newNum <= 0) {
    showToast(ar ? '⚠️ أدخل رقم انتظار صحيح أكبر من 0' : '⚠️ Enter a valid positive queue number');
    return;
  }
  if (newNum === Number(oldNum)) return;

  const conflict = patients.find(x => x.id !== p.id && x.inQueue && Number(x.queueNumber) === newNum);
  if (conflict) {
    showToast(
      ar
        ? `⛔ رقم الانتظار #${newNum} مستخدم بالفعل للمريض (${conflict.patientName || conflict.nationalId})`
        : `⛔ Queue #${newNum} is already used by (${conflict.patientName || conflict.nationalId})`
    );
    return;
  }

  const ok = await showCssArtConfirm(
    ar ? 'تأكيد تغيير رقم الانتظار' : 'Confirm Queue Number Change',
    ar
      ? `هل تريد فعلاً تغيير رقم الانتظار للمريض (${p.patientName || p.nationalId})\nمن #${oldNum} إلى #${newNum}؟`
      : `Are you sure you want to change the queue number for (${p.patientName || p.nationalId})\nfrom #${oldNum} to #${newNum}?`
  );
  if (!ok) return;

  p.queueNumber = newNum;
  recordQueueHighWater(newNum);
  await persistPatient(p);
  refreshAllViews();
  showToast(
    ar
      ? `✅ تم تغيير رقم الانتظار من #${oldNum} إلى #${newNum} وحفظه`
      : `✅ Queue number changed from #${oldNum} to #${newNum} and saved`
  );
}

async function addToQueue(id, autoOpenPrint = false) {
  const p = patients.find(x => x.id === id);
  if (!p) return;
  if (p.inQueue) {
    showToast(`${currentLang === 'ar' ? 'موجود بالفعل في الطابور' : 'Already in queue'} (#${p.queueNumber})`);
    if (autoOpenPrint) openQueuePrintModal(p.id);
    return;
  }
  const ar = currentLang === 'ar';
  const ok = await showCssArtConfirm(
    ar ? 'تأكيد الإضافة للطابور' : 'Confirm Add to Queue',
    ar
      ? `هل تريد إضافة المريض (${p.patientName || p.nationalId}) إلى طابور الصرف؟`
      : `Add (${p.patientName || p.nationalId}) to the Dispensing Queue?`
  );
  if (!ok) return;
  p.inQueue = true;
  p.queueNumber = getNextUniqueQueueNumber();
  await persistPatient(p);
  refreshAllViews();
  showToast(p.isBlocked ? `⚠️ Added Blocked Patient to Queue #${p.queueNumber}` : `✅ Added to Queue #${p.queueNumber}`);
  if (autoOpenPrint) openQueuePrintModal(p.id);
}

async function addDueTodayToQueue() {
  const today = new Date().toISOString().split('T')[0];
  const due = patients.filter(p => p.nextRefillDate === today && !p.inQueue && !p.isBlocked);
  if (due.length === 0) {
    return showToast(currentLang === 'ar' ? 'لا توجد حالات مستحقة اليوم خارج الطابور' : 'No due-today records outside queue');
  }
  const title = currentLang === 'ar' ? 'تأكيد التحويل للطابور' : 'Confirm Send to Queue';
  const msg = currentLang === 'ar'
    ? `هل تريد إرسال (${due.length}) حالة مستحقة اليوم إلى طابور الصرف؟\n(ستبقى الكروت ظاهرة في مستحق اليوم لتتمكن من تعديل تاريخ الـ Refill بحرية)`
    : `Send (${due.length}) due-today record(s) to the Dispensing Queue?\n(Cards stay visible in Due Today so you can still edit their refill dates)`;
  const ok = await showCssArtConfirm(title, msg);
  if (!ok) return;

  for (const p of due) {
    p.inQueue = true;
    p.queueNumber = getNextUniqueQueueNumber();
    await persistPatient(p);
  }
  refreshAllViews();
  showToast(currentLang === 'ar' ? `✅ تم إرسال ${due.length} حالة إلى الطابور` : `✅ Added ${due.length} due records to Queue`);
}

let lastAddedQueueNumber = null;
let selectedQueueIds = new Set();
let lastRenderedQueueIds = [];

function toggleQueueRowSelect(id, checked) {
  if (checked) selectedQueueIds.add(id);
  else selectedQueueIds.delete(id);
  updateQueueSelectionUI();
}

function toggleSelectAllQueue(checked) {
  if (checked) {
    lastRenderedQueueIds.forEach(id => selectedQueueIds.add(id));
  } else {
    lastRenderedQueueIds.forEach(id => selectedQueueIds.delete(id));
  }
  document.querySelectorAll('.queue-row-chk').forEach(chk => { chk.checked = checked; });
  updateQueueSelectionUI();
}

function updateQueueSelectionUI() {
  const validIds = new Set(patients.filter(p => p.inQueue).map(p => p.id));
  for (const id of Array.from(selectedQueueIds)) {
    if (!validIds.has(id)) selectedQueueIds.delete(id);
  }
  const count = selectedQueueIds.size;
  const cntEl = document.getElementById('queueSelectedCount');
  const btn = document.getElementById('queuePrintSelectedBtn');
  if (cntEl) cntEl.textContent = count;
  if (btn) {
    btn.disabled = count === 0;
    btn.style.opacity = count === 0 ? '0.55' : '1';
  }
  const allChk = document.getElementById('queueSelectAllChk');
  if (allChk) {
    allChk.checked = lastRenderedQueueIds.length > 0 && lastRenderedQueueIds.every(id => selectedQueueIds.has(id));
  }
}

function openSelectedQueuePrintModal() {
  const ids = lastRenderedQueueIds.filter(id => selectedQueueIds.has(id));
  if (ids.length === 0) return;
  tpState.patientIds = ids;
  renderThermalPreview();
  document.getElementById('thermalPrintModal').classList.add('open');
}

function renderQueue() {
  const allQueued = patients.filter(p => p.inQueue).sort((a, b) => (a.queueNumber || 0) - (b.queueNumber || 0));
  document.getElementById('navQueueCount').textContent = allQueued.length;
  const pill = document.getElementById('lastAddedNumPill');
  if (allQueued.length > 0) {
    lastAddedQueueNumber = allQueued[allQueued.length - 1].queueNumber;
    if (pill) pill.textContent = lastAddedQueueNumber;
  } else {
    lastAddedQueueNumber = null;
    if (pill) pill.textContent = '—';
  }

  // Apply global queue search + per-column filters
  const gq = (document.getElementById('queueTableSearchInput')?.value || '').trim().toLowerCase();
  const cNum = (document.getElementById('qColNum')?.value || '').trim().toLowerCase();
  const cPat = (document.getElementById('qColPatient')?.value || '').trim().toLowerCase();
  const cPhone = (document.getElementById('qColPhone')?.value || '').trim().toLowerCase();
  const cApr = (document.getElementById('qColApr')?.value || '').trim().toLowerCase();
  const cPol = (document.getElementById('qColPol')?.value || '').trim().toLowerCase();
  const cInv = (document.getElementById('qColInv')?.value || '').trim().toLowerCase();
  const cComp = (document.getElementById('qColComp')?.value || '').trim().toLowerCase();

  const queued = allQueued.filter(p => {
    if (gq) {
      const hay = `${p.queueNumber} ${p.patientName} ${p.nationalId} ${p.phoneNumber} ${p.approvalNumber} ${p.policyNumber} ${p.invoiceNumber || ''} ${p.insuranceCompany}`.toLowerCase();
      if (!hay.includes(gq)) return false;
    }
    if (cNum && !String(p.queueNumber || '').toLowerCase().includes(cNum)) return false;
    if (cPat && !`${p.patientName || ''} ${p.nationalId || ''}`.toLowerCase().includes(cPat)) return false;
    if (cPhone && !String(p.phoneNumber || '').toLowerCase().includes(cPhone)) return false;
    if (cApr && !String(p.approvalNumber || '').toLowerCase().includes(cApr)) return false;
    if (cPol && !String(p.policyNumber || '').toLowerCase().includes(cPol)) return false;
    if (cInv && !String(p.invoiceNumber || '').toLowerCase().includes(cInv)) return false;
    if (cComp && !String(p.insuranceCompany || '').toLowerCase().includes(cComp)) return false;
    return true;
  });

  lastRenderedQueueIds = queued.map(p => p.id);
  const tbody = document.getElementById('dispensingQueueBody');
  if (!tbody) return;
  if (queued.length === 0) {
    tbody.innerHTML = `<tr><td colspan="11" style="text-align:center; padding:30px; color:var(--text-muted);">${t('queueEmpty')}</td></tr>`;
    updateQueueSelectionUI();
    return;
  }

  tbody.innerHTML = queued.map(p => {
    const isFridge = p.cardColor === '#fff7ed' || p.cardColor === '#ffedd5';
    const rowBg = p.isBlocked ? '#fef2f2' : (isFridge ? '#fff7ed' : '#ffffff');
    const isChecked = selectedQueueIds.has(p.id);
    const drugsCount = p.drugsList?.length || 0;
    return `
      <tr id="queue-row-${p.queueNumber}" style="background:${rowBg};">
        <td style="text-align:center;">
          <input type="checkbox" class="queue-row-chk" ${isChecked ? 'checked' : ''} onchange="toggleQueueRowSelect('${p.id}', this.checked)" style="width:16px; height:16px; cursor:pointer;" />
        </td>
        <td class="queue-col-sticky" style="background:${rowBg};">
          <button type="button" class="queue-num-pill" onclick="promptChangeQueueNumber('${p.id}')" title="${currentLang === 'ar' ? 'اضغط لتغيير رقم الانتظار' : 'Click to change queue number'}" style="border:0; cursor:pointer; ${p.isBlocked ? 'background:var(--red-600);' : ''}">${p.queueNumber}</button>
        </td>
        <td style="min-width:155px;">
          <div style="display:flex; flex-direction:column; gap:3px;">
            <input type="text" class="form-input bidi-text" style="padding:4px 6px; font-size:0.80rem; font-weight:800; color:var(--navy-900); min-width:140px;"
                   value="${escapeAttr(p.patientName || '')}" placeholder="${currentLang === 'ar' ? 'اسم المريض...' : 'Patient Name...'}"
                   onchange="updateQueueField('${p.id}', 'patientName', this.value)" />
            <input type="text" class="form-input ltr-code" style="padding:3px 6px; font-size:0.74rem; color:var(--text-muted); min-width:140px;"
                   value="${escapeAttr(p.nationalId || '')}" placeholder="${currentLang === 'ar' ? 'رقم الهوية...' : 'National ID...'}"
                   onchange="updateQueueField('${p.id}', 'nationalId', this.value)" />
            ${p.isBlocked ? `<div><span class="badge badge-red">⛔ ${t('lblBlocked')}</span></div>` : ''}
            ${p.isBlocked && p.generalNote ? `<div style="font-size:0.72rem; color:var(--red-600); font-weight:700;">📝 ${escapeHtml(p.generalNote)}</div>` : ''}
          </div>
        </td>
        <td>
          <input type="tel" class="form-input ltr-code" style="padding:4px 6px; font-size:0.78rem; min-width:108px; font-weight:700; color:var(--navy-700);"
                 value="${escapeAttr(p.phoneNumber || '')}" placeholder="05xxxxxxxx"
                 onchange="updateQueueField('${p.id}', 'phoneNumber', this.value)" />
        </td>
        <td>
          <input type="text" class="form-input ltr-code" style="padding:4px 6px; font-size:0.78rem; min-width:102px; font-weight:800;"
                 value="${escapeAttr(p.approvalNumber || '')}" placeholder="APR-..."
                 onchange="updateQueueField('${p.id}', 'approvalNumber', this.value)" />
        </td>
        <td>
          <input type="text" class="form-input ltr-code" style="padding:4px 6px; font-size:0.78rem; min-width:120px;"
                 value="${escapeAttr(p.policyNumber || '')}" placeholder="POL-..."
                 onchange="updateQueueField('${p.id}', 'policyNumber', this.value)" />
        </td>
        <td>
          <div style="display:flex; gap:4px; align-items:center; min-width:170px;">
            <input type="text" id="q-inv-${p.id}" class="form-input ltr-code" style="padding:4px 6px; font-size:0.78rem; width:115px; font-weight:700;"
                   value="${escapeAttr(p.invoiceNumber || '')}" placeholder="INV-..."
                   onchange="updateQueueField('${p.id}', 'invoiceNumber', this.value)" />
            <button type="button" class="btn btn-sm btn-orange" style="padding:4px 7px; flex-shrink:0;" onclick="openQuickInvoiceScanner('patient', '${p.id}')" title="${currentLang === 'ar' ? 'مسح باركود الفاتورة' : 'Scan Invoice Barcode'}">
              <i class="fa-solid fa-qrcode"></i>
            </button>
            <button type="button" class="btn btn-sm btn-outline" style="padding:4px 7px; flex-shrink:0;" onclick="openInvoiceBarcodeModal(document.getElementById('q-inv-${p.id}').value, '${escapeAttr(p.patientName || '')}')" title="${currentLang === 'ar' ? 'عرض باركود الفاتورة' : 'Show Barcode'}">
              <i class="fa-solid fa-barcode"></i>
            </button>
          </div>
        </td>
        <td>
          <input type="text" class="form-input bidi-text" autocomplete="off" style="padding:4px 6px; font-size:0.78rem; min-width:118px;"
                 value="${escapeAttr(p.insuranceCompany || '')}" placeholder="${t('phCompany')}"
                 onfocus="openPremiumCompanyDropdown(this)" oninput="openPremiumCompanyDropdown(this)"
                 onchange="updateQueueField('${p.id}', 'insuranceCompany', this.value)" />
        </td>
        <td>
          <button class="btn btn-sm ${drugsCount > 0 ? 'btn-primary' : 'btn-outline'}" onclick="openDrugsManager('patient', '${p.id}')" style="white-space:nowrap;">
            💊 ${t('btnAddDrugs')} (${drugsCount})
          </button>
        </td>
        <td style="text-align:center;">
          <button type="button" class="btn btn-sm ${isFridge ? 'btn-orange' : 'btn-outline'}" onclick="toggleQueueFridge('${p.id}')" style="white-space:nowrap; ${isFridge ? 'background:#ffedd5; color:#c2410c; border-color:#fdba74;' : ''}">
            ${isFridge ? t('lblFridge') : t('lblNormal')}
          </button>
        </td>
        <td>
          <div style="display:flex; gap:5px; flex-wrap:nowrap; align-items:center; white-space:nowrap;">
            <button class="btn btn-sm btn-outline" onclick="openQueueQuickPatientModal('${p.id}')" title="${t('btnEdit')}"><i class="fa-solid fa-pen-to-square"></i></button>
            <button class="btn btn-sm btn-outline" onclick="showPatientFromQueue('${p.id}')" title="${t('btnShow')}"><i class="fa-solid fa-up-right-from-square"></i> ${t('btnShow')}</button>
            <button class="btn btn-sm btn-primary" onclick="openQueuePrintModal('${p.id}')" title="${t('tpTitle')}"><i class="fa-solid fa-print"></i></button>
            <button class="btn btn-sm btn-emerald" onclick="openRefillCompleteModal('${p.id}')">✓ ${t('btnDispense')}</button>
            <button class="btn btn-sm btn-danger" onclick="removeFromQueue('${p.id}')">✕</button>
          </div>
        </td>
      </tr>`;
  }).join('');
  updateQueueSelectionUI();
}

async function toggleQueueFridge(id) {
  const p = patients.find(x => x.id === id);
  if (!p) return;
  const isFridge = p.cardColor === '#fff7ed' || p.cardColor === '#ffedd5';
  p.cardColor = isFridge ? '#ffffff' : '#fff7ed';
  await persistPatient(p);
  renderQueue();
}

function renderQueueSearchSuggestions() {
  const rawQ = (document.getElementById('dispenseSearchInput').value || '').trim();
  const q = rawQ.toLowerCase();
  const box = document.getElementById('queueSearchSuggestions');
  if (q.length < 2) { box.innerHTML = ''; return; }
  // Search ALL registered patients
  const matches = patients.filter(p => `${p.nationalId} ${p.approvalNumber} ${p.policyNumber} ${p.insuranceCompany} ${p.patientName} ${p.phoneNumber}`.toLowerCase().includes(q)).slice(0, 10);
  if (matches.length === 0) {
    box.innerHTML = `
      <div style="padding:12px; border:1.5px dashed var(--orange-500); border-radius:10px; background:#fff7ed; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <span style="font-size:0.84rem; color:var(--navy-900); font-weight:700;">${t('lblNoPatients')}</span>
        <button type="button" class="btn btn-sm btn-orange" onclick="openQueueQuickPatientModal(null, '${escapeAttr(rawQ)}')">
          ${t('btnAddNewAndQueue')}
        </button>
      </div>`;
    return;
  }
  box.innerHTML = matches.map(p => `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px 12px; border:1.5px solid ${p.isBlocked ? '#fca5a5' : 'var(--border)'}; border-radius:10px; margin-bottom:6px; background:${p.isBlocked ? '#fef2f2' : '#fff'}; flex-wrap:wrap;">
      <div style="display:flex; flex-direction:column; gap:4px; flex:1; min-width:220px;">
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          <strong class="bidi-text" style="color:var(--navy-900);">${escapeHtml(p.patientName || p.nationalId)}</strong>
          <span class="badge badge-navy ltr-code">🪪 ${escapeHtml(p.nationalId || '—')}</span>
          ${p.phoneNumber ? `<span class="badge badge-outline ltr-code" style="border:1px solid var(--border);">📱 ${escapeHtml(p.phoneNumber)}</span>` : ''}
          ${p.isBlocked ? `<span class="badge badge-red">⛔ ${t('lblBlocked')}${p.generalNote ? ': ' + escapeHtml(p.generalNote) : ''}</span>` : ''}
          ${p.inQueue ? `<span class="badge badge-orange">${t('btnInQueue')} #${p.queueNumber}</span>` : ''}
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; font-size:0.78rem;">
          ${p.approvalNumber ? `<span class="badge badge-emerald">📋 ${t('lblAprShort')} <span class="ltr-code">${escapeHtml(p.approvalNumber)}</span></span>` : ''}
          ${p.policyNumber ? `<span class="badge badge-navy">🛡️ ${t('lblPolShort')} <span class="ltr-code">${escapeHtml(p.policyNumber)}</span></span>` : ''}
          ${p.insuranceCompany ? `<span class="badge" style="background:var(--bg-page); color:var(--navy-900); border:1px solid var(--border);">🏥 ${escapeHtml(p.insuranceCompany)}</span>` : ''}
        </div>
      </div>
      <div style="display:flex; gap:5px; flex-wrap:wrap;">
        <button type="button" class="btn btn-sm btn-outline" onclick="showPatientFromQueue('${p.id}')"><i class="fa-solid fa-up-right-from-square"></i> ${t('btnShow')}</button>
        <button type="button" class="btn btn-sm btn-primary" onclick="openQueueQuickPatientModal('${p.id}')">${t('btnEditAndQueue')}</button>
        ${!p.inQueue ? `<button type="button" class="btn btn-sm btn-orange" onclick="addToQueue('${p.id}', true); document.getElementById('queueSearchSuggestions').innerHTML=''; document.getElementById('dispenseSearchInput').value='';">${t('btnAddPlus')}</button>` : ''}
      </div>
    </div>`).join('');
}

function openQueueQuickPatientModal(patientId = null, prefillQuery = '') {
  const p = patientId ? patients.find(x => x.id === patientId) : null;
  document.getElementById('qqpPatientId').value = p ? p.id : '';
  document.getElementById('qqpModalTitle').textContent = p ? t('qqpTitleEdit') : t('qqpTitleNew');

  const today = new Date().toISOString().split('T')[0];
  const looksLikeId = /^\d{6,15}$/.test(prefillQuery);
  const looksLikePhone = /^05\d{6,8}$/.test(prefillQuery);

  document.getElementById('qqpNationalId').value = p ? (p.nationalId || '') : (looksLikeId ? prefillQuery : '');
  document.getElementById('qqpPatientName').value = p ? (p.patientName || '') : (!looksLikeId && !looksLikePhone ? prefillQuery : '');
  document.getElementById('qqpPhoneNumber').value = p ? (p.phoneNumber || '') : (looksLikePhone ? prefillQuery : '');
  document.getElementById('qqpApprovalNumber').value = p ? (p.approvalNumber || '') : '';
  document.getElementById('qqpPolicyNumber').value = p ? (p.policyNumber || '') : '';
  const qqpInv = document.getElementById('qqpInvoiceNumber');
  if (qqpInv) qqpInv.value = p ? (p.invoiceNumber || '') : '';
  document.getElementById('qqpInsuranceCompany').value = p ? (p.insuranceCompany || '') : '';
  document.getElementById('qqpPolicyStart').value = p ? (p.policyStartDate || '') : '';
  document.getElementById('qqpPolicyEnd').value = p ? (p.policyEndDate || '') : '';
  document.getElementById('qqpDispensingDate').value = p ? (p.dispensingDate || today) : today;
  document.getElementById('qqpGeneralNote').value = p ? (p.generalNote || '') : '';
  const fridgeChk = document.getElementById('qqpIsFridge');
  if (fridgeChk) fridgeChk.checked = Boolean(p && (p.cardColor === '#fff7ed' || p.cardColor === '#ffedd5'));

  const days = p && [28, 56, 84].includes(Number(p.refillPeriod)) ? Number(p.refillPeriod) : 28;
  setQuickRefillDays(days, p ? (p.nextRefillDate || '') : '');

  document.getElementById('queueQuickPatientModal').classList.add('open');
}

function setQuickRefillDays(days, overrideNextDate = '') {
  const valid = [28, 56, 84].includes(Number(days)) ? Number(days) : 28;
  document.getElementById('qqpRefillDays').value = String(valid);
  document.querySelectorAll('#qqpRefillPills button').forEach(btn => {
    const active = Number(btn.getAttribute('data-days')) === valid;
    btn.classList.toggle('btn-orange', active);
    btn.classList.toggle('btn-outline', !active);
  });
  if (overrideNextDate) {
    document.getElementById('qqpNextRefillDate').value = overrideNextDate;
  } else {
    recalcQuickNextRefill();
  }
}

function recalcQuickNextRefill() {
  const disp = document.getElementById('qqpDispensingDate').value;
  const days = Math.min(84, parseInt(document.getElementById('qqpRefillDays').value, 10) || 28);
  if (!disp) return;
  const d = new Date(disp + 'T00:00:00');
  d.setDate(d.getDate() + days);
  document.getElementById('qqpNextRefillDate').value = d.toISOString().split('T')[0];
}

async function saveQueueQuickPatient(e) {
  e.preventDefault();
  const editId = document.getElementById('qqpPatientId').value;
  const nationalId = document.getElementById('qqpNationalId').value.trim();
  if (!nationalId) return showToast('National ID is required');

  const existing = editId ? patients.find(x => x.id === editId) : null;
  const dispDate = document.getElementById('qqpDispensingDate').value || new Date().toISOString().split('T')[0];
  const refillPeriod = Math.min(84, parseInt(document.getElementById('qqpRefillDays').value, 10) || 28);
  const nextRefillDate = document.getElementById('qqpNextRefillDate').value || dispDate;

  const p = existing || {
    id: crypto.randomUUID(),
    drugsList: [],
    extraApprovals: [],
    imported: false,
    isBlocked: false,
    cardColor: '#ffffff',
    createdAt: new Date().toISOString()
  };

  p.nationalId = nationalId;
  p.patientName = document.getElementById('qqpPatientName').value.trim();
  p.phoneNumber = document.getElementById('qqpPhoneNumber').value.trim();
  p.approvalNumber = document.getElementById('qqpApprovalNumber').value.trim();
  p.policyNumber = document.getElementById('qqpPolicyNumber').value.trim();
  const qqpInvEl = document.getElementById('qqpInvoiceNumber');
  if (qqpInvEl) p.invoiceNumber = qqpInvEl.value.trim();
  p.insuranceCompany = document.getElementById('qqpInsuranceCompany').value.trim();
  p.policyStartDate = document.getElementById('qqpPolicyStart').value;
  p.policyEndDate = document.getElementById('qqpPolicyEnd').value;
  p.dispensingDate = dispDate;
  p.refillPeriod = refillPeriod;
  p.nextRefillDate = nextRefillDate;
  p.generalNote = document.getElementById('qqpGeneralNote').value.trim();
  const fridgeChk = document.getElementById('qqpIsFridge');
  if (fridgeChk) p.cardColor = fridgeChk.checked ? '#fff7ed' : '#ffffff';

  if (!p.inQueue) {
    p.inQueue = true;
    p.queueNumber = getNextUniqueQueueNumber();
  }
  if (!existing) patients.unshift(p);

  await persistPatient(p);
  closeModal('queueQuickPatientModal');
  const sug = document.getElementById('queueSearchSuggestions');
  if (sug) sug.innerHTML = '';
  const inp = document.getElementById('dispenseSearchInput');
  if (inp) inp.value = '';

  refreshAllViews();
  showToast(`✅ ${p.patientName || p.nationalId} — #${p.queueNumber}`);
  openQueuePrintModal(p.id);
}

async function changeQueueColor(id, color) {
  const p = patients.find(x => x.id === id);
  if (!p) return;
  p.cardColor = color;
  await persistPatient(p);
  renderQueue();
}

function openRefillCompleteModal(id) {
  const p = patients.find(x => x.id === id);
  if (!p) return;
  document.getElementById('completePatientId').value = id;
  document.getElementById('completeDispenseDate').value = new Date().toISOString().split('T')[0];
  const validDays = [28, 56, 84].includes(Number(p.refillPeriod)) ? Number(p.refillPeriod) : 28;
  setCompleteRefillDays(validDays);
  document.getElementById('refillCompleteModal').classList.add('open');
}

function setCompleteRefillDays(days) {
  const valid = [28, 56, 84].includes(Number(days)) ? Number(days) : 28;
  document.getElementById('completeRefillDays').value = String(valid);
  document.querySelectorAll('#completeRefillPills button').forEach(btn => {
    const active = Number(btn.getAttribute('data-days')) === valid;
    btn.classList.toggle('btn-orange', active);
    btn.classList.toggle('btn-outline', !active);
  });
  recalcCompleteNextRefill();
}

function recalcCompleteNextRefill() {
  const disp = document.getElementById('completeDispenseDate').value;
  const days = Math.min(84, parseInt(document.getElementById('completeRefillDays').value, 10) || 28);
  if (!disp) return;
  const d = new Date(disp + 'T00:00:00');
  d.setDate(d.getDate() + days);
  document.getElementById('completeNextRefillDate').value = d.toISOString().split('T')[0];
}

async function confirmDispenseAndSave() {
  const id = document.getElementById('completePatientId').value;
  const p = patients.find(x => x.id === id);
  if (!p) return;

  await logQueueHistory(p, 'dispensed');
  p.dispensingDate = document.getElementById('completeDispenseDate').value;
  p.refillPeriod = Math.min(84, parseInt(document.getElementById('completeRefillDays').value, 10) || 28);
  p.nextRefillDate = document.getElementById('completeNextRefillDate').value;
  p.inQueue = false;
  p.queueNumber = null;

  await persistPatient(p);
  closeModal('refillCompleteModal');
  refreshAllViews();
  showToast('✅ Dispensed & Next Refill Updated');
}

async function removeFromQueue(id) {
  const p = patients.find(x => x.id === id);
  if (!p) return;
  const msg = currentLang === 'ar'
    ? `إزالة (${p.patientName || p.nationalId}) من طابور اليوم فقط؟\n(بيانات المريض تبقى محفوظة في السجل ولن تُحذف)`
    : `Remove (${p.patientName || p.nationalId}) from today's Queue?\n(Patient data stays safe in your records)`;
  const ok = await showCssArtConfirm('Remove from Queue', msg);
  if (!ok) return;
  await logQueueHistory(p, 'removed');
  p.inQueue = false;
  p.queueNumber = null;
  await persistPatient(p);
  refreshAllViews();
  showToast('🗑️ تم الإزالة من الطابور فقط (البيانات محفوظة)');
}

async function logQueueHistory(p, actionType) {
  if (!currentUser) return;
  const entry = {
    id: crypto.randomUUID(),
    pharmacy_id: currentUser.id,
    patient_id: p.id,
    queue_number: p.queueNumber,
    national_id: p.nationalId,
    patient_name: p.patientName,
    phone_number: p.phoneNumber,
    approval_number: p.approvalNumber,
    policy_number: p.policyNumber,
    insurance_company: p.insuranceCompany,
    drugs_list: p.drugsList || [],
    action_type: actionType,
    date_formatted: new Date().toLocaleString('en-GB'),
    created_at: new Date().toISOString()
  };
  queueHistory.unshift(entry);
  if (supabaseClient) await supabaseClient.from('mirs_queue_history').insert(entry);
}

function openQueueHistoryModal() {
  const inp = document.getElementById('queueHistorySearchInput');
  if (inp) inp.value = '';
  renderQueueHistoryModalBody();
  document.getElementById('queueHistoryModal').classList.add('open');
}

function renderQueueHistoryModalBody() {
  const body = document.getElementById('queueHistoryBody');
  const q = (document.getElementById('queueHistorySearchInput')?.value || '').trim().toLowerCase();
  const list = queueHistory.filter(h => {
    if (!q) return true;
    const hay = `${h.patient_name || ''} ${h.national_id || ''} ${h.approval_number || ''} ${h.policy_number || ''} ${h.insurance_company || ''} ${h.action_type || ''} ${h.date_formatted || ''}`.toLowerCase();
    return hay.includes(q);
  });

  if (list.length === 0) {
    body.innerHTML = `<p style="text-align:center; padding:24px; color:var(--text-muted);">${t('lblNoQueueHistory')}</p>`;
  } else {
    body.innerHTML = list.map(h => `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:10px; border:1px solid var(--border); border-radius:8px; margin-bottom:8px; flex-wrap:wrap;">
        <div>
          <span class="badge ${h.action_type === 'dispensed' ? 'badge-emerald' : 'badge-red'}">${h.action_type === 'dispensed' ? t('lblDispensedStatus') : t('lblRemovedStatus')}</span>
          <strong>${escapeHtml(h.patient_name || h.national_id)}</strong>
          <span class="ltr-code" style="font-size:0.78rem;">(${escapeHtml(h.national_id || '')})</span>
          ${h.approval_number ? ` — ${t('lblAprShort')} <span class="ltr-code">${escapeHtml(h.approval_number)}</span>` : ''}
          ${h.policy_number ? ` | ${t('lblPolShort')} <span class="ltr-code">${escapeHtml(h.policy_number)}</span>` : ''}
          ${h.insurance_company ? ` (${escapeHtml(h.insurance_company)})` : ''}
          <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(h.date_formatted || '')}</div>
        </div>
        <button class="btn btn-sm btn-outline" onclick="addToQueue('${h.patient_id}'); closeModal('queueHistoryModal');">${t('btnRestore')}</button>
      </div>`).join('');
  }
}

async function openQuickInvoiceScanner(targetType, patientId = null) {
  window._qisTarget = { targetType, patientId };
  const modal = document.getElementById('quickInvoiceScanModal');
  const statusEl = document.getElementById('qisStatusMsg');
  const inp = document.getElementById('qisManualInput');
  const titleEl = document.getElementById('qisModalTitle');
  if (titleEl) {
    titleEl.textContent = currentLang === 'ar' ? 'مسح باركود الفاتورة' : 'Scan Invoice Barcode';
  }
  if (inp) {
    if (targetType === 'patient' && patientId) {
      const p = patients.find(x => x.id === patientId);
      inp.value = p ? (p.invoiceNumber || '') : '';
    } else {
      inp.value = document.getElementById('qqpInvoiceNumber')?.value || '';
    }
  }
  if (statusEl) {
    statusEl.textContent = currentLang === 'ar' ? 'وجّه الكاميرا نحو باركود الفاتورة أو استخدم قارئ USB...' : 'Point camera at invoice barcode or use USB scanner...';
  }
  if (modal) modal.classList.add('open');
  setTimeout(() => { if (inp) inp.focus(); }, 120);

  if (typeof Html5Qrcode !== 'undefined') {
    try {
      if (window._qisScanner) {
        try { await window._qisScanner.stop(); } catch {}
        try { window._qisScanner.clear(); } catch {}
      }
      window._qisScanner = new Html5Qrcode('qisReader');
      await window._qisScanner.start(
        { facingMode: 'environment' },
        { fps: 12, qrbox: { width: 260, height: 110 } },
        (decodedText) => {
          const val = String(decodedText || '').trim();
          if (val) handleQuickInvoiceScanned(val);
        },
        () => {}
      );
    } catch (err) {
      if (statusEl) {
        statusEl.textContent = currentLang === 'ar' ? '⚠️ تعذر فتح الكاميرا — يمكنك المسح بـ USB أو الكتابة يدوياً' : '⚠️ Camera unavailable — scan with USB or type manually';
      }
    }
  }
}

async function closeQuickInvoiceScanner() {
  if (window._qisScanner) {
    try { await window._qisScanner.stop(); } catch {}
    try { window._qisScanner.clear(); } catch {}
    window._qisScanner = null;
  }
  const modal = document.getElementById('quickInvoiceScanModal');
  if (modal) modal.classList.remove('open');
}

async function handleQuickInvoiceScanned(rawVal) {
  const val = String(rawVal || '').trim();
  if (!val) return;
  const target = window._qisTarget || {};
  await closeQuickInvoiceScanner();

  if (target.targetType === 'patient' && target.patientId) {
    const p = patients.find(x => x.id === target.patientId);
    if (p) {
      p.invoiceNumber = val;
      await persistPatient(p);
      refreshAllViews();
      showToast(currentLang === 'ar' ? `✅ تم حفظ رقم الفاتورة: ${val}` : `✅ Invoice # saved: ${val}`);
    }
  } else {
    const qqpInv = document.getElementById('qqpInvoiceNumber');
    if (qqpInv) qqpInv.value = val;
    showToast(currentLang === 'ar' ? `✅ تم التقاط رقم الفاتورة: ${val}` : `✅ Invoice # scanned: ${val}`);
  }
}

function submitManualQuickInvoice(e) {
  e.preventDefault();
  const val = (document.getElementById('qisManualInput')?.value || '').trim();
  if (!val) return;
  handleQuickInvoiceScanned(val);
}

// ==================== 10. Scanner & Drug Picker Integration ====================
function openScannerForTarget(targetType, patientId = null) {
  let prefill = {};
  if (targetType === 'patient' && patientId) {
    const p = patients.find(x => x.id === patientId);
    if (p) prefill = { patientId: p.id, nationalId: p.nationalId, invoiceNumber: p.invoiceNumber || '' };
  } else if (targetType === 'form') {
    prefill = {
      nationalId: document.getElementById('nationalId').value.trim(),
      invoiceNumber: document.getElementById('invoiceNumber').value.trim()
    };
  }
  window.scannerSession.groups = [];
  promptAndOpenScanner(targetType, prefill);
}

async function handleSaveScannedSessionToMirs(session) {
  const nowIso = new Date().toISOString();
  const stampGroups = (groups) => groups.map(g => ({
    ...g,
    qrs: (g.qrs || []).map(q => ({ ...q, scannedDateTime: q.scannedDateTime || nowIso }))
  }));
  const stampedGroups = stampGroups(session.groups || []);

  if (session.targetType === 'form') {
    stampedGroups.forEach(g => {
      const existing = formDrugsList.find(d => (g.code && d.code === g.code) || (d.name && d.name === g.name));
      if (existing) {
        existing.qrs = [...(existing.qrs || []), ...g.qrs];
        existing.qty = existing.qrs.length || existing.qty || 1;
      } else {
        formDrugsList.push({ code: g.code, name: g.name, activeIngredient: g.activeIngredient, imageUrl: g.imageUrl || '', qty: g.qrs.length || 1, qrs: g.qrs });
      }
    });
    const gnEl = document.getElementById('generalNote');
    if (gnEl) gnEl.value = ensureMilkNoteIfNeeded(gnEl.value, formDrugsList);
    renderFormDrugsPreview();
    showToast('✅ Scanned drugs attached to this form');
  } else if (session.targetType === 'patient' && session.targetPatientId) {
    const p = patients.find(x => x.id === session.targetPatientId);
    if (p) {
      p.drugsList = p.drugsList || [];
      stampedGroups.forEach(g => {
        const existing = p.drugsList.find(d => (g.code && d.code === g.code) || (d.name && d.name === g.name));
        if (existing) {
          existing.qrs = [...(existing.qrs || []), ...g.qrs];
          existing.qty = existing.qrs.length || existing.qty || 1;
        } else {
          p.drugsList.push({ code: g.code, name: g.name, activeIngredient: g.activeIngredient, imageUrl: g.imageUrl || '', qty: g.qrs.length || 1, qrs: g.qrs });
        }
      });
      p.generalNote = ensureMilkNoteIfNeeded(p.generalNote, p.drugsList);
      await persistPatient(p);
      showToast(`✅ Saved directly to ${p.patientName || p.nationalId} (Apr: ${p.approvalNumber || '—'})`);
    }
  } else {
    // Standalone QR Data Hub session
    if (stampedGroups.length > 0 && currentUser) {
      const qrRec = {
        id: crypto.randomUUID(),
        invoiceNumber: session.invoiceNumber || '',
        nationalId: session.nationalId || '',
        items: JSON.parse(JSON.stringify(stampedGroups)),
        createdAt: nowIso
      };
      qrSessions.unshift(qrRec);
      if (supabaseClient) {
        await supabaseClient.from('mirs_qr_sessions').insert({
          id: qrRec.id,
          pharmacy_id: currentUser.id,
          invoice_number: qrRec.invoiceNumber,
          national_id: qrRec.nationalId,
          items: qrRec.items
        });
      }
    }
    showToast('✅ Saved to QR Data Hub');
  }
  window.scannerSession.groups = [];
  window.scannerSession.invoiceNumber = '';
  window.scannerSession.nationalId = '';
  localStorage.removeItem('mirs_scanner_groups');
  refreshAllViews();
  if (document.getElementById('drugsManagerModal')?.classList.contains('open')) renderDmAttachedList();
  closeBarcodeScanner();
}

function initDrugsFuse() {
  if (typeof Fuse !== 'undefined' && Array.isArray(window.DRUGS_DB)) {
    drugsFuse = new Fuse(window.DRUGS_DB, { keys: ['Item Name', 'Code'], threshold: 0.3 });
  }
}

function openDrugPicker(type, patientId = null) {
  drugPickerTarget = { type, patientId };
  document.getElementById('drugPickerSearch').value = '';
  document.getElementById('drugPickerResults').innerHTML = '';
  document.getElementById('drugPickerModal').classList.add('open');
}

function searchDrugsForPicker() {
  const q = document.getElementById('drugPickerSearch').value.trim();
  const box = document.getElementById('drugPickerResults');
  if (q.length < 2) { box.innerHTML = ''; return; }
  const results = drugsFuse ? drugsFuse.search(q).slice(0, 20).map(r => r.item) : [];
  box.innerHTML = results.map(d => `
    <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border:1px solid var(--border); border-radius:8px;">
      <div><strong>${escapeHtml(d['Item Name'])}</strong> <small class="ltr-code">(${d.Code})</small></div>
      <button class="btn btn-sm btn-orange" onclick="addPickedDrug('${d.Code}', '${escapeAttr(d['Item Name'])}')">+ Add</button>
    </div>`).join('');
}

async function addPickedDrug(code, name) {
  const meta = typeof resolveProductMeta === 'function' ? resolveProductMeta(code, name) : {};
  const activeIngredient = meta.activeIngredient || '';
  if (drugPickerTarget.type === 'form') {
    formDrugsList.push({ code, name, activeIngredient, imageUrl: meta.imageUrl || '', qrs: [] });
    const gnEl = document.getElementById('generalNote');
    if (gnEl) gnEl.value = ensureMilkNoteIfNeeded(gnEl.value, formDrugsList);
    renderFormDrugsPreview();
  } else if (drugPickerTarget.patientId) {
    const p = patients.find(x => x.id === drugPickerTarget.patientId);
    if (p) {
      p.drugsList = p.drugsList || [];
      p.drugsList.push({ code, name, activeIngredient, imageUrl: meta.imageUrl || '', qrs: [] });
      p.generalNote = ensureMilkNoteIfNeeded(p.generalNote, p.drugsList);
      await persistPatient(p);
      refreshAllViews();
    }
  }
  showToast(`✅ Added: ${name}`);
}

// ==================== 11. Printing, WhatsApp & Data Hub ====================
function printQueueThermal(mode) {
  const queued = patients.filter(p => p.inQueue).sort((a, b) => (a.queueNumber || 0) - (b.queueNumber || 0));
  if (queued.length === 0) return showToast('Queue is empty');
  const printArea = document.getElementById('mirsPrintArea');
  printArea.innerHTML = queued.map(p => `
    <div class="thermal-label-card" style="width:${mode === 'epson' ? '76mm' : '100%'};">
      <div style="display:flex; justify-content:space-between; font-weight:900; border-bottom:1px solid #000; padding-bottom:4px; margin-bottom:6px;">
        <span>MIRS INSURANCE</span>
        <span>#${p.queueNumber}</span>
      </div>
      <div><strong>Patient:</strong> ${escapeHtml(p.patientName || '—')}</div>
      <div><strong>ID:</strong> ${escapeHtml(p.nationalId)}</div>
      <div><strong>Approval:</strong> ${escapeHtml(p.approvalNumber)}</div>
      <div><strong>Policy:</strong> ${escapeHtml(p.policyNumber || '—')} (${escapeHtml(p.insuranceCompany || '')})</div>
      <div><strong>Next Refill:</strong> ${escapeHtml(p.nextRefillDate || '—')}</div>
      ${(p.drugsList?.length) ? `<div style="margin-top:6px; border-top:1px dashed #000; padding-top:4px;"><strong>Drugs:</strong> ${p.drugsList.map(d => escapeHtml(d.name)).join(' | ')}</div>` : ''}
    </div>`).join('');
  window.print();
}

function openWritePrintModal() {
  document.getElementById('writePrintModal').classList.add('open');
}

function executeWritePrint() {
  const name = document.getElementById('writePatientName').value.trim();
  const code = document.getElementById('writeCodeValue').value.trim();
  const note = document.getElementById('writeNoteText').value.trim();
  const printArea = document.getElementById('mirsPrintArea');
  printArea.innerHTML = `
    <div class="thermal-label-card" style="width:76mm;">
      <div style="font-weight:900; border-bottom:1px solid #000; padding-bottom:4px; margin-bottom:6px;">MIRS — MonoInsurance</div>
      ${name ? `<div><strong>${escapeHtml(name)}</strong></div>` : ''}
      ${code ? `<div class="ltr-code" style="margin:4px 0;"><strong>${escapeHtml(code)}</strong></div>` : ''}
      ${note ? `<div style="white-space:pre-wrap; margin-top:6px;">${escapeHtml(note)}</div>` : ''}
    </div>`;
  closeModal('writePrintModal');
  window.print();
}

function shareWhatsApp(id) {
  const p = patients.find(x => x.id === id);
  if (!p) return;
  const msg = `Hello ${p.patientName || ''} 🏥\nMIRS Insurance Refill Reminder\n• Approval #: ${p.approvalNumber}\n• Policy #: ${p.policyNumber || '—'} (${p.insuranceCompany || ''})\n• Next Refill Date: ${p.nextRefillDate || '—'}`;
  const phone = (p.phoneNumber || '').replace(/\D/g, '');
  const intlPhone = phone.startsWith('05') ? '966' + phone.slice(1) : phone;
  window.open(`https://api.whatsapp.com/send?${intlPhone ? `phone=${intlPhone}&` : ''}text=${encodeURIComponent(msg)}`, '_blank');
}

let pendingImportFileName = '';

function formatLocalYMD(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeExcelDate(val) {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date && !isNaN(val.getTime())) {
    return formatLocalYMD(val);
  }
  if (typeof val === 'number') {
    // Excel serial date (only treat realistic dates > 20000 so summary numbers like 30 are ignored)
    if (val < 20000 || val > 80000) return '';
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    return isNaN(d.getTime()) ? '' : formatLocalYMD(d);
  }
  const s = String(val).trim();
  if (!s) return '';
  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) {
    return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  }
  // DD/MM/YYYY or DD-MM-YYYY
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (m) {
    return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  const parsed = new Date(s);
  return isNaN(parsed.getTime()) ? '' : formatLocalYMD(parsed);
}

/**
 * Counts 28-day cycles from dispensingDateStr toward today.
 * If the resulting refill date is within ±3 days of today (i.e. up to 3 days before today
 * through 3 days after today), do NOT add another 28-day month so it stays in the active refill window.
 */
function computeSmartRefill28(dispensingDateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const baseStr = dispensingDateStr || formatLocalYMD(today);
  const d = new Date(baseStr + 'T00:00:00');
  if (isNaN(d.getTime())) {
    const fallback = new Date(today.getTime() + 28 * 86400000);
    return { nextRefillDate: formatLocalYMD(fallback), cycles: 1, diffDays: 28, inWindow: false };
  }

  let next = new Date(d.getTime() + 28 * 86400000);
  let cycles = 1;
  // Advance by 28-day cycles only while nextRefill is MORE than 3 days before today
  const minKeepTime = today.getTime() - 3 * 86400000;
  while (next.getTime() < minKeepTime && cycles < 60) {
    next = new Date(next.getTime() + 28 * 86400000);
    cycles++;
  }

  const diffDays = Math.round((next.getTime() - today.getTime()) / 86400000);
  const inWindow = diffDays >= -3 && diffDays <= 3;
  return {
    nextRefillDate: formatLocalYMD(next),
    cycles,
    diffDays,
    inWindow
  };
}

function handleDropImportFile(ev) {
  ev.preventDefault();
  document.getElementById('cssArtDropzone').classList.remove('dragover');
  const file = ev.dataTransfer?.files?.[0];
  if (file) processImportedFile(file);
}

function handleImportFile(e) {
  const file = e.target.files?.[0];
  if (file) processImportedFile(file);
  e.target.value = '';
}

function processImportedFile(file) {
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      let rawRows = [];
      let importOpts = {};
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(ev.target.result);
        rawRows = Array.isArray(parsed) ? parsed : [];
      } else {
        const wb = XLSX.read(ev.target.result, { type: 'array', cellDates: true });
        const detailsName = wb.SheetNames.find(n => String(n || '').trim().toLowerCase() === 'details');
        const summaryName = wb.SheetNames.find(n => String(n || '').trim().toLowerCase() === 'summary');
        const targetSheetName = detailsName || wb.SheetNames[0];
        const sheet = wb.Sheets[targetSheetName];
        rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

        if (summaryName && wb.Sheets[summaryName]) {
          const summaryRows = XLSX.utils.sheet_to_json(wb.Sheets[summaryName], { defval: '' });
          const summaryCommentsMap = {};
          for (const sr of summaryRows) {
            const comment = String(sr['Comments'] || '').trim();
            if (!comment) continue;
            const lid = String(sr['Loyalty Customer ID'] || '').trim();
            const mid = String(sr['Membership ID'] || '').trim();
            if (lid) summaryCommentsMap[`LID:${lid}`] = comment;
            if (mid) summaryCommentsMap[`MID:${mid}`] = comment;
          }
          importOpts = {
            sheetName: targetSheetName,
            hasSummarySheet: true,
            summaryCommentsMap
          };
        } else {
          importOpts = { sheetName: targetSheetName, hasSummarySheet: false };
        }
      }

      pendingImportFileName = file.name;
      pendingImportRows = buildImportRecords(rawRows, importOpts);
      renderImportPreview();
    } catch (err) {
      console.error('Import error:', err);
      showToast('❌ Error reading file');
    }
  };
  if (file.name.toLowerCase().endsWith('.json')) reader.readAsText(file);
  else reader.readAsArrayBuffer(file);
}

function buildImportRecords(rawRows, opts = {}) {
  if (!Array.isArray(rawRows) || rawRows.length === 0) return [];

  // Format 1: Old Al-Dawaa Invoices Details export (has 'Insurance Approval')
  const isAldawaaInvoices = rawRows.some(r => r && typeof r === 'object' && 'Insurance Approval' in r);
  // Format 2: New 2-sheet Sales Invoices export (Summary + Details: has 'Trx Number' + 'Item Class' / 'Category Level A')
  const isSalesInvoicesDetails = !isAldawaaInvoices && rawRows.some(r => r && typeof r === 'object' && 'Trx Number' in r && ('Item Class' in r || 'Category Level A' in r || 'Loyalty Customer ID' in r));
  const summaryCommentsMap = opts.summaryCommentsMap || {};

  const grouped = new Map();

  for (const r of rawRows) {
    if (!r || typeof r !== 'object') continue;

    if (isAldawaaInvoices) {
      const apr = String(r['Insurance Approval'] ?? '').trim();
      const dispDate = normalizeExcelDate(r['Trx Date']);
      // Skip summary/totals row (Row 2 in Excel) or rows without Approval # / valid Trx Date
      if (!apr || !dispDate) continue;

      const nid = String(r['Membership ID'] || '').trim() || '0000000000';
      const name = String(r['Loyalty Name'] || '').trim() || String(r['Customer Name'] || '').trim();
      let phone = String(r['Loyalty Phone'] || '').trim();
      if (!phone) {
        const rcpt = String(r['Receipt Number'] || '').trim();
        if (/^(05|9665|\+9665)\d{7,}$/.test(rcpt)) phone = rcpt;
      }
      const company = String(r['Customer Name'] || r['Nphies Payer Code'] || '').trim();
      const policy = String(r['Nphies Member Id'] || r['Sub Document Type'] || '').trim();
      const rcpt = String(r['Receipt Number'] || '').trim();
      const rcptIsPhone = /^(05|9665|\+9665)\d{7,}$/.test(rcpt) || (phone && rcpt === phone);
      const invoice = rcptIsPhone ? '' : rcpt;
      const staff = String(r['Staff Name'] || '').trim();
      const loc = String(r['Location'] || '').trim();

      const itemCode = String(r['Code'] || r['Barcode'] || '').trim();
      const itemDesc = String(r['Description'] || '').trim();
      const itemClass = String(r['Class'] || '').trim();
      const itemQty = Number(r['Quantity']) || 1;

      if (!grouped.has(apr)) {
        const smart = computeSmartRefill28(dispDate);
        grouped.set(apr, {
          approvalNumber: apr,
          nationalId: nid,
          patientName: name,
          phoneNumber: phone,
          insuranceCompany: normalizeInsuranceCompanyName(company),
          policyNumber: policy,
          invoiceNumber: invoice,
          dispensingDate: dispDate,
          refillPeriod: 28,
          nextRefillDate: smart.nextRefillDate,
          _cycles: smart.cycles,
          _diffDays: smart.diffDays,
          _inWindow: smart.inWindow,
          generalNote: '',
          drugsList: []
        });
      }

      const rec = grouped.get(apr);
      if (itemDesc || itemCode) {
        const meta = typeof resolveProductMeta === 'function' ? resolveProductMeta(itemCode) : {};
        const existingDrug = rec.drugsList.find(d => (itemCode && d.code === itemCode) || (itemDesc && d.name === itemDesc));
        if (existingDrug) {
          existingDrug.qty = (Number(existingDrug.qty) || 1) + itemQty;
          if (!existingDrug.imageUrl && meta.imageUrl) existingDrug.imageUrl = meta.imageUrl;
        } else {
          rec.drugsList.push({
            code: itemCode,
            name: itemDesc || meta.name || itemCode,
            activeIngredient: meta.activeIngredient || itemClass,
            itemClass: itemClass,
            imageUrl: meta.imageUrl || '',
            qty: itemQty,
            qrs: []
          });
        }
      }
    } else if (isSalesInvoicesDetails) {
      const trxNum = String(r['Trx Number'] ?? '').trim();
      const dispDate = normalizeExcelDate(r['Trx Date']);
      if (!trxNum || !dispDate) continue;

      const lid = String(r['Loyalty Customer ID'] || '').trim();
      const nid = String(r['Membership ID'] || '').trim() || '0000000000';
      const name = String(r['Loyalty Name'] || '').trim() || String(r['Customer Name'] || '').trim();
      const phone = String(r['Loyalty Phone'] || '').trim();
      const company = String(r['Customer Name'] || '').trim();
      const itemCode = String(r['Code'] || r['Barcode'] || '').trim();
      const itemDesc = String(r['Description'] || '').trim();
      const itemClass = String(r['Item Class'] || r['Class'] || '').trim();
      const catLevelA = String(r['Category Level A'] || '').trim();
      const itemQty = Number(r['Qty'] ?? r['Quantity']) || 1;
      const summaryComment = summaryCommentsMap[`LID:${lid}`] || summaryCommentsMap[`MID:${nid}`] || '';

      if (!grouped.has(trxNum)) {
        const smart = computeSmartRefill28(dispDate);
        grouped.set(trxNum, {
          approvalNumber: trxNum,
          nationalId: nid,
          patientName: name,
          phoneNumber: phone,
          insuranceCompany: normalizeInsuranceCompanyName(company),
          policyNumber: '',
          invoiceNumber: trxNum,
          dispensingDate: dispDate,
          refillPeriod: 28,
          nextRefillDate: smart.nextRefillDate,
          _cycles: smart.cycles,
          _diffDays: smart.diffDays,
          _inWindow: smart.inWindow,
          generalNote: summaryComment,
          drugsList: []
        });
      }

      const rec = grouped.get(trxNum);
      if (itemDesc || itemCode) {
        const meta = typeof resolveProductMeta === 'function' ? resolveProductMeta(itemCode, itemDesc) : {};
        const existingDrug = rec.drugsList.find(d => (itemCode && d.code === itemCode) || (itemDesc && d.name === itemDesc));
        if (existingDrug) {
          existingDrug.qty = (Number(existingDrug.qty) || 1) + itemQty;
          if (!existingDrug.imageUrl && meta.imageUrl) existingDrug.imageUrl = meta.imageUrl;
        } else {
          rec.drugsList.push({
            code: itemCode,
            name: itemDesc || meta.name || itemCode,
            activeIngredient: meta.activeIngredient || itemClass || catLevelA,
            itemClass: itemClass,
            category: catLevelA,
            imageUrl: meta.imageUrl || '',
            qty: itemQty,
            qrs: []
          });
        }
      }
    } else {
      // Standard MIRS Excel or JSON backup
      const nid = String(r['National ID'] || r['رقم الهوية'] || r.nationalId || r.national_id || '').trim();
      const apr = String(r['Approval #'] || r['رقم الموافقة'] || r['Insurance Approval'] || r.approvalNumber || r.approval_number || '').trim();
      if (!nid && !apr) continue;

      const key = apr || `NID:${nid}:${grouped.size}`;
      const dispDate = normalizeExcelDate(r['Dispense Date'] || r['تاريخ الصرف'] || r.dispensingDate) || formatLocalYMD(new Date());
      const explicitNext = normalizeExcelDate(r['Next Refill'] || r['تاريخ الرفيل القادم'] || r.nextRefillDate);
      const smart = computeSmartRefill28(dispDate);
      const nextRefill = explicitNext || smart.nextRefillDate;

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const nextObj = new Date(nextRefill + 'T00:00:00');
      const diffDays = isNaN(nextObj.getTime()) ? smart.diffDays : Math.round((nextObj.getTime() - today.getTime()) / 86400000);

      grouped.set(key, {
        approvalNumber: apr || 'IMPORTED',
        nationalId: nid || '0000000000',
        patientName: String(r['Patient Name'] || r['اسم المريض'] || r.patientName || '').trim(),
        phoneNumber: String(r['Mobile'] || r['الجوال'] || r.phoneNumber || '').trim(),
        insuranceCompany: normalizeInsuranceCompanyName(String(r['Company'] || r['شركة التأمين'] || r.insuranceCompany || '').trim()),
        policyNumber: String(r['Policy #'] || r['رقم البوليصة'] || r.policyNumber || '').trim(),
        policyStartDate: normalizeExcelDate(r['Policy Start'] || r['بداية البوليصة'] || r.policyStartDate),
        policyEndDate: normalizeExcelDate(r['Policy End'] || r['انتهاء البوليصة'] || r.policyEndDate),
        invoiceNumber: String(r['Invoice #'] || r.invoiceNumber || '').trim(),
        dispensingDate: dispDate,
        refillPeriod: Math.min(84, Number(r['Refill Days'] || r['مدة الرفيل'] || r.refillPeriod || 28)),
        nextRefillDate: nextRefill,
        _cycles: smart.cycles,
        _diffDays: diffDays,
        _inWindow: diffDays >= -3 && diffDays <= 3,
        generalNote: String(r['Notes'] || r.generalNote || '').trim(),
        drugsList: Array.isArray(r.drugsList) ? r.drugsList : []
      });
    }
  }

  // Match against existing patients ONLY when BOTH National ID AND Approval # match
  const existingByNidApr = new Map();
  for (const p of patients) {
    const aprK = String(p.approvalNumber || '').trim().toLowerCase();
    const nidK = String(p.nationalId || '').trim().toLowerCase();
    if (nidK && nidK !== '0000000000' && aprK && aprK !== 'imported') {
      existingByNidApr.set(`${nidK}|${aprK}`, p);
    }
  }

  const autoSkipAcute = typeof isAcuteAutoSkipEnabled === 'function' && isAcuteAutoSkipEnabled();
  const list = [];
  for (const rec of grouped.values()) {
    const acuteInfo = typeof analyzeDrugsAcute === 'function' ? analyzeDrugsAcute(rec.drugsList) : { acuteCount: 0, total: 0, allAcute: false };
    rec._acuteInfo = acuteInfo;
    rec.generalNote = ensureMilkNoteIfNeeded(rec.generalNote, rec.drugsList);
    if (autoSkipAcute && acuteInfo.allAcute) continue;

    const nidK = String(rec.nationalId || '').trim().toLowerCase();
    const aprK = String(rec.approvalNumber || '').trim().toLowerCase();
    const match = (nidK && nidK !== '0000000000' && aprK && aprK !== 'imported')
      ? (existingByNidApr.get(`${nidK}|${aprK}`) || null)
      : null;
    rec._exists = !!match;
    rec._existingId = match ? match.id : null;
    rec._selected = !acuteInfo.allAcute;
    list.push(rec);
  }
  return list;
}

function renderImportPreview() {
  const box = document.getElementById('importPreviewBox');
  if (!box) return;
  if (!pendingImportRows.length) {
    box.innerHTML = `<div class="badge badge-danger" style="padding:10px 14px;">${currentLang === 'ar' ? '⚠️ لم يتم العثور على سجلات صالحة تحتوي على Approval #' : '⚠️ No valid records with Approval # found in file'}</div>`;
    return;
  }

  const isAr = currentLang === 'ar';
  const newCount = pendingImportRows.filter(r => !r._exists).length;
  const existsCount = pendingImportRows.filter(r => r._exists).length;
  const windowCount = pendingImportRows.filter(r => r._inWindow).length;
  const selectedCount = pendingImportRows.filter(r => r._selected).length;
  const milkCount = pendingImportRows.filter(r => typeof isMilkPatient === 'function' && isMilkPatient(r)).length;

  const rowsHtml = pendingImportRows.map((r, idx) => {
    const acuteInfo = r._acuteInfo || { acuteCount: 0, total: 0, allAcute: false };
    const isMilkRow = typeof isMilkPatient === 'function' && isMilkPatient(r);
    const statusBadge = acuteInfo.allAcute
      ? `<span class="acute-badge-all">🚨 ALL ACUTE (${acuteInfo.acuteCount}/${acuteInfo.total})</span>`
      : (r._exists
        ? `<span class="badge" style="background:#2563eb; color:#fff; font-weight:900;" title="${isAr ? 'موجود مسبقاً في بياناتك — سيظهر ككارت أزرق نشط' : 'Already Active in your data'}">⚡ ${isAr ? 'Active (موجود)' : 'Active'}</span>`
        : `<span class="badge" style="background:#16a34a; color:#fff; font-weight:900;">✨ ${isAr ? 'New (جديد)' : 'New'}</span>`) +
        (isMilkRow ? ` <span class="milk-card-badge">🥛 ${isAr ? 'حليب' : 'MILK'}</span>` : '') +
        (acuteInfo.acuteCount > 0 ? ` <span class="acute-badge-partial">⚠️ Acute ${acuteInfo.acuteCount}/${acuteInfo.total}</span>` : '');

    const refillBadge = r._inWindow
      ? `<span class="badge badge-emerald" style="font-size:0.72rem;">🎯 ${r.nextRefillDate} (${r._diffDays === 0 ? (isAr ? 'اليوم' : 'Today') : (r._diffDays > 0 ? `+${r._diffDays}d` : `${r._diffDays}d`)})</span>`
      : `<span class="badge" style="background:var(--navy-50); color:var(--navy-900); font-size:0.72rem;">📅 ${r.nextRefillDate} (${r._diffDays > 0 ? `+${r._diffDays}d` : `${r._diffDays}d`})</span>`;

    const drugsPreview = r.drugsList.length
      ? `<div style="font-size:0.74rem; color:var(--text-muted); max-width:220px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(r.drugsList.map(d => `${d.name} (x${d.qty})`).join('\n'))}">💊 ${r.drugsList.length} ${isAr ? 'أصناف' : 'items'}: ${escapeHtml(r.drugsList.map(d => d.name).join(', '))}</div>`
      : `<span style="font-size:0.74rem; color:var(--text-muted);">—</span>`;

    return `
      <tr style="${r._exists ? 'background:rgba(245,158,11,0.06);' : ''}">
        <td style="text-align:center;">
          <input type="checkbox" ${r._selected ? 'checked' : ''} onchange="toggleImportRow(${idx}, this.checked)" style="width:16px; height:16px; cursor:pointer;" />
        </td>
        <td>${statusBadge}</td>
        <td><strong style="color:var(--navy-900);">${escapeHtml(r.approvalNumber)}</strong></td>
        <td>${escapeHtml(r.nationalId)}</td>
        <td>${escapeHtml(r.patientName || '—')}</td>
        <td>${escapeHtml(r.phoneNumber || '—')}</td>
        <td style="font-size:0.78rem;">${escapeHtml(r.dispensingDate)}</td>
        <td>${refillBadge}</td>
        <td>${drugsPreview}</td>
      </tr>`;
  }).join('');

  box.innerHTML = `
    <div class="card" style="border:2px solid var(--orange-200); background:#fff; margin-bottom:0;">
      <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px;">
        <div>
          <strong style="font-size:1rem; color:var(--navy-900);">📋 ${isAr ? 'معاينة الاستيراد قبل الحفظ' : 'Import Preview (Before Saving)'} — ${escapeHtml(pendingImportFileName)}</strong>
          <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:6px;">
            <span class="batch-pill-total" style="padding:3px 10px; font-size:0.74rem;">${pendingImportRows.length} ${isAr ? 'كارت' : 'CARDS'}</span>
            <span class="batch-pill-active" style="padding:3px 10px; font-size:0.74rem;">⚡ ${existsCount} ${isAr ? 'Active (موجود)' : 'Active'}</span>
            <span class="batch-pill-new" style="padding:3px 10px; font-size:0.74rem;">✨ ${newCount} ${isAr ? 'New (جديد)' : 'New'}</span>
            ${milkCount > 0 ? `<span class="milk-card-badge">🥛 ${milkCount} ${isAr ? 'حليب' : 'Milk'}</span>` : ''}
            <span class="badge" style="background:#dbeafe; color:#1e40af;">🎯 ${isAr ? 'نافذة الريفيل (±3 أيام)' : '±3d Refill Window'}: ${windowCount}</span>
          </div>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:6px;">
          <button type="button" class="btn btn-sm btn-outline" onclick="selectImportRows('new')">${isAr ? 'تحديد الجديد فقط' : 'Select New Only'}</button>
          <button type="button" class="btn btn-sm btn-outline" onclick="selectImportRows('all')">${isAr ? 'تحديد الكل (شامل التحديث)' : 'Select All (Include Updates)'}</button>
          <button type="button" class="btn btn-sm btn-outline" onclick="selectImportRows('none')">${isAr ? 'إلغاء التحديد' : 'Deselect All'}</button>
          <button type="button" class="btn btn-sm btn-danger" onclick="cancelImportPreview()">${isAr ? 'إلغاء' : 'Cancel'}</button>
          <button type="button" class="btn btn-sm btn-orange" onclick="confirmImportRows()" ${selectedCount === 0 ? 'disabled' : ''}>
            <i class="fa-solid fa-cloud-arrow-up"></i> ${isAr ? `اعتماد وإدخال المحدد (${selectedCount})` : `Confirm Import (${selectedCount})`}
          </button>
        </div>
      </div>
      <div style="overflow-x:auto; max-height:420px; overflow-y:auto; border:1px solid #e2e8f0; border-radius:10px;">
        <table class="data-table" style="width:100%; border-collapse:collapse; font-size:0.82rem;">
          <thead style="position:sticky; top:0; background:#f8fafc; z-index:2;">
            <tr>
              <th style="width:36px; text-align:center;">✔</th>
              <th>${isAr ? 'الحالة' : 'Status'}</th>
              <th>${isAr ? 'رقم الموافقة' : 'Approval #'}</th>
              <th>${isAr ? 'الهوية' : 'National ID'}</th>
              <th>${isAr ? 'اسم المريض' : 'Patient Name'}</th>
              <th>${isAr ? 'الجوال' : 'Phone'}</th>
              <th>${isAr ? 'تاريخ الصرف' : 'Dispense Date'}</th>
              <th>${isAr ? 'الريفيل القادم (28 يوم ±3)' : 'Next Refill (28d ±3)'}</th>
              <th>${isAr ? 'الأدوية' : 'Drugs'}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>`;
}

function toggleImportRow(idx, checked) {
  if (pendingImportRows[idx]) {
    pendingImportRows[idx]._selected = !!checked;
    renderImportPreview();
  }
}

function selectImportRows(mode) {
  pendingImportRows.forEach(r => {
    if (mode === 'all') r._selected = true;
    else if (mode === 'none') r._selected = false;
    else if (mode === 'new') r._selected = !r._exists;
  });
  renderImportPreview();
}

function cancelImportPreview() {
  pendingImportRows = [];
  pendingImportFileName = '';
  const box = document.getElementById('importPreviewBox');
  if (box) box.innerHTML = '';
}

function showImportLoaderOverlay(totalCount) {
  let el = document.getElementById('importLoaderOverlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'importLoaderOverlay';
    el.className = 'import-loader-overlay';
    document.body.appendChild(el);
  }
  const isAr = currentLang === 'ar';
  el.innerHTML = `
    <div class="import-loader-card">
      <div class="css-art-import-stage">
        <div class="css-art-excel-node">
          <i class="fa-solid fa-file-excel" style="font-size:1.3rem; margin-bottom:2px;"></i>
          XLSX
        </div>
        <div class="css-art-lanes">
          <div class="css-art-lane"></div>
          <div class="css-art-lane"></div>
          <div class="css-art-lane"></div>
          <div class="css-art-lane"></div>
        </div>
        <div class="css-art-db-node">
          <div class="css-art-db-disc"></div>
          <div class="css-art-db-disc"></div>
          <div class="css-art-db-disc"></div>
        </div>
      </div>

      <h3 style="color:#0f172a; font-weight:900; font-size:1.05rem; margin-bottom:4px;">
        ${isAr ? 'جاري رفع وحفظ البيانات على 4 مسارات متوازية...' : 'Importing via 4 Parallel Tracks...'}
      </h3>
      <p id="importLoaderSub" style="font-size:0.82rem; color:#64748b; font-weight:600;">
        0 / ${totalCount} (0%)
      </p>

      <div class="import-progress-wrap">
        <div class="import-progress-bar" id="importProgressBar"></div>
      </div>

      <div class="import-tracks-grid">
        <div class="import-track-pill active" id="importTrack0">⚡ Track 1</div>
        <div class="import-track-pill active" id="importTrack1">⚡ Track 2</div>
        <div class="import-track-pill active" id="importTrack2">⚡ Track 3</div>
        <div class="import-track-pill active" id="importTrack3">⚡ Track 4</div>
      </div>
    </div>`;
}

function updateImportLoaderProgress(done, total, added, updated) {
  const pct = total ? Math.min(100, Math.round((done / total) * 100)) : 100;
  const bar = document.getElementById('importProgressBar');
  const sub = document.getElementById('importLoaderSub');
  if (bar) bar.style.width = `${pct}%`;
  if (sub) {
    sub.textContent = currentLang === 'ar'
      ? `${done} / ${total} (${pct}%) — جديد: ${added} | تحديث: ${updated}`
      : `${done} / ${total} (${pct}%) — New: ${added} | Updated: ${updated}`;
  }
}

function hideImportLoaderOverlay() {
  const el = document.getElementById('importLoaderOverlay');
  if (el) el.remove();
}

async function confirmImportRows() {
  const chosen = pendingImportRows.filter(r => r._selected);
  if (!chosen.length) {
    showToast(currentLang === 'ar' ? '⚠️ حدد سجل واحد على الأقل' : '⚠️ Select at least one record');
    return;
  }

  let added = 0;
  let updated = 0;
  const recordsToPersist = [];
  const newIds = [];
  const linkedActiveIds = [];

  for (const r of chosen) {
    if (r._exists && r._existingId) {
      const existing = patients.find(p => p.id === r._existingId);
      if (existing) {
        existing.nationalId = r.nationalId || existing.nationalId;
        existing.patientName = r.patientName || existing.patientName;
        existing.phoneNumber = r.phoneNumber || existing.phoneNumber;
        existing.insuranceCompany = r.insuranceCompany || existing.insuranceCompany;
        existing.policyNumber = r.policyNumber || existing.policyNumber;
        existing.invoiceNumber = r.invoiceNumber || existing.invoiceNumber;
        existing.dispensingDate = r.dispensingDate || existing.dispensingDate;
        existing.refillPeriod = r.refillPeriod || existing.refillPeriod || 28;
        existing.nextRefillDate = r.nextRefillDate || existing.nextRefillDate;
        if (r.drugsList && r.drugsList.length) existing.drugsList = r.drugsList;
        if (r.generalNote) existing.generalNote = r.generalNote;
        existing.generalNote = ensureMilkNoteIfNeeded(existing.generalNote, existing.drugsList);
        // Keep existing.imported untouched so original Active/Overdue/Due Today record stays safe
        recordsToPersist.push(existing);
        linkedActiveIds.push(existing.id);
        updated++;
        continue;
      }
    }

    const rec = {
      id: crypto.randomUUID(),
      nationalId: r.nationalId || '0000000000',
      patientName: r.patientName || '',
      phoneNumber: r.phoneNumber || '',
      approvalNumber: r.approvalNumber || 'IMPORTED',
      policyNumber: r.policyNumber || '',
      insuranceCompany: r.insuranceCompany || '',
      policyStartDate: r.policyStartDate || '',
      policyEndDate: r.policyEndDate || '',
      invoiceNumber: r.invoiceNumber || '',
      dispensingDate: r.dispensingDate || formatLocalYMD(new Date()),
      refillPeriod: Math.min(84, Number(r.refillPeriod || 28)),
      nextRefillDate: r.nextRefillDate || formatLocalYMD(new Date()),
      generalNote: ensureMilkNoteIfNeeded(r.generalNote || '', r.drugsList || []),
      drugsList: r.drugsList || [],
      imported: true,
      createdAt: new Date().toISOString()
    };
    patients.unshift(rec);
    recordsToPersist.push(rec);
    newIds.push(rec.id);
    added++;
  }

  // Split into chunks of 10 and upload across 4 parallel worker tracks
  const CHUNK_SIZE = 10;
  const chunks = [];
  for (let i = 0; i < recordsToPersist.length; i += CHUNK_SIZE) {
    chunks.push(recordsToPersist.slice(i, i + CHUNK_SIZE));
  }

  showImportLoaderOverlay(recordsToPersist.length);
  let processed = 0;
  let chunkCursor = 0;

  async function runTrack(trackIdx) {
    const trackEl = document.getElementById(`importTrack${trackIdx}`);
    while (chunkCursor < chunks.length) {
      const idx = chunkCursor++;
      const batch = chunks[idx];
      if (trackEl) {
        trackEl.className = 'import-track-pill active';
        trackEl.textContent = `⚡ Track ${trackIdx + 1}`;
      }
      try {
        await persistPatientsBatch(batch);
      } catch (err) {
        console.error(`Track ${trackIdx + 1} batch error:`, err);
      }
      processed += batch.length;
      updateImportLoaderProgress(processed, recordsToPersist.length, added, updated);
    }
    if (trackEl) {
      trackEl.className = 'import-track-pill done';
      trackEl.textContent = `✅ Track ${trackIdx + 1}`;
    }
  }

  try {
    const workerCount = Math.min(4, Math.max(1, chunks.length));
    await Promise.all(Array.from({ length: workerCount }, (_, i) => runTrack(i)));
    updateImportLoaderProgress(recordsToPersist.length, recordsToPersist.length, added, updated);
    await new Promise(res => setTimeout(res, 400));
  } finally {
    hideImportLoaderOverlay();
  }

  recordImportBatch(pendingImportFileName || 'Import.xlsx', newIds, linkedActiveIds, added, updated);

  cancelImportPreview();
  refreshAllViews();
  showToast(
    currentLang === 'ar'
      ? `✅ تم إدخال ${added} سجل جديد وتحديث ${updated} سجل`
      : `✅ Imported ${added} new & updated ${updated} records`
  );
}

// ==================== Import Batches & Danger Zone ====================
function getImportBatchesStorageKey() {
  return `mirs_import_batches_${currentUser?.id || 'local'}`;
}

function getImportBatches() {
  try {
    const raw = localStorage.getItem(getImportBatchesStorageKey());
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveImportBatches(batches) {
  try {
    localStorage.setItem(getImportBatchesStorageKey(), JSON.stringify(batches));
  } catch (_) {}
}

function formatDateTimeMinute(dateObj) {
  const pad = n => String(n).padStart(2, '0');
  return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())} ${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}`;
}

function recordImportBatch(fileName, newIds, linkedActiveIds, added, updated) {
  if ((!newIds || !newIds.length) && (!linkedActiveIds || !linkedActiveIds.length)) return;
  const now = new Date();
  const batches = getImportBatches();
  batches.unshift({
    batchId: `B_${now.getTime()}`,
    fileName,
    uploadedAt: now.toISOString(),
    uploadedAtFormatted: formatDateTimeMinute(now),
    added,
    updated,
    newIds: newIds || [],
    linkedActiveIds: linkedActiveIds || []
  });
  saveImportBatches(batches);
}

function renderImportBatches() {
  const box = document.getElementById('importBatchesBox');
  if (!box) return;
  const isAr = currentLang === 'ar';

  const savedBatches = getImportBatches();
  const existingIds = new Set(patients.map(p => p.id));

  // Filter batches to those that still have at least 1 record in patients
  const activeBatches = savedBatches
    .map(b => {
      const activeNewIds = (b.newIds || b.ids || []).filter(id => existingIds.has(id));
      const activeLinkedIds = (b.linkedActiveIds || []).filter(id => existingIds.has(id));
      return {
        ...b,
        activeNewIds,
        activeLinkedIds,
        totalCount: activeNewIds.length + activeLinkedIds.length
      };
    })
    .filter(b => b.totalCount > 0);

  // Fallback: group any imported=true records not covered by savedBatches by createdAt minute
  const coveredIds = new Set(activeBatches.flatMap(b => b.activeNewIds));
  const orphanImported = patients.filter(p => p.imported && !coveredIds.has(p.id));
  if (orphanImported.length > 0) {
    const byMin = new Map();
    for (const p of orphanImported) {
      const d = p.createdAt ? new Date(p.createdAt) : new Date();
      const label = isNaN(d.getTime()) ? 'Imported' : formatDateTimeMinute(d);
      if (!byMin.has(label)) byMin.set(label, []);
      byMin.get(label).push(p.id);
    }
    for (const [minLabel, ids] of byMin.entries()) {
      activeBatches.push({
        batchId: `AUTO_${minLabel}`,
        fileName: isAr ? 'ملف مستورد' : 'Imported File',
        uploadedAtFormatted: minLabel,
        activeNewIds: ids,
        activeLinkedIds: [],
        totalCount: ids.length,
        isAuto: true
      });
    }
  }

  if (activeBatches.length === 0) {
    box.innerHTML = '';
    return;
  }

  window._renderedImportBatches = window._renderedImportBatches || {};
  activeBatches.forEach(b => {
    window._renderedImportBatches[b.batchId] = {
      newIds: b.activeNewIds,
      linkedActiveIds: b.activeLinkedIds
    };
  });

  const rowsHtml = activeBatches.map(b => `
    <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; padding:12px 14px; border-radius:12px; background:#f8fafc; border:1px solid #e2e8f0;">
      <div style="display:flex; align-items:center; gap:10px; min-width:220px;">
        <div style="width:38px; height:38px; border-radius:10px; background:#ecfdf5; color:#059669; display:flex; align-items:center; justify-content:center; font-size:1.1rem; flex-shrink:0;">
          <i class="fa-solid fa-file-excel"></i>
        </div>
        <div>
          <div style="font-weight:900; color:#0f172a; font-size:0.9rem;">${escapeHtml(b.fileName)}</div>
          <div style="font-size:0.78rem; color:#475569; display:flex; flex-wrap:wrap; gap:8px; margin-top:3px; font-weight:700;">
            <span><i class="fa-regular fa-clock"></i> ${escapeHtml(b.uploadedAtFormatted)}</span>
            <span class="badge badge-emerald" style="font-size:0.7rem;">🆕 ${b.activeNewIds.length} ${isAr ? 'جديد' : 'New'}</span>
            ${b.activeLinkedIds.length ? `<span class="badge" style="background:#dbeafe; color:#1d4ed8; font-size:0.7rem;">🔵 ${b.activeLinkedIds.length} ${isAr ? 'نشط' : 'Active'}</span>` : ''}
          </div>
        </div>
      </div>
      <button type="button" class="btn btn-sm btn-danger" onclick="deleteImportBatch('${escapeAttr(b.batchId)}')">
        <i class="fa-solid fa-trash"></i> ${isAr ? 'مسح الباتش (الجديد فقط)' : 'Delete Batch (New Only)'}
      </button>
    </div>
  `).join('');

  box.innerHTML = `
    <div class="card" style="border:1.5px solid #cbd5e1; background:#ffffff; margin-bottom:0;">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
        <h4 style="color:#0f172a; font-weight:900; margin:0;">
          <i class="fa-solid fa-layer-group" style="color:#4f46e5;"></i>
          ${isAr ? 'سجل باتشات الاستيراد (حذف كل ملف على حدة)' : 'Imported Batches History (Per-File Delete)'}
        </h4>
        <span class="badge" style="background:#e2e8f0; color:#0f172a;">${activeBatches.length} ${isAr ? 'باتش' : 'Batches'}</span>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
        ${rowsHtml}
      </div>
    </div>`;
}

async function deleteImportBatch(batchId) {
  const entry = window._renderedImportBatches?.[batchId];
  const newIds = Array.isArray(entry) ? entry : (entry?.newIds || []);
  const linkedCount = Array.isArray(entry) ? 0 : (entry?.linkedActiveIds?.length || 0);
  if (!newIds.length && !linkedCount) return;

  const isAr = currentLang === 'ar';
  const msg = isAr
    ? `سيتم حذف ${newIds.length} سجل جديد فقط من هذا الباتش نهائياً.${linkedCount ? ` السجلات النشطة (${linkedCount} كارت أزرق) لن تُحذف من بياناتك الأصلية.` : ''}`
    : `This will permanently delete ${newIds.length} new records from this batch.${linkedCount ? ` Existing Active records (${linkedCount} blue cards) will NOT be deleted.` : ''}`;

  const ok = await showCssArtConfirm(isAr ? 'تأكيد مسح الباتش' : 'Confirm Batch Delete', msg);
  if (!ok) return;

  if (newIds.length > 0) {
    showToast(isAr ? `⏳ جاري مسح ${newIds.length} سجل جديد...` : `⏳ Deleting ${newIds.length} new records...`);
    const idSet = new Set(newIds);
    patients = patients.filter(p => !idSet.has(p.id));

    if (supabaseClient) {
      const chunks = [];
      for (let i = 0; i < newIds.length; i += 50) {
        chunks.push(newIds.slice(i, i + 50));
      }
      await Promise.all(
        chunks.map(chunk => supabaseClient.from('mirs_patients').delete().in('id', chunk))
      );
    }
  }

  const remainingBatches = getImportBatches().filter(b => b.batchId !== batchId);
  saveImportBatches(remainingBatches);

  refreshAllViews();
  showToast(isAr ? `🗑️ تم مسح الباتش (${newIds.length} سجل جديد) والحفاظ على النشط` : `🗑️ Deleted ${newIds.length} new records (Active kept safe)`);
}

function openDeleteAllModal() {
  const modal = document.getElementById('deleteAllModal');
  const input = document.getElementById('deleteAllConfirmInput');
  const btn = document.getElementById('deleteAllExecBtn');
  if (!modal || !input || !btn) return;
  input.value = '';
  btn.disabled = true;
  btn.style.opacity = '0.5';
  modal.style.display = 'flex';
  setTimeout(() => input.focus(), 50);
}

function closeDeleteAllModal() {
  const modal = document.getElementById('deleteAllModal');
  if (modal) modal.style.display = 'none';
}

function onDeleteAllInput() {
  const input = document.getElementById('deleteAllConfirmInput');
  const btn = document.getElementById('deleteAllExecBtn');
  if (!input || !btn) return;
  const val = input.value.trim().toUpperCase();
  const valid = val === 'DELETE ALL DATA' || input.value.trim() === 'ديليت اول داتا';
  btn.disabled = !valid;
  btn.style.opacity = valid ? '1' : '0.5';
}

async function confirmDeleteAllData() {
  const isAr = currentLang === 'ar';
  const btn = document.getElementById('deleteAllExecBtn');
  if (btn) btn.disabled = true;

  try {
    if (supabaseClient && currentUser) {
      const { error } = await supabaseClient
        .from('mirs_patients')
        .delete()
        .eq('pharmacy_id', currentUser.id);
      if (error) throw error;
    }
    patients = [];
    saveImportBatches([]);
    closeDeleteAllModal();
    refreshAllViews();
    showToast(isAr ? '🗑️ تم مسح كل البيانات من الباك إند بنجاح' : '🗑️ All backend data deleted successfully');
  } catch (err) {
    console.error('Delete all error:', err);
    showToast(isAr ? '❌ خطأ أثناء مسح البيانات' : '❌ Error deleting backend data');
    if (btn) btn.disabled = false;
  }
}

function exportDataExcel() {
  const rows = patients.map(p => ({
    'Approval #': p.approvalNumber,
    'National ID': p.nationalId,
    'Patient Name': p.patientName,
    'Mobile': p.phoneNumber,
    'Company': p.insuranceCompany,
    'Policy #': p.policyNumber,
    'Invoice #': p.invoiceNumber || '',
    'Policy Start': p.policyStartDate || '',
    'Policy End': p.policyEndDate || '',
    'Dispense Date': p.dispensingDate || '',
    'Refill Days': p.refillPeriod || 28,
    'Next Refill': p.nextRefillDate || '',
    'Drugs Count': (p.drugsList || []).length,
    'Drugs List': (p.drugsList || []).map(d => `${d.name}${d.qty ? ` (x${d.qty})` : ''}`).join(' | '),
    'Notes': p.generalNote || ''
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'MIRS_Insurance_Refill');
  XLSX.writeFile(wb, `MIRS_Export_${formatLocalYMD(new Date())}.xlsx`);
}

function exportDataJSON() {
  const blob = new Blob([JSON.stringify(patients, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `MIRS_Backup_${new Date().toISOString().split('T')[0]}.json`;
  a.click();
}

function downloadRefillTemplateExcel() {
  const sample = [{
    'National ID': '1012345678',
    'Patient Name': 'Ahmed Mohamed',
    'Mobile': '0501234567',
    'Approval #': 'APR-55021',
    'Policy #': 'POL-99812',
    'Company': 'Bupa Arabia',
    'Policy Start': '2026-01-01',
    'Policy End': '2026-12-31',
    'Dispense Date': new Date().toISOString().split('T')[0],
    'Refill Days': 28,
    'Next Refill': new Date(Date.now() + 28 * 86400000).toISOString().split('T')[0]
  }];
  const ws = XLSX.utils.json_to_sheet(sample);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template');
  XLSX.writeFile(wb, 'MIRS_Refill_Template.xlsx');
}




// ==================== 13. QR Data Hub Tab (Permanent Grouped QR Archive) ====================
function renderQrDataHub() {
  const container = document.getElementById('qrDataHubList');
  if (!container) return;
  const q = (document.getElementById('qrDataSearchInput')?.value || '').trim().toLowerCase();

  // Merge standalone qrSessions + patient records that have QRs
  const rawEntries = [
    ...qrSessions.map(s => ({
      source: 'session',
      id: s.id,
      invoiceNumber: (s.invoiceNumber || '').trim(),
      nationalId: (s.nationalId || '').trim(),
      approvalNumber: '',
      policyNumber: '',
      patientName: '',
      items: s.items || [],
      createdAt: s.createdAt
    })),
    ...patients.filter(p => (p.drugsList || []).some(d => d.qrs && d.qrs.length > 0)).map(p => ({
      source: 'patient',
      id: p.id,
      invoiceNumber: (p.invoiceNumber || '').trim(),
      nationalId: (p.nationalId || '').trim(),
      approvalNumber: p.approvalNumber || '',
      policyNumber: p.policyNumber || '',
      patientName: p.patientName || '',
      items: p.drugsList || [],
      createdAt: p.createdAt
    }))
  ];

  // Group by same (Invoice # + National ID) into one Invoice Card, and merge same Drug inside it
  const groupedMap = new Map();
  for (const e of rawEntries) {
    const groupKey = (e.invoiceNumber || e.nationalId)
      ? `INV_${e.invoiceNumber.toLowerCase()}__ID_${e.nationalId.toLowerCase()}`
      : `SINGLE_${e.source}_${e.id}`;

    if (!groupedMap.has(groupKey)) {
      groupedMap.set(groupKey, {
        groupKey,
        sessionIds: [],
        invoiceNumber: e.invoiceNumber,
        nationalId: e.nationalId,
        approvalNumber: e.approvalNumber,
        policyNumber: e.policyNumber,
        patientName: e.patientName,
        createdAt: e.createdAt,
        itemsMap: new Map()
      });
    }

    const grp = groupedMap.get(groupKey);
    if (e.source === 'session') grp.sessionIds.push(e.id);
    if (!grp.patientName && e.patientName) grp.patientName = e.patientName;
    if (!grp.approvalNumber && e.approvalNumber) grp.approvalNumber = e.approvalNumber;
    if (e.createdAt && (!grp.createdAt || e.createdAt > grp.createdAt)) grp.createdAt = e.createdAt;

    for (const it of (e.items || [])) {
      const drugKey = (it.code || it.gtin || it.name || '').trim().toLowerCase() || Math.random().toString(36);
      if (!grp.itemsMap.has(drugKey)) {
        grp.itemsMap.set(drugKey, {
          code: it.code || '',
          gtin: it.gtin || '',
          name: it.name || '',
          activeIngredient: it.activeIngredient || '',
          imageUrl: it.imageUrl || '',
          qrs: []
        });
      }
      const dTarget = grp.itemsMap.get(drugKey);
      if (!dTarget.imageUrl && it.imageUrl) dTarget.imageUrl = it.imageUrl;
      if (!dTarget.activeIngredient && it.activeIngredient) dTarget.activeIngredient = it.activeIngredient;
      for (const qr of (it.qrs || [])) {
        dTarget.qrs.push({
          ...qr,
          _scanTime: qr.scannedDateTime || e.createdAt || qr.scannedAt || ''
        });
      }
    }
  }

  const allEntries = Array.from(groupedMap.values()).map(g => ({
    ...g,
    items: Array.from(g.itemsMap.values())
  }));

  const filtered = allEntries.filter(e => {
    if (!q) return true;
    const itemText = (e.items || []).map(it =>
      `${it.name || ''} ${it.activeIngredient || ''} ${it.code || ''} ${it.gtin || ''} ${(it.qrs || []).map(x => x.raw).join(' ')}`
    ).join(' ');
    const hay = `${e.invoiceNumber} ${e.nationalId} ${e.approvalNumber} ${e.policyNumber} ${e.patientName} ${itemText}`.toLowerCase();
    return hay.includes(q);
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="card" style="text-align:center; padding:32px; color:var(--text-muted);">${t('qrEmpty')}</div>`;
    return;
  }

  const fmtScanTime = (val) => {
    if (!val) return '';
    if (/^\d{4}-\d{2}-\d{2}T/.test(val)) {
      return new Date(val).toLocaleString('en-GB');
    }
    return String(val);
  };

  window._lbGalleries = window._lbGalleries || {};
  const renderQrHubEntry = (entry, entryIdx) => {
    const totalItems = (entry.items || []).reduce((sum, it) => sum + (it.qrs?.length || 0), 0);
    const gKey = `qrhub_${entryIdx}`;
    window._lbGalleries[gKey] = (entry.items || []).map(it => ({
      url: it.imageUrl ? (typeof formatAlDawaaMediaUrl === 'function' ? formatAlDawaaMediaUrl(it.imageUrl) : it.imageUrl) : '',
      name: it.name || 'Product',
      qty: (it.qrs || []).length || 1
    }));
    return `
    <div class="card" style="border-inline-start:5px solid #0284c7; margin-bottom:0;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-bottom:10px; border-bottom:1px dashed var(--border); margin-bottom:10px;">
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${entry.invoiceNumber ? `<span class="badge badge-orange">🧾 ${t('lblInvShort')} <span class="ltr-code">${escapeHtml(entry.invoiceNumber)}</span></span>` : ''}
          ${entry.nationalId ? `<span class="badge badge-navy">🪪 ${t('lblIdShort')} <span class="ltr-code">${escapeHtml(entry.nationalId)}</span></span>` : ''}
          ${entry.patientName ? `<strong>${escapeHtml(entry.patientName)}</strong>` : ''}
          ${entry.approvalNumber ? `<span class="badge badge-emerald">${t('lblAprShort')} ${escapeHtml(entry.approvalNumber)}</span>` : ''}
          <span class="badge badge-navy">${entry.items.length} ${t('btnDrugs')} | ${totalItems} QR</span>
        </div>
        <div style="display:flex; gap:6px; align-items:center;">
          <span style="font-size:0.75rem; color:var(--text-muted);">${entry.createdAt ? new Date(entry.createdAt).toLocaleString('en-GB') : ''}</span>
          ${entry.sessionIds.length > 0 ? `<button class="btn btn-sm btn-danger" onclick="deleteQrSessionGroup('${escapeAttr(entry.sessionIds.join(','))}')">✕</button>` : ''}
        </div>
      </div>

      <div style="display:flex; flex-direction:column; gap:10px;">
        ${(entry.items || []).map((it, itemIdx) => `
          <div style="background:var(--bg-page); border:1px solid var(--border); border-radius:10px; padding:10px;">
            <div style="display:flex; gap:12px; align-items:center; margin-bottom:8px;">
              <div class="product-thumb-box large" style="width:68px; height:68px;" ${it.imageUrl ? `onclick="openImageLightbox('${escapeAttr(it.imageUrl)}', '${escapeAttr(it.name)}', { galleryKey: '${gKey}', index: ${itemIdx}, qty: ${(it.qrs || []).length || 1} })" title="${t('lblClickToZoom')}"` : ''}>
                ${it.imageUrl
                  ? `<img src="${escapeAttr(it.imageUrl)}" alt="${escapeAttr(it.name)}" onerror="this.outerHTML='<i class=\\'fa-solid fa-pills fa-lg\\' style=\\'color:var(--navy-900);\\'></i>'" />`
                  : `<i class="fa-solid fa-pills fa-lg" style="color:var(--navy-900);"></i>`}
              </div>
              <div style="flex:1;">
                <div style="font-weight:800; color:var(--navy-900);">${escapeHtml(it.name)}</div>
                ${it.activeIngredient ? `<div style="font-size:0.78rem; color:var(--orange-600); font-weight:700;">🧪 ${escapeHtml(it.activeIngredient)}</div>` : ''}
              </div>
              <span class="badge badge-orange" style="font-size:0.84rem; padding:4px 10px;">${(it.qrs || []).length} QR</span>
            </div>
            <div class="qr-lines-list">
              ${(it.qrs || []).map((qr, qIdx) => `
                <div class="qr-line-row" style="background:#fff;">
                  <div style="flex:1; min-width:0;">
                    <div class="qr-line-raw compact" title="${escapeAttr(qr.raw)}">${escapeHtml(qr.raw)}</div>
                    ${qr._scanTime ? `<div style="font-size:0.68rem; color:var(--text-muted); margin-top:2px;">#${qIdx + 1} • 🕒 <span class="ltr-code">${escapeHtml(fmtScanTime(qr._scanTime))}</span></div>` : ''}
                  </div>
                  <div style="display:flex; gap:4px;">
                    <button class="btn btn-sm btn-orange" onclick="showProductQrModal('${escapeAttr(qr.raw)}', '${escapeAttr(it.name)}', '${escapeAttr(it.activeIngredient || '')}')">
                      <i class="fa-solid fa-qrcode"></i> QR
                    </button>
                    <button class="btn btn-sm btn-primary" onclick="copyTextToClipboard('${escapeAttr(qr.raw)}')">
                      <i class="fa-solid fa-copy"></i> ${t('btnCopy')}
                    </button>
                  </div>
                </div>`).join('')}
            </div>
          </div>`).join('')}
      </div>
    </div>`;
  };

  const QR_BATCH_SIZE = 25;
  const initialQr = filtered.slice(0, QR_BATCH_SIZE);
  window._mirsPendingQrHub = { list: filtered, rendered: initialQr.length, renderFn: renderQrHubEntry, containerId: container.id };
  let qrOut = initialQr.map((entry, idx) => renderQrHubEntry(entry, idx)).join('');
  if (filtered.length > initialQr.length) {
    const rem = filtered.length - initialQr.length;
    qrOut += `<div id="mirsQrLoadMoreWrap" style="grid-column:1/-1; text-align:center; padding:16px;">
      <button type="button" class="btn btn-outline" onclick="loadMoreQrHubCards()" style="min-width:220px; font-weight:800;">
        ⬇️ ${currentLang === 'ar' ? `عرض المزيد (${rem} متبقي)` : `Load More (${rem} remaining)`}
      </button>
    </div>`;
  }
  container.innerHTML = qrOut;
  setupQrLoadMoreObserver();
}

function loadMoreQrHubCards() {
  const st = window._mirsPendingQrHub;
  const container = st ? document.getElementById(st.containerId) : null;
  if (!st || !container || st.rendered >= st.list.length) return;
  const start = st.rendered;
  const next = Math.min(st.list.length, start + 25);
  st.rendered = next;
  const wrap = document.getElementById('mirsQrLoadMoreWrap');
  if (wrap) wrap.remove();
  const temp = document.createElement('div');
  temp.innerHTML = st.list.slice(start, next).map((entry, i) => st.renderFn(entry, start + i)).join('');
  const frag = document.createDocumentFragment();
  while (temp.firstChild) frag.appendChild(temp.firstChild);
  container.appendChild(frag);
  if (st.rendered < st.list.length) {
    const rem = st.list.length - st.rendered;
    const moreDiv = document.createElement('div');
    moreDiv.id = 'mirsQrLoadMoreWrap';
    moreDiv.style.cssText = 'grid-column:1/-1; text-align:center; padding:16px;';
    moreDiv.innerHTML = `<button type="button" class="btn btn-outline" onclick="loadMoreQrHubCards()" style="min-width:220px; font-weight:800;">⬇️ ${currentLang === 'ar' ? `عرض المزيد (${rem} متبقي)` : `Load More (${rem} remaining)`}</button>`;
    container.appendChild(moreDiv);
    setupQrLoadMoreObserver();
  }
}

function setupQrLoadMoreObserver() {
  if (window._mirsQrLoadMoreObs) window._mirsQrLoadMoreObs.disconnect();
  const wrap = document.getElementById('mirsQrLoadMoreWrap');
  if (!wrap || typeof IntersectionObserver === 'undefined') return;
  window._mirsQrLoadMoreObs = new IntersectionObserver((entries) => {
    if (entries.some(e => e.isIntersecting)) loadMoreQrHubCards();
  }, { rootMargin: '300px' });
  window._mirsQrLoadMoreObs.observe(wrap);
}

async function deleteQrSessionGroup(idsCsv) {
  const ids = String(idsCsv || '').split(',').filter(Boolean);
  if (ids.length === 0) return;
  const ok = await showCssArtConfirm('Delete QR Session', 'تأكيد حذف جلسة الـ QR هذه؟\nConfirm delete this QR session?');
  if (!ok) return;
  const idSet = new Set(ids);
  qrSessions = qrSessions.filter(s => !idSet.has(s.id));
  if (supabaseClient) await supabaseClient.from('mirs_qr_sessions').delete().in('id', ids);
  renderQrDataHub();
  showToast('🗑️ تم حذف جلسة الـ QR');
}

async function deleteQrSession(id) {
  const ok = await showCssArtConfirm('Delete QR Session', 'تأكيد حذف جلسة الـ QR هذه؟\nConfirm delete this QR session?');
  if (!ok) return;
  qrSessions = qrSessions.filter(s => s.id !== id);
  if (supabaseClient) await supabaseClient.from('mirs_qr_sessions').delete().eq('id', id);
  renderQrDataHub();
  showToast('🗑️ تم حذف جلسة الـ QR');
}

// ==================== 14. 1-Year History & Universal Search Tab ====================
function applyHistoryPreset() {
  const days = parseInt(document.getElementById('historyRangeSelect')?.value || '365', 10);
  const to = new Date();
  const from = new Date(Date.now() - (days - 1) * 86400000);
  const fEl = document.getElementById('historyDateFrom');
  const tEl = document.getElementById('historyDateTo');
  if (fEl) fEl.value = from.toISOString().split('T')[0];
  if (tEl) tEl.value = to.toISOString().split('T')[0];
  renderHistoryTab();
}

function renderHistoryTab() {
  const container = document.getElementById('historyTabResults');
  if (!container) return;

  const q = (document.getElementById('historySearchInput')?.value || '').trim().toLowerCase();
  const dFrom = document.getElementById('historyDateFrom')?.value || '';
  const dTo = document.getElementById('historyDateTo')?.value || '';

  // Lookup patient metadata by National ID to enrich QR Invoice Scans & Queue History
  const patientByNid = new Map();
  for (const p of patients) {
    const nid = (p.nationalId || '').trim();
    if (nid && !patientByNid.has(nid)) patientByNid.set(nid, p);
  }

  // Combine Queue History + QR Sessions only (never mix active Insurance Records into History)
  const records = [
    ...queueHistory.map(h => {
      const ref = patientByNid.get((h.national_id || '').trim());
      return {
        kind: h.action_type === 'dispensed' ? 'Dispensed' : 'Queue Removed',
        badge: h.action_type === 'dispensed' ? 'badge-emerald' : 'badge-amber',
        id: h.patient_id,
        date: (h.created_at || '').slice(0, 10),
        nationalId: h.national_id || '',
        patientName: h.patient_name || ref?.patientName || '',
        invoiceNumber: ref?.invoiceNumber || '',
        approvalNumber: h.approval_number || ref?.approvalNumber || '',
        policyNumber: h.policy_number || ref?.policyNumber || '',
        insuranceCompany: h.insurance_company || ref?.insuranceCompany || '',
        drugs: h.drugs_list || []
      };
    }),
    ...qrSessions.map(s => {
      const ref = patientByNid.get((s.nationalId || '').trim());
      return {
        kind: 'QR Invoice Scan',
        badge: 'badge-orange',
        id: s.id,
        date: (s.createdAt || '').slice(0, 10),
        nationalId: s.nationalId || '',
        patientName: ref?.patientName || '',
        invoiceNumber: s.invoiceNumber || '',
        approvalNumber: ref?.approvalNumber || '',
        policyNumber: ref?.policyNumber || '',
        insuranceCompany: ref?.insuranceCompany || '',
        drugs: s.items || []
      };
    })
  ];

  const mergeDrugsLists = (listA = [], listB = []) => {
    const map = new Map();
    for (const d of [...listA, ...listB]) {
      const dk = (d.code || d.gtin || d.name || '').trim().toLowerCase() || Math.random().toString(36);
      if (!map.has(dk)) {
        map.set(dk, { ...d, qrs: [...(d.qrs || [])] });
      } else {
        const tgt = map.get(dk);
        tgt.qrs = [...(tgt.qrs || []), ...(d.qrs || [])];
        tgt.qty = tgt.qrs.length || tgt.qty || 1;
      }
    }
    return Array.from(map.values());
  };

  // Deduplicate & Group same Invoice # (on same date + National ID) together
  const priority = { 'Dispensed': 3, 'Insurance Record': 2, 'QR Invoice Scan': 2, 'Queue Removed': 1 };
  const dedupMap = new Map();
  for (const r of records) {
    const inv = (r.invoiceNumber || '').trim().toLowerCase();
    const nid = (r.nationalId || '').trim().toLowerCase();
    const key = r.kind === 'QR Invoice Scan'
      ? (inv ? `QR_INV_${r.date}_${nid}_${inv}` : `QR_${nid}_${r.id}`)
      : (r.approvalNumber ? `APR_${nid}_${r.approvalNumber}` : `REC_${r.id}`);
    const existing = dedupMap.get(key);
    if (!existing) {
      dedupMap.set(key, { ...r, drugs: mergeDrugsLists(r.drugs, []) });
    } else {
      const winner = (priority[r.kind] || 0) >= (priority[existing.kind] || 0) ? r : existing;
      dedupMap.set(key, {
        ...winner,
        patientName: winner.patientName || existing.patientName || r.patientName || '',
        policyNumber: winner.policyNumber || existing.policyNumber || r.policyNumber || '',
        insuranceCompany: winner.insuranceCompany || existing.insuranceCompany || r.insuranceCompany || '',
        approvalNumber: winner.approvalNumber || existing.approvalNumber || r.approvalNumber || '',
        invoiceNumber: winner.invoiceNumber || existing.invoiceNumber || r.invoiceNumber || '',
        drugs: r.kind === 'QR Invoice Scan' && existing.kind === 'QR Invoice Scan'
          ? mergeDrugsLists(existing.drugs, r.drugs)
          : ((winner.drugs && winner.drugs.length) ? winner.drugs : (existing.drugs || r.drugs || []))
      });
    }
  }
  const uniqueRecords = Array.from(dedupMap.values());

  const filtered = uniqueRecords.filter(r => {
    if (dFrom && r.date && r.date < dFrom) return false;
    if (dTo && r.date && r.date > dTo) return false;
    if (!q) return true;
    const drugTxt = (r.drugs || []).map(d => `${d.name || ''} ${d.activeIngredient || ''} ${(d.qrs || []).map(x => x.raw).join(' ')}`).join(' ');
    const hay = `${r.nationalId} ${r.patientName} ${r.invoiceNumber} ${r.approvalNumber} ${r.policyNumber} ${r.insuranceCompany} ${drugTxt}`.toLowerCase();
    return hay.includes(q);
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="card" style="text-align:center; padding:32px; color:var(--text-muted);">${t('historyEmpty')}</div>`;
    return;
  }

  // Sort newest first, then group hierarchically: Date -> National ID -> Cards
  window._historyDrugsCache = {};
  filtered.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const byDate = new Map();
  for (const r of filtered.slice(0, 250)) {
    const dKey = r.date || (currentLang === 'ar' ? 'تاريخ غير محدد' : 'Unknown Date');
    if (!byDate.has(dKey)) byDate.set(dKey, new Map());
    const idMap = byDate.get(dKey);
    const idKey = r.nationalId || (currentLang === 'ar' ? 'بدون هوية' : 'No ID');
    if (!idMap.has(idKey)) idMap.set(idKey, []);
    idMap.get(idKey).push(r);
  }

  const kindLabel = (k) => {
    if (k === 'Dispensed') return t('lblDispensedStatus');
    if (k === 'Queue Removed') return t('lblRemovedStatus');
    if (k === 'QR Invoice Scan') return t('lblQrInvoiceScan');
    return t('lblActiveDispense');
  };

  let html = '';
  for (const [dateStr, idMap] of byDate.entries()) {
    html += `
      <div class="history-date-banner">
        <span>📅 ${escapeHtml(dateStr)}</span>
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="badge badge-orange">${idMap.size} ${currentLang === 'ar' ? 'عميل' : 'Patient(s)'}</span>
          <button type="button" class="btn btn-sm" style="background:rgba(239,68,68,0.18); color:#fecaca; border:1px solid rgba(239,68,68,0.5); padding:3px 10px; font-size:11.5px; font-weight:800;" onclick="deleteHistoryByDate('${escapeHtml(dateStr)}')">
            <i class="fa-solid fa-trash-can"></i> ${currentLang === 'ar' ? 'مسح اليوم' : 'Delete Day'}
          </button>
        </div>
      </div>`;

    for (const [nid, items] of idMap.entries()) {
      const pName = items.find(x => x.patientName)?.patientName || '';
      html += `
        <div class="history-id-group">
          <div class="history-id-header">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span class="badge badge-navy">🪪 ${t('lblIdShort')} <span class="ltr-code">${escapeHtml(nid)}</span></span>
              ${pName ? `<strong style="color:var(--navy-900);">${escapeHtml(pName)}</strong>` : ''}
            </div>
            <span class="badge badge-orange">${items.length} ${currentLang === 'ar' ? 'سجل' : 'Record(s)'}</span>
          </div>
          ${items.map((r, idx) => {
            const cacheKey = `hd_${dateStr}_${nid}_${idx}`.replace(/[^a-zA-Z0-9_]/g, '_');
            window._historyDrugsCache[cacheKey] = { title: `${pName || nid} (${dateStr})`, drugs: r.drugs || [] };
            const totalQrs = (r.drugs || []).reduce((s, d) => s + (d.qrs?.length || 0), 0);
            return `
              <div class="card" style="margin-bottom:0; padding:12px; border-inline-start:4px solid #7c3aed;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                  <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                    <span class="badge ${r.badge}">${kindLabel(r.kind)}</span>
                    ${r.invoiceNumber ? `<span class="badge badge-orange">${t('lblInvShort')} <span class="ltr-code">${escapeHtml(r.invoiceNumber)}</span></span>` : ''}
                    ${r.approvalNumber ? `<span class="badge badge-emerald">${t('lblAprShort')} <span class="ltr-code">${escapeHtml(r.approvalNumber)}</span></span>` : ''}
                    ${r.policyNumber ? `<span class="badge badge-navy">${t('lblPolShort')} <span class="ltr-code">${escapeHtml(r.policyNumber)}</span></span>` : ''}
                    ${r.insuranceCompany ? `<small style="color:var(--text-muted); font-weight:700;">(${escapeHtml(r.insuranceCompany)})</small>` : ''}
                  </div>
                  ${(r.drugs && r.drugs.length > 0) ? `
                    <button type="button" class="btn btn-sm btn-primary" onclick="openHistoryDrugsModal('${cacheKey}')">
                      💊 ${r.drugs.length} ${t('btnDrugs')} | ${totalQrs} QR
                    </button>` : ''}
                </div>
              </div>`;
          }).join('')}
        </div>`;
    }
  }
  container.innerHTML = html;
}

async function parallelDeleteTableIds(table, ids, onChunkDone) {
  if (!supabaseClient || !ids.length) return false;
  const chunkSize = 10;
  const chunks = [];
  for (let i = 0; i < ids.length; i += chunkSize) {
    chunks.push(ids.slice(i, i + chunkSize));
  }
  let hasError = false;
  await Promise.all(chunks.map(async (chunk) => {
    const { error } = await supabaseClient.from(table).delete().in('id', chunk);
    if (error) {
      console.error(`Parallel delete ${table} error:`, error);
      hasError = true;
    }
    if (onChunkDone) onChunkDone(chunk.length);
  }));
  return hasError;
}

async function deleteHistoryByDate(dateStr) {
  const ar = currentLang === 'ar';
  const matchQh = (queueHistory || []).filter(h => (h.created_at || '').slice(0, 10) === dateStr);
  const matchQr = (qrSessions || []).filter(s => (s.createdAt || '').slice(0, 10) === dateStr);

  const totalCount = matchQh.length + matchQr.length;
  if (!totalCount) {
    return showToast(ar ? 'لا توجد سجلات في هذا اليوم' : 'No records found for this date.');
  }

  const ok = await showCssArtConfirm(
    ar ? `مسح سجل يوم ${dateStr}` : `Delete History (${dateStr})`,
    ar
      ? `هل تريد مسح جميع سجلات الطابور ومسح الـ QR بتاريخ ${dateStr} (${totalCount} سجل) نهائياً؟\n(لن يتم المساس ببيانات المرضى الأساسية)`
      : `Permanently delete ${totalCount} queue/QR history record(s) on ${dateStr}?\n(Active patient insurance records will NOT be touched.)`
  );
  if (!ok) return;

  const prog = createProgressToast(ar ? `جاري مسح يوم ${dateStr}...` : `Deleting ${dateStr}...`);
  prog.setProgress(15);

  try {
    let done = 0;
    const onStep = (n) => {
      done += n;
      const pct = Math.min(95, Math.round((done / totalCount) * 80) + 15);
      prog.setProgress(pct, ar ? `جاري المسح... (${done}/${totalCount})` : `Deleting... (${done}/${totalCount})`);
    };

    const qhIds = matchQh.map(x => x.id).filter(Boolean);
    const qrIds = matchQr.map(x => x.id).filter(Boolean);

    const errs = await Promise.all([
      parallelDeleteTableIds('mirs_queue_history', qhIds, onStep),
      parallelDeleteTableIds('mirs_qr_sessions', qrIds, onStep)
    ]);

    if (errs.some(Boolean)) {
      prog.fail(ar ? 'حدث خطأ أثناء مسح بعض السجلات' : 'Failed to delete some records');
      return;
    }

    const qhSet = new Set(qhIds), qrSet = new Set(qrIds);
    queueHistory = (queueHistory || []).filter(x => !qhSet.has(x.id));
    qrSessions = (qrSessions || []).filter(x => !qrSet.has(x.id));

    refreshAllViews();
    prog.succeed(ar ? `تم مسح سجل يوم ${dateStr} (${totalCount} سجل)` : `Deleted ${totalCount} record(s) from ${dateStr}`);
  } catch (err) {
    console.error('deleteHistoryByDate error:', err);
    prog.fail(ar ? 'فشل المسح: ' + (err.message || '') : 'Delete failed: ' + (err.message || ''));
  }
}

async function deleteAllHistoryRecords() {
  const ar = currentLang === 'ar';
  const qhIds = (queueHistory || []).map(x => x.id).filter(Boolean);
  const qrIds = (qrSessions || []).map(x => x.id).filter(Boolean);
  const totalCount = qhIds.length + qrIds.length;

  if (!totalCount) {
    return showToast(ar ? 'السجل فارغ بالفعل' : 'History is already empty.');
  }

  const ok = await showCssArtConfirm(
    ar ? 'مسح كل الهيستوري' : 'Delete All History',
    ar
      ? `سيتم مسح جميع سجلات الهيستوري نهائياً (${totalCount} سجل: ${qhIds.length} طابور صرف، ${qrIds.length} مسح QR).\n(لن يتم المساس بسجلات التأمين الأساسية)`
      : `Permanently delete ALL ${totalCount} history record(s) (${qhIds.length} queue logs, ${qrIds.length} QR scans)?\n(Active insurance records will NOT be touched.)`
  );
  if (!ok) return;

  const prog = createProgressToast(ar ? `جاري مسح كل الهيستوري (${totalCount})...` : `Deleting all history (${totalCount})...`);
  prog.setProgress(12);

  try {
    let done = 0;
    const onStep = (n) => {
      done += n;
      const pct = Math.min(95, Math.round((done / totalCount) * 82) + 12);
      prog.setProgress(pct, ar ? `جاري المسح... (${done}/${totalCount})` : `Deleting... (${done}/${totalCount})`);
    };

    const errs = await Promise.all([
      parallelDeleteTableIds('mirs_queue_history', qhIds, onStep),
      parallelDeleteTableIds('mirs_qr_sessions', qrIds, onStep)
    ]);

    if (errs.some(Boolean)) {
      prog.fail(ar ? 'حدث خطأ أثناء مسح بعض السجلات' : 'Failed to delete some records');
      return;
    }

    queueHistory = [];
    qrSessions = [];
    refreshAllViews();
    prog.succeed(ar ? `تم مسح كل الهيستوري (${totalCount} سجل) بنجاح` : `Deleted all ${totalCount} history record(s)`);
  } catch (err) {
    console.error('deleteAllHistoryRecords error:', err);
    prog.fail(ar ? 'فشل المسح: ' + (err.message || '') : 'Delete failed: ' + (err.message || ''));
  }
}

function openHistoryDrugsModal(cacheKey) {
  const entry = window._historyDrugsCache?.[cacheKey];
  if (!entry) return;
  document.getElementById('hdModalTitle').textContent = entry.title || t('dmTitle');
  const body = document.getElementById('hdModalBody');
  window._lbGalleries = window._lbGalleries || {};
  window._lbGalleries['hd'] = entry.drugs.map(d => {
    const meta = typeof resolveProductMeta === 'function' ? resolveProductMeta(d.code, d.name) : {};
    const imgUrl = typeof formatAlDawaaMediaUrl === 'function' ? formatAlDawaaMediaUrl(d.imageUrl || meta.imageUrl || '') : (d.imageUrl || meta.imageUrl || '');
    return { url: imgUrl, name: d.name || 'Product', qty: Number(d.qty) || (d.qrs?.length || 1) };
  });
  body.innerHTML = entry.drugs.map((d, idx) => {
    const meta = typeof resolveProductMeta === 'function' ? resolveProductMeta(d.code, d.name) : {};
    const imgUrl = typeof formatAlDawaaMediaUrl === 'function' ? formatAlDawaaMediaUrl(d.imageUrl || meta.imageUrl || '') : (d.imageUrl || meta.imageUrl || '');
    const activeIng = d.activeIngredient || meta.activeIngredient || '';
    const itemQty = Number(d.qty) || (d.qrs?.length || 1);
    return `
    <div style="background:var(--bg-page); border:1.5px solid var(--border); border-radius:10px; padding:10px;">
      <div style="display:flex; gap:12px; align-items:center; margin-bottom:8px;">
        <div class="product-thumb-box large" style="width:60px; height:60px;" ${imgUrl ? `onclick="openImageLightbox(this.querySelector('img')?.currentSrc || this.querySelector('img')?.src || '${escapeAttr(imgUrl)}', '${escapeAttr(d.name)}', { galleryKey: 'hd', index: ${idx}, qty: ${itemQty} })" title="${t('lblClickToZoom')}"` : ''}>
          ${imgUrl
            ? `<img src="${escapeAttr(imgUrl)}" loading="lazy" alt="${escapeAttr(d.name)}" onerror="handleBrokenDrugImage(this, '${escapeAttr(d.code || '')}', '${escapeAttr(d.name || '')}', ${idx})" />`
            : `<i class="fa-solid fa-pills fa-lg" style="color:var(--navy-900);"></i>`}
        </div>
        <div style="flex:1;">
          <div style="font-weight:800; color:var(--navy-900);">${escapeHtml(d.name)}</div>
          ${activeIng ? `<div style="font-size:0.78rem; color:var(--orange-600); font-weight:700;">🧪 ${escapeHtml(activeIng)}</div>` : ''}
          <div style="font-size:0.74rem; color:var(--text-muted);">${currentLang === 'ar' ? 'الكمية:' : 'Qty:'} <strong>${Number(d.qty) || (d.qrs?.length || 1)}</strong></div>
        </div>
        <span class="badge badge-orange">${(d.qrs || []).length} QR</span>
      </div>
      ${(d.qrs && d.qrs.length) ? `
        <div class="qr-lines-list">
          ${d.qrs.map(qr => `
            <div class="qr-line-row" style="background:#fff;">
              <div class="qr-line-raw compact" title="${escapeAttr(qr.raw)}">${escapeHtml(qr.raw)}</div>
              <div style="display:flex; gap:4px;">
                <button class="btn btn-sm btn-orange" onclick="showProductQrModal('${escapeAttr(qr.raw)}', '${escapeAttr(d.name)}', '${escapeAttr(activeIng)}')">
                  <i class="fa-solid fa-qrcode"></i> QR
                </button>
                <button class="btn btn-sm btn-primary" onclick="copyTextToClipboard('${escapeAttr(qr.raw)}')">
                  <i class="fa-solid fa-copy"></i> ${t('btnCopy')}
                </button>
              </div>
            </div>`).join('')}
        </div>` : ''}
    </div>`;
  }).join('');
  document.getElementById('historyDrugsModal').classList.add('open');
}


// ==================== 15. Scannable Product QR Code Generator Modal ====================
function showProductQrModal(rawData, title = 'Product QR', subtitle = '') {
  const data = String(rawData || '').trim();
  if (!data) return showToast('No QR data available');

  document.getElementById('qrDisplayTitle').textContent = title || 'Product QR';
  document.getElementById('qrDisplaySubtitle').textContent = subtitle || '';
  document.getElementById('qrDisplayRawText').textContent = data;

  const stage = document.getElementById('qrRenderStage');
  if (typeof qrcode !== 'undefined') {
    const qr = qrcode(0, 'M');
    qr.addData(data);
    qr.make();
    stage.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2 });
  } else {
    stage.innerHTML = '<p style="color:var(--red-600);">QR library not loaded</p>';
  }
  document.getElementById('qrCodeDisplayModal').classList.add('open');
}


// ==================== 16. Product Image Zoom Lightbox (Gallery + Touch + Arrows) ====================
let lightboxScale = 1;
let lightboxItems = [];
let lightboxIndex = 0;

function markCardPolicyUpdatedGlow(patientId) {
  if (!patientId) return;
  window._policyUpdatedGlowMap = window._policyUpdatedGlowMap || new Map();
  window._policyGlowCounter = (window._policyGlowCounter || 0) + 1;
  const colorIdx = window._policyGlowCounter % 6;
  const expiresAt = Date.now() + 15000;
  window._policyUpdatedGlowMap.set(patientId, { expiresAt, colorIdx });

  setTimeout(() => {
    const cur = window._policyUpdatedGlowMap?.get(patientId);
    if (cur && cur.expiresAt <= Date.now()) {
      window._policyUpdatedGlowMap.delete(patientId);
      const cardEl = document.querySelector(`.patient-card[data-patient-id="${CSS.escape(patientId)}"]`);
      if (cardEl) {
        cardEl.classList.remove('card-policy-glow', 'card-glow-c0', 'card-glow-c1', 'card-glow-c2', 'card-glow-c3', 'card-glow-c4', 'card-glow-c5');
        cardEl.querySelectorAll('.policy-updated-glow-pill').forEach(el => el.remove());
      }
    }
  }, 15200);
}

function openImageLightbox(url, title = 'Product Image', opts = {}) {
  const safeUrl = (typeof formatAlDawaaMediaUrl === 'function' ? formatAlDawaaMediaUrl(url) : url) || url;
  if (!safeUrl) return;

  let rawGallery = Array.isArray(opts.items) ? opts.items : null;
  if (!rawGallery && opts.galleryKey && window._lbGalleries?.[opts.galleryKey]) {
    rawGallery = window._lbGalleries[opts.galleryKey];
  }

  if (rawGallery && rawGallery.length > 0) {
    const normalized = rawGallery.map((it, i) => ({
      url: (typeof formatAlDawaaMediaUrl === 'function' ? formatAlDawaaMediaUrl(it.url) : it.url) || it.url || '',
      name: it.name || 'Product',
      qty: Number(it.qty) || 1,
      origIdx: i
    })).filter(it => it.url);

    const targetOrigIdx = typeof opts.index === 'number' ? opts.index : -1;
    let startIdx = normalized.findIndex(it => it.origIdx === targetOrigIdx);
    if (startIdx < 0) startIdx = normalized.findIndex(it => it.url === safeUrl);
    if (startIdx < 0) {
      normalized.unshift({ url: safeUrl, name: title || 'Product Image', qty: Number(opts.qty) || 1, origIdx: -1 });
      startIdx = 0;
    } else if (safeUrl) {
      normalized[startIdx].url = safeUrl;
    }
    lightboxItems = normalized;
    lightboxIndex = startIdx;
  } else {
    lightboxItems = [{ url: safeUrl, name: title || 'Product Image', qty: Number(opts.qty) || 1 }];
    lightboxIndex = 0;
  }

  renderLightboxActiveItem();
  initLightboxGestureListeners();
  document.getElementById('imageLightboxModal').classList.add('open');
}

function renderLightboxActiveItem() {
  if (!lightboxItems.length) return;
  const item = lightboxItems[lightboxIndex] || lightboxItems[0];
  lightboxScale = 1;

  const img = document.getElementById('lightboxImg');
  img.src = item.url;
  img.style.transform = 'scale(1)';

  const titleEl = document.getElementById('lightboxTitle');
  if (titleEl) titleEl.textContent = item.name || 'Product Image';

  const counterEl = document.getElementById('lightboxCounter');
  if (counterEl) {
    if (lightboxItems.length > 1) {
      counterEl.style.display = 'inline-flex';
      counterEl.textContent = `${lightboxIndex + 1} / ${lightboxItems.length}`;
    } else {
      counterEl.style.display = 'none';
    }
  }

  const capBar = document.getElementById('lightboxCaptionBar');
  const nameEl = document.getElementById('lightboxItemName');
  const qtyEl = document.getElementById('lightboxItemQty');
  if (capBar && nameEl && qtyEl) {
    capBar.style.display = 'flex';
    nameEl.textContent = item.name || 'Product Image';
    const qtyLabel = currentLang === 'ar' ? `الكمية: ${item.qty || 1}` : `Qty: ${item.qty || 1}`;
    qtyEl.textContent = qtyLabel;
  }

  const prevBtn = document.getElementById('lightboxPrevBtn');
  const nextBtn = document.getElementById('lightboxNextBtn');
  const showNav = lightboxItems.length > 1;
  if (prevBtn) prevBtn.style.display = showNav ? 'inline-flex' : 'none';
  if (nextBtn) nextBtn.style.display = showNav ? 'inline-flex' : 'none';

  const strip = document.getElementById('lightboxThumbsStrip');
  if (strip) {
    if (lightboxItems.length > 1) {
      strip.style.display = 'flex';
      strip.innerHTML = lightboxItems.map((it, idx) => `
        <button type="button" class="lightbox-strip-item ${idx === lightboxIndex ? 'active' : ''}" onclick="selectLightboxIndex(${idx})" title="${escapeAttr(it.name)}">
          <img src="${escapeAttr(it.url)}" alt="${escapeAttr(it.name)}" />
          <span class="lightbox-strip-name bidi-text">${escapeHtml(it.name)}</span>
          <span class="lightbox-strip-qty">${currentLang === 'ar' ? 'كمية' : 'Qty'}: ${it.qty || 1}</span>
        </button>`).join('');
      const activeEl = strip.querySelector('.lightbox-strip-item.active');
      if (activeEl && activeEl.scrollIntoView) {
        activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    } else {
      strip.style.display = 'none';
      strip.innerHTML = '';
    }
  }
}

function stepLightbox(delta) {
  if (lightboxItems.length <= 1) return;
  lightboxIndex = (lightboxIndex + delta + lightboxItems.length) % lightboxItems.length;
  renderLightboxActiveItem();
}

function selectLightboxIndex(idx) {
  if (idx < 0 || idx >= lightboxItems.length) return;
  lightboxIndex = idx;
  renderLightboxActiveItem();
}

function initLightboxGestureListeners() {
  if (window._mirsLightboxGesturesInit) return;
  window._mirsLightboxGesturesInit = true;

  const stage = document.getElementById('lightboxStage');
  if (stage) {
    let touchStartX = 0;
    let touchStartY = 0;
    stage.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 1) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }
    }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (!e.changedTouches || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        stepLightbox(dx < 0 ? 1 : -1);
      }
    }, { passive: true });
  }

  document.addEventListener('keydown', (e) => {
    const modal = document.getElementById('imageLightboxModal');
    if (!modal || !modal.classList.contains('open')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepLightbox(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stepLightbox(1); }
  });
}

function zoomLightbox(delta) {
  lightboxScale = Math.min(4, Math.max(0.5, lightboxScale + delta));
  document.getElementById('lightboxImg').style.transform = `scale(${lightboxScale.toFixed(2)})`;
}

function resetLightboxZoom() {
  lightboxScale = 1;
  document.getElementById('lightboxImg').style.transform = 'scale(1)';
}

function handleLightboxWheel(e) {
  e.preventDefault();
  zoomLightbox(e.deltaY < 0 ? 0.2 : -0.2);
}


// ==================== 17. Fullscreen Attachments Manager (Images & PDFs, 1-Year Retention) ====================
function getOrCreateFormPatientId() {
  const editId = document.getElementById('editingPatientId')?.value;
  if (editId) return editId;
  if (!pendingFormPatientId) pendingFormPatientId = crypto.randomUUID();
  return pendingFormPatientId;
}

function updateFormAttachCount() {
  const pid = document.getElementById('editingPatientId')?.value || pendingFormPatientId;
  const nid = (document.getElementById('nationalId')?.value || '').trim();
  const count = (pid || nid) ? getAttachmentsForPatientOrNid(pid || '', nid).length : 0;
  const el = document.getElementById('formAttachCount');
  if (el) el.textContent = `${count} file(s) attached`;
}

function openAttachmentsForForm() {
  const pid = getOrCreateFormPatientId();
  const nid = (document.getElementById('nationalId')?.value || '').trim();
  openAttachmentsModal(pid, document.getElementById('patientName').value || nid || 'New Record', { nationalId: nid });
}

let activeAttachId = null;
let activeAttachNationalId = '';

function getAttachmentsForPatientOrNid(patientId, nationalIdOverride = '') {
  const p = patientId && !String(patientId).startsWith('NID:') ? patients.find(x => x.id === patientId) : null;
  const nid = String(nationalIdOverride || (String(patientId || '').startsWith('NID:') ? String(patientId).slice(4) : p?.nationalId || '')).trim();
  const siblingPatients = (nid && nid !== '0000000000')
    ? patients.filter(x => String(x.nationalId || '').trim() === nid)
    : (p ? [p] : []);

  const ownerIds = new Set();
  if (patientId && !String(patientId).startsWith('NID:')) ownerIds.add(patientId);
  siblingPatients.forEach(sp => ownerIds.add(sp.id));

  const seenAtt = new Set();
  const merged = [];
  for (const pid of ownerIds) {
    const owner = patients.find(x => x.id === pid);
    const list = attachmentsByPatient[pid] || [];
    for (const att of list) {
      if (!att || seenAtt.has(att.id)) continue;
      seenAtt.add(att.id);
      merged.push({
        ...att,
        _approvalNumber: owner?.approvalNumber || '',
        _dispensingDate: owner?.dispensingDate || '',
        _patientName: owner?.patientName || '',
        _nationalId: owner?.nationalId || nid
      });
    }
  }
  merged.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  return merged;
}

function openAttachmentsModal(patientId, labelOverride = '', opts = {}) {
  const p = patientId && !String(patientId).startsWith('NID:') ? patients.find(x => x.id === patientId) : null;
  const nid = String(opts.nationalId || (String(patientId || '').startsWith('NID:') ? String(patientId).slice(4) : p?.nationalId || '')).trim();
  activeAttachPatientId = p ? p.id : patientId;
  activeAttachNationalId = nid;
  activeAttachId = null;

  const list = getAttachmentsForPatientOrNid(activeAttachPatientId, nid);
  const resolvedName = p?.patientName || list.find(x => x._patientName)?._patientName || '';
  document.getElementById('attachModalSubtitle').textContent =
    labelOverride || (nid ? `${resolvedName ? resolvedName + ' — ' : ''}ID: ${nid} (${list.length})` : t('attSub'));
  document.getElementById('attachPreviewStage').innerHTML = `
    <div style="text-align:center; color:var(--text-muted); padding:24px;">
      <i class="fa-solid fa-photo-film fa-3x" style="color:var(--orange-500); margin-bottom:10px;"></i>
      <p>${t('attEmptyHint')}</p>
    </div>`;
  document.getElementById('attachPreviewTitle').textContent = t('attSelectPreview');
  document.getElementById('attachDownloadLink').style.display = 'none';
  const shareBtn = document.getElementById('attachShareFileBtn');
  if (shareBtn) shareBtn.style.display = 'none';
  const metaBar = document.getElementById('attachFileMetaBar');
  if (metaBar) metaBar.style.display = 'none';

  renderAttachGallery();
  document.getElementById('attachmentsModal').classList.add('open');

  const initialAtt = (opts.attId && list.find(x => x.id === opts.attId)) || list[0];
  if (initialAtt) {
    previewAttachment(initialAtt.id);
  } else {
    updateAttachNavControls();
  }

  if (!window._isRestoringRoute) {
    pushMirsRoute({
      tab: getActiveTabName(),
      modal: 'files',
      pid: p ? p.id : '',
      nid,
      att: initialAtt ? initialAtt.id : ''
    });
  }
}

async function shareAttachmentsLink(singleFile = false) {
  const nid = activeAttachNationalId || patients.find(x => x.id === activeAttachPatientId)?.nationalId || '';
  const urlObj = new URL(window.location.origin + window.location.pathname);
  urlObj.searchParams.set('tab', 'files');
  if (nid) urlObj.searchParams.set('nid', nid);
  else if (activeAttachPatientId) urlObj.searchParams.set('pid', activeAttachPatientId);
  if (singleFile && activeAttachId) urlObj.searchParams.set('att', activeAttachId);

  const shareUrl = urlObj.toString();
  const title = 'MIRS — Patient Files';
  const text = nid
    ? (currentLang === 'ar' ? `ملفات ومرفقات العميل (هوية: ${nid})` : `MIRS Patient Files (ID: ${nid})`)
    : 'MIRS Patient Files';

  if (typeof copyTextToClipboard === 'function') {
    copyTextToClipboard(shareUrl);
  }
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url: shareUrl });
      return;
    } catch {}
  }
  showToast(currentLang === 'ar' ? '🔗 تم نسخ رابط الملفات للمشاركة!' : '🔗 Files share link copied!');
}

function handleAttachDrop(ev) {
  ev.preventDefault();
  document.getElementById('attachDropzone').classList.remove('dragover');
  if (ev.dataTransfer?.files?.length) uploadAttachmentFiles(ev.dataTransfer.files);
}

function handleAttachFilesSelected(ev) {
  if (ev.target?.files?.length) uploadAttachmentFiles(ev.target.files);
  ev.target.value = '';
}

async function uploadAttachmentFiles(fileList) {
  if (!supabaseClient || !currentUser || !activeAttachPatientId) {
    return showToast('⚠️ Supabase connection required to upload files');
  }
  const files = Array.from(fileList);
  showToast(`⏳ Uploading ${files.length} file(s)...`);

  for (const file of files) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${currentUser.id}/${activeAttachPatientId}/${Date.now()}_${safeName}`;
    const { error: upErr } = await supabaseClient.storage
      .from('mirs_attachments')
      .upload(storagePath, file, { contentType: file.type || 'application/octet-stream', upsert: false });

    if (upErr) {
      showToast(`❌ Upload error: ${upErr.message}`);
      continue;
    }

    const { data: pub } = supabaseClient.storage.from('mirs_attachments').getPublicUrl(storagePath);
    const publicUrl = pub?.publicUrl || '';
    const record = {
      id: crypto.randomUUID(),
      pharmacy_id: currentUser.id,
      patient_id: activeAttachPatientId,
      file_name: file.name,
      file_type: file.type || '',
      file_size: file.size || 0,
      storage_path: storagePath,
      public_url: publicUrl,
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 365 * 86400000).toISOString()
    };

    await supabaseClient.from('mirs_attachments').insert(record);
    if (!attachmentsByPatient[activeAttachPatientId]) attachmentsByPatient[activeAttachPatientId] = [];
    attachmentsByPatient[activeAttachPatientId].unshift(record);
  }

  renderAttachGallery();
  updateFormAttachCount();
  renderPatients();
  const list = getAttachmentsForPatientOrNid(activeAttachPatientId, activeAttachNationalId);
  if (list.length > 0) previewAttachment(list[0].id);
  showToast('✅ Files uploaded & archived for 1 year');
}

function renderAttachGallery() {
  const grid = document.getElementById('attachGalleryGrid');
  if (!grid || (!activeAttachPatientId && !activeAttachNationalId)) return;
  const list = getAttachmentsForPatientOrNid(activeAttachPatientId, activeAttachNationalId);
  document.getElementById('attachCountBadge').textContent = list.length;

  if (list.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:18px; color:var(--text-muted); font-size:0.82rem;">${t('attEmptyList')}</div>`;
    return;
  }

  grid.innerHTML = list.map(att => {
    const isPdf = (att.file_type || '').includes('pdf') || /\.pdf$/i.test(att.file_name);
    const isActive = att.id === activeAttachId ? 'active' : '';
    const aprLabel = att._approvalNumber && att._approvalNumber !== 'IMPORTED' ? att._approvalNumber : '';
    const dispLabel = att._dispensingDate || '';
    return `
      <div class="attach-item-card ${isActive}" onclick="previewAttachment('${att.id}')">
        <div class="attach-thumb">
          ${isPdf
            ? `<div class="css-art-pdf-badge"></div>`
            : `<img src="${escapeAttr(att.public_url)}" alt="${escapeAttr(att.file_name)}" />`}
        </div>
        <div style="font-size:0.75rem; font-weight:700; color:var(--navy-900); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeAttr(att.file_name)}">
          ${escapeHtml(att.file_name)}
        </div>
        ${(aprLabel || dispLabel) ? `
          <div style="display:flex; flex-direction:column; gap:2px; margin-top:2px; font-size:0.65rem; font-weight:800;">
            ${aprLabel ? `<span style="color:#1d4ed8; background:#eff6ff; padding:1px 5px; border-radius:4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">📋 ${escapeHtml(aprLabel)}</span>` : ''}
            ${dispLabel ? `<span style="color:#9a3412; background:#fff7ed; padding:1px 5px; border-radius:4px;">📅 ${escapeHtml(dispLabel)}</span>` : ''}
          </div>` : ''}
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:2px;">
          <small style="font-size:0.65rem; color:var(--text-muted);">${(att.created_at || '').slice(0, 10)}</small>
          <button type="button" class="btn btn-sm btn-danger" style="padding:2px 6px; font-size:0.7rem;" onclick="event.stopPropagation(); deleteAttachment('${att.id}')">✕</button>
        </div>
      </div>`;
  }).join('');
}

function updateAttachNavControls() {
  const list = getAttachmentsForPatientOrNid(activeAttachPatientId, activeAttachNationalId);
  const idx = list.findIndex(x => x.id === activeAttachId);
  const counter = document.getElementById('attachNavCounter');
  const prevBtn = document.getElementById('attachPrevBtn');
  const nextBtn = document.getElementById('attachNextBtn');
  if (counter) counter.textContent = list.length > 0 && idx >= 0 ? `${idx + 1} / ${list.length}` : `0 / ${list.length}`;
  if (prevBtn) prevBtn.disabled = list.length <= 1;
  if (nextBtn) nextBtn.disabled = list.length <= 1;
}

function navigateAttachment(delta) {
  const list = getAttachmentsForPatientOrNid(activeAttachPatientId, activeAttachNationalId);
  if (list.length === 0) return;
  let idx = list.findIndex(x => x.id === activeAttachId);
  if (idx < 0) idx = 0;
  else idx = (idx + delta + list.length) % list.length;
  previewAttachment(list[idx].id);
}

function previewAttachment(attId) {
  const list = getAttachmentsForPatientOrNid(activeAttachPatientId, activeAttachNationalId);
  const att = list.find(x => x.id === attId);
  if (!att) return;

  activeAttachId = attId;
  attachPreviewScale = 1;
  document.getElementById('attachPreviewTitle').textContent = att.file_name;
  const dl = document.getElementById('attachDownloadLink');
  dl.href = att.public_url;
  dl.style.display = 'inline-flex';
  const shareBtn = document.getElementById('attachShareFileBtn');
  if (shareBtn) shareBtn.style.display = 'inline-flex';

  const metaBar = document.getElementById('attachFileMetaBar');
  if (metaBar) {
    const parts = [];
    if (att._nationalId) parts.push(`🪪 ${currentLang === 'ar' ? 'الهوية:' : 'ID:'} <span class="ltr-code">${escapeHtml(att._nationalId)}</span>`);
    if (att._approvalNumber) parts.push(`📋 ${currentLang === 'ar' ? 'موافقة:' : 'Approval:'} <span class="ltr-code">${escapeHtml(att._approvalNumber)}</span>`);
    if (att._dispensingDate) parts.push(`📅 ${currentLang === 'ar' ? 'تاريخ الصرف:' : 'Dispensed:'} <span class="ltr-code">${escapeHtml(att._dispensingDate)}</span>`);
    if (parts.length) {
      metaBar.innerHTML = parts.join(' &nbsp;|&nbsp; ');
      metaBar.style.display = 'flex';
    } else {
      metaBar.style.display = 'none';
    }
  }

  if (!window._isRestoringRoute && document.getElementById('attachmentsModal')?.classList.contains('open')) {
    pushMirsRoute({
      tab: getActiveTabName(),
      modal: 'files',
      pid: activeAttachPatientId && !String(activeAttachPatientId).startsWith('NID:') ? activeAttachPatientId : '',
      nid: activeAttachNationalId,
      att: attId
    }, true);
  }

  const stage = document.getElementById('attachPreviewStage');
  const isPdf = (att.file_type || '').includes('pdf') || /\.pdf$/i.test(att.file_name);
  if (isPdf) {
    stage.innerHTML = `<iframe src="${escapeAttr(att.public_url)}"></iframe>`;
  } else {
    stage.innerHTML = `<img id="attachPreviewImg" src="${escapeAttr(att.public_url)}" alt="${escapeAttr(att.file_name)}" />`;
  }
  renderAttachGallery();
  updateAttachNavControls();
}

document.addEventListener('keydown', (e) => {
  const modal = document.getElementById('attachmentsModal');
  if (!modal || !modal.classList.contains('open')) return;
  if (e.key === 'ArrowLeft') { e.preventDefault(); navigateAttachment(document.documentElement.dir === 'rtl' ? 1 : -1); }
  if (e.key === 'ArrowRight') { e.preventDefault(); navigateAttachment(document.documentElement.dir === 'rtl' ? -1 : 1); }
});

function zoomAttachPreview(delta) {
  const img = document.getElementById('attachPreviewImg');
  if (!img) return;
  attachPreviewScale = Math.min(4, Math.max(0.5, attachPreviewScale + delta));
  img.style.transform = `scale(${attachPreviewScale.toFixed(2)})`;
}

function resetAttachPreviewZoom() {
  const img = document.getElementById('attachPreviewImg');
  if (!img) return;
  attachPreviewScale = 1;
  img.style.transform = 'scale(1)';
}

function handleAttachPreviewWheel(e) {
  const img = document.getElementById('attachPreviewImg');
  if (!img) return;
  e.preventDefault();
  zoomAttachPreview(e.deltaY < 0 ? 0.2 : -0.2);
}

async function deleteAttachment(attId) {
  const ok = await showCssArtConfirm('Delete Attachment', 'تأكيد حذف هذا المرفق نهائياً؟\nConfirm delete this attachment?');
  if (!ok) return;
  const list = getAttachmentsForPatientOrNid(activeAttachPatientId, activeAttachNationalId);
  const att = list.find(x => x.id === attId);
  if (att && supabaseClient) {
    if (att.storage_path) await supabaseClient.storage.from('mirs_attachments').remove([att.storage_path]);
    await supabaseClient.from('mirs_attachments').delete().eq('id', attId);
  }
  const ownerPid = att?.patient_id || activeAttachPatientId;
  attachmentsByPatient[ownerPid] = (attachmentsByPatient[ownerPid] || []).filter(x => x.id !== attId);
  renderAttachGallery();
  updateFormAttachCount();
  renderPatients();
  showToast('🗑️ تم حذف المرفق');
}


// ==================== 18. Thermal Print Preview Modal (Queue Row & Multi-Select Print — MonoNR Chrome 4x6 Mode) ====================
let tpState = { patientIds: [], delivery: false, watermark: false, type: 'label' };

function getMirsPrintPrefs() {
  try {
    const raw = localStorage.getItem('mirs_print_prefs');
    if (raw) {
      return { size: '3x2', rotate: 0, scale: 95, chromeMode: false, chromePos: 'bottom', ...JSON.parse(raw) };
    }
  } catch {}
  return { size: '3x2', rotate: 0, scale: 95, chromeMode: false, chromePos: 'bottom' };
}

function getMirsPrintLayout() {
  const prefs = getMirsPrintPrefs();
  const sizeMap = {
    '3x2': { pageW: '3in', pageH: '2in' },
    '2x3': { pageW: '2in', pageH: '3in' },
    '60x40': { pageW: '60mm', pageH: '40mm' },
    '50x30': { pageW: '50mm', pageH: '30mm' }
  };
  const dim = prefs.chromeMode
    ? { pageW: '4in', pageH: '6in' }
    : (sizeMap[prefs.size] || sizeMap['3x2']);
  const scaleRatio = (prefs.scale || 95) / 100;
  const rotDeg = prefs.rotate || 0;
  const posMap = {
    bottom: 'align-items: flex-end; justify-content: center; padding-bottom: 0.02in;',
    center: 'align-items: center; justify-content: center;',
    top: 'align-items: flex-start; justify-content: center; padding-top: 0.04in;'
  };
  const chromeAlignCss = prefs.chromeMode
    ? (posMap[prefs.chromePos] || posMap.bottom)
    : 'align-items: center; justify-content: center;';
  const bodyHeight = prefs.chromeMode ? '5.82in' : dim.pageH;
  const labelW = prefs.chromeMode ? '3.82in' : '2.92in';
  const labelH = prefs.chromeMode ? '1.80in' : '1.88in';
  return { prefs, dim, scaleRatio, rotDeg, chromeAlignCss, bodyHeight, labelW, labelH };
}

function syncMirsPrintPrefControls() {
  const prefs = getMirsPrintPrefs();
  const cb = document.getElementById('mirsChromeModeCb');
  const sizeSel = document.getElementById('mirsSizeSelect');
  const rotSel = document.getElementById('mirsRotateSelect');
  const scaleSel = document.getElementById('mirsScaleSelect');
  const posSel = document.getElementById('mirsChromePosSelect');
  const calBox = document.getElementById('mirsPrintCalibrationBox');
  if (cb) cb.checked = Boolean(prefs.chromeMode);
  if (sizeSel) sizeSel.value = prefs.size;
  if (rotSel) rotSel.value = String(prefs.rotate);
  if (scaleSel) scaleSel.value = String(prefs.scale);
  if (posSel) posSel.value = prefs.chromePos;
  if (calBox) calBox.style.display = tpState.type === 'epson' ? 'none' : 'flex';
}

function updateMirsPrintPref(key, val) {
  const prefs = getMirsPrintPrefs();
  if (key === 'chromeMode') prefs.chromeMode = Boolean(val);
  else if (key === 'size' || key === 'chromePos') prefs[key] = String(val);
  else prefs[key] = Number(val);
  try {
    localStorage.setItem('mirs_print_prefs', JSON.stringify(prefs));
  } catch {}
  renderThermalPreview();
}

function openQueuePrintModal(patientId) {
  tpState.patientIds = [patientId];
  syncMirsPrintPrefControls();
  renderThermalPreview();
  document.getElementById('thermalPrintModal').classList.add('open');
}

function toggleTpOption(opt) {
  tpState[opt] = !tpState[opt];
  document.getElementById('tpDeliveryBtn').textContent = `${t('tpDelivery')} ${tpState.delivery ? t('tpYes') : t('tpNo')}`;
  document.getElementById('tpWatermarkBtn').textContent = `${t('tpWatermark')} ${tpState.watermark ? t('tpYes') : t('tpNo')}`;
  renderThermalPreview();
}

function setTpPrinterType(type) {
  tpState.type = type;
  const lblBtn = document.getElementById('tpTypeLabel');
  const rollBtn = document.getElementById('tpTypeRoll');
  lblBtn.style.borderColor = type === 'label' ? 'var(--navy-900)' : 'var(--border)';
  lblBtn.style.background = type === 'label' ? 'var(--navy-50)' : '#fff';
  rollBtn.style.borderColor = type === 'epson' ? 'var(--navy-900)' : 'var(--border)';
  rollBtn.style.background = type === 'epson' ? 'var(--navy-50)' : '#fff';
  syncMirsPrintPrefControls();
  renderThermalPreview();
}

function buildThermalCardHtml(p, idx = 0, isPreview = true, addPageBreak = false) {
  const nowStr = new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const phName = currentUser ? `Pharmacy ${currentUser.pharmacy_code}` : 'MIRS Insurance';
  const invSvgId = isPreview ? `tp-inv-bc-prev-${idx}` : `tp-inv-bc-print-${idx}`;
  const invNum = String(p.invoiceNumber || '').trim();

  return `
    <div class="thermal-label-card" style="position:relative; background:#fff; border:1.5px solid #000; border-radius:8px; padding:5px 8px; width:${tpState.type === 'epson' ? '76mm' : '100%'}; margin:0 auto; overflow:visible; color:#000; display:flex; flex-direction:column; justify-content:space-between; gap:2px; box-sizing:border-box; ${addPageBreak ? 'page-break-after:always; break-after:page;' : ''}">
      ${tpState.watermark && tpState.delivery ? `
        <div style="position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:2rem; font-weight:900; color:rgba(249,115,22,0.14); transform:rotate(-22deg); pointer-events:none;">
          DELIVERY
        </div>` : ''}
      <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.70rem; line-height:1.2; border-bottom:1px solid #000; padding-bottom:2px; margin-bottom:2px;">
        <span>${nowStr}</span>
        <strong style="font-size:0.80rem;">${escapeHtml(phName)}</strong>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.73rem; line-height:1.25; gap:4px; flex-wrap:wrap;">
        <span>${p.approvalNumber ? `Apr: <strong>${escapeHtml(p.approvalNumber)}</strong>` : `Pol: <strong>${escapeHtml(p.policyNumber || '—')}</strong>`}</span>
        ${p.phoneNumber ? `<span>📱 <strong>${escapeHtml(p.phoneNumber)}</strong></span>` : ''}
        <strong class="bidi-text" style="font-size:0.78rem;">${escapeHtml(p.patientName || 'Insurance Patient')}</strong>
      </div>
      <div style="display:grid; grid-template-columns:1fr auto 1fr; align-items:center; gap:6px; font-size:0.82rem; line-height:1.2; padding:1px 0;">
        <strong class="ltr-code" style="font-weight:900; font-size:0.82rem; letter-spacing:0.2px; justify-self:start; white-space:nowrap;">ID: ${escapeHtml(p.nationalId || '—')}</strong>
        <span style="font-size:2.15rem; font-weight:900; line-height:0.95; min-width:44px; text-align:center; justify-self:center;">${p.queueNumber || '—'}</span>
        <div style="justify-self:end; text-align:end;">
          ${tpState.delivery ? `<span style="background:#000; color:#fff; padding:1px 8px; border-radius:999px; font-size:0.66rem; font-weight:800; white-space:nowrap;">🚚 DELIVERY</span>` : ''}
        </div>
      </div>
      <div style="border-top:1px solid #000; padding-top:2px; text-align:center; line-height:1.1;">
        ${invNum
          ? `<div style="font-size:0.62rem; font-weight:800; letter-spacing:0.4px;">INVOICE #</div><svg id="${invSvgId}" style="display:block; margin:0 auto; max-width:100%; height:auto;"></svg>`
          : `<div style="font-size:0.72rem; font-weight:900; padding:4px 0;">INVOICE #: —</div>`}
      </div>
    </div>`;
}

function updateTpFontSize(val) {
  const size = Math.max(10, Math.min(26, Number(val) || 13));
  tpState.fontSize = size;
  const valEl = document.getElementById('tpFontSizeVal');
  if (valEl) valEl.textContent = size;
  const stage = document.getElementById('tpPreviewStage');
  if (stage) stage.style.fontSize = `${size}px`;
}

function addFreePrintBlock() {
  const stage = document.getElementById('tpPreviewStage');
  if (!stage) return;
  const div = document.createElement('div');
  div.className = 'thermal-label-card';
  div.style.width = tpState.printerType === 'epson' ? '76mm' : '100%';
  div.style.fontSize = 'inherit';
  div.innerHTML = `
    <div style="font-weight:900; border-bottom:1px solid #000; padding-bottom:4px; margin-bottom:6px;">MIRS — Custom Print</div>
    <div style="min-height:42px; white-space:pre-wrap;">اكتب أي نص أو ملاحظة هنا...</div>
  `;
  stage.appendChild(div);
  div.scrollIntoView({ behavior: 'smooth', block: 'end' });
}

function renderThermalPreview() {
  const stage = document.getElementById('tpPreviewStage');
  if (!stage) return;
  const size = tpState.fontSize || 13;
  stage.style.fontSize = `${size}px`;
  const slider = document.getElementById('tpFontSizeSlider');
  const valEl = document.getElementById('tpFontSizeVal');
  if (slider) slider.value = size;
  if (valEl) valEl.textContent = size;

  const list = (tpState.patientIds || []).map(id => patients.find(x => x.id === id)).filter(Boolean);
  if (list.length === 0) {
    stage.innerHTML = '';
    addFreePrintBlock();
    return;
  }
  syncMirsPrintPrefControls();
  stage.innerHTML = list.map((p, idx) => buildThermalCardHtml(p, idx, true, false)).join('');
  if (tpState.type !== 'epson') {
    const prefs = getMirsPrintPrefs();
    stage.querySelectorAll('.thermal-label-card').forEach(card => {
      card.style.transform = `scale(${(prefs.scale || 95) / 100}) rotate(${prefs.rotate || 0}deg)`;
      card.style.transformOrigin = 'center center';
    });
  }
  if (typeof JsBarcode !== 'undefined') {
    list.forEach((p, idx) => {
      const invNum = String(p.invoiceNumber || '').trim();
      if (!invNum) return;
      try {
        JsBarcode(`#tp-inv-bc-prev-${idx}`, invNum, { format: 'CODE128', width: 1.35, height: 28, fontSize: 10, margin: 1, textMargin: 1 });
      } catch {}
    });
  }
}

function executeThermalModalPrint() {
  const stage = document.getElementById('tpPreviewStage');
  if (!stage) return;
  const size = tpState.fontSize || 13;

  // Epson 80mm roll uses normal browser print area
  if (tpState.type === 'epson') {
    const printArea = document.getElementById('mirsPrintArea');
    if (!printArea) return;
    printArea.style.fontSize = `${size}px`;
    printArea.innerHTML = stage.innerHTML;
    closeModal('thermalPrintModal');
    window.print();
    return;
  }

  // Label Printer uses MonoNR-style hidden iframe with exact Chrome 4x6 / size / rotate / scale / position layout
  let printFrame = document.getElementById('mirsThermalPrintIframe');
  if (!printFrame) {
    printFrame = document.createElement('iframe');
    printFrame.id = 'mirsThermalPrintIframe';
    printFrame.style.position = 'fixed';
    printFrame.style.right = '0';
    printFrame.style.bottom = '0';
    printFrame.style.width = '1px';
    printFrame.style.height = '1px';
    printFrame.style.opacity = '0.01';
    printFrame.style.pointerEvents = 'none';
    printFrame.style.border = '0';
    document.body.appendChild(printFrame);
  }

  const { dim, scaleRatio, rotDeg, chromeAlignCss, bodyHeight, labelW, labelH } = getMirsPrintLayout();
  const cards = Array.from(stage.querySelectorAll('.thermal-label-card'));
  const pagesHtml = cards.length > 0
    ? cards.map((card, i) => {
        const clone = card.cloneNode(true);
        clone.style.transform = `scale(${scaleRatio}) rotate(${rotDeg}deg)`;
        clone.style.transformOrigin = 'center center';
        clone.style.width = labelW;
        clone.style.maxWidth = labelW;
        clone.style.height = labelH;
        clone.style.margin = '0';
        clone.style.boxSizing = 'border-box';
        clone.style.overflow = 'visible';
        const isLast = i === cards.length - 1;
        return `<div class="mirs-print-page" style="${isLast ? '' : 'page-break-after:always; break-after:page;'}">${clone.outerHTML}</div>`;
      }).join('')
    : `<div class="mirs-print-page">${stage.innerHTML}</div>`;

  const html = `<!DOCTYPE html>
<html lang="ar">
<head>
  <meta charset="utf-8" />
  <title>MIRS Thermal Label</title>
  <style>
    @page { size: ${dim.pageW} ${dim.pageH}; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${dim.pageW};
      margin: 0;
      padding: 0;
      background: #fff;
      color: #000;
      font-size: ${size}px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", Arial, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .mirs-print-page {
      width: ${dim.pageW};
      height: ${bodyHeight};
      padding: 0.04in;
      overflow: hidden;
      display: flex;
      ${chromeAlignCss}
    }
    .thermal-label-card {
      border: 1.5px solid #000 !important;
      border-radius: 6px !important;
      padding: 5px 8px !important;
      background: #fff !important;
      color: #000 !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-between !important;
    }
    svg { max-width: 100%; height: auto; display: block; margin: 0 auto; }
  </style>
</head>
<body>${pagesHtml}</body>
</html>`;

  closeModal('thermalPrintModal');
  const doc = printFrame.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    try {
      printFrame.contentWindow.focus();
      printFrame.contentWindow.print();
    } catch {}
  }, 180);
}


// ==================== 19. Saudi & Bahrain Insurance Companies + Brand Logos + Premium Combobox ====================
const INSURANCE_BRAND_META = [
  { key: /tamaya|تمايا/i, code: 'TAM', bg: '#15803d', fg: '#fde047' },
  { key: /bupa|بوبا/i, code: 'BUPA', bg: '#0079c8', fg: '#ffffff' },
  { key: /tawuniya|tawunyia|التعاونية/i, code: 'TAW', bg: '#15803d', fg: '#ffffff' },
  { key: /medgulf|ميدغلف|ميد\s*غلف/i, code: 'MEDG', bg: '#1d4ed8', fg: '#ffffff' },
  { key: /rajhi|takaful|الراجحي|تكافل/i, code: 'TAK', bg: '#1e3a8a', fg: '#fde047' },
  { key: /saico|سايكو|العربية السعودية للتأمين/i, code: 'SAICO', bg: '#16a34a', fg: '#ffffff' },
  { key: /gig|axa|أكسا|اكسا|الخليج للتأمين/i, code: 'GIG', bg: '#312e81', fg: '#fb923c' },
  { key: /walaa|ولاء/i, code: 'WALAA', bg: '#0284c7', fg: '#ffffff' },
  { key: /malath|ملاذ/i, code: 'MAL', bg: '#0f766e', fg: '#ffffff' },
  { key: /etihad|tradeunion|الاتحاد/i, code: 'ETIHAD', bg: '#b45309', fg: '#ffffff' },
  { key: /arabian\s*shield|arabianshield|الدرع/i, code: 'SHLD', bg: '#7c2d12', fg: '#ffffff' },
  { key: /salama|سلامة/i, code: 'SAL', bg: '#059669', fg: '#ffffff' },
  { key: /gulf\s*union|gulfunion|اتحاد الخليج/i, code: 'GUA', bg: '#1e40af', fg: '#ffffff' },
  { key: /acig|أسيج|اسيج/i, code: 'ACIG', bg: '#9333ea', fg: '#ffffff' },
  { key: /buruj|بروج/i, code: 'BRJ', bg: '#b91c1c', fg: '#ffffff' },
  { key: /sagr|sag|الصقر/i, code: 'SAGR', bg: '#0369a1', fg: '#ffffff' },
  { key: /mutakamela|متكاملة/i, code: 'MUT', bg: '#0f172a', fg: '#38bdf8' },
  { key: /orient|أورينت|اورينت/i, code: 'ORN', bg: '#9a3412', fg: '#ffffff' },
  { key: /enaya|عناية/i, code: 'ENAYA', bg: '#0d9488', fg: '#ffffff' },
  { key: /amana|أمانة|امانة/i, code: 'AMANA', bg: '#15803d', fg: '#ffffff' },
  { key: /globemed|غلوب/i, code: 'GMED', bg: '#0284c7', fg: '#ffffff' },
  { key: /tcs|cigna|ggi/i, code: 'TCS', bg: '#0f172a', fg: '#fb923c' }
];

const INSURANCE_NORMALIZE_RULES = [
  { re: /globemed.*(etihad|union|الاتحاد)|غلوب\s*ميد.*الاتحاد/i, name: 'Globemed (Al Etihad)' },
  { re: /globemed.*(amana|أمانة|امانة)|غلوب\s*ميد.*(أمانة|امانة)/i, name: 'Globemed (Amana)' },
  { re: /globemed.*(arabia|العربية)|غلوب\s*ميد.*العربية/i, name: 'Globemed (Arabia)' },
  { re: /globemed.*(mutakamela|allianz|متكاملة|أليانز|اليانز)|غلوب\s*ميد.*(متكاملة|أليانز|اليانز)/i, name: 'Globemed (Mutakamela)' },
  { re: /globemed.*(orient|أورينت|اورينت)|غلوب\s*ميد.*(أورينت|اورينت)/i, name: 'Globemed (Orient)' },
  { re: /globemed.*(salama|سلامة)|غلوب\s*ميد.*سلامة/i, name: 'Globemed (SALAMA)' },
  { re: /globemed.*(enaya|عناية)|غلوب\s*ميد.*عناية/i, name: 'Globemed (Saudi Enaya)' },
  { re: /globemed.*(walaa|ولاء)|غلوب\s*ميد.*ولاء/i, name: 'Globemed (Walaa)' },
  { re: /tcs.*(acig|أسيج|اسيج)/i, name: 'TCS (ACIG)' },
  { re: /tcs.*(sagr|sag|الصقر)/i, name: 'TCS (Al Sagr)' },
  { re: /tcs.*(arabian\s*shield|arabianshield|الدرع)/i, name: 'TCS (ArabianShield)' },
  { re: /tcs.*(buruj|بروج)/i, name: 'TCS (Buruj)' },
  { re: /tcs.*(cigna|سيجنا)/i, name: 'TCS (Cigna)' },
  { re: /tcs.*(ggi|gulf\s*general|الخليجية\s*العامة)/i, name: 'TCS (GGI)' },
  { re: /tcs.*(enaya|عناية)/i, name: 'TCS (Saudi Enaya)' },
  { re: /tcs.*(medgulf|ميدغلف|ميد\s*غلف)/i, name: 'TCS(MedGulf)' },
  { re: /tamaya|تمايا/i, name: 'TAMAYA (TAWUNYIA)' },
  { re: /bupa|بوبا/i, name: 'BUPA' },
  { re: /tawuniya|tawunyia|التعاونية/i, name: 'TAWUNYIA' },
  { re: /medgulf|ميدغلف|ميد\s*غلف/i, name: 'MedGulf' },
  { re: /saico|سايكو|العربية\s*السعودية\s*للتأمين/i, name: 'SAICO' },
  { re: /gig|axa|أكسا|اكسا|الخليج\s*للتأمين/i, name: 'GIG (Previously AXA)' },
  { re: /gulf\s*union|gulfunion|اتحاد\s*الخليج/i, name: 'GulfUnion Al Ahlia' },
  { re: /malath|ملاذ/i, name: 'Malath' },
  { re: /takaful|rajhi|الراجحي|تكافل/i, name: 'TAKAFUL' },
  { re: /walaa|ولاء/i, name: 'WALAA' },
  { re: /arabian\s*shield|arabianshield|الدرع\s*العربي/i, name: 'Arabian Shield' }
];

function normalizeInsuranceCompanyName(rawName) {
  const clean = String(rawName || '').trim();
  if (!clean) return '';
  for (const rule of INSURANCE_NORMALIZE_RULES) {
    if (rule.re.test(clean)) return rule.name;
  }
  return clean;
}

function getInsuranceCompanyLogoHtml(companyName, size = 26) {
  const name = normalizeInsuranceCompanyName(companyName);
  if (!name) return '';
  const hit = INSURANCE_BRAND_META.find(b => b.key.test(name));
  const code = hit ? hit.code : name.replace(/[^A-Za-z\u0600-\u06FF]/g, '').slice(0, 3).toUpperCase() || 'INS';
  const bg = hit ? hit.bg : '#0f294a';
  const fg = hit ? hit.fg : '#ffffff';
  const fontSize = code.length > 4 ? Math.max(7, Math.floor(size * 0.28)) : Math.max(8, Math.floor(size * 0.34));
  return `<span class="ins-company-logo-badge" title="${escapeAttr(name)}" style="min-width:${size}px; height:${size}px; padding:0 5px; background:${bg}; color:${fg}; font-size:${fontSize}px;">${escapeHtml(code)}</span>`;
}

const INSURANCE_COMPANY_GROUPS = [
  {
    labelEn: 'Insurance Companies',
    labelAr: 'شركات التأمين المعتمدة',
    items: [
      'Arabian Shield',
      'BUPA',
      'GIG (Previously AXA)',
      'Globemed (Al Etihad)',
      'Globemed (Amana)',
      'Globemed (Arabia)',
      'Globemed (Mutakamela)',
      'Globemed (Orient)',
      'Globemed (SALAMA)',
      'Globemed (Saudi Enaya)',
      'Globemed (Walaa)',
      'GulfUnion Al Ahlia',
      'Malath',
      'MedGulf',
      'SAICO',
      'TAKAFUL',
      'TAMAYA (TAWUNYIA)',
      'TAWUNYIA',
      'TCS (ACIG)',
      'TCS (Al Sagr)',
      'TCS (ArabianShield)',
      'TCS (Buruj)',
      'TCS (Cigna)',
      'TCS (GGI)',
      'TCS (Saudi Enaya)',
      'TCS(MedGulf)',
      'WALAA'
    ]
  }
];

const CHI_INSURANCE_COMPANIES = INSURANCE_COMPANY_GROUPS.flatMap(g => g.items);

let _activeInsDropdownInput = null;
function getOrCreatePremiumCompanyDropdown() {
  let dd = document.getElementById('insPremiumDropdown');
  if (!dd) {
    dd = document.createElement('div');
    dd.id = 'insPremiumDropdown';
    dd.className = 'ins-premium-dropdown';
    document.body.appendChild(dd);
  }
  return dd;
}

function openPremiumCompanyDropdown(inputEl) {
  if (!inputEl) return;
  _activeInsDropdownInput = inputEl;
  const dd = getOrCreatePremiumCompanyDropdown();
  const q = (inputEl.value || '').trim().toLowerCase();

  let html = '';
  for (const grp of INSURANCE_COMPANY_GROUPS) {
    const hits = grp.items.filter(name => !q || name.toLowerCase().includes(q));
    if (hits.length === 0) continue;
    html += `<div class="ins-dd-group-lbl">${currentLang === 'ar' ? grp.labelAr : grp.labelEn}</div>`;
    html += hits.map(name => `
      <div class="ins-dd-item" onmousedown="event.preventDefault(); selectPremiumCompany('${escapeAttr(name)}')">
        <div class="ins-dd-item-left">
          ${getInsuranceCompanyLogoHtml(name, 22)}
          <span class="name bidi-text">${escapeHtml(name)}</span>
        </div>
      </div>`).join('');
  }

  if (!html) {
    dd.classList.remove('open');
    return;
  }

  dd.innerHTML = html;
  const rect = inputEl.getBoundingClientRect();
  const spaceBelow = window.innerHeight - rect.bottom;
  const ddWidth = Math.max(rect.width, 260);
  dd.style.width = `${Math.min(ddWidth, window.innerWidth - 20)}px`;
  dd.style.left = `${Math.max(10, Math.min(rect.left, window.innerWidth - ddWidth - 10))}px`;
  if (spaceBelow < 220 && rect.top > 240) {
    dd.style.top = 'auto';
    dd.style.bottom = `${window.innerHeight - rect.top + 4}px`;
  } else {
    dd.style.bottom = 'auto';
    dd.style.top = `${rect.bottom + 4}px`;
  }
  dd.classList.add('open');
}

function selectPremiumCompany(name) {
  if (_activeInsDropdownInput) {
    _activeInsDropdownInput.value = name;
    _activeInsDropdownInput.dispatchEvent(new Event('input', { bubbles: true }));
    _activeInsDropdownInput.dispatchEvent(new Event('change', { bubbles: true }));
  }
  closePremiumCompanyDropdown();
}

function closePremiumCompanyDropdown() {
  const dd = document.getElementById('insPremiumDropdown');
  if (dd) dd.classList.remove('open');
}

document.addEventListener('mousedown', (e) => {
  const dd = document.getElementById('insPremiumDropdown');
  if (!dd || !dd.classList.contains('open')) return;
  if (dd.contains(e.target) || e.target === _activeInsDropdownInput) return;
  closePremiumCompanyDropdown();
});

function renderCompanyChips(patientId) {
  const input = document.getElementById(`ie-comp-${patientId}`);
  const box = document.getElementById(`ie-comp-sug-${patientId}`);
  if (!input || !box) return;
  const q = (input.value || '').trim().toLowerCase();
  const matches = CHI_INSURANCE_COMPANIES.filter(c => !q || c.toLowerCase().includes(q)).slice(0, 8);
  box.innerHTML = matches.map(c => `
    <button type="button" class="card-dur-btn" style="font-size:0.7rem;"
            onclick="document.getElementById('ie-comp-${patientId}').value='${escapeAttr(c)}'; document.getElementById('ie-comp-sug-${patientId}').innerHTML='';">
      ${escapeHtml(c)}
    </button>`).join('');
}

// ==================== 20. Drugs Manager Popup (Search + Scan + Image + Qty) ====================
let dmTarget = { type: 'form', patientId: null };

function openDrugsManager(type, patientId = null) {
  dmTarget = { type, patientId };
  const p = patientId ? patients.find(x => x.id === patientId) : null;
  const apr = p ? p.approvalNumber : (document.getElementById('approvalNumber')?.value || '');
  const inv = p ? p.invoiceNumber : (document.getElementById('invoiceNumber')?.value || '');
  document.getElementById('dmSubtitle').textContent = p
    ? `${p.patientName || p.nationalId} ${apr ? `| Apr: ${apr}` : ''} ${inv ? `| Inv: ${inv}` : ''}`
    : `New Record ${apr ? `| Apr: ${apr}` : ''} ${inv ? `| Inv: ${inv}` : ''}`;

  document.getElementById('dmSearchInput').value = '';
  document.getElementById('dmSearchResults').innerHTML = '';
  document.getElementById('drugsManagerModal').classList.add('open');
  requestAnimationFrame(() => {
    renderDmAttachedList();
  });
  if (!window._isRestoringRoute && type === 'patient' && patientId) {
    pushMirsRoute({ tab: getActiveTabName(), modal: 'drugs', pid: patientId });
  }
}

function getDmDrugsArray() {
  if (dmTarget.type === 'form') return formDrugsList;
  const p = patients.find(x => x.id === dmTarget.patientId);
  if (!p) return [];
  if (!p.drugsList) p.drugsList = [];
  return p.drugsList;
}

function syncDmAfterChange() {
  renderDmAttachedList();
  if (dmTarget.type === 'form') {
    const gnEl = document.getElementById('generalNote');
    if (gnEl) gnEl.value = ensureMilkNoteIfNeeded(gnEl.value, formDrugsList);
    renderFormDrugsPreview();
  } else {
    const p = patients.find(x => x.id === dmTarget.patientId);
    if (p) {
      p.generalNote = ensureMilkNoteIfNeeded(p.generalNote, p.drugsList);
      persistPatient(p).catch(err => console.error('Background persistPatient error:', err));
    }
    requestAnimationFrame(() => refreshAllViews());
  }
}

function renderDmSearchResults() {
  const q = (document.getElementById('dmSearchInput').value || '').trim().toLowerCase();
  const box = document.getElementById('dmSearchResults');
  if (q.length < 2) { box.innerHTML = ''; return; }

  // Search productsDB first (has images & active ingredients), then fallback to DRUGS_DB
  let matches = (window.productsDB || []).filter(p =>
    (p.Name && p.Name.toLowerCase().includes(q)) ||
    (p.ActiveIngredient && p.ActiveIngredient.toLowerCase().includes(q)) ||
    (p.Code && p.Code.includes(q))
  ).slice(0, 15);

  if (matches.length === 0 && drugsFuse) {
    matches = drugsFuse.search(q).slice(0, 15).map(r => ({
      Code: String(r.item.Code || ''),
      Name: r.item['Item Name'] || '',
      ActiveIngredient: '',
      imageUrl: ''
    }));
  }

  box.innerHTML = matches.map(m => `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:7px 10px; border:1px solid var(--border); border-radius:8px; background:#fff;">
      <div style="display:flex; align-items:center; gap:10px; min-width:0;">
        <div class="product-thumb-box" style="width:42px; height:42px;">
          ${m.imageUrl
            ? `<img src="${escapeAttr(m.imageUrl)}" alt="${escapeAttr(m.Name)}" onerror="this.outerHTML='<i class=\\'fa-solid fa-pills\\' style=\\'color:var(--navy-900);\\'></i>'" />`
            : `<i class="fa-solid fa-pills" style="color:var(--navy-900);"></i>`}
        </div>
        <div style="min-width:0;">
          <div style="font-weight:800; font-size:0.84rem; color:var(--navy-900);">${escapeHtml(m.Name)}</div>
          <div style="font-size:0.74rem; color:var(--orange-600);">${escapeHtml(m.ActiveIngredient || '')} <span class="ltr-code">(${escapeHtml(m.Code)})</span></div>
        </div>
      </div>
      <button type="button" class="btn btn-sm btn-orange" onclick='addDrugFromManager(${JSON.stringify(m).replace(/'/g, "&#39;")})'>${t('btnAddPlus')}</button>
    </div>`).join('');
}

async function addDrugFromManager(item) {
  const arr = getDmDrugsArray();
  const existing = arr.find(d => d.code === item.Code && item.Code);
  if (existing) {
    existing.qty = (Number(existing.qty) || 1) + 1;
  } else {
    arr.unshift({
      code: item.Code || '',
      name: item.Name || '',
      activeIngredient: item.ActiveIngredient || '',
      imageUrl: item.imageUrl || '',
      qty: 1,
      qrs: []
    });
  }
  document.getElementById('dmSearchResults').innerHTML = '';
  document.getElementById('dmSearchInput').value = '';
  await syncDmAfterChange();
  showToast(`✅ Added: ${item.Name}`);
}

function renderDmAttachedList() {
  const arr = getDmDrugsArray();
  document.getElementById('dmCountBadge').textContent = arr.length;
  const box = document.getElementById('dmAttachedList');
  if (!box) return;

  if (arr.length === 0) {
    box.innerHTML = `<div style="text-align:center; padding:24px; color:var(--text-muted); font-size:0.84rem;">${t('dmEmpty')}</div>`;
    return;
  }

  window._lbGalleries = window._lbGalleries || {};
  window._lbGalleries['dm'] = arr.map(d => {
    const meta = d.code && typeof resolveProductMeta === 'function' ? resolveProductMeta(d.code) : {};
    const imgUrl = formatAlDawaaMediaUrl(d.imageUrl || meta.imageUrl || '');
    return { url: imgUrl, name: d.name || 'Product', qty: Number(d.qty) || (d.qrs?.length || 1) };
  });

  box.innerHTML = arr.map((d, idx) => {
    const qty = Number(d.qty) || (d.qrs?.length || 1);
    const meta = d.code && typeof resolveProductMeta === 'function' ? resolveProductMeta(d.code) : {};
    const imgUrl = formatAlDawaaMediaUrl(d.imageUrl || meta.imageUrl || '');
    const activeIng = d.activeIngredient || meta.activeIngredient || '';
    if (imgUrl && d.imageUrl !== imgUrl) d.imageUrl = imgUrl;
    const isAcute = typeof isAcuteDrugCode === 'function' && isAcuteDrugCode(d.code);

    return `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px; background:${isAcute ? '#fff1f2' : 'var(--bg-page)'}; border:1.5px solid ${isAcute ? '#fca5a5' : 'var(--border)'}; border-radius:10px; flex-wrap:wrap;">
        <div style="display:flex; align-items:center; gap:10px; flex:1; min-width:200px;">
          <div id="dm-thumb-${idx}" class="product-thumb-box large" style="width:58px; height:58px;" ${imgUrl ? `onclick="openImageLightbox(this.querySelector('img')?.currentSrc || this.querySelector('img')?.src || '${escapeAttr(imgUrl)}', '${escapeAttr(d.name)}', { galleryKey: 'dm', index: ${idx}, qty: ${qty} })" title="${t('lblClickToZoom')}"` : ''}>
            ${imgUrl
              ? `<img src="${escapeAttr(imgUrl)}" loading="lazy" alt="${escapeAttr(d.name)}" onerror="handleBrokenDrugImage(this, '${escapeAttr(d.code || '')}', '${escapeAttr(d.name || '')}', ${idx})" />`
              : `<i class="fa-solid fa-pills fa-lg" style="color:var(--navy-900);"></i>`}
          </div>
          <div style="min-width:0;">
            <div style="font-weight:800; font-size:0.88rem; color:var(--navy-900);">
              ${escapeHtml(d.name)}
              ${isAcute ? `<span class="acute-badge-all" style="margin-inline-start:6px;">🚫 ACUTE</span>` : ''}
            </div>
            ${activeIng ? `<div style="font-size:0.75rem; color:var(--orange-600); font-weight:700;">🧪 ${escapeHtml(activeIng)}</div>` : ''}
            <div style="font-size:0.72rem; color:var(--text-muted);">
              ${t('lblCodeShort')} <span class="ltr-code">${escapeHtml(d.code || '—')}</span>
              ${d.qrs?.length ? ` | <span class="badge badge-orange">${d.qrs.length} QR</span>` : ''}
            </div>
          </div>
        </div>

        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          ${d.code ? `<button type="button" class="btn btn-sm ${isAcute ? 'btn-danger' : 'btn-outline'}" onclick="toggleDrugAcuteCode('${escapeAttr(d.code)}')" title="${currentLang === 'ar' ? 'تحديد هذا الصنف كـ Acute' : 'Mark/Unmark as Acute'}" style="font-size:0.74rem;">
            ${isAcute ? '🚫 Acute ✓' : '🚫 + Acute'}
          </button>` : ''}
          <button type="button" class="btn btn-sm btn-outline" onclick="changeDmDrugQty(${idx}, -1)">-</button>
          <strong class="ltr-code" style="min-width:24px; text-align:center;">${qty}</strong>
          <button type="button" class="btn btn-sm btn-outline" onclick="changeDmDrugQty(${idx}, 1)">+</button>
          ${d.qrs?.length ? `<button type="button" class="btn btn-sm btn-orange" onclick="showProductQrModal('${escapeAttr(d.qrs[0].raw)}', '${escapeAttr(d.name)}', '${escapeAttr(activeIng)}')" title="View QR"><i class="fa-solid fa-qrcode"></i></button>` : ''}
          <button type="button" class="btn btn-sm btn-primary" onclick="scanOrAttachQrToDmDrug(${idx})" title="${currentLang === 'ar' ? 'إضافة / مسح QR لهذا الصنف' : 'Scan / Add QR for this drug'}">
            <i class="fa-solid fa-camera"></i> + QR
          </button>
          <button type="button" class="btn btn-sm btn-danger" onclick="removeDmDrug(${idx})">✕</button>
        </div>
      </div>`;
  }).join('');

  // Trigger background Al-Dawaa OCC + Se7en image lookup for any drug still missing an image
  arr.forEach((d, idx) => {
    if (!d.imageUrl && d.code) {
      resolveMissingProductImageAsync(d.code, d.name).then(foundUrl => {
        if (!foundUrl) return;
        d.imageUrl = foundUrl;
        if (window._lbGalleries?.dm?.[idx]) window._lbGalleries.dm[idx].url = foundUrl;
        const wrap = document.getElementById(`dm-thumb-${idx}`);
        if (wrap) {
          wrap.onclick = () => openImageLightbox(foundUrl, d.name, { galleryKey: 'dm', index: idx, qty: Number(d.qty) || (d.qrs?.length || 1) });
          wrap.title = t('lblClickToZoom');
          wrap.innerHTML = `<img src="${escapeAttr(foundUrl)}" loading="lazy" alt="${escapeAttr(d.name)}" onerror="this.outerHTML='<i class=\\'fa-solid fa-pills fa-lg\\' style=\\'color:var(--navy-900);\\'></i>'" />`;
        }
      });
    }
  });
}

function scanOrAttachQrToDmDrug(idx) {
  const arr = getDmDrugsArray();
  const d = arr[idx];
  if (!d) return;
  closeModal('drugsManagerModal');
  if (dmTargetMode === 'patient' && dmTargetPatientId) {
    openScannerForTarget('patient', dmTargetPatientId);
  } else {
    openScannerForTarget('form');
  }
}

async function changeDmDrugQty(idx, delta) {
  const arr = getDmDrugsArray();
  if (!arr[idx]) return;
  const cur = Number(arr[idx].qty) || 1;
  arr[idx].qty = Math.max(1, cur + delta);
  await syncDmAfterChange();
}

async function removeDmDrug(idx) {
  const ok = await showCssArtConfirm('Remove Drug', 'تأكيد حذف هذا الدواء؟ / Confirm remove this drug?');
  if (!ok) return;
  const arr = getDmDrugsArray();
  arr.splice(idx, 1);
  await syncDmAfterChange();
  showToast('🗑️ Drug removed');
}

function openScannerFromDrugsManager() {
  openScannerForTarget(dmTarget.type, dmTarget.patientId);
}


function scrollToLastQueueRow() {
  if (!lastAddedQueueNumber) return showToast('الطابور فارغ حالياً');
  const row = document.getElementById(`queue-row-${lastAddedQueueNumber}`);
  if (!row) return;
  row.scrollIntoView({ behavior: 'smooth', block: 'center' });
  row.classList.add('queue-row-highlight');
  setTimeout(() => row.classList.remove('queue-row-highlight'), 2200);
}


// ==================== 21. Browser-Cached 6-Digit Product Image Resolver ====================
const MIRS_IMG_CACHE_KEY = 'mirs_img_cache_v1';
let _imgCacheMem = null;

function getProductImgCache() {
  if (_imgCacheMem) return _imgCacheMem;
  try {
    const raw = localStorage.getItem(MIRS_IMG_CACHE_KEY);
    _imgCacheMem = raw ? JSON.parse(raw) : {};
  } catch {
    _imgCacheMem = {};
  }
  return _imgCacheMem;
}

function saveProductImgCache() {
  if (!_imgCacheMem) return;
  try {
    localStorage.setItem(MIRS_IMG_CACHE_KEY, JSON.stringify(_imgCacheMem));
  } catch (_) {}
}

function resolveProductMeta(code, fallbackName = '') {
  const c = String(code || '').trim();
  const cache = getProductImgCache();
  if (c && cache[c] && cache[c].imageUrl) {
    const fixed = formatAlDawaaMediaUrl(cache[c].imageUrl);
    if (fixed) return { ...cache[c], imageUrl: fixed };
  }

  let prod = null;
  if (c && window.masterProductsMap && typeof window.masterProductsMap.get === 'function') {
    prod = window.masterProductsMap.get(c) || window.masterProductsMap.get(c.replace(/^0+/, ''));
  }
  if (!prod && c && Array.isArray(window.productsDB)) {
    prod = window.productsDB.find(p => String(p.Code || '').trim() === c);
  }
  if (!prod && fallbackName && Array.isArray(window.productsDB)) {
    const norm = String(fallbackName).toLowerCase().replace(/\s+/g, '');
    prod = window.productsDB.find(p => p.Name && p.Name.toLowerCase().replace(/\s+/g, '') === norm);
  }

  if (prod && (prod.imageUrl || prod.ActiveIngredient || prod.Name || prod.NameAr)) {
    const entry = {
      name: prod.Name || '',
      nameAr: prod.NameAr || '',
      activeIngredient: prod.ActiveIngredient || '',
      imageUrl: formatAlDawaaMediaUrl(prod.imageUrl || '')
    };
    if (entry.imageUrl) {
      cache[c] = entry;
      saveProductImgCache();
    }
    return entry;
  }
  return cache[c] || {};
}

// ==================== 22. Acute Drugs Blocker (Non-Chronic Codes) ====================
const MIRS_ACUTE_CODES_KEY = 'mirs_acute_blocked_codes';
const MIRS_ACUTE_AUTOSKIP_KEY = 'mirs_acute_autoskip_import';

function getAcuteCodesStorageKey() {
  return `mirs_acute_blocked_codes_${currentUser?.id || 'local'}`;
}

function getAcuteAutoSkipStorageKey() {
  return `mirs_acute_autoskip_import_${currentUser?.id || 'local'}`;
}

let _acuteCodesCache = null;
let _acuteCodesSetCache = null;
let _acuteCacheKey = '';

function getAcuteBlockedCodes() {
  const key = getAcuteCodesStorageKey();
  if (_acuteCodesCache && _acuteCacheKey === key) return _acuteCodesCache;
  try {
    const raw = localStorage.getItem(key) || localStorage.getItem(MIRS_ACUTE_CODES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    _acuteCodesCache = Array.isArray(parsed) ? parsed.map(x => String(x).trim()).filter(Boolean) : [];
    _acuteCodesSetCache = new Set(_acuteCodesCache);
    _acuteCacheKey = key;
    return _acuteCodesCache;
  } catch {
    return [];
  }
}

function syncAcuteSettingsToSupabase(codes, autoSkip) {
  if (!supabaseClient || !currentUser?.id) return;
  supabaseClient
    .from('mirs_pharmacies')
    .update({
      acute_blocked_codes: codes,
      acute_auto_skip: !!autoSkip
    })
    .eq('id', currentUser.id)
    .then(({ error }) => {
      if (error) console.warn('Acute Supabase sync note:', error.message);
    });
}

function saveAcuteBlockedCodes(codes) {
  const unique = Array.from(new Set(codes.map(c => String(c).trim()).filter(Boolean)));
  const key = getAcuteCodesStorageKey();
  _acuteCodesCache = unique;
  _acuteCodesSetCache = new Set(unique);
  _acuteCacheKey = key;
  localStorage.setItem(key, JSON.stringify(unique));
  syncAcuteSettingsToSupabase(unique, isAcuteAutoSkipEnabled());
  return unique;
}

function isAcuteDrugCode(code) {
  const c = String(code || '').trim();
  if (!c) return false;
  getAcuteBlockedCodes();
  return _acuteCodesSetCache ? _acuteCodesSetCache.has(c) : false;
}

function isAcuteAutoSkipEnabled() {
  return (localStorage.getItem(getAcuteAutoSkipStorageKey()) ?? localStorage.getItem(MIRS_ACUTE_AUTOSKIP_KEY)) === 'true';
}

function toggleAcuteAutoSkip(checked) {
  localStorage.setItem(getAcuteAutoSkipStorageKey(), checked ? 'true' : 'false');
  syncAcuteSettingsToSupabase(getAcuteBlockedCodes(), checked);
  showToast(checked ? '🚫 Auto-skip 100% Acute invoices enabled' : 'ℹ️ Auto-skip disabled');
}

function analyzeDrugsAcute(drugsList) {
  const list = Array.isArray(drugsList) ? drugsList : [];
  const total = list.length;
  if (total === 0) return { acuteCount: 0, total: 0, allAcute: false };
  const blockedSet = new Set(getAcuteBlockedCodes());
  const acuteCount = list.filter(d => d.code && blockedSet.has(String(d.code).trim())).length;
  return {
    acuteCount,
    total,
    allAcute: acuteCount > 0 && acuteCount === total
  };
}

function addAcuteCodesFromInput() {
  const input = document.getElementById('acuteCodeInput');
  if (!input) return;
  const raw = input.value.trim();
  if (!raw) return;
  const tokens = raw.split(/[\s,;|\n]+/).map(s => s.trim()).filter(Boolean);
  if (!tokens.length) return;
  const current = getAcuteBlockedCodes();
  saveAcuteBlockedCodes([...current, ...tokens]);
  input.value = '';
  renderAcuteTab();
  refreshAllViews();
  showToast(`🚫 Added ${tokens.length} Acute code(s)`);
}

function addSingleAcuteCode(code) {
  const c = String(code || '').trim();
  if (!c) return;
  const current = getAcuteBlockedCodes();
  if (!current.includes(c)) {
    saveAcuteBlockedCodes([...current, c]);
    renderAcuteTab();
    refreshAllViews();
    showToast(`🚫 Blocked Acute code: ${c}`);
  }
}

function removeAcuteCode(code) {
  const next = getAcuteBlockedCodes().filter(c => c !== String(code).trim());
  saveAcuteBlockedCodes(next);
  renderAcuteTab();
  refreshAllViews();
}

function toggleDrugAcuteCode(code) {
  const c = String(code || '').trim();
  if (!c) return;
  const current = getAcuteBlockedCodes();
  const exists = current.includes(c);
  if (exists) {
    saveAcuteBlockedCodes(current.filter(x => x !== c));
    showToast(`✅ Removed ${c} from Acute`);
  } else {
    saveAcuteBlockedCodes([...current, c]);
    showToast(`🚫 Added ${c} to Acute Blocker`);
  }
  if (typeof renderDmAttachedList === 'function') renderDmAttachedList();
  requestAnimationFrame(() => {
    if (getActiveTabName() === 'acute') renderAcuteTab();
    refreshAllViews();
  });
}

async function clearAllAcuteCodes() {
  const ok = await showCssArtConfirm('Clear Acute Codes', 'هل تريد مسح جميع أكواد الـ Acute المحظورة؟');
  if (!ok) return;
  saveAcuteBlockedCodes([]);
  renderAcuteTab();
  refreshAllViews();
}

function searchAcuteDrugsCatalog(q) {
  const box = document.getElementById('acuteDrugSearchResults');
  if (!box) return;
  const term = String(q || '').trim().toLowerCase();
  if (term.length < 2) {
    box.innerHTML = '';
    return;
  }
  const db = Array.isArray(window.productsDB) ? window.productsDB : [];
  const matches = db.filter(p =>
    (p.Code && p.Code.toLowerCase().includes(term)) ||
    (p.Name && p.Name.toLowerCase().includes(term))
  ).slice(0, 12);

  if (!matches.length) {
    box.innerHTML = `<div style="font-size:0.78rem; color:var(--text-muted); padding:6px;">No matching drugs found</div>`;
    return;
  }

  const blockedSet = new Set(getAcuteBlockedCodes());
  box.innerHTML = matches.map(m => {
    const isBlocked = blockedSet.has(m.Code);
    const meta = resolveProductMeta(m.Code);
    const img = m.imageUrl || meta.imageUrl || '';
    return `
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:6px 10px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px;">
        <div style="display:flex; align-items:center; gap:8px; min-width:0;">
          ${img ? `<img src="${escapeAttr(img)}" loading="lazy" style="width:32px; height:32px; object-fit:contain; border-radius:6px; background:#fff;" />` : `<i class="fa-solid fa-pills" style="color:var(--navy-900);"></i>`}
          <div style="min-width:0;">
            <div style="font-weight:800; font-size:0.8rem; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(m.Name)}</div>
            <div style="font-size:0.72rem; color:#64748b;" class="ltr-code">Code: ${escapeHtml(m.Code)}</div>
          </div>
        </div>
        <button type="button" class="btn btn-sm ${isBlocked ? 'btn-outline' : 'btn-danger'}" ${isBlocked ? 'disabled' : `onclick="addSingleAcuteCode('${escapeAttr(m.Code)}')"`}>
          ${isBlocked ? '✓ Blocked' : '+ Block'}
        </button>
      </div>`;
  }).join('');
}

function openAcuteImageLightbox(idx) {
  const gallery = window._lbGalleries?.acute || [];
  const item = gallery[idx];
  const thumbImg = document.querySelector(`#acute-thumb-${idx} img`);
  const url = thumbImg?.currentSrc || thumbImg?.src || item?.url || '';
  if (!url) return;
  openImageLightbox(url, item?.name || 'Product', {
    galleryKey: 'acute',
    index: idx,
    qty: 1
  });
}

function renderAcuteTab() {
  const listEl = document.getElementById('acuteCodesList');
  const chk = document.getElementById('acuteAutoSkipImport');
  if (chk) chk.checked = isAcuteAutoSkipEnabled();
  if (!listEl) return;

  const codes = getAcuteBlockedCodes();
  if (!codes.length) {
    listEl.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:28px; color:var(--text-muted); font-size:0.85rem;">لا توجد أكواد Acute مضافة حالياً.</div>`;
    return;
  }

  window._lbGalleries = window._lbGalleries || {};
  window._lbGalleries.acute = codes.map(code => {
    const meta = resolveProductMeta(code);
    const img = formatAlDawaaMediaUrl(meta.imageUrl || '');
    const name = meta.name || `Drug Code ${code}`;
    return { url: img, name: `${name} (${code})`, qty: 1 };
  });

  listEl.innerHTML = codes.map((code, idx) => {
    const meta = resolveProductMeta(code);
    const img = formatAlDawaaMediaUrl(meta.imageUrl || '');
    const name = meta.name || `Drug Code ${code}`;
    return `
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:10px; border-radius:12px; background:#fff1f2; border:1.5px solid #fecaca;">
        <div style="display:flex; align-items:center; gap:8px; min-width:0;">
          <div id="acute-thumb-${idx}" class="product-thumb-box" style="width:42px; height:42px; flex-shrink:0; background:#fff; ${img ? 'cursor:pointer;' : ''}" ${img ? `onclick="openAcuteImageLightbox(${idx})" title="${escapeAttr(t('lblClickToZoom'))}"` : ''}>
            ${img ? `<img src="${escapeAttr(img)}" loading="lazy" alt="${escapeAttr(name)}" onerror="handleBrokenDrugImage(this, '${escapeAttr(code)}', '${escapeAttr(name)}')" />` : `<i class="fa-solid fa-ban" style="color:#dc2626;"></i>`}
          </div>
          <div style="min-width:0;">
            <div style="font-weight:800; font-size:0.8rem; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeAttr(name)}">${escapeHtml(name)}</div>
            <div style="font-size:0.74rem; color:#991b1b; font-weight:800;" class="ltr-code">${escapeHtml(code)}</div>
          </div>
        </div>
        <button type="button" class="btn btn-sm btn-danger" onclick="removeAcuteCode('${escapeAttr(code)}')" title="Remove">✕</button>
      </div>`;
  }).join('');

  codes.forEach((code, idx) => {
    const meta = resolveProductMeta(code);
    if (!meta.imageUrl) {
      resolveMissingProductImageAsync(code, meta.name || '').then(foundUrl => {
        if (!foundUrl) return;
        const formatted = formatAlDawaaMediaUrl(foundUrl) || foundUrl;
        if (window._lbGalleries?.acute?.[idx]) {
          window._lbGalleries.acute[idx].url = formatted;
        }
        const wrap = document.getElementById(`acute-thumb-${idx}`);
        if (wrap) {
          wrap.style.cursor = 'pointer';
          wrap.title = t('lblClickToZoom');
          wrap.onclick = () => openAcuteImageLightbox(idx);
          wrap.innerHTML = `<img src="${escapeAttr(formatted)}" loading="lazy" alt="${escapeAttr(meta.name || code)}" onerror="handleBrokenDrugImage(this, '${escapeAttr(code)}', '${escapeAttr(meta.name || '')}')" />`;
        }
      });
    }
  });
}


// ==================== 23. Al-Dawaa OCC + Se7en Server Strict Image Fallback ====================
const _imgInflight = new Map();
const _imgAttemptedSession = new Set();

function formatAlDawaaMediaUrl(url) {
  if (!url) return '';
  let clean = String(url)
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/^["']|["']$/g, '')
    .trim();
  if (!clean || /^no\s*image$/i.test(clean) || clean === '1' || clean === 'null' || clean === 'undefined' || clean === 'false') return '';

  // Rewrite www.al-dawaa.com/medias -> stgprevapi.al-dawaa.com/medias to avoid 403 Forbidden
  clean = clean.replace(/^https?:\/\/www\.al-dawaa\.com\/medias\//i, 'https://stgprevapi.al-dawaa.com/medias/');
  clean = clean.replace(/^https?:\/\/www\.al-dawaa\.com\/media\//i, 'https://stgprevapi.al-dawaa.com/media/');
  clean = clean.replace(/%3[Ff]/g, '?').replace(/%26/g, '&');

  if (clean.startsWith('//')) {
    clean = 'https:' + clean;
  } else if (clean.startsWith('/medias/') || clean.startsWith('/media/') || clean.startsWith('/')) {
    clean = 'https://stgprevapi.al-dawaa.com' + clean;
  } else if (clean.startsWith('medias/') || clean.startsWith('media/')) {
    clean = 'https://stgprevapi.al-dawaa.com/' + clean;
  } else if (!/^https?:\/\//i.test(clean)) {
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(clean)) {
      clean = 'https://' + clean;
    } else if (clean.includes('/')) {
      clean = 'https://stgprevapi.al-dawaa.com/medias/' + clean.replace(/^\/+/, '');
    } else {
      return '';
    }
  }

  // Safely encode Arabic characters in path without breaking query string
  try {
    const qIdx = clean.indexOf('?');
    let pathPart = qIdx !== -1 ? clean.slice(0, qIdx) : clean;
    const queryPart = qIdx !== -1 ? clean.slice(qIdx) : '';
    try {
      pathPart = decodeURI(pathPart);
    } catch (e1) {
      pathPart = decodeURI(pathPart.replace(/%(?![0-9a-fA-F]{2})/g, '%25'));
    }
    clean = encodeURI(pathPart) + queryPart;
  } catch (_) {}

  return clean;
}

function extractDrugSpecs(nameStr, nameArStr = '') {
  const s = String(nameStr || '').toLowerCase();
  const sAr = String(nameArStr || '').trim();
  const cleanTokens = s.replace(/[^a-z0-9.\s/]/g, ' ').split(/\s+/).filter(Boolean);
  const stop = new Set(['tab', 'tabs', 'tablet', 'tablets', 'cap', 'caps', 'capsule', 'mg', 'gm', 'g', 'ml', 'mcg', 'iu', 'syrup', 'susp', 'cream', 'gel', 'drops', 'sachet', 'pack', 'box', 'amp', 'vial', 'pen', 'flexpen', 'max', 'pro']);
  const tradeWords = cleanTokens.filter(t => /^[a-z]{3,}$/.test(t) && !stop.has(t));
  const arWords = sAr.replace(/[^\u0621-\u064A\s]/g, ' ').split(/\s+/).filter(w => w.length >= 3);
  const numbers = (s.match(/\d+(?:\.\d+)?/g) || []);
  return { tradeWord: tradeWords[0] || '', tradeWordAr: arWords[0] || '', numbers, rawLower: s };
}

async function querySe7enStrictMatch(name, nameAr = '') {
  const specs = extractDrugSpecs(name, nameAr);
  if (!specs.tradeWord && !specs.tradeWordAr) return '';

  const queries = [];
  if (specs.tradeWord) queries.push([specs.tradeWord, ...specs.numbers.slice(0, 3)].join(' ').trim());
  if (specs.tradeWordAr) queries.push([specs.tradeWordAr, ...specs.numbers.slice(0, 3)].join(' ').trim());

  for (const queryText of queries) {
    const qStr = encodeURIComponent(queryText);
    const gateways = [
      `https://monosystem.vercel.app/api/se7en?q=${qStr}&page=1&pageSize=20`,
      `https://api.se-7en.com/api/v1/customer/search?q=${qStr}&page=1&pageSize=20`
    ];

    for (const url of gateways) {
      try {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const tid = controller ? setTimeout(() => controller.abort(), 4500) : null;
        const res = await fetch(url, {
          headers: { 'Accept': 'application/json' },
          signal: controller ? controller.signal : undefined
        });
        if (tid) clearTimeout(tid);
        if (!res.ok) continue;
        const json = await res.json();
        const items = Array.isArray(json?.data) ? json.data : [];
        if (!items.length) continue;

        let best = null;
        let bestScore = -1;
        for (const cand of items) {
          const rawImg = cand?.imageUrl || '';
          const img = formatAlDawaaMediaUrl(rawImg) || rawImg;
          if (!img || !img.startsWith('http')) continue;
          const candTitle = String(cand.title || cand.name || '').toLowerCase();
          const hasTrade =
            (specs.tradeWord && candTitle.includes(specs.tradeWord)) ||
            (specs.tradeWordAr && candTitle.includes(specs.tradeWordAr));
          if (!hasTrade) continue;

          let score = 10;
          let allNumsMatch = true;
          for (const num of specs.numbers) {
            const re = new RegExp(`(^|[^0-9.])${num.replace('.', '\\.')}([^0-9.]|$)`);
            if (re.test(candTitle)) score += 10;
            else allNumsMatch = false;
          }
          if (specs.numbers.length > 0 && !allNumsMatch) continue;
          if (score > bestScore) {
            bestScore = score;
            best = img;
          }
        }
        if (best) return best;
      } catch (_) {}
    }
  }
  return '';
}

function resolveMissingProductImageAsync(code, name = '', forceRefresh = false) {
  const cleanCode = String(code || '').trim();
  if (!cleanCode) return Promise.resolve('');

  // 1. Check browser cache / local DB first (unless forceRefresh after broken URL)
  const meta = resolveProductMeta(cleanCode);
  if (!forceRefresh && meta.imageUrl) return Promise.resolve(meta.imageUrl);

  const inflightKey = forceRefresh ? `force_${cleanCode}` : cleanCode;
  if (!forceRefresh && _imgAttemptedSession.has(cleanCode)) return Promise.resolve('');
  if (_imgInflight.has(inflightKey)) return _imgInflight.get(inflightKey);

  const task = (async () => {
    try {
      // 2. Try Al-Dawaa Hybris OCC API direct by 6-digit code
      try {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const tid = controller ? setTimeout(() => controller.abort(), 4000) : null;
        const res = await fetch(`https://stgprevapi.al-dawaa.com/occ/v2/aldawaa/products/${encodeURIComponent(cleanCode)}`, {
          signal: controller ? controller.signal : undefined
        });
        if (tid) clearTimeout(tid);
        if (res.ok) {
          const data = await res.json();
          const imgs = data.images || [];
          let found = null;
          for (const fmt of ['product', 'zoom', 'superZoom', 'thumbnail']) {
            const m = imgs.find(i => i.format === fmt && i.imageType === 'PRIMARY') || imgs.find(i => i.format === fmt);
            if (m?.url) { found = formatAlDawaaMediaUrl(m.url); break; }
          }
          if (found) {
            const cache = getProductImgCache();
            cache[cleanCode] = { ...(cache[cleanCode] || {}), name: name || data.name || '', imageUrl: found };
            saveProductImgCache();
            return found;
          }
        }
      } catch (_) {}

      // 3. Fallback: Se7en Server strict Name (EN/AR) + Strength + Pack Size match
      const se7enImg = await querySe7enStrictMatch(name || meta.name || '', meta.nameAr || '');
      if (se7enImg) {
        const cache = getProductImgCache();
        cache[cleanCode] = { ...(cache[cleanCode] || {}), name: name || meta.name || '', imageUrl: se7enImg };
        saveProductImgCache();
        return se7enImg;
      }

      _imgAttemptedSession.add(cleanCode);
      return '';
    } finally {
      _imgInflight.delete(inflightKey);
    }
  })();

  _imgInflight.set(inflightKey, task);
  return task;
}

async function handleBrokenDrugImage(imgEl, code, name, dmIdx = null) {
  if (!imgEl) return;
  if (imgEl.dataset.repairedAttempted === '1') {
    imgEl.outerHTML = '<i class="fa-solid fa-pills fa-lg" style="color:var(--navy-900);"></i>';
    return;
  }
  imgEl.dataset.repairedAttempted = '1';

  const cleanCode = String(code || '').trim();
  if (!cleanCode) {
    imgEl.outerHTML = '<i class="fa-solid fa-pills fa-lg" style="color:var(--navy-900);"></i>';
    return;
  }

  // Purge stale broken URL from browser cache
  const cache = getProductImgCache();
  if (cache[cleanCode]) {
    delete cache[cleanCode].imageUrl;
    saveProductImgCache();
  }

  const repaired = await resolveMissingProductImageAsync(cleanCode, name, true);
  if (repaired && repaired !== imgEl.src) {
    imgEl.src = repaired;
    if (imgEl.parentElement) {
      imgEl.parentElement.onclick = () => openImageLightbox(repaired, name, dmIdx !== null ? { galleryKey: 'dm', index: dmIdx } : { galleryKey: 'hd', index: dmIdx });
      imgEl.parentElement.title = t('lblClickToZoom');
    }
    if (dmIdx !== null && typeof getDmDrugsArray === 'function') {
      const arr = getDmDrugsArray();
      if (arr[dmIdx]) arr[dmIdx].imageUrl = repaired;
      if (window._lbGalleries?.dm?.[dmIdx]) window._lbGalleries.dm[dmIdx].url = repaired;
    }
  } else {
    imgEl.outerHTML = '<i class="fa-solid fa-pills fa-lg" style="color:var(--navy-900);"></i>';
  }
}
