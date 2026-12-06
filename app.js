try{if(window.L&&L.Control&&L.Control.Attribution){L.Control.Attribution.prototype.options.prefix='<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>';}}catch(e){}


        // =================================================================
        // 0. UNIFIED FIREBASE CONFIGURATION (PASTE YOUR SPARK PROJECT KEYS)
        // =================================================================
        // ضع إعدادات مشروع Firebase المجاني (Spark) هنا في مكان واحد فقط لنقل المشروع بسهولة بعد اعتماد الإدارة:
        const FIREBASE_CONFIG = {
            apiKey: "AIzaSyBfWKlWyNGd112eqiuDSMBwV3UVdtQY7Us",
            authDomain: "transportation-system-kah.firebaseapp.com",
            projectId: "transportation-system-kah",
            storageBucket: "transportation-system-kah.firebasestorage.app",
            messagingSenderId: "377376498954",
            appId: "1:377376498954:web:97b2fb1829559797bb86f3",
            measurementId: "G-76KJDC5CS5"
        };

        let firebaseApp = null;
        let firestoreDb = null;
        let firebaseAuth = null;
        let firebaseMessaging = null;
        let isFirebaseCloudActive = false;

        // =================================================================
        // 1. GLOBAL STATE, INDIVIDUAL ACCOUNTS & RBAC (FIXES #1-#7)
        // =================================================================
        let currentLang = 'ar';
        let currentRole = 'driver';
        let isAuthenticated = false;
        let activePermissionKey = null;
        let activeStaffMember = null; // Fix #5: Tracks exact individual staff member
        let activeScheduleShift = 'morning';
        let activeColorThemeIndex = 0;
        let selectedRequestId = null;
        let radarActiveReqId = null;
        let isRingingContinuously = false;
        let continuousRingInterval = null;
        let screenWakeLockSentinel = null;

        // Fix #4 & #7: Persistent Brute-Force Lockout & Permanent Audit Log
        let failedPinAttempts = 0;
        let lockoutUntilTimestamp = 0;
        let lockoutIntervalId = null;
        let cyberAuditLog = [];

        // Photo Upload State (Fix #10: Compressed < 18KB)
        let roleProfilePhotos = {};
        let targetPhotoUploadType = 'role';
        let targetRoleKeyForPhoto = '1020';
        let targetDriverIdForPhoto = null;

        // Fix #5: Individual Staff Directory mapped to Role Permissions
        const staffAccountsDirectory = {
            'director_yousef':   { id: 'director_yousef',   arName: 'أ. يوسف خيري (مدير الإدارة)',            enName: 'Mr. Yousef Khairi (Director)',          roleKey: '1020', driverId: null },
            'assistant_fahad':   { id: 'assistant_fahad',   arName: 'فهد القرشي (مؤسس النظام)', enName: 'Fahad Al-Qurashi (System Founder)', roleKey: '2030', driverId: null },
            'er_manager':        { id: 'er_manager',        arName: 'المدير المناوب — قسم الطوارئ',           enName: 'ER On-Duty Manager',                    roleKey: '3040', driverId: null },
            'er_manager_ali_alghamdi':     { id: 'er_manager_ali_alghamdi',     arName: 'د. علي الغامدي (المدير المناوب)',   enName: 'Dr. Ali Al-Ghamdi (Duty Manager)',     roleKey: '3040', driverId: null },
            'er_manager_abdullah_albaqami':{ id: 'er_manager_abdullah_albaqami',arName: 'د. عبدالله البقمي (المدير المناوب)', enName: 'Dr. Abdullah Al-Baqami (Duty Manager)', roleKey: '3040', driverId: null },
            'er_manager_ahmed_alsulami':   { id: 'er_manager_ahmed_alsulami',   arName: 'أحمد السلمي (المدير المناوب)',       enName: 'Ahmed Al-Sulami (Duty Manager)',       roleKey: '3040', driverId: null },
            'driver_khaled':     { id: 'driver_khaled',     arName: 'خالد الزهراني (سائق مناوب)',             enName: 'Khaled Al-Zahrani (Driver)',            roleKey: '4050', driverId: 'd1' },
            'driver_mohammed':   { id: 'driver_mohammed',   arName: 'محمد المشعلي (سائق مناوب)',              enName: 'Mohammed Al-Mashali (Driver)',          roleKey: '4050', driverId: 'd2' },
            'driver_abdulaziz_m':{ id: 'driver_abdulaziz_m',arName: 'عبد العزيز المالكي (سائق مناوب)',        enName: 'Abdulaziz Al-Malki (Driver)',           roleKey: '4050', driverId: 'd3' },
            'driver_ali_q':      { id: 'driver_ali_q',      arName: 'علي القرشي (سائق مناوب)',                enName: 'Ali Al-Qurashi (Driver)',               roleKey: '4050', driverId: 'd4' },
            'driver_saad':       { id: 'driver_saad',       arName: 'سعد الغامدي (سائق مناوب)',               enName: 'Saad Al-Ghamdi (Driver)',               roleKey: '4050', driverId: 'd5' },
            'driver_abdulaziz_a':{ id: 'driver_abdulaziz_a',arName: 'عبد العزيز العامري (سائق مناوب)',        enName: 'Abdulaziz Al-Amri (Driver)',            roleKey: '4050', driverId: 'd6' },
            'driver_ayedh':      { id: 'driver_ayedh',      arName: 'عايض القرني (سائق مناوب)',               enName: 'Ayedh Al-Qarni (Driver)',               roleKey: '4050', driverId: 'd7' },
            'driver_fahad_n':    { id: 'driver_fahad_n',    arName: 'فهد القرشي (سائق الوردية الليلية)',      enName: 'Fahad Al-Qurashi (Night Driver)',       roleKey: '4050', driverId: 'd8' },
            'driver_yassin':     { id: 'driver_yassin',     arName: 'ياسين البارقي (سائق الوردية الليلية)',   enName: 'Yassin Al-Bariqi (Night Driver)',       roleKey: '4050', driverId: 'd9' },
            'driver_hassan':     { id: 'driver_hassan',     arName: 'حسن حداد (سائق الوردية الليلية)',        enName: 'Hassan Haddad (Night Driver)',          roleKey: '4050', driverId: 'd10' },
            'sup_drivers_ayedh': { id: 'sup_drivers_ayedh', arName: 'أ. عائض القرني (مشرف وحدة السائقين)',    enName: 'Mr. Ayedh Al-Qarni (Drivers Sup.)',     roleKey: '5060', driverId: null },
            'sup_fleet_ali':     { id: 'sup_fleet_ali',     arName: 'أ. علي القرني (مشرف أسطول السيارات)',    enName: 'Mr. Ali Al-Qarni (Fleet Sup.)',         roleKey: '6070', driverId: null },
            'admin_khaled':      { id: 'admin_khaled',      arName: 'أ. خالد المولد (الإداري والإحصائيات)',   enName: 'Mr. Khaled Al-Mawlid (Admin & Stats)',  roleKey: '7080', driverId: null },
            'visitor_account':   { id: 'visitor_account',   arName: 'زائر / مستعرض (اطلاع فقط)',              enName: 'Visitor / Viewer (Read-Only)',          roleKey: '8090', driverId: null }
        };

        const LEGACY_LOGIN_CODES = {};
        Object.keys(staffAccountsDirectory).forEach((k, i) => { LEGACY_LOGIN_CODES[String(1001 + i)] = k; });
        function loginCodeOf(accId) { const k = Object.keys(LEGACY_LOGIN_CODES).find(c => LEGACY_LOGIN_CODES[c] === accId); return k || (/^u\d{5}$/.test(accId) ? accId.slice(1) : accId); }
        function normDigits(x) { return String(x || '').replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06F0)); }
        function resolveAccId(raw) {
            const v = normDigits(raw).replace(/\s+/g, '').toLowerCase();
            if (LEGACY_LOGIN_CODES[v]) return LEGACY_LOGIN_CODES[v];
            if (/^\d{5}$/.test(v)) return 'u' + v;
            return v;
        }

        // الدخول يتم عبر Firebase Authentication (التحقق من الرمز على الخادم) — لا توجد رموز أو تجزئات داخل الصفحة.

        // UI role metadata only (labels/navigation). Firestore Security Rules are the authority for every protected read/write.
        const permissionMatrix = {
            '1020': {
                key: '1020',
                arName: 'مدير الإدارة (أ. يوسف خيري — صلاحية كاملة)',
                enName: 'Department Director (Mr. Yousef Khairi — Full Access)',
                defaultTab: 'driver',
                canResetRequests: true,
                canViewInbox: true,
                canManageFleet: true,
                canManageDrivers: true
            },
            '2030': {
                key: '2030',
                arName: 'مؤسس النظام (فهد القرشي — الصلاحية الماسية)',
                enName: 'System Founder (Fahad Al-Qurashi — diamond access)',
                defaultTab: 'driver',
                canResetRequests: true,
                canViewInbox: true,
                canManageFleet: true,
                canManageDrivers: true
            },
            '1010': {
                key: '1010',
                arName: 'مساعد المشرف العام للشؤون الإدارية والتشغيلية (صلاحية كاملة)',
                enName: 'Assistant General Supervisor, Administrative Affairs & Operations (full access)',
                defaultTab: 'driver',
                canResetRequests: true,
                canViewInbox: true,
                canManageFleet: true,
                canManageDrivers: true
            },
            '3040': {
                key: '3040',
                arName: 'المدير المناوب — قسم الطوارئ (إنشاء ومتابعة وتقييم الطلبات)',
                enName: 'ER On-Duty Manager (Create, Track & Rate Orders)',
                defaultTab: 'requester',
                canResetRequests: false,
                canViewInbox: false,
                canManageFleet: false,
                canManageDrivers: false
            },
            '9010': {
                key: '9010',
                arName: 'طالب خدمة — قسم من خارج الإدارة (إنشاء ومتابعة طلبات القسم)',
                enName: 'Service requester — external department (create & track department orders)',
                defaultTab: 'requester',
                canResetRequests: false,
                canViewInbox: false,
                canManageFleet: false,
                canManageDrivers: false
            },
            '4050': {
                key: '4050',
                arName: 'السائق المناوب (استقبال وتنفيذ الطلبات الميدانية)',
                enName: 'On-Duty Driver (Receive & Execute Field Orders)',
                defaultTab: 'driver',
                canResetRequests: false,
                canViewInbox: false,
                canManageFleet: false,
                canManageDrivers: false
            },
            '5060': {
                key: '5060',
                arName: 'مشرف وحدة السائقين (أ. عائض القرني)',
                enName: 'Drivers Unit Supervisor (Mr. Ayedh Al-Qarni)',
                defaultTab: 'admin',
                canResetRequests: false,
                canViewInbox: false,
                canManageFleet: false,
                canManageDrivers: true
            },
            '6070': {
                key: '6070',
                arName: 'مشرف أسطول السيارات (أ. علي القرني)',
                enName: 'Fleet Supervisor (Mr. Ali Al-Qarni)',
                defaultTab: 'admin',
                canResetRequests: false,
                canViewInbox: false,
                canManageFleet: true,
                canManageDrivers: false
            },
            '7080': {
                key: '7080',
                arName: 'الإداري والإحصائيات (أ. خالد المولد)',
                enName: 'Administration & Statistics (Mr. Khaled Al-Mawlid)',
                defaultTab: 'admin',
                canResetRequests: false,
                canViewInbox: false,
                canManageFleet: false,
                canManageDrivers: false
            },
            '8090': {
                key: '8090',
                arName: 'زائر / مستعرض (اطلاع على الجداول والمنظومة دون أرقام شخصية)',
                enName: 'Visitor / Viewer (Read-Only Access - Masked Contacts)',
                defaultTab: 'schedules',
                canResetRequests: false,
                canViewInbox: false,
                canManageFleet: false,
                canManageDrivers: false
            }
        };

        // Official 16 Hospital Fleet Vehicles
        let fleetVehicles = [
            { line: 1, name: 'هونداي', type: 'فان', model: '2016', plate: 'ح ق س 4949', available: true },
            { line: 2, name: 'مازدا', type: 'اكس', model: '2009', plate: 'أ ع س 3356', available: true },
            { line: 3, name: 'فورد', type: 'اكسبدشين', model: '2013', plate: 'ب ي ق 5319', available: true },
            { line: 4, name: 'شفرلايت', type: 'كروز', model: '2013', plate: 'ح ب ل 4759', available: true },
            { line: 5, name: 'ونيت غماره', type: 'ميستوبيشي', model: '2013', plate: 'أ ن ل 3097', available: true },
            { line: 6, name: 'جيب', type: 'هونداي', model: '2018', plate: 'د ط ط 1282', available: true },
            { line: 7, name: 'دباب', type: 'سوزوكي', model: '2010', plate: 'أ و ق 3397', available: true },
            { line: 8, name: 'جيب', type: 'دايهاتسو', model: '2010', plate: 'أ و و 1696', available: true },
            { line: 9, name: 'اكس بلور', type: 'فورد', model: '2010', plate: 'ا هـ ن 8187', available: true },
            { line: 10, name: 'باص', type: 'نيسان', model: '2011', plate: 'ا ك ط 4254', available: true },
            { line: 11, name: 'جيب', type: 'سوزوكي', model: '2009', plate: 'ا ع د 6485', available: true },
            { line: 12, name: 'جيب', type: 'سوزوكي', model: '2009', plate: 'ا ع د 5702', available: true },
            { line: 13, name: 'شاسيه', type: 'هونداي', model: '2013', plate: 'ا ن هـ 7320', available: true },
            { line: 14, name: 'برداه', type: 'ميستوبيشي', model: '2004', plate: 'ا س ق 2421', available: true },
            { line: 15, name: 'بكب ثلاجه', type: 'ايسوزو', model: '2014', plate: 'ا ي ق 7690', available: true },
            { line: 16, name: 'بكب ثلاجه', type: 'ايسوزو', model: '2014', plate: 'ا ي ق 7689', available: true }
        ];

        // أرقام السائقين لا تُخزَّن في الصفحة: تُجلب من Firestore (driver_private) بعد الدخول فقط، ولا تُجلب للزائر (8090)
        let driversRoster = [
            { id: 'd1', name: 'خالد الزهراني', enName: 'Khaled Al-Zahrani', shift: 'الصباح (07:30 - 15:30)', available: true, vehicleLine: 'سطر 1: هونداي فان (ح ق س 4949)', photo: '' },
            { id: 'd2', name: 'محمد المشعلي', enName: 'Mohammed Al-Mashali', shift: 'الصباح (07:30 - 15:30)', available: true, vehicleLine: 'سطر 3: فورد اكسبدشين (ب ي ق 5319)', photo: '' },
            { id: 'd3', name: 'عبد العزيز المالكي', enName: 'Abdulaziz Al-Malki', shift: 'الصباح (07:30 - 15:30)', available: true, vehicleLine: 'سطر 6: جيب هونداي (د ط ط 1282)', photo: '' },
            { id: 'd4', name: 'علي القرشي', enName: 'Ali Al-Qurashi', shift: 'الصباح (07:30 - 15:30)', available: true, vehicleLine: 'سطر 4: شفرلايت كروز (ح ب ل 4759)', photo: '' },
            { id: 'd5', name: 'سعد الغامدي', enName: 'Saad Al-Ghamdi', shift: 'المساء (15:30 - 23:30)', available: true, vehicleLine: 'سطر 15: بكب ثلاجه ايسوزو (ا ي ق 7690)', photo: '' },
            { id: 'd6', name: 'عبد العزيز العامري', enName: 'Abdulaziz Al-Amri', shift: 'المساء (15:30 - 23:30)', available: true, vehicleLine: 'سطر 16: بكب ثلاجه ايسوزو (ا ي ق 7689)', photo: '' },
            { id: 'd7', name: 'عايض القرني', enName: 'Ayedh Al-Qarni', shift: 'المساء (15:30 - 23:30)', available: true, vehicleLine: 'سطر 9: اكس بلور فورد (ا هـ ن 8187)', photo: '' },
            { id: 'd8', name: 'فهد القرشي', enName: 'Fahad Al-Qurashi', shift: 'الليلية (23:30 - 07:30)', available: true, vehicleLine: 'سطر 2: مازدا اكس (أ ع س 3356)', photo: '' },
            { id: 'd9', name: 'ياسين البارقي', enName: 'Yassin Al-Bariqi', shift: 'الليلية (23:30 - 07:30)', available: true, vehicleLine: 'سطر 5: ونيت غماره ميستوبيشي (أ ن ل 3097)', photo: '' },
            { id: 'd10', name: 'حسن حداد', enName: 'Hassan Haddad', shift: 'الليلية (23:30 - 07:30)', available: true, vehicleLine: 'سطر 8: جيب دايهاتسو (أ و و 1696)', photo: '' }
        ];

        // يضيف السائقين الجدد من ملفات users المحفوظة دون اختلاق وردية أو مركبة.
        function ensureDriverRosterRecord(driverId, name, enName, shift, vehicleLine) {
            const id = String(driverId || '');
            if (!/^d(?:[1-9]|1[01])$/.test(id)) return null;
            let rec = driversRoster.find(d => String(d.id) === id);
            if (!rec) {
                rec = {
                    id,
                    name: String(name || id),
                    enName: String(enName || ''),
                    shift: String(shift || 'غير محددة'),
                    available: true,
                    vehicleLine: String(vehicleLine || ''),
                    photo: ''
                };
                driversRoster.push(rec);
            } else {
                if ((!rec.name || rec.name === id) && name) rec.name = String(name);
                if (!rec.enName && enName) rec.enName = String(enName);
                if (!rec.shift) rec.shift = String(shift || 'غير محددة');
                if (!rec.vehicleLine && vehicleLine) rec.vehicleLine = String(vehicleLine);
            }
            return rec;
        }

        function syncDriversRosterFromAccounts(users) {
            (users || []).forEach(u => {
                if (!u || String(u.roleKey) !== '4050' || String(u.status || 'active') !== 'active') return;
                if ((Number(u.suspendedUntilMs) || 0) > Date.now()) return;
                const dir = staffAccountsDirectory[u.accId] || {};
                ensureDriverRosterRecord(
                    u.driverId,
                    u.name || dir.arName || u.accId,
                    dir.enName || '',
                    u.shift || 'غير محددة',
                    u.vehicleLine || ''
                );
            });
        }

        let driverPhones = {};
        function getAuthorizedDriverPhone(driverObj) {
            if (!isAuthenticated || isVisitorReadOnly()) return '05••••••••';
            const id = typeof driverObj === 'string' ? driverObj : (driverObj && driverObj.id);
            const dObj = typeof driverObj === 'string' ? (driversRoster.find(x => x.id === id) || {}) : (driverObj || {});
            if (!phoneAllowed(dObj.name || '')) return '05••••••••';
            return driverPhones[id] || '05••••••••';
        }

        // Clean Production State (0 Fake Orders, 0 Fake Messages)
        let requests = [];
        let acceptingOrders = (() => { try { return localStorage.getItem('kah_accepting_orders') !== '0'; } catch (e) { return true; } })();
        let supportTickets = [];

        // Fix #9: Collision-Free Monotonic ID Generator for Orders & Support Tickets
        function generateCollisionFreeId(prefix) {
            const now = new Date();
            const datePart = `${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
            let rand = '';
            try {
                const a = new Uint8Array(4);
                crypto.getRandomValues(a);
                rand = Array.from(a).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
            } catch (e) {
                rand = Math.floor(Math.random() * 0xffffffff).toString(16).toUpperCase().padStart(8, '0');
            }
            return `${prefix}-${datePart}-${rand}`;
        }

        // =================================================================
        // 1.5 FIREBASE REALTIME CLOUD & CROSS-TAB SYNC ENGINE (FIX #1)
        // =================================================================
        const AUTH_EMAIL_DOMAIN = 'kah-transport.app';
        const accountEmail = (accId) => `${accId}@${AUTH_EMAIL_DOMAIN}`;
        const accountPassword = (pin) => `KAH@${pin}`;

        let cloudUnsubs = [];
        let cloudSyncedJson = {};
        let lastCloudErrorAt = 0;

        function stableJson(o) {
            return JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v))
                ? Object.keys(v).sort().reduce((a, key) => { a[key] = v[key]; return a; }, {})
                : v);
        }

        function reportCloudError(context, err) {
            try { console.error('[KAH cloud]', context, err); } catch (e) {}
            const now = Date.now();
            if (now - lastCloudErrorAt < 6000) return;
            lastCloudErrorAt = now;
            const code = (err && err.code) || '';
            const reason = code === 'permission-denied'
                ? (currentLang === 'ar' ? 'لا تملك صلاحية لهذه العملية.' : 'You do not have permission for this action.')
                : (code === 'unavailable' || code === 'deadline-exceeded')
                    ? (currentLang === 'ar' ? 'تعذّر الاتصال بالخادم. تحقق من الإنترنت.' : 'Cannot reach the server. Check your connection.')
                    : (currentLang === 'ar' ? 'حدث خطأ غير متوقع.' : 'Unexpected error.');
            showToast(
                currentLang === 'ar' ? `⚠️ لم يُحفظ: ${context}` : `⚠️ Not saved: ${context}`,
                reason,
                'fa-triangle-exclamation',
                'amber'
            );
        }

        function initFirebaseBackend() {
            try {
                if (FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId && typeof firebase !== 'undefined') {
                    firebaseApp = firebase.apps.length ? firebase.app() : firebase.initializeApp(FIREBASE_CONFIG);
                    firebaseAuth = firebase.auth();
                    // الجلسة في الذاكرة فقط: إعادة تحميل الصفحة تتطلب إدخال الرمز من جديد
                    firebaseAuth.setPersistence(firebase.auth.Auth.Persistence.NONE).catch(() => {});
                    firestoreDb = firebase.firestore();
                    firestoreDb.settings({ experimentalAutoDetectLongPolling: true, ignoreUndefinedProperties: true, merge: true });
                    // لا نفعّل التخزين المحلي لـ Firestore حتى لا تبقى بيانات الطلبات على الجهاز بعد الخروج
                    isFirebaseCloudActive = true;
                    updateNetworkStatusBanner(navigator.onLine);
                }
            } catch (e) {
                isFirebaseCloudActive = false;
                try { console.error('[KAH] Firebase init failed', e); } catch (e2) {}
            }
        }

        function stopCloudListeners() {
            cloudUnsubs.forEach(u => { try { u(); } catch (e) {} });
            cloudUnsubs = [];
            cloudSyncedJson = {};
        }

        function startDriverRosterListener() {
            if (!isFirebaseCloudActive || !firestoreDb ||
                !['1020','2030','1010','5060','6070','7080','4050'].includes(String(activePermissionKey))) return;
            cloudUnsubs.push(firestoreDb.collection('kah_driver_roster').onSnapshot(snap => {
                const updates = {};
                snap.forEach(doc => {
                    const row = doc.data() || {};
                    if (row.id) updates[String(row.id)] = row;
                });
                driversRoster = driversRoster.map(driver =>
                    Object.assign({}, driver, updates[String(driver.id)] || {})
                );
                if (isAuthenticated) renderAll();
            }, err => reportCloudError('سجل السائقين', err)));
        }

        function startCloudListeners(roleKey) {
            stopCloudListeners();
            // الزائر لا يملك صلاحية قراءة مجموعات الأسطول والجداول والطلبات التشغيلية.
            if (!isFirebaseCloudActive || !firestoreDb || String(roleKey) === '8090') return;
            const extReq = ['3040', '9010'].includes(String(roleKey));
            if (!extReq) {
                startFleetListener();
                startDriverRosterListener();
            }
            startScheduleListeners();
            try { startHayakListeners(roleKey); } catch (e) {}
            startVehicleRequestsListener();

            if (String(roleKey) === '4050') {
                // Rules only allow a driver to query unassigned pending requests or requests assigned to this UID.
                let availableRows = [], assignedRows = [];
                const publishDriverRows = function(){
                    const byId = new Map();
                    availableRows.concat(assignedRows).forEach(function(r){ if(r&&r.id) byId.set(String(r.id),r); });
                    const cloudReqs = Array.from(byId.values()).sort(function(a,b){return (b.createdAtMs||0)-(a.createdAtMs||0);});
                    const prevMap = {}; (requests||[]).forEach(function(r){prevMap[r.id]=r.status;prevMap['d_'+r.id]=(r.declines||[]).length;});
                    cloudReqs.forEach(function(r){cloudSyncedJson[r.id]=stableJson(r);});
                    requests = cloudReqs; try{updateAppBadge();}catch(e){}
                    if(isAuthenticated){
                        try{notifyRequesterIfNeeded(prevMap,cloudReqs);}catch(e){}
                        renderAll();
                        if(radarActiveReqId){var cur=requests.find(function(r){return r.id===radarActiveReqId;});if(!cur||!['pending','declined_needs_supervisor'].includes(cur.status)||(cur.driverUid&&cur.driverUid!==hrUid()))closeRadarModal();}
                        var newestPending=cloudReqs.find(function(r){return (r.status==='pending'||r.status==='declined_needs_supervisor')&&(!r.driverUid||r.driverUid===hrUid())&&!dismissedRadarIds[r.id];});
                        var iAmCreator=newestPending&&activeStaffMember&&newestPending.createdByActor===activeStaffMember.arName;
                        if(newestPending&&!iAmCreator&&acceptingOrders)openRadarModalForOrder(newestPending.id);
                    }
                };
                const myDriverId = String(activeStaffMember && activeStaffMember.driverId || '');
                if (!myDriverId) {
                    showToast(currentLang === 'ar' ? 'حساب السائق غير مكتمل' : 'Driver account is incomplete', currentLang === 'ar' ? 'يجب ربط حسابك بمعرّف سائق موجود في سجل السائقين قبل استقبال المهام.' : 'Your account must be linked to a driver ID in the driver roster before receiving tasks.', 'fa-link', 'amber');
                    return;
                }
                const availableQuery = firestoreDb.collection('kah_requests').where('status','in',['pending','declined_needs_supervisor']).where('driverUid','==','').orderBy('createdAtMs','desc').limit(100);
                const assignedQuery = firestoreDb.collection('kah_requests').where('driverUid','==',hrUid()).where('driverId','==',myDriverId).orderBy('createdAtMs','desc').limit(100);
                cloudUnsubs.push(availableQuery.onSnapshot(function(snap){availableRows=[];snap.forEach(function(d){availableRows.push(d.data());});publishDriverRows();},function(err){reportCloudError(currentLang==='ar'?'الطلبات المتاحة':'Available requests',err);}));
                cloudUnsubs.push(assignedQuery.onSnapshot(function(snap){assignedRows=[];snap.forEach(function(d){assignedRows.push(d.data());});publishDriverRows();},function(err){reportCloudError(currentLang==='ar'?'المهام المسندة':'Assigned tasks',err);}));
            } else {
                const reqQuery = extReq
                    ? firestoreDb.collection('kah_requests').where('createdByUid', '==', hrUid()).orderBy('createdAtMs', 'desc').limit(150)
                    : firestoreDb.collection('kah_requests').orderBy('createdAtMs', 'desc').limit(100);
                cloudUnsubs.push(reqQuery
                    .onSnapshot(snapshot => {
                        const cloudReqs = [];
                        let newestPending = null;
                        snapshot.forEach(doc => {
                            const data = doc.data();
                            cloudReqs.push(data);
                            cloudSyncedJson[data.id || doc.id] = stableJson(data);
                            if (data.status === 'pending' && (!data.driverUid || data.driverUid === '')) newestPending = data;
                        });
                        const prevMap = {}; requests.forEach(r => { prevMap[r.id] = r.status; prevMap['d_' + r.id] = (r.declines || []).length; });
                        if (extReq) cloudReqs.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
                        requests = cloudReqs; try { updateAppBadge(); } catch (e) {}
                        if (extReq) { try { renderRequesterDrivers(extDriverRows()); } catch (e) {} }
                        if (isAuthenticated) {
                            try { notifyRequesterIfNeeded(prevMap, cloudReqs); } catch (e) {}
                            renderAll();
                            if (radarActiveReqId) {
                                const cur = requests.find(r => r.id === radarActiveReqId);
                                if (!cur || (cur.status !== 'pending' && cur.status !== 'declined_needs_supervisor')) closeRadarModal();
                            }
                            // Supervisors are not a mandatory dispatch desk. New unassigned requests are
                            // pushed to connected drivers; supervisors monitor the queue and intervene only
                            // for overdue, urgent, reassignment, or documented exception cases.
                        }
                    }, err => reportCloudError(currentLang === 'ar' ? 'مزامنة الطلبات' : 'Orders sync', err)));
            }

            if (roleKey === '1020' || roleKey === '2030' || roleKey === '1010') {
                cloudUnsubs.push(firestoreDb.collection('kah_presence').onSnapshot(snap => {
                    presenceDocs = {};
                    snap.forEach(d => { presenceDocs[d.id] = d.data(); });
                    updatePresenceBadges();
                    if (document.getElementById('presenceModal') && document.getElementById('presenceModal').style.display !== 'none') renderPresenceList();
                }, err => reportCloudError(currentLang === 'ar' ? 'المتصلون' : 'Presence', err)));
                cloudUnsubs.push(firestoreDb.collection('kah_tickets').orderBy('createdAtMs', 'desc').limit(50)
                    .onSnapshot(snapshot => {
                        const cloudTickets = [];
                        snapshot.forEach(doc => cloudTickets.push(doc.data()));
                        supportTickets = cloudTickets;
                        if (isAuthenticated) renderHeaderState();
                    }, err => reportCloudError(currentLang === 'ar' ? 'مزامنة البلاغات' : 'Tickets sync', err)));
            }
        }

        async function loadDriverPhones(roleKey) {
            driverPhones = {};
            if (!isFirebaseCloudActive || !firestoreDb || ['8090', '3040', '9010'].includes(String(roleKey))) return; // أرقام السائقين لمنسوبي الإدارة فقط
            try {
                const snap = await firestoreDb.collection('driver_private').get();
                snap.forEach(d => { driverPhones[d.id] = (d.data() || {}).phone || ''; });
            } catch (e) {
                reportCloudError(currentLang === 'ar' ? 'أرقام السائقين' : 'Driver phones', e);
            }
        }

        async function wipeCloudCollection(name) {
            const col = firestoreDb.collection(name);
            for (let guard = 0; guard < 50; guard++) {
                const snap = await col.limit(300).get();
                if (snap.empty) break;
                const batch = firestoreDb.batch();
                snap.forEach(d => batch.delete(d.ref));
                await batch.commit();
                if (snap.size < 300) break;
            }
        }

        // Fix #10: Client-Side Image Compression (< 18KB) so localStorage & Firestore never fail
        function compressImageFileToDataUrl(file, maxWidth = 180, quality = 0.78, callback) {
            const reader = new FileReader();
            reader.onload = function (evt) {
                const img = new Image();
                img.onload = function () {
                    try {
                        const canvas = document.createElement('canvas');
                        let w = img.width;
                        let h = img.height;
                        if (w > h && w > maxWidth) {
                            h = Math.round((h * maxWidth) / w);
                            w = maxWidth;
                        } else if (h > maxWidth) {
                            w = Math.round((w * maxWidth) / h);
                            h = maxWidth;
                        }
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0, w, h);
                        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
                        callback(compressedDataUrl);
                    } catch (err) {
                        callback(evt.target.result);
                    }
                };
                img.src = evt.target.result;
            };
            reader.readAsDataURL(file);
        }

        // =================================================================
        // 2. OFFICIAL APP ICON (الصورة المعتمدة كما هي بدون أي تعديل)
        // =================================================================
        const OFFICIAL_APP_ICON_URL = new URL('assets/app-icon.jpg', document.baseURI).href;
        const OFFICIAL_APP_ICON_SMALL_URL = new URL('assets/app-icon-small.jpg', document.baseURI).href;
        function generateOfficialAppIconDataUrl() { return OFFICIAL_APP_ICON_URL; }

        function applyAppIconEverywhere(dataUrl) {
            if (!dataUrl) return;
            ['lockScreenAppIconImg', 'headerAppIconImg', 'introModalAppIconImg', 'modalLargeAppIconPreview'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.src = dataUrl;
            });
            const fav = document.getElementById('dynamicFavicon');
            const appIcon = document.getElementById('dynamicAppleIcon');
            if (fav) { fav.type = 'image/jpeg'; fav.href = OFFICIAL_APP_ICON_SMALL_URL; }
            if (appIcon) appIcon.href = OFFICIAL_APP_ICON_SMALL_URL;
        }

        function openAppIconPreviewModal() {
            const m = document.getElementById('appIconPreviewModal');
            if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
        }

        function closeAppIconPreviewModal() {
            const m = document.getElementById('appIconPreviewModal');
            if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
        }

        // =================================================================
        // 5. AUDIO ENGINE: HIGH-DEFINITION TONE 1 & TONE 2 + 3 VOLUME LEVELS (FIX #16)
        // =================================================================
        let selectedRingtoneProfile = 'tone_1'; // 'tone_1' | 'tone_2' (Neutral non-trademarked internal names)
        let selectedVolumeLevel = 'high';       // 'high' | 'medium' | 'low'
        let cachedToneBlobs = {};
        let sharedWebAudioCtx = null;
        let customRingtoneBlob = null;
        let customRingtoneObjectUrl = null;
        let customRingtoneName = '';
        let customRingtoneStopTimer = null;

        const VOLUME_GAIN_MAP = {
            high: 1.0,
            medium: 0.55,
            low: 0.22
        };

        function getActiveVolumeMultiplier() {
            return VOLUME_GAIN_MAP[selectedVolumeLevel] || 1.0;
        }

        function getSharedAudioContext() {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            if (!sharedWebAudioCtx) sharedWebAudioCtx = new AudioCtx();
            if (sharedWebAudioCtx.state === 'suspended') {
                sharedWebAudioCtx.resume().catch(() => {});
            }
            return sharedWebAudioCtx;
        }

        // 1) نغمة تأكيد الإرسال: جرسان ناعمان قصيران
        function playQuickSendConfirmationBeep() {
            try {
                const ctx = getSharedAudioContext();
                if (!ctx) return;
                const vol = getActiveVolumeMultiplier();
                const t0 = ctx.currentTime;
                [[1318.51, 0.00], [1760.00, 0.11]].forEach(function (nt) {
                    [1, 2, 2.76].forEach(function (r, k) {
                        const osc = ctx.createOscillator();
                        const g = ctx.createGain();
                        osc.type = 'sine';
                        osc.frequency.setValueAtTime(nt[0] * r, t0 + nt[1]);
                        const peak = (0.16 / (k + 1)) * vol;
                        g.gain.setValueAtTime(0.0001, t0 + nt[1]);
                        g.gain.linearRampToValueAtTime(peak, t0 + nt[1] + 0.006);
                        g.gain.exponentialRampToValueAtTime(0.0004, t0 + nt[1] + 0.42);
                        osc.connect(g); g.connect(ctx.destination);
                        osc.start(t0 + nt[1]);
                        osc.stop(t0 + nt[1] + 0.45);
                    });
                });
            } catch (e) {}
        }

        // 2) نغمات فاخرة: أجراس بأطياف متعددة + صدى ناعم (44.1kHz / 16-bit)
        function renderLuxuryToneSamples(profile, sr) {
            const tone2 = (profile === 'tone_2');
            const tone3 = (profile === 'tone_3');
            const tone4 = (profile === 'tone_4');
            const dur = tone2 ? 2.8 : (tone3 ? 3.2 : (tone4 ? 2.4 : 2.6));
            const n = Math.floor(sr * dur);
            const dry = new Float32Array(n);
            // نسب أطياف الجرس: [النسبة، الشدة، معامل الخمود]
            const bell = [[1, 1, 1], [2.0, 0.42, 0.8], [2.76, 0.22, 0.55], [4.07, 0.12, 0.35], [5.4, 0.07, 0.25]];
            const notes = tone3 ? [
                    { f: 523.25, t: 0.00, len: 1.8, amp: 0.62, decay: 1.7 },
                    { f: 659.25, t: 0.28, len: 1.8, amp: 0.58, decay: 1.6 },
                    { f: 783.99, t: 0.56, len: 2.2, amp: 0.52, decay: 1.3 },
                    { f: 1046.50, t: 0.92, len: 2.0, amp: 0.35, decay: 1.1 }
                ] : (tone4 ? [
                    { f: 880.00, t: 0.00, len: 0.55, amp: 0.65, decay: 4.0 },
                    { f: 1174.66, t: 0.18, len: 0.55, amp: 0.62, decay: 4.0 },
                    { f: 1567.98, t: 0.38, len: 0.75, amp: 0.58, decay: 3.4 },
                    { f: 1174.66, t: 0.82, len: 1.0, amp: 0.45, decay: 2.2 }
                ] : (tone2
                ? [
                    // «الجرس الذهبي»: ثلاث ضربات ثابتة ثم تسوية دافئة
                    { f: 880.00,  t: 0.00, len: 1.1, amp: 0.80, decay: 3.2 },
                    { f: 1318.51, t: 0.20, len: 1.1, amp: 0.85, decay: 3.2 },
                    { f: 1760.00, t: 0.40, len: 1.2, amp: 0.80, decay: 3.0 },
                    { f: 1108.73, t: 0.82, len: 1.8, amp: 0.50, decay: 1.4 },
                    { f: 1318.51, t: 0.82, len: 1.8, amp: 0.60, decay: 1.4 },
                    { f: 1760.00, t: 0.82, len: 1.8, amp: 0.55, decay: 1.4 },
                    { f: 880.00,  t: 1.58, len: 1.1, amp: 0.45, decay: 1.8 }
                ]
                : [
                    // «الرنين الملكي»: صعود متدرج ثم وتر ممتد
                    { f: 659.25,  t: 0.00, len: 1.0, amp: 0.70, decay: 3.0 },
                    { f: 830.61,  t: 0.14, len: 1.0, amp: 0.75, decay: 3.0 },
                    { f: 987.77,  t: 0.28, len: 1.0, amp: 0.80, decay: 3.0 },
                    { f: 1318.51, t: 0.42, len: 1.1, amp: 0.90, decay: 2.8 },
                    { f: 987.77,  t: 0.66, len: 1.9, amp: 0.55, decay: 1.4 },
                    { f: 1318.51, t: 0.66, len: 1.9, amp: 0.65, decay: 1.4 },
                    { f: 1661.22, t: 0.66, len: 1.9, amp: 0.42, decay: 1.4 },
                    { f: 1318.51, t: 1.50, len: 1.0, amp: 0.40, decay: 2.2 }
                ]));
            const TWO_PI = 2 * Math.PI;
            notes.forEach(nt => {
                const startI = Math.floor(nt.t * sr);
                const cnt = Math.floor(Math.min(nt.len, dur - nt.t) * sr);
                for (let i = 0; i < cnt && startI + i < n; i++) {
                    const lt = i / sr;
                    const att = Math.min(1, lt / 0.004);
                    let v = 0;
                    for (let k = 0; k < bell.length; k++) {
                        const r = bell[k][0], amp = bell[k][1], dm = bell[k][2];
                        v += amp * Math.exp(-lt * nt.decay * dm) * Math.sin(TWO_PI * nt.f * r * lt);
                    }
                    v += 0.25 * Math.exp(-lt * nt.decay * 0.9) * Math.sin(TWO_PI * nt.f * 1.003 * lt);
                    dry[startI + i] += v * att * nt.amp;
                }
            });
            // صدى ناعم (ثلاث ارتدادات)
            const out = new Float32Array(n);
            [[0, 1], [0.19, 0.38], [0.37, 0.2], [0.61, 0.11]].forEach(tp => {
                const o = Math.floor(tp[0] * sr);
                for (let i = 0; i + o < n; i++) out[i + o] += dry[i] * tp[1];
            });
            let peak = 0.0001;
            for (let i = 0; i < n; i++) { const a = Math.abs(out[i]); if (a > peak) peak = a; }
            const fadeN = Math.floor(sr * 0.14);
            for (let i = 0; i < n; i++) {
                let v = out[i] / peak * 0.92;
                if (i > n - fadeN) v *= (n - i) / fadeN;
                out[i] = Math.tanh(v * 1.4) * 1.05;
            }
            return out;
        }

        // العينات تُنشأ مرة واحدة لكل نغمة، والمستوى يُطبَّق من مشغّل الصوت نفسه
        function getLuxuryToneSamples(profile) {
            const norm = ['tone_1','tone_2','tone_3','tone_4'].includes(profile) ? profile : 'tone_1';
            const key = 'pcm_' + norm;
            if (!cachedToneBlobs[key]) cachedToneBlobs[key] = renderLuxuryToneSamples(norm, 44100);
            return cachedToneBlobs[key];
        }

        function buildDispatchToneWavUrl(profile, volLevel) {
            const norm = ['tone_1','tone_2','tone_3','tone_4'].includes(profile) ? profile : 'tone_1';
            const cacheKey = 'url_' + norm;
            if (cachedToneBlobs[cacheKey]) return cachedToneBlobs[cacheKey];
            try {
                const sampleRate = 44100;
                const samples = getLuxuryToneSamples(norm);
                const numSamples = samples.length;
                const buffer = new ArrayBuffer(44 + numSamples * 2);
                const view = new DataView(buffer);
                const writeStr = (off, str) => { for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i)); };
                writeStr(0, 'RIFF'); view.setUint32(4, 36 + numSamples * 2, true); writeStr(8, 'WAVE');
                writeStr(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
                view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
                writeStr(36, 'data'); view.setUint32(40, numSamples * 2, true);
                for (let i = 0; i < numSamples; i++) {
                    const c = Math.max(-0.98, Math.min(0.98, samples[i]));
                    view.setInt16(44 + i * 2, c * 32767, true);
                }
                const blobUrl = URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
                cachedToneBlobs[cacheKey] = blobUrl;
                return blobUrl;
            } catch (e) {
                return null;
            }
        }

        // احتياطي: يعمل فقط إذا رفض المتصفح تشغيل ملف الصوت
        function playWebAudioProfileSynth(profile, volMult) {
            try {
                const ctx = getSharedAudioContext();
                if (!ctx) return;
                const samples = getLuxuryToneSamples(profile);
                const buf = ctx.createBuffer(1, samples.length, 44100);
                buf.copyToChannel(samples, 0);
                const src = ctx.createBufferSource();
                const gain = ctx.createGain();
                gain.gain.value = Math.max(0.02, Math.min(1, volMult));
                src.buffer = buf;
                src.connect(gain);
                gain.connect(ctx.destination);
                src.start();
            } catch (e) {}
        }

        function playIncomingOrderAlertTone() {
            try {
                const volMult = getActiveVolumeMultiplier();
                if (customRingtoneStopTimer) { clearTimeout(customRingtoneStopTimer); customRingtoneStopTimer = null; }
                if (navigator.vibrate) {
                    try { navigator.vibrate(selectedRingtoneProfile === 'tone_1' ? [220, 90, 280] : [140, 70, 140, 70, 260]); } catch (e) {}
                }
                const audioEl = document.getElementById('persistentRingtoneAudio');
                if (selectedRingtoneProfile === 'custom' && customRingtoneObjectUrl && audioEl) {
                    if (audioEl.src !== customRingtoneObjectUrl) audioEl.src = customRingtoneObjectUrl;
                    audioEl.loop = false;
                    audioEl.volume = volMult;
                    audioEl.currentTime = 0;
                    const customPlay = audioEl.play();
                    if (customPlay && customPlay.catch) customPlay.catch(() => {});
                    // تشغيل مقطع مختصر فقط حتى تبقى نغمة التنبيه عملية أثناء المناوبة
                    customRingtoneStopTimer = setTimeout(() => {
                        try { audioEl.pause(); audioEl.currentTime = 0; } catch (e) {}
                    }, 12000);
                    return;
                }
                const wavUrl = buildDispatchToneWavUrl(selectedRingtoneProfile, selectedVolumeLevel);
                if (audioEl && wavUrl) {
                    if (audioEl.src !== wavUrl) audioEl.src = wavUrl;
                    audioEl.loop = false;
                    audioEl.volume = volMult;
                    audioEl.currentTime = 0;
                    const pr = audioEl.play();
                    if (pr && pr.catch) pr.catch(() => playWebAudioProfileSynth(selectedRingtoneProfile, volMult));
                } else {
                    playWebAudioProfileSynth(selectedRingtoneProfile, volMult);
                }
            } catch (e) {}
        }

        function updateAudioControlsUI() {
            ['tone_1','tone_2','tone_3','tone_4'].forEach((profile, i) => {
                const color = ['bg-cyan-500','bg-emerald-400','bg-violet-400','bg-fuchsia-400'][i];
                const ids = ['btnTone1','btnTone2','btnTone3','btnTone4','radarBtnTone1','radarBtnTone2','radarBtnTone3','radarBtnTone4'];
                const el = document.getElementById(ids[i]);
                const radar = document.getElementById(ids[i+4]);
                if (el) el.className = 'px-2.5 py-1 rounded-md text-[10.5px] font-black transition cursor-pointer ' + (selectedRingtoneProfile === profile ? color+' text-slate-950 shadow' : 'text-slate-300 hover:text-white');
                if (radar) radar.className = 'px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer transition ' + (selectedRingtoneProfile === profile ? color+' text-slate-950 shadow' : 'bg-slate-800 text-slate-300');
            });

            const vHigh = document.getElementById('btnVolHigh');
            const vMed = document.getElementById('btnVolMedium');
            const vLow = document.getElementById('btnVolLow');
            if (vHigh && vMed && vLow) {
                vHigh.className = selectedVolumeLevel === 'high'
                    ? 'px-2 py-1 rounded-md text-[10px] font-black transition cursor-pointer bg-amber-400 text-slate-950 shadow'
                    : 'px-2 py-1 rounded-md text-[10px] font-black transition cursor-pointer text-slate-300 hover:text-white';
                vMed.className = selectedVolumeLevel === 'medium'
                    ? 'px-2 py-1 rounded-md text-[10px] font-black transition cursor-pointer bg-amber-400 text-slate-950 shadow'
                    : 'px-2 py-1 rounded-md text-[10px] font-black transition cursor-pointer text-slate-300 hover:text-white';
                vLow.className = selectedVolumeLevel === 'low'
                    ? 'px-2 py-1 rounded-md text-[10px] font-black transition cursor-pointer bg-amber-400 text-slate-950 shadow'
                    : 'px-2 py-1 rounded-md text-[10px] font-black transition cursor-pointer text-slate-300 hover:text-white';
            }

            const rvHigh = document.getElementById('radarBtnVolHigh');
            const rvMed = document.getElementById('radarBtnVolMedium');
            const rvLow = document.getElementById('radarBtnVolLow');
            if (rvHigh && rvMed && rvLow) {
                rvHigh.className = selectedVolumeLevel === 'high'
                    ? 'px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer transition bg-amber-400 text-slate-950 shadow'
                    : 'px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer transition bg-slate-800 text-slate-300';
                rvMed.className = selectedVolumeLevel === 'medium'
                    ? 'px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer transition bg-amber-400 text-slate-950 shadow'
                    : 'px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer transition bg-slate-800 text-slate-300';
                rvLow.className = selectedVolumeLevel === 'low'
                    ? 'px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer transition bg-amber-400 text-slate-950 shadow'
                    : 'px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer transition bg-slate-800 text-slate-300';
            }
            document.querySelectorAll('[data-tone-profile]').forEach(btn => btn.classList.toggle('active', btn.getAttribute('data-tone-profile') === selectedRingtoneProfile));
            document.querySelectorAll('[data-tone-volume]').forEach(btn => btn.classList.toggle('active', btn.getAttribute('data-tone-volume') === selectedVolumeLevel));
            const customChoice = document.getElementById('wtdCustomToneChoice');
            if (customChoice) customChoice.classList.toggle('active', selectedRingtoneProfile === 'custom');
            const customStatus = document.getElementById('wtdCustomToneStatus');
            if (customStatus && customRingtoneName) customStatus.textContent = 'تم حفظ نغمتك الخاصة على هذا الجهاز وستُستخدم للتنبيه عند وصول الطلب.';
        }

        function setRingtoneProfile(profile) {
            selectedRingtoneProfile = profile === 'custom' && customRingtoneObjectUrl ? 'custom' : (['tone_1','tone_2','tone_3','tone_4'].includes(profile) ? profile : 'tone_1');
            try { localStorage.setItem('kah_selected_tone_profile', selectedRingtoneProfile); } catch (e) {}
            updateAudioControlsUI();
            playIncomingOrderAlertTone();

            const toneNames = {tone_1:'الرنين الملكي',tone_2:'الجرس الذهبي',tone_3:'وتر هادئ',tone_4:'نبض رقمي',custom:customRingtoneName || 'نغمتك الخاصة'};
            const toneAr = toneNames[selectedRingtoneProfile] || toneNames.tone_1;
            const toneEn = toneAr;
            showToast(
                currentLang === 'ar' ? `🔔 تم اختيار: ${toneAr}` : `🔔 Selected: ${toneEn}`,
                currentLang === 'ar' ? 'تم اعتماد النغمة بجودة عالية لكافة التنبيهات الواردة.' : 'High-definition tone activated for incoming alerts.',
                'fa-music',
                'teal'
            );
        }

        function openRingtoneStudio() {
            const panel = document.getElementById('wtdRingtoneStudio');
            if (!panel) return;
            updateAudioControlsUI();
            panel.style.display = 'flex';
            panel.setAttribute('aria-hidden', 'false');
        }
        function closeRingtoneStudio() {
            const panel = document.getElementById('wtdRingtoneStudio');
            if (!panel) return;
            panel.style.display = 'none';
            panel.setAttribute('aria-hidden', 'true');
        }
        function selectStudioTone(profile) {
            setRingtoneProfile(profile);
            updateAudioControlsUI();
        }
        function openCustomRingtoneDatabase() {
            return new Promise((resolve, reject) => {
                if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
                const request = indexedDB.open('waddiha_ringtone_store', 1);
                request.onupgradeneeded = () => {
                    const db = request.result;
                    if (!db.objectStoreNames.contains('audio')) db.createObjectStore('audio');
                };
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error || new Error('Database open failed'));
            });
        }
        async function storeCustomRingtone(file) {
            const db = await openCustomRingtoneDatabase();
            return new Promise((resolve, reject) => {
                const tx = db.transaction('audio', 'readwrite');
                tx.objectStore('audio').put({ blob: file, name: 'نغمتك الخاصة', type: file.type || 'audio/mpeg' }, 'custom');
                tx.oncomplete = () => { db.close(); resolve(true); };
                tx.onerror = () => { db.close(); reject(tx.error || new Error('Audio save failed')); };
                tx.onabort = () => { db.close(); reject(tx.error || new Error('Audio save aborted')); };
            });
        }
        async function readStoredCustomRingtone() {
            const db = await openCustomRingtoneDatabase();
            return new Promise((resolve, reject) => {
                const tx = db.transaction('audio', 'readonly');
                const req = tx.objectStore('audio').get('custom');
                req.onsuccess = () => { const value = req.result || null; db.close(); resolve(value); };
                req.onerror = () => { db.close(); reject(req.error || new Error('Audio read failed')); };
            });
        }
        function applyCustomRingtone(blob, name) {
            if (customRingtoneObjectUrl) { try { URL.revokeObjectURL(customRingtoneObjectUrl); } catch (e) {} }
            customRingtoneBlob = blob;
            customRingtoneObjectUrl = URL.createObjectURL(blob);
            customRingtoneName = name || 'نغمتك الخاصة';
        }
        async function restoreCustomRingtone() {
            try {
                const saved = await readStoredCustomRingtone();
                if (saved && saved.blob) {
                    applyCustomRingtone(saved.blob, 'نغمتك الخاصة');
                    const status = document.getElementById('wtdCustomToneStatus');
                    if (status) status.textContent = 'تم حفظ نغمتك الخاصة على هذا الجهاز وستُستخدم للتنبيه عند وصول الطلب.';
                    if (localStorage.getItem('kah_selected_tone_profile') === 'custom') selectedRingtoneProfile = 'custom';
                } else if (selectedRingtoneProfile === 'custom') {
                    selectedRingtoneProfile = 'tone_1';
                    try { localStorage.setItem('kah_selected_tone_profile', 'tone_1'); } catch (e) {}
                }
                updateAudioControlsUI();
            } catch (e) {
                // المتصفح أو وضع التصفح الخاص قد يمنع التخزين الدائم؛ لا يؤثر ذلك على النغمات الأربع المدمجة.
            }
        }
        async function handleCustomRingtoneUpload(event) {
            const file = event && event.target && event.target.files ? event.target.files[0] : null;
            if (!file) return;
            const extOk = /\.(mp3|m4a|wav|aac|ogg|oga|opus)$/i.test(file.name || '');
            if (!(file.type || '').startsWith('audio/') && !extOk) {
                showToast('ملف غير مدعوم', 'اختر ملفًا صوتيًا بصيغة MP3 أو M4A أو WAV.', 'fa-triangle-exclamation', 'amber');
                event.target.value = '';
                return;
            }
            if (file.size > 15 * 1024 * 1024) {
                showToast('حجم الملف كبير', 'اختر مقطعًا صوتيًا لا يتجاوز 15 ميجابايت.', 'fa-triangle-exclamation', 'amber');
                event.target.value = '';
                return;
            }
            try {
                await storeCustomRingtone(file);
                applyCustomRingtone(file, 'نغمتك الخاصة');
                selectedRingtoneProfile = 'custom';
                try { localStorage.setItem('kah_selected_tone_profile', 'custom'); } catch (e) {}
                updateAudioControlsUI();
                playIncomingOrderAlertTone();
                showToast('تم اعتماد نغمتك الخاصة', 'حُفظ الملف على هذا الجهاز وسيُستخدم للتنبيه بمقطع قصير.', 'fa-music', 'teal');
            } catch (e) {
                // لا نترك الملف نشطًا مؤقتًا إذا تعذّر حفظه، حتى لا يفقده المستخدم عند إعادة التحميل.
                showToast('تعذّر حفظ الملف', 'قد لا يسمح المتصفح بالتخزين المحلي. استخدم إحدى النغمات الأربع المدمجة.', 'fa-triangle-exclamation', 'amber');
            }
            event.target.value = '';
        }

        function setRingtoneVolumeLevel(level) {
            selectedVolumeLevel = ['high', 'medium', 'low'].includes(level) ? level : 'high';
            try { localStorage.setItem('kah_selected_volume_level', selectedVolumeLevel); } catch (e) {}
            updateAudioControlsUI();
            playIncomingOrderAlertTone();

            const labelsAr = { high: '🔊 صوت عالي (100%)', medium: '🔉 صوت معتدل (60%)', low: '🔈 صوت منخفض (25%)' };
            const labelsEn = { high: '🔊 High Volume (100%)', medium: '🔉 Medium Volume (60%)', low: '🔈 Low Volume (25%)' };
            showToast(
                currentLang === 'ar' ? `مستوى الصوت: ${labelsAr[selectedVolumeLevel]}` : `Volume Level: ${labelsEn[selectedVolumeLevel]}`,
                '',
                'fa-volume-high',
                'teal'
            );
        }

        function testIncomingToneSample() {
            playIncomingOrderAlertTone();
            const toneNames = {tone_1:'الرنين الملكي',tone_2:'الجرس الذهبي',tone_3:'وتر هادئ',tone_4:'نبض رقمي',custom:customRingtoneName || 'نغمتك الخاصة'};
            const toneAr = toneNames[selectedRingtoneProfile] || toneNames.tone_1;
            const toneEn = toneAr;
            const volAr = selectedVolumeLevel === 'high' ? 'صوت عالي' : selectedVolumeLevel === 'medium' ? 'صوت معتدل' : 'صوت منخفض';
            showToast(
                currentLang === 'ar' ? `🔔 معاينة: ${toneAr} (${volAr})` : `🔔 Previewing ${toneEn} (${selectedVolumeLevel})`,
                currentLang === 'ar' ? 'تعمل هذه النغمة بشكل متواصل عند استقبال الطلب وتتوقف فور القبول أو الرفض.' : 'Plays continuously upon receiving an order and stops on Accept or Reject.',
                'fa-volume-high',
                'teal'
            );
        }

        function startContinuousRingtone() {
            stopContinuousRingtone();
            isRingingContinuously = true;
            playIncomingOrderAlertTone();
            const loopDelay = selectedRingtoneProfile === 'custom' ? 13000 : (selectedRingtoneProfile === 'tone_2' ? 3000 : (selectedRingtoneProfile === 'tone_3' ? 3400 : (selectedRingtoneProfile === 'tone_4' ? 2600 : 2800)));
            continuousRingInterval = setInterval(() => {
                if (!isRingingContinuously) { stopContinuousRingtone(); return; }
                playIncomingOrderAlertTone();
            }, loopDelay);
        }

        function stopContinuousRingtone() {
            isRingingContinuously = false;
            if (continuousRingInterval) { clearInterval(continuousRingInterval); continuousRingInterval = null; }
            if (customRingtoneStopTimer) { clearTimeout(customRingtoneStopTimer); customRingtoneStopTimer = null; }
            const audioEl = document.getElementById('persistentRingtoneAudio');
            if (audioEl) { try { audioEl.pause(); audioEl.currentTime = 0; } catch (e) {} }
        }

        // =================================================================
        // 6. FULL BILINGUAL TRANSLATION ENGINE (100% AR / EN COVERAGE)
        // =================================================================
        const fullTranslations = {
            ar: {
                uiTrialModeBadge: 'الإصدار التجريبي المعتمد — التشغيل الأولي',
                uiPrivacyNoPatientBadge: 'الطلبات تحتوي المهمة والمكان فقط (دون أي بيانات مرضى)',
                uiBtnEnablePushText: 'تفعيل إشعارات الخلفية',
                uiStaffAccountLabel: 'رقم المستخدم (يسلّمه لك مدير الإدارة):',
                uiLockShieldStatus: 'الدخول الآمن مفعّل',
                uiLockClusterBadge: 'تجمع جدة الصحي الأول • مستشفى الملك عبدالعزيز بجدة',
                uiLockMainTitle: 'ودّيها', uiLockBrandSub: 'منصة إدارة الحركة والمواصلات',
                uiLockSubTitle: 'أدخل رقم المستخدم والرمز السري للبدء',
                uiLockBtnClear: 'مسح',
                uiLockBtnEnter: '✓ دخول',
                uiLockCopyright: '© 2026 ودّيها™ — جميع الحقوق محفوظة',
                uiLockDeptFooter: 'إدارة الحركة والمواصلات',
                uiAppTitle: 'ودّيها',
                uiHospitalBadge: 'مستشفى الملك عبدالعزيز بجدة',
                uiAppSubtitle: 'منصة إدارة الحركة والمواصلات — تجمع جدة الصحي الأول',
                uiBtnIntro: 'مقدمة النظام',
                uiBtnCyber: 'الحماية',
                uiBtnSupport: 'الدعم الفني',
                uiBtnInbox: 'بريد الشكاوى',
                uiThemeBtnText: 'سمة الألوان',
                uiBtnLogout: 'خروج',
                uiTabDriver: 'مركز التحكم والسائقين',
                uiTabRequester: 'بوابة الطلبات',
                uiTabSchedules: 'جداول المناوبات المعتمدة',
                uiTabAdmin: 'الأسطول (16) والسائقين والإحصائيات',
                uiTone1Label: 'نغمة 1',
                uiTone2Label: 'نغمة 2',
                uiVolHighLabel: 'صوت عالي',
                uiVolMedLabel: 'معتدل',
                uiVolLowLabel: 'منخفض',
                uiBtnQuickTestTone: 'معاينة',
                uiCommandTitle: 'غرفة القيادة والتحكم — استقبال وتوجيه الطلبات (24/7)',
                uiCommandDesc: 'استقبال الطلبات في جميع الأوقات بملء شاشة الجوال مع نغمة تنبيه متواصلة عند الاستقبال وتتوقف فور القبول أو الرفض.',
                uiBtnTestTone: 'سماع نغمة الطلب',
                uiBtnResetAll: 'مسح كل بيانات التجربة وتصفير الطلبات (0)',
                uiQueueHeading: 'سجل الطلبات الواردة والنشطة',
                uiBtnNewOrder: 'إنشاء طلب نقل جديد',
                uiMapTitle: 'الخريطة والملاحة (موقعك الحالي)',
                uiBtnMyGps: 'تحديث موقعي (GPS)',
                uiMapFooterNote: 'مستشفى الملك عبدالعزيز بجدة ← مركز السموم',
                uiBtnGmapsNav: 'ملاحة Google',
                uiErBadge: 'قسم الطوارئ — المدير المناوب',
                uiErTitle: 'بوابة إنشاء الطلبات',
                uiErBtnCreate: 'إنشاء طلب نقل جديد الآن',
                uiErMapHeader: 'الخريطة والملاحة (موقعك الحالي)',
                uiSchedMainTitle: 'جداول المناوبات المعتمدة — تتجدد تلقائياً',
                uiSchedSubTitle: 'إيصال العينات الطبية (مركز السموم والمختبرات المرجعية) ومستلزمات المستشفى — تواصل مباشر اتصال أو واتساب',
                uiKpiVehiclesLabel: 'المركبات المتاحة للنوبة',
                uiKpiVehiclesSup: 'مشرف الأسطول: أ. علي القرني',
                uiKpiDriversLabel: 'السائقون المناوبون المتاحون',
                uiKpiDriversSup: 'مشرف السائقين: أ. عائض القرني',
                uiKpiOrdersLabel: 'إجمالي الطلبات الموثقة',
                uiKpiOrdersSup: 'الإحصائيات: أ. خالد المولد',
                uiKpiRatingLabel: 'مؤشر تقييم الخدمة',
                uiKpiRatingSub: 'تقييم الأقسام المستفيدة',
                uiDriversTableTitle: '👨‍✈️ وحدة السائقين وصور المستخدمين وتخصيص المركبة يدوياً (إشراف: أ. عائض القرني)',
                uiDriversTableSub: 'كل مستخدم يرفع صورته الشخصية بنفسه فقط، وللمدير ومساعده الصلاحية الكاملة لإدارة جميع الصور',
                thDriverNamePhoto: 'اسم المستخدم وصورته الشخصية',
                thDriverShift: 'الوردية',
                thDriverPhone: 'رقم الجوال والتواصل',
                thDriverVehicle: 'سطر السيارة المخصص يدوياً',
                thDriverStatus: 'الحالة',
                uiFleetTableTitle: '🚗 كشف أسطول السيارات الرسمي (16 مركبة — إشراف: أ. علي القرني)',
                uiFleetTableSub: 'لوحات المركبات الرسمية واضحة ومعتمدة لتأمين حركة نقل العينات والمستلزمات',
                thVehicleLine: 'السطر',
                thVehicleName: 'اسم المركبة',
                thVehicleType: 'النوع',
                thVehicleModel: 'الموديل',
                thVehiclePlate: 'رقم اللوحة الرسمي (واضح)',
                thVehicleStatus: 'حالة المركبة',
                thVehicleHealth: 'حالة السيارة',
                uiMoreInfoTitle: 'لمزيد من المعلومات (نبذة المنصة • الأيقونة • المشاركة)',
                uiMoreInfoSub: 'اضغط لقراءة نبذة المنصة وكلمات القيادة ومعاينة الأيقونة ومشاركة الرابط',
                uiFooterRights: '© 2026 ودّيها™ — جميع الحقوق محفوظة للمؤسس فهد بن عطاالله القرشي',
                uiFooterDept: 'الإصدار التجريبي المعتمد — التشغيل الأولي لإدارة الحركة والمواصلات',
                uiRadarBadgeText: 'طلب توصيل وارد الآن',
                uiRadarToneBtn: 'نغمة الطلب',
                uiRadarExpectedLabel: 'المدة المتوقعة:',
                uiRadarFromLabel: 'من (جهة الطلب والمدير المناوب):',
                uiRadarToLabel: 'إلى (الوجهة المستلمة):',
                uiRadarDriverLabel: 'السائق المناوب المستلم (🚗):',
                uiRadarVehicleLabel: 'سطر المركبة:',
                uiRadarBtnAccept: 'قبول الطلب والانطلاق الآن ✓',
                uiRadarBtnDecline: 'رفض / اعتذار (توجيه لسائق آخر)'
            },
            en: {
                uiTrialModeBadge: 'Approved pilot release — initial operation',
                uiPrivacyNoPatientBadge: 'Orders contain Task & Location only (Zero Patient PII)',
                uiBtnEnablePushText: 'Enable Push Alerts',
                uiStaffAccountLabel: 'User number (given to you by the Director):',
                uiLockShieldStatus: 'Secure sign-in enabled',
                uiLockClusterBadge: 'Jeddah First Health Cluster • King Abdulaziz Hospital',
                uiLockMainTitle: 'Waddiha', uiLockBrandSub: 'Transportation & Mobility Management Platform',
                uiLockSubTitle: 'Enter your user number and PIN to start',
                uiLockBtnClear: 'Clear',
                uiLockBtnEnter: '✓ Enter',
                uiLockCopyright: '© 2026 Waddiha™ — All Rights Reserved',
                uiLockDeptFooter: 'Transportation & Mobility Management',
                uiAppTitle: 'Waddiha',
                uiHospitalBadge: 'King Abdulaziz Hospital, Jeddah',
                uiAppSubtitle: 'Transportation & Mobility Management Platform — Jeddah First Health Cluster',
                uiBtnIntro: 'About System',
                uiBtnCyber: 'Security',
                uiBtnSupport: 'Tech Support',
                uiBtnInbox: 'Support Inbox',
                uiThemeBtnText: 'Color Theme',
                uiBtnLogout: 'Logout',
                uiTabDriver: 'Control Center & Drivers',
                uiTabRequester: 'Requests Portal',
                uiTabSchedules: 'Official Duty Schedules',
                uiTabAdmin: 'Fleet (16), Drivers & Stats',
                uiTone1Label: 'Tone 1',
                uiTone2Label: 'Tone 2',
                uiVolHighLabel: 'High Vol',
                uiVolMedLabel: 'Medium',
                uiVolLowLabel: 'Low',
                uiBtnQuickTestTone: 'Preview',
                uiCommandTitle: 'Command & Control Center — Order Dispatch (24/7)',
                uiCommandDesc: 'Receives orders 24/7 in full-screen mobile view with continuous alert tone upon receipt that stops on Accept/Reject.',
                uiBtnTestTone: 'Test Order Tone',
                uiBtnResetAll: 'Wipe All Trial Data & Reset Orders (0)',
                uiQueueHeading: 'Incoming & Active Orders Queue',
                uiBtnNewOrder: 'Create New Transport Order',
                uiMapTitle: 'Map & navigation (your current location)',
                uiBtnMyGps: 'Update My GPS',
                uiMapFooterNote: 'King Abdulaziz Hospital → Poison Control Center',
                uiBtnGmapsNav: 'Google Maps',
                uiErBadge: 'Emergency Dept — On-Duty Manager',
                uiErTitle: 'Orders Portal',
                uiErBtnCreate: 'Submit New Transport Order Now',
                uiErMapHeader: 'Map & navigation (your current location)',
                uiSchedMainTitle: 'Approved duty schedules — auto-renewing',
                uiSchedSubTitle: 'Lab Samples (Poison Center) & Hospital Supplies — Direct Call or WhatsApp',
                uiKpiVehiclesLabel: 'Available Fleet Vehicles',
                uiKpiVehiclesSup: 'Fleet Sup: Mr. Ali Al-Qarni',
                uiKpiDriversLabel: 'Available On-Duty Drivers',
                uiKpiDriversSup: 'Drivers Sup: Mr. Ayedh Al-Qarni',
                uiKpiOrdersLabel: 'Total Documented Orders',
                uiKpiOrdersSup: 'Statistics: Mr. Khaled Al-Mawlid',
                uiKpiRatingLabel: 'Service Quality Rating',
                uiKpiRatingSub: 'Requester Department Ratings',
                uiDriversTableTitle: '👨‍✈️ Drivers Unit, User Photos & Manual Vehicle Assignment (Sup: Mr. Ayedh Al-Qarni)',
                uiDriversTableSub: 'Each user uploads their own personal photo; Director & Assistant have full photo management access',
                thDriverNamePhoto: 'User Name & Personal Photo',
                thDriverShift: 'Shift',
                thDriverPhone: 'Mobile & Direct Contact',
                thDriverVehicle: 'Manually Assigned Vehicle Line',
                thDriverStatus: 'Status',
                uiFleetTableTitle: '🚗 Official Hospital Fleet Directory (16 Vehicles — Sup: Mr. Ali Al-Qarni)',
                uiFleetTableSub: 'Clear official Saudi license plates approved for medical sample & supply transport',
                thVehicleLine: 'Line',
                thVehicleName: 'Vehicle Make',
                thVehicleType: 'Type',
                thVehicleModel: 'Model',
                thVehiclePlate: 'Official License Plate',
                thVehicleStatus: 'Availability',
                thVehicleHealth: 'Vehicle Condition',
                uiMoreInfoTitle: 'More information (About • App icon • Share)',
                uiMoreInfoSub: 'Tap to read about the platform and leadership messages, preview the icon and share the link',
                uiFooterRights: '© 2026 Waddiha™ — All rights reserved to the founder, Fahad bin Atallah Al-Qurashi',
                uiFooterDept: 'Approved pilot release — initial operation for the Transportation & Mobility Department',
                uiRadarBadgeText: 'Incoming Delivery Order Now',
                uiRadarToneBtn: 'Order Tone',
                uiRadarExpectedLabel: 'Expected Duration:',
                uiRadarFromLabel: 'From (Requesting Dept & Duty Manager):',
                uiRadarToLabel: 'To (Receiving Destination):',
                uiRadarDriverLabel: 'Assigned On-Duty Driver (🚗):',
                uiRadarVehicleLabel: 'Vehicle Line:',
                uiRadarBtnAccept: 'Accept Order & Depart Now ✓',
                uiRadarBtnDecline: 'Decline / Reassign to Another Driver'
            }
        };

        function toggleLanguage() {
            currentLang = currentLang === 'ar' ? 'en' : 'ar';
            const root = document.getElementById('htmlRoot');
            root.setAttribute('dir', currentLang === 'ar' ? 'rtl' : 'ltr');
            root.setAttribute('lang', currentLang);

            const dict = fullTranslations[currentLang];
            Object.keys(dict).forEach(id => {
                const el = document.getElementById(id);
                if (el) el.textContent = dict[id];
            });

            const nextToggleLabel = currentLang === 'ar' ? 'English' : 'العربية';
            const l1 = document.getElementById('headerLangToggleText');
            const l2 = document.getElementById('lockLangToggleText');
            if (l1) l1.textContent = nextToggleLabel;
            if (l2) l2.textContent = nextToggleLabel;
            try { applyInfoHints(); } catch (e) {}
            document.querySelectorAll('.kah-desc').forEach(e => { e.textContent = e.getAttribute(currentLang === 'ar' ? 'data-ar' : 'data-en'); }); document.querySelectorAll('.i18n').forEach(e => { e.textContent = e.getAttribute(currentLang === 'ar' ? 'data-ar' : 'data-en'); }); document.querySelectorAll('.mob-lbl').forEach(e => { e.textContent = e.getAttribute(currentLang === 'ar' ? 'data-ar' : 'data-en'); });

            renderAll();
            try { applyGateMode(); if (isAuthenticated) applyPortalMode(); } catch (e) {}
            try { applyFullLanguage(); } catch (e) {}
            showToast(
                currentLang === 'ar' ? 'تم التبديل إلى اللغة العربية ✓' : 'Switched to English Mode ✓',
                currentLang === 'ar' ? 'تم تعريب كافة القوائم والجداول والأيقونات.' : 'All menus, tables, and icons are now in English.',
                'fa-globe',
                'teal'
            );
        }

        // =================================================================
        // 7. COLOR THEME SWITCHER (4 LUXURY EXECUTIVE THEMES)
        // =================================================================
        const colorThemes = [
            { id: 'cyan', arName: 'الأزرق الملكي (تجمع جدة الصحي)', enName: 'Jeddah Cluster Royal Cyan', className: '' },
            { id: 'sugar', arName: 'السكري الفاخر (فاتح)', enName: 'Luxury Sugar Cream (Light)', className: 'theme-sugar' },
            { id: 'emerald', arName: 'الزمردي الملكي الفاخر', enName: 'Royal Emerald Luxury', className: 'theme-emerald' },
            { id: 'dark', arName: 'الوضع الليلي الفاخر (Dark Mode)', enName: 'Executive Obsidian Dark Mode', className: 'theme-dark' },
            { id: 'gold', arName: 'الذهبي الكلاسيكي الفاخر', enName: 'Classic Royal Gold', className: 'theme-gold' }
        ];

        function applyColorThemeByIndex(idx, silent) {
            activeColorThemeIndex = ((idx % colorThemes.length) + colorThemes.length) % colorThemes.length;
            const theme = colorThemes[activeColorThemeIndex];
            const body = document.getElementById('appBodyThemeRoot');
            body.classList.remove('theme-emerald', 'theme-dark', 'theme-gold', 'theme-sugar');
            if (theme.className) body.classList.add(theme.className);
            try { localStorage.setItem('kah_theme_id', theme.id); } catch (e) {}
            const metaTheme = document.querySelector('meta[name="theme-color"]');
            if (metaTheme) metaTheme.setAttribute('content', theme.id === 'sugar' ? '#f6e4b8' : '#031b2e');
            if (!silent) {
                showToast(
                    currentLang === 'ar' ? `🎨 السمة: ${theme.arName}` : `🎨 Theme: ${theme.enName}`,
                    '',
                    'fa-palette',
                    'teal'
                );
            }
        }

        function cycleAppColorTheme() {
            applyColorThemeByIndex(activeColorThemeIndex + 1, false);
        }

        function restoreSavedColorTheme() {
            try {
                localStorage.removeItem('kah_theme_id'); // مظهر واحد معتمد يمثل هوية ودّيها
            } catch (e) {}
        }


        // =================================================================
        // 12. المتصلون والإحصائيات + سجل الزوار + الخريطة + الدليل
        // =================================================================
        const ROLE_SHORT_AR = { '1020': 'مدير الإدارة', '2030': 'مؤسس النظام', '1010': 'مساعد المشرف العام', '3040': 'الطوارئ', '4050': 'سائق', '5060': 'مشرف السائقين', '6070': 'مشرف الأسطول', '7080': 'الإداري والإحصائيات', '8090': 'زائر', '9010': 'قسم خارجي' };
        const ROLE_SHORT_EN = { '1020': 'Director', '2030': 'Founder', '1010': 'Asst. Gen. Supervisor', '3040': 'ER Manager', '4050': 'Driver', '5060': 'Drivers Sup.', '6070': 'Fleet Sup.', '7080': 'Admin & Stats', '8090': 'Visitor', '9010': 'Department' };
        const PRESENCE_ONLINE_WINDOW_MS = 5 * 60 * 1000;
        let presenceDocs = {};
        let presenceHeartbeatTimer = null;
        let presenceUiTimer = null;
        let presenceLoginAtMs = 0;
        let presenceRefForLogout = null;
        let presenceTab = 'now';
        let statsPeriod = 'day';
        let feedbackDocs = [];
        let mapsHiddenByManager = false;

        function escHtml(v) {
            return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        }
        function setDisplay(id, show, disp) {
            const el = document.getElementById(id);
            if (el) el.style.display = show ? (disp || 'flex') : 'none';
        }
        function pad2(n) { return String(n).padStart(2, '0'); }
        function dayKeyOf(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
        // ===== مربعات الصلاحيات العليا: ذهبي لمدير الإدارة ومساعد المشرف العام، وماسي لحساب المؤسس =====
        const ELITE_TITLE_AR = { '1020': 'مدير الإدارة', '1010': 'مساعد المشرف العام للشؤون الإدارية والتشغيلية', '2030': 'حساب المؤسس' };
        const ELITE_TITLE_EN = { '1020': 'Department Director', '1010': 'Assistant General Supervisor, Administrative Affairs & Operations', '2030': 'Founder Account' };
        function eliteBoxHtml(rk, size) {
            rk = String(rk); const ar = currentLang !== 'en';
            if (!ELITE_TITLE_AR[rk]) return '';
            const diamond = rk === '2030';
            const title = (ar ? ELITE_TITLE_AR : ELITE_TITLE_EN)[rk];
            const lvl = diamond ? (ar ? 'الصلاحية الماسية' : 'Diamond access') : (ar ? 'الصلاحية كاملة' : 'Full access');
            return `<span class="elite-box ${diamond ? 'elite-diamond' : 'elite-gold'}${size === 'sm' ? ' elite-sm' : ''}"><i class="fa-solid ${diamond ? 'fa-gem' : 'fa-crown'}"></i><span><b>${escHtml(title)}</b> — ${escHtml(lvl)}</span></span>`;
        }
        function cleanPersonName(n) { return String(n || '').replace(/(\s*\([^)]*\))+\s*$/, '').trim(); }
        function isFounderSession() { return isAuthenticated && String(activePermissionKey) === '2030'; }
        // حسابا مدير الإدارة ومساعد المشرف العام يديرهما المؤسس وحده، وحساب المؤسس لا يُدار من أحد
        function canManageAcc(u) {
            const rk = String((u || {}).roleKey);
            if (rk === '2030') return false;
            if (rk === '1020' || rk === '1010') return isFounderSession();
            return MANAGED_ROLES.includes(rk) && isDirectorSession();
        }
        function roleShortLabel(rk) { return (currentLang === 'ar' ? ROLE_SHORT_AR : ROLE_SHORT_EN)[String(rk)] || String(rk); }
        function fmtClock(ms) { if (!ms) return '--'; const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
        function fmtDateTime(ms) { if (!ms) return '--'; const d = new Date(ms); return `${dayKeyOf(d)} ${fmtClock(ms)}`; }
        function isDirectorRoleKey(rk) { return rk === '1020' || rk === '2030' || rk === '1010'; }
        function isDirectorSession() { return isAuthenticated && isDirectorRoleKey(String(activePermissionKey)); }
        function ago(ms) {
            const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
            if (m < 1) return currentLang === 'ar' ? 'الآن' : 'now';
            if (m < 60) return currentLang === 'ar' ? `قبل ${m} د` : `${m} min ago`;
            const h = Math.round(m / 60);
            if (h < 24) return currentLang === 'ar' ? `قبل ${h} س` : `${h} h ago`;
            const dd = Math.round(h / 24);
            return currentLang === 'ar' ? `قبل ${dd} يوم` : `${dd} d ago`;
        }

        // ---------- الحضور وسجل الدخول ----------
        function presenceDocRef() {
            const u = firebaseAuth && firebaseAuth.currentUser;
            return (u && firestoreDb) ? firestoreDb.collection('kah_presence').doc(u.uid) : null;
        }

        function writePresence(ref, online) {
            if (!ref || !activeStaffMember) return Promise.resolve();
            return ref.set({
                accId: (kahMyProf && kahMyProf.accId) || activeStaffMember.id,
                name: activeStaffMember.arName,
                roleKey: String(activePermissionKey),
                lastSeenMs: Date.now(),
                loginAtMs: presenceLoginAtMs || Date.now(),
                online: !!online
            }).catch(() => {});
        }

        async function startPresenceAndLogin() {
            if (!isFirebaseCloudActive || !firestoreDb || !firebaseAuth || !firebaseAuth.currentUser || !activeStaffMember) return;
            const now = Date.now();
            const d = new Date(now);
            const dk = dayKeyOf(d);
            presenceLoginAtMs = now;
            try {
                await firestoreDb.collection('kah_logins').add({
                    accId: (kahMyProf && kahMyProf.accId) || activeStaffMember.id,
                    name: activeStaffMember.arName,
                    roleKey: String(activePermissionKey),
                    atMs: now,
                    day: dk,
                    month: dk.slice(0, 7),
                    year: String(d.getFullYear())
                });
            } catch (e) {
                reportCloudError(currentLang === 'ar' ? 'سجل الدخول' : 'Login log', e);
            }
            const ref = presenceDocRef();
            presenceRefForLogout = ref;
            writePresence(ref, true);
            if (presenceHeartbeatTimer) clearInterval(presenceHeartbeatTimer);
            presenceHeartbeatTimer = setInterval(() => {
                if (isAuthenticated) writePresence(presenceDocRef(), true);
            }, 120000);
        }

        function markPresenceOfflineAndGetPromise() {
            if (presenceHeartbeatTimer) { clearInterval(presenceHeartbeatTimer); presenceHeartbeatTimer = null; }
            const ref = presenceRefForLogout || presenceDocRef();
            presenceRefForLogout = null;
            if (!ref || !isAuthenticated) return null;
            return writePresence(ref, false);
        }

        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && isAuthenticated && presenceHeartbeatTimer) writePresence(presenceDocRef(), true);
        });

        function isPresenceOnline(d) {
            return !!d && d.online === true && (Date.now() - (d.lastSeenMs || 0)) < PRESENCE_ONLINE_WINDOW_MS;
        }

        function updatePresenceBadges() {
            const n = Object.values(presenceDocs).filter(isPresenceOnline).length;
            const el = document.getElementById('menuPresenceCount');
            if (el) el.textContent = String(n);
        }

        function renderPresenceList() {
            const list = document.getElementById('presenceNowList');
            if (!list) return;
            const all = Object.values(presenceDocs).sort((a, b) => {
                const oa = isPresenceOnline(a) ? 1 : 0, ob = isPresenceOnline(b) ? 1 : 0;
                if (oa !== ob) return ob - oa;
                return (b.lastSeenMs || 0) - (a.lastSeenMs || 0);
            });
            const online = all.filter(isPresenceOnline).length;
            const sum = document.getElementById('presenceSummaryLine');
            if (sum) sum.textContent = currentLang === 'ar'
                ? `المتصلون الآن: ${online} — إجمالي من دخل النظام سابقاً: ${all.length}`
                : `Online now: ${online} — Total who have ever signed in: ${all.length}`;
            if (!all.length) {
                list.innerHTML = '<div class="text-center text-xs font-bold text-slate-400 py-6">لا توجد بيانات حضور بعد.</div>';
                return;
            }
            list.innerHTML = all.map(d => {
                const on = isPresenceOnline(d);
                return `<div class="flex items-center justify-between gap-3 rounded-2xl border ${on ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 bg-white'} px-3.5 py-2.5">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <span class="w-3 h-3 rounded-full shrink-0 ${on ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}"></span>
                        <div class="min-w-0">
                            <div class="text-xs font-black text-slate-900 truncate">${escHtml(d.name)}</div>
                            <div class="text-[10.5px] font-bold text-slate-500">${escHtml(roleShortLabel(d.roleKey))}</div>
                        </div>
                    </div>
                    <div class="text-left text-[10.5px] font-bold ${on ? 'text-emerald-700' : 'text-slate-500'} shrink-0">
                        <div>${on ? (currentLang === 'ar' ? 'متصل' : 'Online') : (currentLang === 'ar' ? 'غير متصل' : 'Offline')}</div>
                        <div>${on ? (currentLang === 'ar' ? 'منذ ' : 'since ') + fmtClock(d.loginAtMs) : ago(d.lastSeenMs)}</div>
                    </div>
                </div>`;
            }).join('');
        }

        function openPresenceModal() {
            if (!isDirectorSession()) return;
            setDisplay('presenceModal', true, 'flex');
            const ref = document.getElementById('statsRefDate');
            if (ref && !ref.value) ref.value = dayKeyOf(new Date());
            switchPresenceTab('now');
            renderPresenceList();
            if (presenceUiTimer) clearInterval(presenceUiTimer);
            presenceUiTimer = setInterval(() => { updatePresenceBadges(); renderPresenceList(); }, 30000);
        }
        function closePresenceModal() {
            setDisplay('presenceModal', false);
            if (presenceUiTimer) { clearInterval(presenceUiTimer); presenceUiTimer = null; }
        }
        function switchPresenceTab(t) {
            presenceTab = t;
            setDisplay('presenceTabNow', t === 'now', 'block');
            setDisplay('presenceTabStats', t === 'stats', 'block');
            const bn = document.getElementById('presTabBtnNow'), bs = document.getElementById('presTabBtnStats');
            if (bn) bn.className = 'px-4 py-1.5 rounded-xl text-xs font-black cursor-pointer ' + (t === 'now' ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700');
            if (bs) bs.className = 'px-4 py-1.5 rounded-xl text-xs font-black cursor-pointer ' + (t === 'stats' ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700');
            if (t === 'stats') loadLoginStats();
        }
        function setStatsPeriod(p) {
            statsPeriod = p;
            [['day', 'statsPerDay'], ['month', 'statsPerMonth'], ['year', 'statsPerYear']].forEach(x => {
                const el = document.getElementById(x[1]);
                if (el) el.className = 'px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer ' + (statsPeriod === x[0] ? 'bg-emerald-600 text-white' : 'text-slate-600');
            });
            loadLoginStats();
        }

        async function loadLoginStats() {
            if (!isDirectorSession()) return;
            if (!isFirebaseCloudActive || !firestoreDb) { showToast('الإحصائيات تحتاج اتصالاً بالخادم', '', 'fa-wifi', 'amber'); return; }
            const refEl = document.getElementById('statsRefDate');
            const ref = (refEl && refEl.value) ? refEl.value : dayKeyOf(new Date());
            const y = ref.slice(0, 4), ym = ref.slice(0, 7);
            let q = firestoreDb.collection('kah_logins');
            q = statsPeriod === 'day' ? q.where('day', '==', ref) : statsPeriod === 'month' ? q.where('month', '==', ym) : q.where('year', '==', y);
            try {
                const snap = await q.limit(3000).get();
                const rows = [];
                snap.forEach(d => rows.push(d.data()));
                rows.sort((a, b) => (b.atMs || 0) - (a.atMs || 0));
                renderLoginStats(rows, ref);
            } catch (e) {
                reportCloudError(currentLang === 'ar' ? 'إحصائيات الدخول' : 'Login stats', e);
            }
        }

        function renderLoginStats(rows, ref) {
            const uniq = {};
            rows.forEach(r => {
                const u = uniq[r.accId] || (uniq[r.accId] = { name: r.name, roleKey: r.roleKey, n: 0, last: 0 });
                u.n++; if ((r.atMs || 0) > u.last) u.last = r.atMs;
            });
            const users = Object.values(uniq).sort((a, b) => b.n - a.n);
            const sum = document.getElementById('statsSummary');
            if (sum) sum.innerHTML = [
                ['إجمالي مرات الدخول', rows.length, 'text-emerald-700'],
                ['عدد المستخدمين', users.length, 'text-sky-700'],
                ['الأكثر دخولاً', users[0] ? users[0].name.split('(')[0].trim() : '--', 'text-amber-700']
            ].map(c => `<div class="rounded-2xl border border-slate-200 bg-white p-3 text-center"><div class="text-[10px] font-bold text-slate-500">${c[0]}</div><div class="text-base font-black ${c[2]} truncate">${escHtml(c[1])}</div></div>`).join('');

            // مخطط التوزيع
            let buckets = [], labels = [], title = '';
            if (statsPeriod === 'day') {
                title = 'الدخول حسب الساعة'; buckets = new Array(24).fill(0); labels = buckets.map((_, i) => String(i));
                rows.forEach(r => { buckets[new Date(r.atMs).getHours()]++; });
            } else if (statsPeriod === 'month') {
                const y = +ref.slice(0, 4), m = +ref.slice(5, 7);
                const dim = new Date(y, m, 0).getDate();
                title = 'الدخول حسب اليوم'; buckets = new Array(dim).fill(0); labels = buckets.map((_, i) => String(i + 1));
                rows.forEach(r => { buckets[new Date(r.atMs).getDate() - 1]++; });
            } else {
                title = 'الدخول حسب الشهر'; buckets = new Array(12).fill(0); labels = buckets.map((_, i) => String(i + 1));
                rows.forEach(r => { buckets[new Date(r.atMs).getMonth()]++; });
            }
            const t = document.getElementById('statsChartTitle'); if (t) t.textContent = title;
            const mx = Math.max(1, ...buckets);
            const ch = document.getElementById('statsChart');
            if (ch) ch.innerHTML = buckets.map((v, i) => `<div class="flex flex-col items-center justify-end h-full min-w-[14px] flex-1"><div class="text-[9px] font-black text-slate-500">${v || ''}</div><div class="w-full rounded-t-md" style="height:${Math.max(v ? 6 : 2, Math.round(v / mx * 78))}%;background:${v ? 'linear-gradient(180deg,#10b981,#0d9488)' : '#e2e8f0'}"></div><div class="text-[8.5px] text-slate-400 font-bold">${labels[i]}</div></div>`).join('');

            const ut = document.getElementById('statsUsersTable');
            if (ut) ut.innerHTML = users.length ? users.map(u => `<div class="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"><div class="min-w-0"><div class="text-xs font-black truncate">${escHtml(u.name)}</div><div class="text-[10px] font-bold text-slate-500">${escHtml(roleShortLabel(u.roleKey))} • آخر دخول ${fmtDateTime(u.last)}</div></div><div class="shrink-0 bg-emerald-100 text-emerald-800 text-xs font-black px-2.5 py-0.5 rounded-full">${u.n}</div></div>`).join('')
                : '<div class="text-center text-xs font-bold text-slate-400 py-4">لا توجد عمليات دخول في هذه الفترة.</div>';

            const ll = document.getElementById('statsLogList');
            if (ll) ll.innerHTML = rows.slice(0, 120).map(r => `<div class="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-100 px-2.5 py-1.5"><span class="font-bold text-slate-800 truncate">${escHtml(r.name)}</span><span class="font-mono text-slate-500 shrink-0" dir="ltr">${fmtDateTime(r.atMs)}</span></div>`).join('');
        }

        // ---------- سجل الزوار والآراء ----------
        function applyMapsVisibility() {
            const hide = mapsHiddenByManager && isDirectorSession();
            const set = (id, h) => { const el = document.getElementById(id); if (el) el.style.display = h ? 'none' : ''; };
            set('driverMapColumnWrapper', hide);
            set('requesterMapColumnWrapper', hide);
            [['driverQueueColumn'], ['erQueueColumn']].forEach(a => {
                const el = document.getElementById(a[0]);
                if (!el) return;
                el.classList.toggle('lg:col-span-12', hide);
                el.classList.toggle('lg:col-span-7', !hide);
            });
            const t = document.getElementById('menuMapBtnText');
            if (t) t.textContent = hide ? (currentLang === 'ar' ? 'إظهار الخريطة' : 'Show map') : (currentLang === 'ar' ? 'إخفاء الخريطة' : 'Hide map');
            if (!hide) setTimeout(() => {
                try { if (driverMapInstance) driverMapInstance.invalidateSize(); if (requesterMapInstance) requesterMapInstance.invalidateSize(); } catch (e) {}
            }, 150);
        }
        function toggleMapsVisibility() {
            if (!isDirectorSession()) return;
            mapsHiddenByManager = !mapsHiddenByManager;
            try { localStorage.setItem('kah_maps_hidden', mapsHiddenByManager ? '1' : '0'); } catch (e) {}
            applyMapsVisibility();
            toggleMoreMenu(false);
        }
        function restoreMapsPreference() {
            try { mapsHiddenByManager = localStorage.getItem('kah_maps_hidden') === '1'; } catch (e) {}
        }

        // ---------- شرح النظام وطريقة التثبيت ----------
        const GUIDE_AR = [
            ['fa-box-archive', 'الأرشيف السنوي', 'في نهاية كل سنة ميلادية تُنقل طلبات السنة كلها تلقائياً إلى «الأرشيف» في القائمة ☰، وتبدأ التقارير والإحصائيات السنة الجديدة من الصفر. لا يُحذف أي طلب، ويمكن تصدير أرشيف أي سنة إلى Excel. يراه المدير ومساعده والمشرفون والإداري.'],
            ['fa-route', 'مراحل الطلب والتقييم', '<b>1)</b> المرسل ينشئ الطلب فيرنّ بملء شاشة السائقين حتى يقبل أحدهم أو يرفض بسبب يصل لمشرف وحدة السائقين.<br><b>2)</b> السائق يضغط «الذهاب إلى جهة الاستلام» فتفتح الخريطة، ثم «تسجيل وصول» فيُشعَر طالب الخدمة ويبدأ عدّاد الانتظار.<br><b>3)</b> «الذهاب إلى جهة التسليم» تفتح الخريطة، وعند الوصول «وصول — انتهى الطلب».<br><b>4)</b> يقيّم السائق وطالب الخدمة بعضهما من 1 إلى 5 نجوم دون تعليق.'],
            ['fa-hospital', 'ما هو هذا النظام؟', 'منصة إدارة الحركة والمواصلات بمستشفى الملك عبدالعزيز بجدة (تجمع جدة الصحي الأول). تُنشأ فيها طلبات النقل (عينات، مستلزمات، مهام ميدانية)، فتصل فوراً لشاشات السائقين بنغمة تنبيه، ويتابعها المدير والمساعد لحظة بلحظة. الطلبات تحتوي المهمة والمكان فقط، دون أي بيانات مرضى.'],
            ['fa-users-gear', 'الأدوار والصلاحيات', '<b>المدير ومساعده:</b> صلاحية كاملة، رؤية كل ما يحدث، المتصلون والإحصائيات، إخفاء الخريطة، اعتماد تقارير الأعمال.<br><b>الطوارئ:</b> إنشاء ومتابعة وتقييم الطلبات.<br><b>السائق:</b> استقبال الطلب بملء الشاشة وقبوله.<br><b>مشرف السائقين / الأسطول:</b> متابعة السائقين والمركبات.<br><b>الإداري:</b> الإحصائيات والتقارير.'],
            ['fa-key', 'الدخول', 'اكتب رقم المستخدم الذي سلّمه لك المدير، ثم أدخل رمزك السري (4 أرقام) واضغط «دخول». الرمز شخصي لكل حساب، فلا تشاركه. بعد 3 محاولات خاطئة يُقفل الدخول دقيقة.'],
            ['fa-paper-plane', 'إنشاء الطلب وقبوله', '1) من «إنشاء طلب نقل جديد» اختر نوع الطلب والجهة والوجهة وأرسل.<br>2) يظهر الطلب بملء شاشة السائقين مع نغمة متواصلة.<br>3) أول سائق يضغط «قبول الطلب» يستلمه، وتتوقف النغمة عند الجميع.<br>4) يتابع الطالب حالة الطلب وصولاً إلى التسليم، ثم يقيّم الخدمة.'],
            ['fa-bell', 'التنبيهات والنغمات', 'من زر ☰ اختر النغمة (نغمة 1 / نغمة 2) ومستوى الصوت. للتنبيه الفوري: اترك التطبيق مفتوحاً وفعّل «إشعارات الخلفية». الإشعارات التي تصل والتطبيق مغلق تماماً تحتاج خدمة دفع إضافية غير مفعّلة حالياً.'],
            ['fa-mobile-screen-button', 'تثبيت التطبيق على الآيفون (iPhone)', '1) افتح الرابط في <b>Safari</b> (وليس من داخل واتساب).<br>2) اضغط زر <b>المشاركة</b> (المربع الذي يخرج منه سهم للأعلى) أسفل الشاشة.<br>3) مرّر للأسفل واختر <b>«إضافة إلى الشاشة الرئيسية»</b>.<br>4) اضغط <b>«إضافة»</b>، فتظهر أيقونة التطبيق على شاشتك الرئيسية ويفتح بملء الشاشة.'],
            ['fa-brands fa-android', 'تثبيت التطبيق على الأندرويد', '1) افتح الرابط في <b>Chrome</b>.<br>2) اضغط ⋮ (القائمة) أعلى الشاشة.<br>3) اختر <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.<br>4) أكّد، وستجد الأيقونة بين تطبيقاتك.'],
            ['fa-desktop', 'على الكمبيوتر', 'افتح الرابط في Chrome أو Edge، ثم اضغط أيقونة التثبيت في شريط العنوان، أو القائمة ⋮ ثم «تثبيت».'],
            ['fa-lightbulb', 'نصائح سريعة', '• اترك شاشة الجوال تعمل والتطبيق مفتوحاً أثناء المناوبة ليصلك التنبيه.<br>• إذا لم يظهر شيء، حدّث الصفحة وادخل من جديد.<br>• لتغيير السمة (ومنها السمة السكرية الفاخرة) أو اللغة أو الصوت: زر ☰.<br>• لمشاركة النظام مع زميل: من قسم «لمزيد من المعلومات» أسفل الصفحة الرئيسية.'],
            ['fa-shield-halved', 'الأمان والخصوصية', 'الدخول يتم عبر خادم آمن، والصلاحيات تُفرض على مستوى قاعدة البيانات نفسها. لا تُحفظ بيانات الطلبات على الجهاز بعد الخروج. سجل الدخول والمتصلون يراهما المدير ومساعده فقط، وتُسجَّل الأنشطة على المنصة، ومنها الزيارات والإجراءات وبيانات الجهاز والشبكة، في سجل أمني لأغراض أمنية فقط، يحمي المنصة من العبث وتسريب البيانات، ولا يطّلع عليه إلا المخوَّلون.']
        ];
        const GUIDE_EN = [
            ['fa-box-archive', 'Yearly archive', 'At the end of each calendar year all orders move automatically to the “Archive” in the ☰ menu, and reports start the new year from zero. Nothing is deleted; any year can be exported to Excel. Visible to the Director, Assistant, supervisors and admin.'],
            ['fa-route', 'Order stages & rating', '<b>1)</b> The requester creates the order; it rings full-screen on drivers\' devices until one accepts, or declines with a reason sent to the drivers supervisor.<br><b>2)</b> The driver taps “Go to pickup” (opens maps), then “I have arrived” — the requester is notified and the waiting timer starts.<br><b>3)</b> “Go to destination” opens maps; on arrival tap “Arrived — order complete”.<br><b>4)</b> Driver and requester rate each other from 1 to 5 stars, no comments.'],
            ['fa-hospital', 'What is this system?', 'A transport & mobility platform for King Abdulaziz Hospital, Jeddah (Jeddah First Health Cluster). Requests (specimens, supplies, field tasks) reach drivers instantly with an alert tone while the Director and Assistant follow every step. Requests carry task and location only — no patient data.'],
            ['fa-users-gear', 'Roles', '<b>Director & Assistant:</b> full access, online users & stats, hide map, approve business reports.<br><b>ER:</b> create/track/rate requests.<br><b>Driver:</b> receives full-screen alert and accepts.<br><b>Supervisors:</b> follow drivers and fleet.<br><b>Admin:</b> statistics.<br><b>Visitor:</b> read-only; can leave a note in the guestbook.'],
            ['fa-key', 'Sign in', 'Type the user number the Director gave you, enter your 4-digit PIN, tap Sign in. The PIN is personal. Three wrong attempts lock sign-in for one minute.'],
            ['fa-paper-plane', 'Creating & accepting a request', '1) Tap “New transport request”, choose type, origin and destination.<br>2) It rings full-screen on drivers’ devices.<br>3) The first driver to accept takes it; the tone stops for everyone.<br>4) The requester tracks it until delivery, then rates the service.'],
            ['fa-bell', 'Alerts & tones', 'Use ☰ to pick a tone and volume. For instant alerts keep the app open and enable background notifications. Alerts while the app is fully closed need an extra push service (not enabled yet).'],
            ['fa-mobile-screen-button', 'Install on iPhone', '1) Open the link in <b>Safari</b> (not inside WhatsApp).<br>2) Tap the <b>Share</b> button (square with an up arrow).<br>3) Scroll and choose <b>Add to Home Screen</b>.<br>4) Tap <b>Add</b>.'],
            ['fa-brands fa-android', 'Install on Android', '1) Open the link in <b>Chrome</b>.<br>2) Tap ⋮ menu.<br>3) Choose <b>Install app</b> or <b>Add to Home screen</b>.'],
            ['fa-desktop', 'On a computer', 'Open in Chrome/Edge and click the install icon in the address bar, or ⋮ then Install.'],
            ['fa-lightbulb', 'Quick tips', '• Keep the screen on and the app open during your shift.<br>• If nothing shows, refresh and sign in again.<br>• Theme, language and sound live in the ☰ menu.'],
            ['fa-shield-halved', 'Security & privacy', 'Sign-in is verified by a secure server and permissions are enforced by the database itself. Request data is not kept on the device after sign-out. Only the Director and Assistant see sign-in logs. Platform activity, including visits, actions and device and network details, is recorded in a security log for security purposes only; it protects the platform from misuse and data leaks and is visible only to authorized staff.']
        ];
        function openGuideModal() {
            const data = currentLang === 'ar' ? GUIDE_AR : GUIDE_EN;
            const body = document.getElementById('guideBody');
            if (body) body.innerHTML = data.map((g, i) => `<details class="rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden" ${i < 1 ? 'open' : ''}>
                <summary class="cursor-pointer list-none flex items-center gap-2.5 px-3.5 py-3 text-xs sm:text-sm font-black text-slate-900"><span class="w-8 h-8 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0"><i class="fa-solid ${g[0]}"></i></span>${g[1]}</summary>
                <div class="px-4 pb-3.5 text-[12.5px] leading-7 font-semibold text-slate-700">${g[2]}</div></details>`).join('');
            setDisplay('guideModal', true, 'flex');
        }
        function closeGuideModal() { setDisplay('guideModal', false); }

        // ---------- إظهار عناصر القائمة حسب الدور ----------
        function refreshMenuByRole() {
            const dir = isDirectorSession();
            const visitor = isAuthenticated && String(activePermissionKey) === '8090';
            setDisplay('menuPresenceBtn', dir, 'flex');
            setDisplay('menuMapBtn', dir, 'flex');
            setDisplay('menuUsersBtn', dir, 'flex');
            setDisplay('founderGemBtn', isFounderSession(), 'flex'); if (!isFounderSession()) { try { closeSecDash(); } catch (e) {} }
            try { if (isAuthenticated) wmStart(); else wmStop(); } catch (e) {}
            try { loadContacts(); } catch (e) {}
            setDisplay('menuArchiveBtn', isAuthenticated && ARCHIVE_ROLES.includes(String(activePermissionKey)), 'flex');
            try { updateNetworkStatusBanner(navigator.onLine !== false); } catch (e) {}
            setDisplay('menuTripDeleteBtn', dir, 'flex');
            setDisplay('menuTrashBtn', dir, 'flex');
            setDisplay('menuEscLogBtn', false, 'flex'); // دُمجت في «الإفادات» ضمن شؤون الموظفين
            setDisplay('menuAttBtn', hrStaffOk(), 'flex');
            try { if (isAuthenticated && !isVisitorReadOnly() && !isErReq()) startDriverAutoLocation(); else stopDriverAutoLocation(); } catch (e) {} // طلب الموقع الفعلي عند الدخول لكل المستخدمين
            try { if (isAuthenticated && isErReq() && !isVisitorReadOnly()) startRequesterLocation(); else stopRequesterLocation(); } catch (e) {}
            setDisplay('menuLiveMapBtn', isDirectorSession(), 'flex');
            if (!isDirectorSession()) { try { closeLiveMapModal(); } catch (e) {} }
            setDisplay('menuFilesBtn', hrStaffOk(), 'flex');
            setDisplay('menuHayakBtn', hrStaffOk(), 'flex'); if (!isAuthenticated) { hyOpen = null; hyPending = []; hyMine = []; hyHist = []; } try { renderHyBanner(); hyBadge(); } catch (e) {}
            setDisplay('mmReportsTile', mrAllowed(), 'flex'); setDisplay('admMrBtn', mrAllowed(), 'flex'); mrBadge(); if (!mrAllowed()) { try { setDisplay('mrModal', false); closeMrPrint(); } catch (e) {} }
            try { const sig = isAuthenticated + '_' + activePermissionKey + '_' + opsUid(); if (sig !== window.__opsSig) { window.__opsSig = sig; opsOnLogin(); } } catch (e) {}
            document.body.classList.toggle('er-req', isErReq()); document.body.classList.toggle('drv-role', isAuthenticated && String(activePermissionKey) === '4050'); setDisplay('menuPolicyBtn', !isErReq(), 'flex');
            if (isErReq() && currentRole !== 'requester') { try { switchRole('requester'); } catch (e) {} }
            if (hrStaffOk() && attPendingSeen < 0) { attPendingSeen = 0; pollAttPending().then(() => { attPendingSeen = attPendingN; }); } if (!isAuthenticated) { attPendingSeen = -1; attPendingN = 0; kahMyProf = {}; attStaff = null; attRows = []; fileStaff = []; fileRows = []; hrBadges(); }
            updateMenuSections();
            setDisplay('schedAdminBtn', dir, 'inline-flex');
            applyMapsVisibility();
        }


        // =================================================================
        // 12b. جهة الاستلام + حالة السيارة + حسابات المدراء المناوبين
        // =================================================================
        function onTypeSelectChange(v) {
            const inp = document.getElementById('formTypeOther');
            if (!inp) return;
            inp.classList.toggle('hidden', v !== '__other__');
            if (v === '__other__') inp.focus(); else inp.value = '';
        }
        function fmtEta(req) {
            const ar = currentLang === 'ar';
            if (req && req.etaUrgent) return ar ? 'عاجل' : 'Urgent';
            const m = (req && req.etaMinutes) || 8;
            if (m === 60) return ar ? 'ساعة' : '1 hour';
            if (m === 30) return ar ? 'نصف ساعة' : 'Half an hour';
            if (m === 15) return ar ? 'ربع ساعة' : 'Quarter hour';
            return ar ? `${m} دقيقة` : `${m} min`;
        }
        function onDestSelectChange(v) {
            const inp = document.getElementById('formDest');
            if (!inp) return;
            inp.classList.toggle('hidden', v !== '__other__');
            if (v === '__other__') inp.focus();
        }

        let fleetHealth = {};
        const FLEET_HEALTH_OPTS = [['good', 'جيدة'], ['fair', 'غير جيدة'], ['broken', 'عطلانة']];
        const FLEET_HEALTH_CLS = {
            good: 'bg-emerald-50 text-emerald-800 border-emerald-500',
            fair: 'bg-amber-50 text-amber-800 border-amber-500',
            broken: 'bg-rose-50 text-rose-800 border-rose-500'
        };
        function canEditFleetHealth() {
            return isAuthenticated && ['1020', '2030', '1010', '5060', '6070'].indexOf(String(activePermissionKey)) >= 0;
        }
        // حالات الإتاحة التشغيلية مستقلة عن الحالة الفنية، وتحفظ في kah_fleet مع سجل الصيانة.
        function fleetAvailabilityStatus(line) {
            const rec = fleetHealth[String(line)] || {};
            const activeLoan = (typeof vehicleRequests !== 'undefined' ? vehicleRequests : []).find(r => Number(r.vehicleLine) === Number(line) && r.status === 'approved');
            if (activeLoan) return 'loaned';
            const v = fleetVehicles.find(x => Number(x.line) === Number(line));
            if (rec.status === 'broken' || (!rec.status && (VEHICLE_INFO[String(line)] || {}).base === 'broken')) return 'unavailable';
            if (['available', 'unavailable'].includes(rec.availabilityStatus)) return rec.availabilityStatus;
            return (rec.available === false || (v && v.available === false)) ? 'unavailable' : 'available';
        }
        function activeVehicleLoan(line) {
            return (typeof vehicleRequests !== 'undefined' ? vehicleRequests : []).find(r => Number(r.vehicleLine) === Number(line) && r.status === 'approved') || null;
        }
        function fleetAvailabilityLabel(line) {
            const ar = currentLang === 'ar'; const st = fleetAvailabilityStatus(line); const loan = activeVehicleLoan(line);
            if (st === 'loaned') return ar ? `معارة لجهة إدارية${loan && loan.dept ? ' — ' + loan.dept : ''}` : `Loaned to department${loan && loan.dept ? ' — ' + loan.dept : ''}`;
            if (st === 'unavailable') return ar ? 'غير متاحة — خارج الخدمة / الصيانة' : 'Unavailable — out of service / maintenance';
            return ar ? 'مركبة متاحة ✓' : 'Available ✓';
        }
        function fleetAvailabilityControl(v, canEdit) {
            const ar = currentLang === 'ar'; const st = fleetAvailabilityStatus(v.line); const loan = activeVehicleLoan(v.line);
            const cls = st === 'available' ? 'bg-emerald-100 text-emerald-800' : st === 'loaned' ? 'bg-violet-100 text-violet-800' : 'bg-rose-100 text-rose-800';
            return `<div class="min-w-[185px]">
                <select ${canEdit && st !== 'loaned' ? '' : 'disabled'} onchange="setFleetAvailabilityStatus(${v.line}, this.value)" class="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-[11px] font-black ${cls} ${canEdit && st !== 'loaned' ? 'cursor-pointer' : 'opacity-90 cursor-not-allowed'}">
                    <option value="available" ${st === 'available' ? 'selected' : ''}>${ar ? 'متاحة للتشغيل' : 'Available'}</option>
                    <option value="unavailable" ${st === 'unavailable' ? 'selected' : ''}>${ar ? 'غير متاحة — خارج الخدمة / الصيانة' : 'Unavailable — maintenance'}</option>
                    <option value="loaned" ${st === 'loaned' ? 'selected' : ''} ${st !== 'loaned' ? 'disabled' : ''}>${ar ? 'معارة لجهة إدارية' : 'Loaned to department'}</option>
                </select>
                ${st === 'loaned' && loan ? `<div class="mt-1 text-[10px] leading-5 font-bold text-violet-700">${ar ? 'طلب تأمين' : 'Request'} #${escHtml(loan.id)} · ${escHtml(loan.dept || '')}</div>` : ''}
                ${st === 'loaned' ? `<div class="text-[9px] text-slate-500">${ar ? 'تُدار الإعارة من طلب تأمين المركبات، وتُتاح عند تسجيل الإعادة.' : 'Managed by vehicle request; released on return.'}</div>` : ''}
            </div>`;
        }
        async function setFleetAvailabilityStatus(line, status) {
            if (!isAuthenticated || !Boolean((permissionMatrix[String(activePermissionKey)] || {}).canManageFleet)) return;
            if (!['available', 'unavailable'].includes(status)) { renderAll(); return; }
            const v = fleetVehicles.find(x => Number(x.line) === Number(line)); if (!v) return;
            if (status === 'available' && ((fleetHealth[String(line)] || {}).status || (VEHICLE_INFO[line] || {}).base) === 'broken') {
                showToast(currentLang === 'ar' ? 'لا يمكن إتاحة مركبة حالتها الفنية عطلانة' : 'A vehicle marked out of order cannot be made available', '', 'fa-triangle-exclamation', 'amber'); renderAll(); return;
            }
            if (activeVehicleLoan(line)) { showToast(currentLang === 'ar' ? 'المركبة معارة حاليًا؛ سجّل إعادتها من طلب التأمين أولًا' : 'Vehicle is currently loaned; record its return first', '', 'fa-car-side', 'amber'); renderAll(); return; }
            const priorRec = Object.assign({}, fleetHealth[String(line)] || {});
            const rec = Object.assign({}, priorRec, { line: Number(line), availabilityStatus: status, availabilityBy: activeStaffMember ? activeStaffMember.arName : '', availabilityAtMs: Date.now() });
            fleetHealth[String(line)] = rec; renderAll();
            try {
                if (!firestoreDb) throw new Error('Firestore unavailable');
                await firestoreDb.collection('kah_fleet').doc('v' + line).set(rec, { merge: true });
                logCyberEvent(`تغيير إتاحة المركبة (سطر ${line}): ${status === 'available' ? 'متاحة' : 'غير متاحة'}.`);
                showToast(currentLang === 'ar' ? 'تم تحديث إتاحة المركبة ✓' : 'Vehicle availability updated ✓', '', 'fa-car-side', 'teal');
            } catch (e) { fleetHealth[String(line)] = priorRec; renderAll(); reportCloudError(currentLang === 'ar' ? 'إتاحة المركبة' : 'Vehicle availability', e); showToast(currentLang === 'ar' ? 'تعذر حفظ الحالة في قاعدة البيانات' : 'Could not save status to database', (e && e.code) || '', 'fa-triangle-exclamation', 'rose'); }
        }
        function fleetHealthCell(v) {
            const cur = (fleetHealth[String(v.line)] || {}).status || (VEHICLE_INFO[v.line] || {}).base || 'good';
            const can = canEditFleetHealth();
            const opts = FLEET_HEALTH_OPTS.map(o => `<option value="${o[0]}" ${o[0] === cur ? 'selected' : ''}>${o[1]}</option>`).join('');
            return `<select ${can ? '' : 'disabled'} onchange="setFleetHealth(${v.line}, this.value)" class="rounded-xl border-2 px-2.5 py-1.5 text-xs font-black ${FLEET_HEALTH_CLS[cur] || FLEET_HEALTH_CLS.good} ${can ? 'cursor-pointer' : 'opacity-80 cursor-not-allowed'}">${opts}</select>`;
        }
        async function setFleetHealth(line, status) {
            if (!canEditFleetHealth()) return;
            const byName = activeStaffMember ? activeStaffMember.arName : '';
            const now = Date.now();
            const rec = Object.assign({}, fleetHealth[String(line)] || {}, { line: Number(line), status, byName, atMs: now });
            if (status === 'broken') Object.assign(rec, { availabilityStatus: 'unavailable', availabilityBy: byName, availabilityAtMs: now }); // العطل الفني يمنع الإتاحة تلقائيًا؛ وتُعاد الإتاحة يدوياً بعد الإصلاح.
            fleetHealth[String(line)] = rec;
            renderAll();
            if (!isFirebaseCloudActive || !firestoreDb) return;
            try {
                await firestoreDb.collection('kah_fleet').doc('v' + line).set(rec, { merge: true });
                const lbl = (FLEET_HEALTH_OPTS.find(o => o[0] === status) || [0, status])[1];
                logCyberEvent(`تحديث حالة السيارة (سطر ${line}): ${lbl}.`);
            } catch (e) { reportCloudError(currentLang === 'ar' ? 'حالة السيارة' : 'Vehicle condition', e); }
        }
        function startFleetListener() {
            if (!isFirebaseCloudActive || !firestoreDb) return;
            cloudUnsubs.push(firestoreDb.collection('kah_fleet').onSnapshot(snap => {
                const m = {};
                snap.forEach(d => { const x = d.data() || {}; if (x.line != null) m[String(x.line)] = x; });
                fleetHealth = m;
                if (isAuthenticated) renderAll();
            }, err => reportCloudError(currentLang === 'ar' ? 'حالة السيارات' : 'Fleet condition', err)));
        }

        function randomPin4() {
            const a = new Uint32Array(1);
            let p;
            do { crypto.getRandomValues(a); p = String(a[0] % 10000).padStart(4, '0'); }
            while (/^(\d)\1{3}$/.test(p) || p === '1234' || p === '4321' || p === '0000');
            return p;
        }
        // ===== إدارة المستخدمين (للمدير ومساعده) =====
        let managedUsers = [];
        const MANAGED_ROLES = ['3040', '4050', '5060', '6070', '7080', '8090', '9010', '1010'];
        function getProvisionAuth() {
            let sec = null;
            try { sec = (firebase.apps || []).find(a => a && a.name === 'kahProvision') || null; } catch (e) {}
            if (!sec) sec = firebase.initializeApp(FIREBASE_CONFIG, 'kahProvision');
            const au = sec.auth();
            try { au.setPersistence(firebase.auth.Auth.Persistence.NONE); } catch (e) {}
            return au;
        }
        function toggleNewUserForm() {
            const f = document.getElementById('newUserForm'); if (!f) return;
            f.classList.toggle('hidden');
            if (!f.classList.contains('hidden')) { document.getElementById('nuPin').value = randomPin4(); const r = document.getElementById('nuResult'); r.classList.add('hidden'); r.textContent = ''; }
        }
        function openUsersModal() {
            if (!isDirectorSession()) return;
            setDisplay('usersModal', true, 'flex');
            loadManagedUsers();
        }
        function closeUsersModal() { setDisplay('usersModal', false); }
        async function refreshDriverRosterFromCloud() {
            if (!firestoreDb || !isAuthenticated || !(isDirectorSession() || String(activePermissionKey) === '5060')) return;
            try {
                const snap = await firestoreDb.collection('users').where('roleKey', '==', '4050').get();
                const accounts = snap.docs.map(d => Object.assign({ uid: d.id }, d.data()));
                syncDriversRosterFromAccounts(accounts);
                renderAll();
            } catch (e) {
                // The existing role-specific screen remains usable if the optional roster refresh is unavailable.
            }
        }
        async function loadManagedUsers() {
            const box = document.getElementById('usersList'); if (!box || !firestoreDb) return;
            box.innerHTML = '<div class="text-center text-slate-500 font-bold py-4">جارٍ التحميل…</div>';
            try {
                const snap = await firestoreDb.collection('users').get();
                managedUsers = snap.docs.map(d => Object.assign({ uid: d.id }, d.data()));
                syncDriversRosterFromAccounts(managedUsers);
                // ترحيل آمن لحسابات السائقين القديمة: يضيف المعرّف الثابت من سجل الحساب المعروف فقط.
                const repairs = managedUsers.filter(u => String(u.roleKey) === '4050').map(async u => {
                    const byAccount = (staffAccountsDirectory[u.accId] || {}).driverId;
                    const nameMatches = (driversRoster || []).filter(d => normName(d.name) === normName(u.name) || normName(d.enName) === normName(u.name));
                    const expected = byAccount || (nameMatches.length === 1 ? nameMatches[0].id : null);
                    if (!/^d(?:[1-9]|1[01])$/.test(String(expected || '')) || u.driverId === expected) return false;
                    try {
                        await firestoreDb.collection('users').doc(u.uid).update({ driverId: expected });
                        u.driverId = expected;
                        return true;
                    } catch (e) { return false; }
                });
                const repaired = (await Promise.all(repairs)).filter(Boolean).length;
                syncDriversRosterFromAccounts(managedUsers);
                renderManagedUsers();
                if (repaired) showToast('تم ربط حسابات السائقين القديمة', `اكتمل ربط ${repaired} حساب بسجل السائقين.`, 'fa-link', 'teal');
            } catch (e) { box.innerHTML = '<div class="text-center text-rose-600 font-bold py-4">تعذّر تحميل المستخدمين. تأكد من نشر القواعد الجديدة.</div>'; }
        }
        function userStatusOf(u) {
            if (u.status === 'blocked') return { k: 'blocked', t: 'محظور', c: 'bg-rose-100 text-rose-700' };
            if ((Number(u.suspendedUntilMs) || 0) > Date.now()) return { k: 'suspended', t: 'موقوف حتى ' + fmtDateTime(u.suspendedUntilMs), c: 'bg-amber-100 text-amber-800' };
            return { k: 'active', t: 'نشط', c: 'bg-emerald-100 text-emerald-700' };
        }
        function mgmtButtonsHtml(u, st) {
            const rk = String(u.roleKey); const elite = rk === '1010' || rk === '1020';
            return `<button type="button" onclick="setUserBlocked('${u.uid}', ${st.k === 'blocked' ? 'false' : 'true'})" class="px-2.5 py-1.5 rounded-lg ${st.k === 'blocked' ? 'bg-emerald-600' : 'bg-rose-600'} text-white font-black cursor-pointer text-[11px]"><i class="fa-solid ${st.k === 'blocked' ? 'fa-unlock' : 'fa-ban'}"></i> ${st.k === 'blocked' ? 'رفع الحظر' : 'حظر'}</button>
                    <button type="button" onclick="${st.k === 'suspended' ? `suspendUser('${u.uid}', 0)` : `askSuspendUser('${u.uid}')`}" class="px-2.5 py-1.5 rounded-lg bg-amber-500 text-white font-black cursor-pointer text-[11px]"><i class="fa-solid fa-pause"></i> ${st.k === 'suspended' ? 'إلغاء الإيقاف' : 'إيقاف مؤقت'}</button>
                    ${rk === '1010' ? `<button type="button" onclick="revokeFullAccess('${u.uid}')" class="px-2.5 py-1.5 rounded-lg bg-slate-700 text-white font-black cursor-pointer text-[11px]"><i class="fa-solid fa-crown"></i> سحب الصلاحية الكاملة</button>` : ''}
                    ${(!elite && isFounderSession()) ? `<button type="button" onclick="grantFullAccess('${u.uid}')" class="px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-black cursor-pointer text-[11px]"><i class="fa-solid fa-crown"></i> صلاحية كاملة</button>` : ''}
                    <button type="button" onclick="resetUserPin('${u.uid}')" class="px-2.5 py-1.5 rounded-lg bg-sky-700 text-white font-black cursor-pointer text-[11px]"><i class="fa-solid fa-key"></i> رقم ورمز جديد</button>
                    <button type="button" onclick="deleteUserAccount('${u.uid}')" class="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white font-black cursor-pointer text-[11px]"><i class="fa-solid fa-trash"></i> حذف نهائي</button>`;
        }
        function renderManagedUsers() {
            const box = document.getElementById('usersList'); if (!box) return;
            const rows = managedUsers.slice().sort((a, b) => String(a.roleKey).localeCompare(String(b.roleKey)));
            const en = currentLang === 'en';
            box.innerHTML = rows.map(u => {
                const rk = String(u.roleKey);
                const dir = staffAccountsDirectory[u.accId] || {};
                const elite = !!ELITE_TITLE_AR[rk];
                let nm = u.name || (en ? dir.enName : dir.arName) || dir.arName || u.accId;
                if (elite) nm = cleanPersonName(nm) || nm; // بلا تكرار للمسمى أو الإدارة: المسمى يظهر في المربع فقط
                const st = userStatusOf(u);
                const meta = [u.dept, u.jobTitle].filter(Boolean).join(' · ');
                const role = ((permissionMatrix[u.roleKey] || {})[en ? 'enName' : 'arName']) || u.roleKey;
                const sub = elite ? '' : `<div class="text-[11px] text-slate-500 font-bold">${escHtml(role)}${meta ? ' — ' + escHtml(meta) : ''}</div>`;
                let acts;
                if (rk === '2030') acts = `<div class="w-full">${eliteBoxHtml('2030')}</div>`;
                else if (elite) acts = `<div class="w-full">${eliteBoxHtml(rk)}</div>` + (canManageAcc(u) ? mgmtButtonsHtml(u, st) : '');
                else if (!MANAGED_ROLES.includes(rk)) acts = '<span class="text-[10.5px] text-slate-400 font-bold">حساب إدارة — محمي</span>';
                else acts = canManageAcc(u) ? mgmtButtonsHtml(u, st) : '';
                return `<div class="rounded-2xl border ${rk === '2030' ? 'elite-card-diamond' : elite ? 'elite-card-gold' : 'border-slate-200 bg-slate-50'} p-3 space-y-1.5" data-rk="${rk}">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0"><div class="font-black text-slate-900 text-[13px]">${escHtml(nm)}</div>
                        ${sub}
                        <div class="text-[10.5px] text-slate-500 font-mono" dir="ltr">رقم الدخول: ${escHtml(loginCodeOf(u.accId))}</div></div>
                        <span class="px-2 py-0.5 rounded-full text-[10.5px] font-black ${st.c} whitespace-nowrap">${escHtml(st.t)}</span>
                    </div>
                    <div class="flex flex-wrap gap-1.5" id="ua_${u.uid}">${acts}</div>
                </div>`;
            }).join('') || '<div class="text-center text-slate-500 font-bold py-4">لا يوجد مستخدمون.</div>';
        }
        function findManaged(uid) { return managedUsers.find(x => x.uid === uid); }
        async function writeUserStatus(uid, patch, logTxt) {
            const u = findManaged(uid); if (!u || !canManageAcc(u)) return;
            try {
                await firestoreDb.collection('users').doc(uid).update(patch);
                Object.assign(u, patch);
                logCyberEvent(logTxt + ': ' + (u.name || (staffAccountsDirectory[u.accId] || {}).arName || u.accId));
                renderManagedUsers();
                showToast('تم تنفيذ الإجراء ✓', '', 'fa-check', 'teal');
            } catch (e) { showToast('تعذّر تنفيذ الإجراء', (e && e.code) || '', 'fa-triangle-exclamation', 'rose'); }
        }
        // منح صلاحية كاملة (مساعد المشرف العام للشؤون الإدارية والتشغيلية) — لمدير الإدارة ومؤسس النظام فقط، مع بقاء رقم المستخدم والرمز كما هما
        function grantFullAccess(uid) {
            const u = findManaged(uid); if (!u || ELITE_TITLE_AR[String(u.roleKey)] || !isFounderSession()) return; // منح صلاحية 1010 للمؤسس وحده
            const nm = u.name || (staffAccountsDirectory[u.accId] || {}).arName || u.accId;
            if (!confirm('منح «' + nm + '» صلاحية كاملة بصفة مساعد المشرف العام للشؤون الإدارية والتشغيلية؟')) return;
            writeUserStatus(uid, { roleKey: '1010', jobTitle: 'مساعد المشرف العام للشؤون الإدارية والتشغيلية', dept: 'الشؤون الإدارية والتشغيلية', status: 'active', suspendedUntilMs: 0 }, 'منح صلاحية كاملة');
        }
        function revokeFullAccess(uid) {
            const u = findManaged(uid); if (!u || !isFounderSession() || String(u.roleKey) !== '1010') return; // للمؤسس وحده — ولا يُسحب منصب مدير الإدارة لأنه لا يُسترجع من المنصة
            const nm = cleanPersonName(u.name || (staffAccountsDirectory[u.accId] || {}).arName || u.accId);
            if (!confirm('سحب الصلاحية الكاملة من «' + nm + '»؟ يتحول حسابه إلى صلاحية «الإداري والإحصائيات».')) return;
            writeUserStatus(uid, { roleKey: '7080' }, 'سحب الصلاحية الكاملة');
        }
        function setUserBlocked(uid, block) {
            const u = findManaged(uid); if (!u) return;
            if (block && !confirm('حظر هذا المستخدم؟ سيُمنع من الدخول فوراً.')) return;
            writeUserStatus(uid, { status: block ? 'blocked' : 'active', suspendedUntilMs: 0 }, block ? 'حظر مستخدم' : 'رفع حظر مستخدم');
        }
        function askSuspendUser(uid) {
            const box = document.getElementById('ua_' + uid); if (!box) return;
            box.innerHTML = '<span class="text-[11px] font-black text-slate-700">مدة الإيقاف:</span>' +
                [['يوم', 1], ['3 أيام', 3], ['أسبوع', 7], ['شهر', 30]].map(x => `<button type="button" onclick="suspendUser('${uid}', ${x[1]})" class="px-2.5 py-1.5 rounded-lg bg-amber-500 text-white font-black cursor-pointer text-[11px]">${x[0]}</button>`).join('') +
                `<button type="button" onclick="renderManagedUsers()" class="px-2.5 py-1.5 rounded-lg bg-slate-300 text-slate-800 font-black cursor-pointer text-[11px]">إلغاء</button>`;
        }
        function suspendUser(uid, days) {
            const until = days ? Date.now() + days * 86400000 : 0;
            writeUserStatus(uid, { status: 'active', suspendedUntilMs: until }, days ? 'إيقاف حساب مؤقتاً (' + days + ' يوم)' : 'إلغاء إيقاف حساب');
        }
        async function deleteUserAccount(uid) {
            const u = findManaged(uid); if (!u || !canManageAcc(u)) return;
            const nm = u.name || (staffAccountsDirectory[u.accId] || {}).arName || u.accId;
            if (!confirm('حذف حساب «' + nm + '» نهائياً؟ لا يمكن التراجع.')) return;
            if (ELITE_TITLE_AR[String(u.roleKey)] && !confirm('تأكيد أخير: هذا حساب «' + (ELITE_TITLE_AR[String(u.roleKey)]) + '». حذفه يمنعه من دخول المنصة نهائياً، ولا يُعاد إلا بإنشاء حساب جديد له. متابعة الحذف؟')) return;
            try {
                await firestoreDb.collection('users').doc(uid).delete();
                managedUsers = managedUsers.filter(x => x.uid !== uid);
                logCyberEvent('حذف حساب مستخدم نهائياً: ' + nm);
                renderManagedUsers();
                showToast('تم حذف الحساب ✓', '', 'fa-check', 'teal');
            } catch (e) { showToast('تعذّر حذف الحساب', (e && e.code) || '', 'fa-triangle-exclamation', 'rose'); }
        }
        async function provisionAuthAccount(secAuth, pin) {
            let cred = null, code = '';
            for (let t = 0; t < 6 && !cred; t++) {
                const a = new Uint32Array(1); crypto.getRandomValues(a);
                code = String(20000 + (a[0] % 80000));
                try { cred = await secAuth.createUserWithEmailAndPassword(accountEmail('u' + code), accountPassword(pin)); }
                catch (e) { if (!(e && e.code === 'auth/email-already-in-use')) throw e; }
            }
            if (!cred) throw new Error('تعذّر توليد رقم مستخدم');
            return { cred, code };
        }
        let lastIssuedCards = [];
        async function issueNewCredentials(u, secAuth) {
            const dir = staffAccountsDirectory[u.accId] || {};
            const name = String(u.name || dir.arName || u.accId).slice(0, 60);
            const pin = randomPin4();
            const { cred, code } = await provisionAuthAccount(secAuth, pin);
            const perm = permissionMatrix[u.roleKey] || {};
            const doc = { accId: 'u' + code, roleKey: String(u.roleKey), driverId: u.driverId || dir.driverId || null, name: name,
                dept: String(u.dept || 'إدارة الحركة والمواصلات').slice(0, 60), jobTitle: String(u.jobTitle || (perm.arName || '').split(' (')[0] || '').slice(0, 60), status: 'active', suspendedUntilMs: 0 };
            await firestoreDb.collection('users').doc(cred.user.uid).set(doc);
            await secAuth.signOut();
            await firestoreDb.collection('users').doc(u.uid).delete();
            logCyberEvent('إصدار رقم ورمز جديدين للمستخدم: ' + name);
            return { name, code, pin, role: (perm.arName || '').split(' (')[0] };
        }
        function renderIssuedCards(list, failed) {
            const out = document.getElementById('usersResetResult'); out.classList.remove('hidden');
            lastIssuedCards = list;
            out.innerHTML = '<div class="font-black text-emerald-300 mb-1">✓ تم إصدار ' + list.length + ' بطاقة — سلّم كل موظف بطاقته بشكل خاص (لا تظهر مرة أخرى)</div>' +
                list.map(c => '<div class="border-t border-slate-700 pt-1 mt-1"><div class="text-white font-black">' + escHtml(c.name) + '</div><div>رقم المستخدم: <b class="text-amber-300 text-base">' + c.code + '</b> — الرمز: <b class="text-amber-300 text-base">' + c.pin + '</b></div></div>').join('') +
                (failed.length ? '<div class="text-rose-300 mt-2">تعذّر: ' + failed.map(escHtml).join('، ') + '</div>' : '') +
                '<div class="flex flex-wrap gap-2 mt-3"><button type="button" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-black text-[11px]" onclick="copyIssuedCards()">نسخ الكل</button><button type="button" class="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-black text-[11px]" onclick="downloadIssuedCards()">تنزيل البطاقات للطباعة</button></div>';
        }
        function copyIssuedCards() { copyTextSafe(lastIssuedCards.map(c => c.name + ' — رقم المستخدم: ' + c.code + ' — الرمز: ' + c.pin).join('\n')); }
        function downloadIssuedCards() {
            const cards = lastIssuedCards.map(c => '<div class="c"><div class="r">' + escHtml(c.role || '') + '</div><div class="n">' + escHtml(c.name) + '</div><div class="g"><div><small>رقم المستخدم</small><b>' + c.code + '</b></div><div><small>الرمز السري</small><b>' + c.pin + '</b></div></div></div>').join('');
            const html = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>بطاقات الدخول</title><style>body{font-family:-apple-system,Tahoma,sans-serif;background:#f6f4ee;margin:0;padding:14px}h1{font-size:18px}.w{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}.c{background:#fff;border-radius:14px;border-top:6px solid #b45309;padding:10px 12px;break-inside:avoid}.r{color:#b45309;font-size:11px;font-weight:800}.n{font-weight:900;margin:5px 0 8px}.g{display:flex;gap:8px}.g div{flex:1;background:#fef3c7;border-radius:9px;padding:6px 8px}small{display:block;font-size:10px;color:#78716c}b{font-family:monospace;font-size:21px;letter-spacing:3px}@media print{body{background:#fff}.w{grid-template-columns:repeat(3,1fr)}}</style></head><body><h1>بطاقات الدخول — ودّيها | منصة إدارة الحركة والمواصلات</h1><p>الرابط: waddiha.net — اكتب رقم المستخدم ثم الرمز.</p><div class="w">' + cards + '</div></body></html>';
            try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' })); a.download = 'بطاقات_الدخول.html'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) {}
        }
        async function resetUserPin(uid) {
            const u = findManaged(uid); if (!u || !canManageAcc(u)) return;
            const nm = u.name || (staffAccountsDirectory[u.accId] || {}).arName || u.accId;
            if (!confirm('إصدار رقم ورمز جديدين لـ «' + nm + '»؟ سيتوقف رقمه القديم فوراً.')) return;
            const out = document.getElementById('usersResetResult'); out.classList.remove('hidden'); out.textContent = 'جارٍ إصدار رمز جديد…';
            try { const c = await issueNewCredentials(u, getProvisionAuth()); renderIssuedCards([c], []); loadManagedUsers(); }
            catch (e) { out.textContent = '✗ ' + ((e && e.code) || (e && e.message) || 'error'); }
        }
        async function resetAllUserPins() {
            if (!isDirectorSession()) return;
            const targets = managedUsers.filter(u => MANAGED_ROLES.includes(String(u.roleKey)) && !ELITE_TITLE_AR[String(u.roleKey)] && canManageAcc(u));
            if (!targets.length) return;
            if (!confirm('إصدار أرقام ورموز جديدة لجميع الحسابات (' + targets.length + ') عدا المدير ومساعده؟ ستتوقف الأرقام القديمة فوراً.')) return;
            const out = document.getElementById('usersResetResult'); out.classList.remove('hidden');
            const btn = document.getElementById('resetAllBtn'); if (btn) btn.disabled = true;
            const secAuth = getProvisionAuth(); const done = [], failed = [];
            for (let i = 0; i < targets.length; i++) {
                const u = targets[i]; out.textContent = 'جارٍ الإصدار ' + (i + 1) + ' من ' + targets.length + '…';
                try { done.push(await issueNewCredentials(u, secAuth)); } catch (e) { failed.push((u.name || (staffAccountsDirectory[u.accId] || {}).arName || u.accId) + ' (' + ((e && e.code) || 'error') + ')'); }
            }
            renderIssuedCards(done, failed);
            if (btn) btn.disabled = false;
            loadManagedUsers();
        }
        function copyTextSafe(t) {
            try { navigator.clipboard.writeText(t).then(() => showToast('تم النسخ ✓', '', 'fa-copy', 'teal')); } catch (e) {}
        }
        function nuRoleChanged(v) {
            const d = v === '9010';
            const n = document.getElementById('nuName'), j = document.getElementById('nuJob'), dp = document.getElementById('nuDept');
            if (n) n.placeholder = d ? 'اسم القسم (مثال: قسم المختبر — الوردية الصباحية)' : 'الاسم الكامل';
            if (dp) dp.placeholder = d ? 'الإدارة التي يتبع لها القسم' : 'الإدارة التي يتبع لها';
            if (j) { j.placeholder = d ? 'حساب قسم (اختياري)' : 'المسمى الوظيفي'; }
        }
        async function createNewUser() {
            if (!isDirectorSession() || !firestoreDb) return;
            const g = id => ((document.getElementById(id) || {}).value || '').trim();
            const name = g('nuName'), dept = g('nuDept'), job = g('nuJob'), role = g('nuRole'), pin = g('nuPin');
            const out = document.getElementById('nuResult'); out.classList.remove('hidden');
            const isDeptAcc = role === '9010';
            if (isDeptAcc && !job) { document.getElementById('nuJob').value = 'حساب قسم'; }
            const job2 = isDeptAcc ? (job || 'حساب قسم') : job;
            if (name.length < 3 || !dept || !job2) { out.textContent = isDeptAcc ? '✗ اكتب اسم القسم والإدارة التي يتبع لها.' : '✗ أكمل الاسم والإدارة والمسمى الوظيفي.'; return; }
            if (!/^\d{4}$/.test(pin)) { out.textContent = '✗ الرمز السري يجب أن يكون 4 أرقام.'; return; }
            if (!MANAGED_ROLES.includes(role)) { out.textContent = '✗ صلاحية غير صالحة.'; return; }
            let driverMatch = role === '4050' ? driversRoster.find(d => normName(d.name) === normName(name) || normName(d.enName) === normName(name)) : null;
            let isNewDriver11 = false;
            if (role === '4050' && !driverMatch) {
                const d11AlreadyUsed = driversRoster.some(d => String(d.id) === 'd11') ||
                    (managedUsers || []).some(u => String(u.roleKey) === '4050' && String(u.driverId) === 'd11');
                if (d11AlreadyUsed) {
                    out.textContent = '✗ معرّف السائق 11 مستخدم بالفعل. حدّث سجل السائقين قبل إضافة حساب آخر.';
                    return;
                }
                driverMatch = { id: 'd11', name, enName: '', shift: 'غير محددة', available: true, vehicleLine: '', photo: '' };
                isNewDriver11 = true;
            }
            const btn = document.getElementById('nuCreateBtn'); btn.disabled = true; out.textContent = 'جارٍ الإنشاء…';
            try {
                const secAuth = getProvisionAuth();
                const { cred, code } = await provisionAuthAccount(secAuth, pin);
                const doc = { accId: 'u' + code, roleKey: role, driverId: driverMatch ? driverMatch.id : null, name: name, dept: dept, jobTitle: job2, status: 'active', suspendedUntilMs: 0 };
                await firestoreDb.collection('users').doc(cred.user.uid).set(doc);
                if (isNewDriver11) ensureDriverRosterRecord(driverMatch.id, name, '', 'غير محددة', '');
                await secAuth.signOut();
                logCyberEvent('إنشاء مستخدم جديد: ' + name + ' — ' + ((permissionMatrix[role] || {}).arName || role));
                out.textContent = '✓ تم إنشاء المستخدم\nالاسم: ' + name + '\nالإدارة: ' + dept + '\nالمسمى: ' + job2 + '\nرقم المستخدم: ' + code + '\nالرمز السري: ' + pin + '\n(سلّمهما له بشكل خاص — الرمز لا يظهر مرة أخرى)';
                ['nuName', 'nuDept', 'nuJob'].forEach(i => { document.getElementById(i).value = ''; });
                document.getElementById('nuPin').value = randomPin4();
                loadManagedUsers();
            } catch (e) {
                out.textContent = '✗ ' + ((e && e.code) || (e && e.message) || 'error');
            } finally { btn.disabled = false; }
        }

        // =================================================================
        // 8. STRICT USER PROFILE PHOTO MANAGEMENT
        // =================================================================
        function isVisitorReadOnly() {
            return activePermissionKey === '8090';
        }

        function showVisitorReadOnlyAlert() {
            showToast(
                currentLang === 'ar' ? 'صلاحية زائر (للاطلاع فقط) 👁️' : 'Visitor Mode (Read-Only) 👁️',
                currentLang === 'ar' ? 'حساب الزائر مخصص للاطلاع على عناصر البرنامج فقط دون تنفيذ أي طلب أو إجراء.' : 'Visitor account is for viewing system elements only without performing actions.',
                'fa-eye',
                'amber'
            );
        }

        function openRolePhotoPicker(roleKey) {
            if (isVisitorReadOnly()) {
                showVisitorReadOnlyAlert();
                return;
            }
            const isDirectorOrAssistant = (activePermissionKey === '1020' || activePermissionKey === '2030' || activePermissionKey === '1010' || activePermissionKey === '1010');
            if (!isDirectorOrAssistant && roleKey && roleKey !== activePermissionKey) {
                showToast(
                    currentLang === 'ar' ? 'صلاحية مقيدة 🔒' : 'Restricted Permission 🔒',
                    currentLang === 'ar' ? 'كل مستخدم يرفع صورته الشخصية بنفسه فقط (وللمدير ومساعده الصلاحية الكاملة).' : 'Each user can only upload their own photo (Director & Assistant have full access).',
                    'fa-lock',
                    'amber'
                );
                return;
            }
            targetPhotoUploadType = 'role';
            targetRoleKeyForPhoto = roleKey || activePermissionKey || '1020';
            const f = document.getElementById('userPhotoInputFile');
            if (f) { f.value = ''; f.click(); }
        }

        function openDriverPhotoPicker(driverId) {
            if (isVisitorReadOnly()) {
                showVisitorReadOnlyAlert();
                return;
            }
            const d = driversRoster.find(x => x.id === driverId);
            if (!d) return;
            const isDirectorOrAssistant = (activePermissionKey === '1020' || activePermissionKey === '2030' || activePermissionKey === '1010' || activePermissionKey === '1010');
            // Fix #5: Only the specific logged-in driver (or Director/Assistant) can upload that driver's photo
            const isExactDriverOwner = (activePermissionKey === '4050' && activeStaffMember && activeStaffMember.driverId === driverId);

            if (!isDirectorOrAssistant && !isExactDriverOwner) {
                showToast(
                    currentLang === 'ar' ? 'صلاحية شخصية لصاحب الحساب فقط 🔒' : 'Personal Account Owner Permission Only 🔒',
                    currentLang === 'ar' ? `المستخدم (${d.name}) فقط هو من يرفع صورته الشخصية من حسابه الفردي، أو عن طريق مدير الإدارة ومساعده.` : `Only ${d.enName} (logged into their own individual account) or the Director/Assistant can update this photo.`,
                    'fa-user-lock',
                    'amber'
                );
                return;
            }
            targetPhotoUploadType = 'driver';
            targetDriverIdForPhoto = driverId;
            const f = document.getElementById('userPhotoInputFile');
            if (f) { f.value = ''; f.click(); }
        }

        function onUserPhotoSelectedFromDevice(e) {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            // Fix #10: Automatically compress & resize photo to < 18KB so localStorage & Firestore never fail
            compressImageFileToDataUrl(file, 160, 0.78, function(res) {
                if (targetPhotoUploadType === 'driver') {
                    const d = driversRoster.find(x => x.id === targetDriverIdForPhoto);
                    if (d) {
                        d.photo = res;
                        try {
                            localStorage.setItem('kah_driver_photo_' + d.id, res);
                        } catch (err) {
                            showToast('تنبيه مساحة المتصفح', 'تم حفظ الصورة للجلسة الحالية.', 'fa-triangle-exclamation', 'amber');
                        }
                        logCyberEvent(`تحديث الصورة الشخصية للسائق (${d.name}) بواسطة (${activeStaffMember ? activeStaffMember.arName : 'المسؤول'}).`);
                        showToast(
                            currentLang === 'ar' ? `📷 تم ضغط وحفظ صورة (${d.name}) ✓` : `📷 Compressed & Saved Photo for ${d.enName} ✓`,
                            '',
                            'fa-camera',
                            'teal'
                        );
                    }
                } else {
                    roleProfilePhotos[targetRoleKeyForPhoto] = res;
                    try {
                        localStorage.setItem('kah_role_photo_' + targetRoleKeyForPhoto, res);
                    } catch (err) {
                        showToast('تنبيه مساحة المتصفح', 'تم حفظ الصورة للجلسة الحالية.', 'fa-triangle-exclamation', 'amber');
                    }
                    logCyberEvent(`تحديث صورة المستخدم بواسطة (${activeStaffMember ? activeStaffMember.arName : 'المسؤول'}).`);
                    showToast(
                        currentLang === 'ar' ? '📷 تم ضغط وتحديث صورة المستخدم بنجاح ✓' : '📷 User Profile Photo Compressed & Updated ✓',
                        '',
                        'fa-camera',
                        'teal'
                    );
                }
                renderAll();
            });
        }

        function triggerDeviceFileBox() {
            openRolePhotoPicker(activePermissionKey || '1020');
        }

        function onGeneralDeviceFileSelected(e) {
            onUserPhotoSelectedFromDevice(e);
        }

        function getUserProfileAvatarHtml(roleKey, sizeClass = 'w-9 h-9') {
            const photo = roleProfilePhotos[roleKey];
            if (photo) return `<img src="${photo}" class="${sizeClass} rounded-xl object-cover border-2 border-amber-400 shadow shrink-0">`;
            return `<div class="${sizeClass} rounded-xl bg-gradient-to-br from-cyan-500 to-teal-700 text-white flex items-center justify-center text-xs font-black shadow shrink-0"><i class="fa-solid fa-user-tie"></i></div>`;
        }

        function getDriverAvatarHtml(driverName, sizeClass = 'w-11 h-11') {
            const found = driversRoster.find(d => d.name === driverName || d.enName === driverName);
            if (found && found.photo) return `<img src="${found.photo}" class="${sizeClass} rounded-xl object-cover border-2 border-cyan-500 shadow shrink-0">`;
            return `<div class="${sizeClass} rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center font-black border border-cyan-200 shrink-0"><i class="fa-solid fa-car-side text-base"></i></div>`;
        }

        // =================================================================
        // 9. CYBERSECURITY GATE, PERSISTENT LOCKOUT & AUDIT LOG (FIXES #2, #3, #4, #7)
        // =================================================================
        let enteredPinBuffer = '';

        function logCyberEvent(msg) {
            const now = new Date();
            const stamp = `${now.getFullYear()}/${String(now.getMonth()+1).padStart(2,'0')}/${String(now.getDate()).padStart(2,'0')} ${now.toTimeString().split(' ')[0]}`;
            const actorLabel = activeStaffMember ? activeStaffMember.arName : 'بوابة الدخول';
            const entry = `[${stamp}] (${actorLabel}) ${msg}`;
            cyberAuditLog.unshift(entry);
            if (cyberAuditLog.length > 150) cyberAuditLog = cyberAuditLog.slice(0, 150);

            // Fix #7: Persist Audit Log in localStorage AND Firestore (never lost on page close)
            try {
                localStorage.setItem('kah_persistent_audit_log_v10', JSON.stringify(cyberAuditLog));
            } catch (e) {}
            if (isFirebaseCloudActive && firestoreDb && firebaseAuth && firebaseAuth.currentUser && activeStaffMember) {
                firestoreDb.collection('kah_audit_logs').add({
                    entry: String(entry).slice(0, 500),
                    actorId: String((kahMyProf && kahMyProf.accId) || activeStaffMember.id),
                    createdAtMs: Date.now()
                }).catch(() => {});
            }

            try { if (isAuthenticated && !/^تم تسجيل دخول ناجح/.test(String(msg))) secAct(/^تسجيل خروج/.test(String(msg)) ? 'logout' : 'audit', msg); } catch (e) {}
            const badge = document.getElementById('cyberFailedCountBadge');
            if (badge) badge.textContent = `محاولات خاطئة: ${failedPinAttempts}`;
            const list = document.getElementById('cyberAuditLogList');
            if (list) {
                list.innerHTML = cyberAuditLog.map(item => `<div class="py-1 border-b border-slate-800/80">${sanitizeHtmlInput(item)}</div>`).join('');
            }
        }

        // =================================================================
        // السجل الرقابي الصامت (Silent Audit & Visitor Tracker) — يطّلع عليه مؤسس النظام وحده
        // لا يظهر للمستخدم أي تنبيه، ولا يؤثر على سرعة الصفحة (يُرسل بعد التحميل وعلى دفعات)
        // =================================================================
        const SEC = { q: [], t: null, geoP: null, ua: null, dev: '', devFresh: false, lastKey: '', lastAt: 0, visitDone: false, vidMax: 0, vidDur: 0, vidPlayed: false };
        function secDay(ms) { return dayKeyOf(new Date(ms || Date.now())); }
        function secLS(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
        function secDb() { return (isFirebaseCloudActive && firestoreDb) ? firestoreDb : null; }
        function secIsPwa() { try { return !!((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true); } catch (e) { return false; } }
        function secInitDevice() {
            let id = secLS('wd_dv');
            if (!id || !/^[a-f0-9]{16,40}$/.test(id)) {
                try { const a = new Uint8Array(12); crypto.getRandomValues(a); id = Array.from(a, b => b.toString(16).padStart(2, '0')).join(''); }
                catch (e) { id = (Date.now().toString(16) + Math.random().toString(16).slice(2)).replace(/[^a-f0-9]/g, '').slice(0, 24); }
                secLS('wd_dv', id); secLS('wd_dv_first', String(Date.now())); SEC.devFresh = true;
            }
            SEC.dev = id;
        }
        function secUA() {
            if (SEC.ua) return SEC.ua;
            const ua = navigator.userAgent || '';
            const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
            let os = /iPhone/.test(ua) ? 'iPhone' : ipad ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'غير معروف';
            const v = ua.match(/OS (\d+)[_.](\d+)/) || ua.match(/Android (\d+(?:\.\d+)?)/) || ua.match(/Windows NT (\d+\.\d+)/);
            if (v) os += ' ' + (v[2] && /OS \d/.test(v[0]) ? v[1] + '.' + v[2] : v[1]);
            const br = /Snapchat/i.test(ua) ? 'Snapchat' : /Instagram/.test(ua) ? 'Instagram' : /FBAN|FBAV/.test(ua) ? 'Facebook' : /TikTok|musical_ly|Bytedance/i.test(ua) ? 'TikTok'
                : /WhatsApp/i.test(ua) ? 'WhatsApp' : /Line\//.test(ua) ? 'LINE' : /EdgA?\/|EdgiOS/.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /OPR\/|OPiOS/.test(ua) ? 'Opera'
                : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'متصفح آخر';
            const dv = /iPhone|Mobi|Android.*Mobile/.test(ua) ? 'جوال' : (ipad || /Tablet|Android/.test(ua)) ? 'جهاز لوحي' : 'كمبيوتر';
            SEC.ua = { ua: ua.slice(0, 300), os: os.slice(0, 30), br: br.slice(0, 30), dv };
            return SEC.ua;
        }
        function secRef() {
            let ref = ''; try { ref = document.referrer || ''; } catch (e) {}
            let host = ''; try { host = ref ? new URL(ref).hostname : ''; } catch (e) {}
            const ua = navigator.userAgent || ''; let p; try { p = new URLSearchParams(location.search); } catch (e) { p = new Map(); }
            let src = 'زيارة مباشرة';
            if (/whatsapp/i.test(host) || /WhatsApp/i.test(ua) || p.get('utm_source') === 'whatsapp') src = 'واتساب';
            else if (/google\.|bing\.|yahoo\.|duckduckgo|yandex|baidu/i.test(host)) src = 'محرك بحث';
            else if (/(^|\.)t\.co$|twitter|(^|\.)x\.com$/i.test(host)) src = 'X (تويتر)';
            else if (/snapchat/i.test(host) || /Snapchat/i.test(ua)) src = 'سناب شات';
            else if (/tiktok/i.test(host) || /TikTok|musical_ly|Bytedance/i.test(ua)) src = 'تيك توك';
            else if (/instagram/i.test(host) || /Instagram/.test(ua)) src = 'انستقرام';
            else if (/facebook|(^|\.)fb\./i.test(host) || /FBAN|FBAV/.test(ua)) src = 'فيسبوك';
            else if (/t\.me|telegram/i.test(host)) src = 'تيليجرام';
            else if (/linkedin/i.test(host)) src = 'لينكدإن';
            else if (host && host === location.hostname) src = 'من داخل المنصة';
            else if (host) src = 'موقع آخر';
            const shr = String((p.get && p.get('r')) || '').replace(/[^a-z0-9]/gi, '').slice(0, 16);
            return { ref: ref.slice(0, 200), src, shr };
        }
        // الموقع التقريبي وعنوان IP (خدمة خارجية مجانية — إن تعذّرت يُسجَّل الباقي بدونها)
        function secGeo() {
            if (SEC.geoP) return SEC.geoP;
            SEC.geoP = (async () => {
                try { const c = JSON.parse(sessionStorage.getItem('wd_geo') || 'null'); if (c && c.ip) return c; } catch (e) {}
                const tryF = async (url, map) => {
                    let ctl = null, tm = null;
                    try { ctl = new AbortController(); tm = setTimeout(() => ctl.abort(), 3500); const r = await fetch(url, { signal: ctl.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) return null; return map(await r.json()); }
                    catch (e) { return null; } finally { clearTimeout(tm); }
                };
                let g = await tryF('https://get.geojs.io/v1/ip/geo.json', j => (j && j.ip) ? { ip: j.ip, country: j.country, city: j.city || j.region, isp: j.organization_name || j.organization } : null);
                if (!g) g = await tryF('https://ipwho.is/', j => (j && j.ip && j.success !== false) ? { ip: j.ip, country: j.country, city: j.city, isp: (j.connection || {}).isp || (j.connection || {}).org } : null);
                g = g || {};
                const out = { ip: String(g.ip || '').slice(0, 60), country: String(g.country || '').slice(0, 60), city: String(g.city || '').slice(0, 60), isp: String(g.isp || '').slice(0, 100) };
                try { if (out.ip) sessionStorage.setItem('wd_geo', JSON.stringify(out)); } catch (e) {}
                return out;
            })();
            return SEC.geoP;
        }
        async function secBase() {
            const g = await secGeo(); const u = secUA(); const now = Date.now();
            return { atMs: now, day: secDay(now), ip: g.ip, country: g.country, city: g.city, isp: g.isp, ua: u.ua, os: u.os, br: u.br, dv: u.dv, dev: SEC.dev };
        }
        function secOwner() { try { return JSON.parse(secLS('wd_dv_owner') || 'null'); } catch (e) { return null; } }
        // زيارة أو نشاط قبل تسجيل الدخول
        async function secVisit(kind, extra) {
            const db = secDb(); if (!db) return;
            try { const b = await secBase(); db.collection('kah_visitor_logs').add(Object.assign(b, { kind: String(kind).slice(0, 20) }, extra || {})).catch(() => {}); } catch (e) {}
        }
        async function secTrackVisit() {
            if (SEC.visitDone) return; SEC.visitDone = true;
            const own = secOwner(); const r = secRef();
            const st = own ? 'known' : (SEC.devFresh ? 'new' : 'return');
            const known = own ? [own.code, own.title, own.name].filter(Boolean).join(' — ').slice(0, 120) : '';
            let scr = ''; try { scr = (screen.width + 'x' + screen.height).slice(0, 20); } catch (e) {}
            await secVisit('visit', { st, known, ref: r.ref, src: r.src, shr: r.shr, pwa: secIsPwa(), lang: String(navigator.language || '').slice(0, 10), scr });
            if (r.shr) { try { const u = new URL(location.href); u.searchParams.delete('r'); history.replaceState(history.state, '', u.pathname + (u.search || '') + u.hash); } catch (e) {} }
        }
        // محاولات الدخول الفاشلة (تُسجَّل حتى بدون تسجيل دخول)
        async function secFail(acc, why) {
            const db = secDb(); if (!db) return;
            try {
                const k = 'wd_fl_' + secDay(); let m = {}; try { m = JSON.parse(secLS(k) || '{}') || {}; } catch (e) { m = {}; }
                const a = String(acc || '').slice(0, 40); m[a] = (m[a] || 0) + 1; secLS(k, JSON.stringify(m));
                const b = await secBase();
                db.collection('kah_failed_logins').add(Object.assign(b, { acc: a, cnt: Math.min(10000, m[a]), why: String(why || '').slice(0, 40) })).catch(() => {});
            } catch (e) {}
        }
        // أي إجراء بعد الدخول — يُجمَّع ويُرسل على دفعات بصمت
        function secAct(act, txt) {
            try {
                const cu = firebaseAuth && firebaseAuth.currentUser;
                if (!isAuthenticated || !cu) { if (act !== 'audit' && act !== 'nav' && act !== 'open') secVisit(act, { note: String(txt || '').slice(0, 120) }); return; }
                const t = String(txt || '').slice(0, 400); const key = act + '|' + t; const now = Date.now();
                if (key === SEC.lastKey && now - SEC.lastAt < 3000) return;
                SEC.lastKey = key; SEC.lastAt = now;
                const me = activeStaffMember || {};
                SEC.q.push({ atMs: now, uid: cu.uid, acc: String(loginCodeOf(me.id || '') || '').slice(0, 40), name: cleanPersonName(me.arName || '').slice(0, 80), rk: String(activePermissionKey || '').slice(0, 6), act: String(act).slice(0, 30), txt: t });
                if (SEC.q.length >= 15) secFlush(); else if (!SEC.t) SEC.t = setTimeout(secFlush, 4000);
            } catch (e) {}
        }
        async function secFlush() {
            clearTimeout(SEC.t); SEC.t = null;
            const db = secDb(); const cu = firebaseAuth && firebaseAuth.currentUser;
            if (!SEC.q.length) return;
            if (!db || !cu) { SEC.q = []; return; }
            const items = SEC.q.splice(0, 20).filter(it => it.uid === cu.uid);
            if (!items.length) return;
            try {
                const g = await secGeo(); const u = secUA(); const pwa = secIsPwa(); const batch = db.batch();
                items.forEach(it => batch.set(db.collection('kah_action_logs').doc(), Object.assign({ day: secDay(it.atMs), ip: g.ip, os: u.os, br: u.br, dv: u.dv, dev: SEC.dev, pwa }, it)));
                await batch.commit();
            } catch (e) {}
            if (SEC.q.length && !SEC.t) SEC.t = setTimeout(secFlush, 1500);
        }
        // عند الدخول الناجح: يُسجَّل الجهاز باسم صاحبه ليُعرف في زياراته القادمة حتى قبل الدخول
        function secOnLogin(uid, prof) {
            try {
                const me = activeStaffMember || {}; const rk = String(activePermissionKey);
                const title = String(ELITE_TITLE_AR[rk] || (prof && prof.jobTitle) || roleShortLabel(rk) || '').slice(0, 60);
                const code = String(loginCodeOf(me.id || '') || '').slice(0, 40);
                const name = cleanPersonName(me.arName || '').slice(0, 50);
                secLS('wd_dv_owner', JSON.stringify({ code, title, name, at: Date.now() }));
                const db = secDb(); const u = secUA();
                if (db && SEC.dev) db.collection('kah_known_devices').doc(SEC.dev).set({ dev: SEC.dev, uid, acc: code, name, rk: rk.slice(0, 6), title, os: u.os, br: u.br, dv: u.dv, firstMs: Number(secLS('wd_dv_first')) || Date.now(), lastMs: Date.now() }).catch(() => {});
                secAct('login', 'تسجيل دخول ناجح' + (secIsPwa() ? ' — من التطبيق المثبّت' : ''));
                if (secIsPwa() && !secLS('wd_pwa_seen')) { secLS('wd_pwa_seen', '1'); secAct('install', 'أول استخدام للمنصة كتطبيق مثبّت على الجهاز'); }
            } catch (e) {}
        }
        function secShareToken() {
            let t = secLS('wd_shr');
            if (!t || !/^[a-z0-9]{6,12}$/.test(t)) { t = Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, 'x'); secLS('wd_shr', t); }
            return t;
        }
        function secShareUrl() {
            const t = secShareToken();
            secAct('share_link', 'مشاركة رابط المنصة — رمز التتبع: ' + t);
            try { const u = new URL(location.origin + location.pathname); u.searchParams.set('r', t); return u.href; } catch (e) { return location.href; }
        }
        const SEC_MODAL_NAMES = { usersModal: 'إدارة المستخدمين', presenceModal: 'المتصلون والإحصائيات', archiveModal: 'الأرشيف', mrModal: 'تقارير الأعمال', introVideoModal: 'الفيديو التعريفي', scheduleAdminModal: 'إدارة الجداول', policyModal: 'السياسات والهيكل', guideModal: 'دليل الاستخدام', foundingModal: 'تأسيس المنصة', platformGovernanceModal: 'السياسة العامة والهيكل التنظيمي لمنصة ودّيها', secDashModal: 'لوحة المؤسس الماسية', liveMapModal: 'الخريطة الحية', vehicleInfoModal: 'بيانات المركبة' };
        const SEC_TAB_NAMES = { driver: 'التحكم', requester: 'الطلبات', schedule: 'الجداول', fleet: 'الأسطول' };
        function secPatchRuntime() {
            try {
                const FS = firebase && firebase.firestore;
                const DR = FS && FS.DocumentReference && FS.DocumentReference.prototype;
                if (DR && DR.delete && !DR.__secP) { const od = DR.delete; DR.delete = function () { try { secAct('delete', 'حذف سجل: ' + this.path); } catch (e) {} return od.apply(this, arguments); }; DR.__secP = 1; }
                const WB = FS && FS.WriteBatch && FS.WriteBatch.prototype;
                if (WB && WB.delete && !WB.__secP) { const ob = WB.delete; WB.delete = function (ref) { try { secAct('delete', 'حذف سجلات من: ' + ((ref && ref.parent && ref.parent.id) || (ref && ref.path) || '')); } catch (e) {} return ob.apply(this, arguments); }; WB.__secP = 1; }
                const TX = FS && FS.Transaction && FS.Transaction.prototype;
                if (TX && TX.delete && !TX.__secP) { const ot = TX.delete; TX.delete = function (ref) { try { secAct('delete', 'حذف سجل: ' + (ref && ref.path)); } catch (e) {} return ot.apply(this, arguments); }; TX.__secP = 1; }
            } catch (e) {}
            try {
                const NP = window.Navigator && Navigator.prototype;
                if (NP && NP.share && !NP.share.__sec) { const os = NP.share; NP.share = function (d) { try { secAct('share', 'مشاركة: ' + [d && d.title, d && d.url, (d && d.files && d.files.length) ? '[' + d.files.length + ' ملف]' : ''].filter(Boolean).join(' — ')); } catch (e) {} return os.apply(this, arguments); }; NP.share.__sec = 1; }
            } catch (e) {}
            try {
                const CP = window.Clipboard && Clipboard.prototype;
                if (CP && CP.writeText && !CP.writeText.__sec) { const ow = CP.writeText; CP.writeText = function (t) { try { const x = String(t || ''); secAct(/^https?:\/\//.test(x.trim()) ? 'share' : 'copy', (/^https?:\/\//.test(x.trim()) ? 'نسخ رابط: ' : 'نسخ نص: ') + x.slice(0, 160)); } catch (e) {} return ow.apply(this, arguments); }; CP.writeText.__sec = 1; }
            } catch (e) {}
            try {
                const AP = HTMLAnchorElement.prototype;
                if (!AP.click.__sec) { const oc = AP.click; AP.click = function () { try { if (this.download) secAct('download', 'تحميل ملف: ' + this.download); } catch (e) {} return oc.apply(this, arguments); }; AP.click.__sec = 1; }
            } catch (e) {}
            try {
                if (typeof window.switchRole === 'function' && !window.switchRole.__sec) { const o = window.switchRole; window.switchRole = function (r) { try { if (isAuthenticated && r !== currentRole) secAct('nav', 'فتح شاشة: ' + (SEC_TAB_NAMES[r] || r)); } catch (e) {} return o.apply(this, arguments); }; window.switchRole.__sec = 1; }
                if (typeof window.setDisplay === 'function' && !window.setDisplay.__sec) { const o = window.setDisplay; window.setDisplay = function (id, show) { try { if (show && /Modal$/.test(String(id)) && isAuthenticated) secAct('open', 'فتح: ' + (SEC_MODAL_NAMES[id] || id)); } catch (e) {} return o.apply(this, arguments); }; window.setDisplay.__sec = 1; }
            } catch (e) {}
        }
        function secScreenName() { try { const m = Array.from(document.querySelectorAll('[id$="Modal"]')).find(x => x.style.display && x.style.display !== 'none'); return m ? (SEC_MODAL_NAMES[m.id] || m.id) : (SEC_TAB_NAMES[currentRole] || currentRole || ''); } catch (e) { return ''; } }
        function secInit() {
            try { secInitDevice(); } catch (e) {}
            secPatchRuntime();
            const later = (fn, ms) => { try { if (window.requestIdleCallback) requestIdleCallback(() => setTimeout(fn, ms), { timeout: ms + 2000 }); else setTimeout(fn, ms); } catch (e) { setTimeout(fn, ms); } };
            later(() => { secTrackVisit(); }, 900);
            document.addEventListener('click', e => { try { const a = e.target && e.target.closest && e.target.closest('a[download]'); if (a) secAct('download', 'تحميل ملف: ' + (a.getAttribute('download') || 'ملف')); const tl = e.target && e.target.closest && e.target.closest('a[href^="tel:"],a[href^="mailto:"],a[href*="wa.me/"]'); if (tl) secAct('contact', 'تواصل عبر: ' + tl.getAttribute('href').slice(0, 80)); } catch (x) {} }, true);
            document.addEventListener('change', e => { try { const t = e.target; if (t && t.type === 'file' && t.files && t.files.length) secAct('upload', 'رفع ملف: ' + Array.from(t.files).map(f => f.name).join('، ').slice(0, 200)); } catch (x) {} }, true);
            document.addEventListener('copy', () => { try { const sel = String(window.getSelection ? window.getSelection() : '').trim(); if (sel) secAct('copy', 'نسخ نص من الشاشة: ' + sel.slice(0, 120)); } catch (x) {} }, true);
            window.addEventListener('beforeprint', () => secAct('print', 'طباعة / حفظ PDF — ' + secScreenName()));
            window.addEventListener('appinstalled', () => { secLS('wd_pwa_seen', '1'); secAct('install', 'تثبيت المنصة كتطبيق على الجهاز'); });
            if (secIsPwa() && !secLS('wd_pwa_seen') && !isAuthenticated) later(() => secVisit('install', { note: 'فتح المنصة من تطبيق مثبّت على الشاشة الرئيسية', pwa: true }), 1500);
            document.addEventListener('keyup', e => { if (e.key === 'PrintScreen') secAct('screenshot', 'محاولة تصوير الشاشة (زر Print Screen) — ' + secScreenName()); }, true);
            document.addEventListener('keydown', e => { try { const k = String(e.key || '').toLowerCase(); if ((e.metaKey && e.shiftKey && ['3', '4', '5', 's'].includes(k)) || (e.ctrlKey && e.shiftKey && k === 's')) secAct('screenshot', 'اختصار تصوير الشاشة — ' + secScreenName()); if ((e.ctrlKey || e.metaKey) && k === 'p') secAct('print', 'اختصار الطباعة — ' + secScreenName()); } catch (x) {} }, true);
            const flushNow = () => { try { if (document.visibilityState === 'hidden') secFlush(); } catch (x) {} };
            document.addEventListener('visibilitychange', flushNow); window.addEventListener('pagehide', () => { try { secFlush(); } catch (x) {} });
            try {
                const v = document.getElementById('introVideoPlayer');
                if (v && !v.__sec) {
                    v.__sec = 1;
                    v.addEventListener('play', () => { if (!SEC.vidPlayed) { SEC.vidPlayed = true; SEC.vidMax = 0; secAct('video', 'تشغيل الفيديو التعريفي'); } });
                    v.addEventListener('timeupdate', () => { SEC.vidMax = Math.max(SEC.vidMax, v.currentTime || 0); SEC.vidDur = v.duration || SEC.vidDur; });
                    v.addEventListener('ended', () => { secAct('video', 'إكمال مشاهدة الفيديو التعريفي (100%)'); SEC.vidPlayed = false; });
                }
                if (typeof window.closeIntroVideo === 'function' && !window.closeIntroVideo.__sec) {
                    const oc = window.closeIntroVideo;
                    window.closeIntroVideo = function () { try { if (SEC.vidPlayed && SEC.vidDur) secAct('video', 'مشاهدة الفيديو التعريفي حتى ' + Math.min(100, Math.round(SEC.vidMax / SEC.vidDur * 100)) + '%'); SEC.vidPlayed = false; } catch (e) {} return oc.apply(this, arguments); };
                    window.closeIntroVideo.__sec = 1;
                }
            } catch (e) {}
        }

        // ===== العلامة المائية الشفافة: رقم المستخدم + تاريخ اللحظة على كل صفحات البيانات =====
        let wmTimer = null;
        function wmUpdate() {
            const el = document.getElementById('kahWatermark'); if (!el) return;
            if (!isAuthenticated || !activeStaffMember) { el.style.display = 'none'; return; }
            if (document.visibilityState === 'hidden') return;
            const d = new Date(); const txt = String(loginCodeOf(activeStaffMember.id || '')) + '  •  ' + dayKeyOf(d) + '  ' + d.toTimeString().slice(0, 8);
            const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='300' height='190'><text x='150' y='100' text-anchor='middle' transform='rotate(-24 150 95)' font-family='Menlo,Consolas,monospace' font-size='15' font-weight='700' fill='#64748b' fill-opacity='0.17'>" + txt + "</text></svg>";
            el.style.backgroundImage = 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")';
            el.style.display = 'block';
        }
        function wmStart() { if (wmTimer) return; wmUpdate(); wmTimer = setInterval(wmUpdate, 1000); }
        function wmStop() { clearInterval(wmTimer); wmTimer = null; const el = document.getElementById('kahWatermark'); if (el) { el.style.display = 'none'; el.style.backgroundImage = ''; } }

        // ===== أرقام التواصل والبريد الرسمي (محفوظة في قاعدة البيانات لا في الكود المنشور) =====
        let contactsDoc = null, contactsSig = '';
        async function loadContacts(force) {
            if (!isAuthenticated || !firestoreDb) { contactsDoc = null; contactsSig = ''; renderContacts(); return; } // متاحة لجميع المستخدمين
            const sig = String(activePermissionKey) + '_' + ((firebaseAuth && firebaseAuth.currentUser) || {}).uid;
            if (!force && contactsSig === sig) return; contactsSig = sig;
            try { const s = await firestoreDb.collection('kah_schedule').doc('contacts').get(); contactsDoc = s.exists ? (s.data() || null) : null; } catch (e) { contactsDoc = null; }
            renderContacts();
        }
        const DEPT_MAIL_DEFAULT = 'JED-KAH-Tr@moh.gov.sa';
        function dirPhoneDigits() { return String((contactsDoc || {}).dirPhone || '').replace(/[^\d]/g, ''); }
        const PLATFORM_MAIL_DEFAULT = 'info@waddiha.net';
        function platformMail() { const m = String((contactsDoc || {}).mail || '').trim(); return m || PLATFORM_MAIL_DEFAULT; }
        function deptMail() { const m = String((contactsDoc || {}).deptMail || '').trim(); return (contactsDoc && 'deptMail' in contactsDoc) ? m : DEPT_MAIL_DEFAULT; }
        function renderContacts() {
            const c = contactsDoc || {}; const ph = dirPhoneDigits(); const dm = deptMail();
            setDisplay('menuDirContactBtn', !!(ph || dm), 'flex');
            setDisplay('menuMailBtn', !!platformMail(), 'flex');
            const t = document.getElementById('menuDirContactSub'); if (t) t.textContent = [ph, dm].filter(Boolean).join(' • ');
            const m = document.getElementById('menuMailSub'); if (m) m.textContent = platformMail();
        }
        function openDirContact() {
            const c = contactsDoc || {}; const ph = dirPhoneDigits(); const dm = deptMail(); if (!ph && !dm) return;
            const intl = ph.startsWith('0') ? '966' + ph.slice(1) : ph;
            const nm = cleanPersonName(c.dirName || '');
            const btns = (ph ? `<a href="tel:${ph}" class="bg-emerald-600 text-white font-black text-sm py-2.5 rounded-xl text-center no-underline"><i class="fa-solid fa-phone"></i> اتصال</a><a href="https://wa.me/${intl}" target="_blank" rel="noopener" class="bg-green-600 text-white font-black text-sm py-2.5 rounded-xl text-center no-underline"><i class="fa-brands fa-whatsapp"></i> واتساب</a>` : '')
                + (dm ? `<a href="mailto:${escHtml(dm)}" class="${ph ? 'col-span-2 ' : 'col-span-2 '}bg-sky-700 text-white font-black text-sm py-2.5 rounded-xl text-center no-underline" dir="ltr"><i class="fa-solid fa-envelope"></i> ${escHtml(dm)}</a>` : '');
            try { secAct('contact', 'فتح التواصل الرسمي مع الإدارة'); } catch (e) {}
            openOpsModal('fa-building-circle-check', 'التواصل الرسمي مع إدارة الحركة والمواصلات', [nm, ph].filter(Boolean).join(' — ') || 'البريد الرسمي للإدارة',
                `<div class="grid grid-cols-2 gap-2 mt-1">${btns}</div>`);
        }
        function openOfficialMail() { const pm = platformMail(); if (!pm) return; try { secAct('contact', 'مراسلة البريد الرسمي للمنصة'); } catch (e) {} location.href = 'mailto:' + pm; }

        // ===== تأسيس المنصة =====
        function openFoundingModal() {
            try { const src = (document.querySelector('#menuSec-about .kt-photo') || {}).src; const im = document.getElementById('fdPhoto'); if (im && src) { im.src = src; im.style.display = 'block'; } } catch (e) {}
            try { toggleMoreMenu(false); } catch (e) {}
            setDisplay('foundingModal', true, 'flex');
        }
        function closeFoundingModal() { setDisplay('foundingModal', false); }

        // =================================================================
        // لوحة المؤسس الماسية — السجل الرقابي الصامت (للمؤسس وحده)
        // =================================================================
        const SEC_ACT_LABELS = { login: 'دخول', logout: 'خروج', audit: 'إجراء إداري', delete: 'حذف', download: 'تحميل ملف', upload: 'رفع ملف', print: 'طباعة', share: 'مشاركة', share_link: 'مشاركة رابط المنصة', copy: 'نسخ', video: 'الفيديو التعريفي', install: 'تثبيت كتطبيق', screenshot: 'تصوير الشاشة', nav: 'تنقل', open: 'فتح نافذة', contact: 'تواصل', visit: 'زيارة' };
        const SEC_ST = { new: ['زائر جديد', 'sd-c-new'], known: ['جهاز معروف', 'sd-c-known'], return: ['زائر عائد', 'sd-c-ret'], fail: ['محاولة فاشلة', 'sd-c-fail'], pre: ['نشاط قبل الدخول', 'sd-c-pre'] };
        let secDash = { tab: 'vis', vis: [], fail: [], act: [], devs: [], loaded: false, lim: 300 };
        function openSecDash() {
            if (!isFounderSession()) return;
            setDisplay('secDashModal', true, 'flex');
            const f = document.getElementById('sdFrom'), t = document.getElementById('sdTo');
            if (f && !f.value) { f.value = secDay(Date.now() - 6 * 86400000); t.value = secDay(); }
            secDashTab(secDash.tab); secDashLoad();
        }
        function closeSecDash() { setDisplay('secDashModal', false); }
        function secDashTab(t) {
            secDash.tab = t; secDash.lim = 300;
            ['vis', 'act', 'dev', 'contracts'].forEach(k => { const p = document.getElementById('sdPane-' + k); if (p) p.style.display = k === t ? 'block' : 'none'; const b = document.getElementById('sdTab-' + k); if (b) b.classList.toggle('sd-on', k === t); });
            const top = document.getElementById('sdTop'); if (top) top.style.display = (t === 'contracts') ? 'none' : 'block';
            if (t === 'contracts') secContractsLoad();
            secDashRender();
        }
        function sdRange() {
            const f = (document.getElementById('sdFrom') || {}).value, t = (document.getElementById('sdTo') || {}).value;
            return { from: f ? new Date(f + 'T00:00:00').getTime() : Date.now() - 7 * 86400000, to: t ? new Date(t + 'T23:59:59.999').getTime() : Date.now() };
        }
        async function secDashLoad() {
            if (!isFounderSession() || !firestoreDb) return;
            const st = document.getElementById('sdStatus'); if (st) st.textContent = 'جارٍ التحميل…';
            const { from, to } = sdRange();
            const q = n => firestoreDb.collection(n).where('atMs', '>=', from).orderBy('atMs', 'desc').limit(2000).get();
            const arr = s => { const o = []; s.forEach(x => o.push(Object.assign({ _id: x.id }, x.data()))); return o.filter(r => (Number(r.atMs) || 0) <= to); };
            try {
                const [v, f, a, d] = await Promise.all([q('kah_visitor_logs'), q('kah_failed_logins'), q('kah_action_logs'), firestoreDb.collection('kah_known_devices').limit(500).get()]);
                secDash.vis = arr(v); secDash.fail = arr(f); secDash.act = arr(a);
                secDash.devs = []; d.forEach(x => secDash.devs.push(Object.assign({ _id: x.id }, x.data())));
                secDash.devs.sort((x, y) => (y.lastMs || 0) - (x.lastMs || 0));
                secDash.loaded = true;
                if (st) st.textContent = 'آخر تحديث: ' + new Date().toTimeString().slice(0, 8);
            } catch (e) { if (st) st.textContent = 'تعذّر التحميل — تأكد من نشر قواعد Firestore الجديدة (' + ((e && e.code) || 'error') + ')'; }
            secDashFillFilters(); secDashRender();
        }
        function sdMine() { const cu = firebaseAuth && firebaseAuth.currentUser; return { uid: cu ? cu.uid : '', code: String(loginCodeOf((activeStaffMember || {}).id || '') || ''), dev: SEC.dev }; }
        function sdHideMine() { const c = document.getElementById('sdHideMine'); return !c || c.checked; }
        function sdVisRows() {
            const me = sdMine(); const hide = sdHideMine();
            const shareBy = {}; secDash.act.forEach(a => { const m = /رمز التتبع: ([a-z0-9]+)/i.exec(a.txt || ''); if (m) shareBy[m[1]] = (a.name || '') + (a.acc ? ' (' + a.acc + ')' : ''); });
            const rows = [];
            secDash.vis.forEach(v => { if (hide && (v.dev === me.dev || (me.code && String(v.known || '').startsWith(me.code + ' —')))) return; const pre = v.kind && v.kind !== 'visit'; rows.push({ t: v.atMs, st: pre ? 'pre' : (SEC_ST[v.st] ? v.st : 'new'), who: v.known || '', what: pre ? ((SEC_ACT_LABELS[v.kind] || v.kind) + (v.note ? ': ' + v.note : '')) : '', src: (v.src || '') + (v.shr ? (' — عبر رابط شاركه: ' + (shareBy[v.shr] || 'رمز ' + v.shr)) : '') + (v.pwa ? ' — تطبيق مثبّت' : ''), ip: v.ip, city: v.city, country: v.country, isp: v.isp, os: v.os, br: v.br, dv: v.dv, ref: v.ref, dev: v.dev }); });
            secDash.fail.forEach(f => { if (hide && f.dev === me.dev) return; rows.push({ t: f.atMs, st: 'fail', who: 'رقم المستخدم: ' + (f.acc || '—'), what: (f.why || 'رمز خاطئ') + ' — المحاولة رقم ' + (f.cnt || 1) + ' من هذا الجهاز اليوم', src: '', ip: f.ip, city: f.city, country: f.country, isp: f.isp, os: f.os, br: f.br, dv: f.dv, dev: f.dev }); });
            const city = (document.getElementById('sdCity') || {}).value || '', stf = (document.getElementById('sdState') || {}).value || '', q = String((document.getElementById('sdQ') || {}).value || '').trim().toLowerCase();
            return rows.filter(r => (!city || r.city === city) && (!stf || r.st === stf) && (!q || [r.who, r.what, r.src, r.ip, r.city, r.country, r.isp, r.os, r.br, r.dev].join(' ').toLowerCase().includes(q))).sort((a, b) => (b.t || 0) - (a.t || 0));
        }
        function sdActRows() {
            const me = sdMine(); const hide = sdHideMine();
            const u = (document.getElementById('sdUser') || {}).value || '', ty = (document.getElementById('sdType') || {}).value || '', q = String((document.getElementById('sdQ2') || {}).value || '').trim().toLowerCase();
            return secDash.act.filter(a => !(hide && a.uid === me.uid) && (!u || a.acc === u) && (!ty || a.act === ty) && (!q || [a.name, a.acc, a.txt, a.ip, a.os, a.br].join(' ').toLowerCase().includes(q))).sort((a, b) => (b.atMs || 0) - (a.atMs || 0));
        }
        function secDashFillFilters() {
            const cities = Array.from(new Set(secDash.vis.concat(secDash.fail).map(r => r.city).filter(Boolean))).sort();
            const cs = document.getElementById('sdCity'); if (cs) { const cur = cs.value; cs.innerHTML = '<option value="">كل المدن</option>' + cities.map(c => `<option value="${escHtml(c)}">${escHtml(c)}</option>`).join(''); cs.value = cities.includes(cur) ? cur : ''; }
            const users = {}; secDash.act.forEach(a => { if (a.acc) users[a.acc] = a.name || a.acc; });
            const us = document.getElementById('sdUser'); if (us) { const cur = us.value; us.innerHTML = '<option value="">كل المستخدمين</option>' + Object.keys(users).sort().map(k => `<option value="${escHtml(k)}">${escHtml(users[k])} (${escHtml(k)})</option>`).join(''); us.value = users[cur] ? cur : ''; }
            const types = Array.from(new Set(secDash.act.map(a => a.act).filter(Boolean)));
            const ts = document.getElementById('sdType'); if (ts) { const cur = ts.value; ts.innerHTML = '<option value="">كل الإجراءات</option>' + types.map(t => `<option value="${escHtml(t)}">${escHtml(SEC_ACT_LABELS[t] || t)}</option>`).join(''); ts.value = types.includes(cur) ? cur : ''; }
        }
        function sdTime(ms) { return ms ? fmtDateTime(ms) : '--'; }
        function sdDev(r) { return [r.dv, r.os, r.br].filter(Boolean).join(' · '); }
        function sdPlace(r) { return [r.city, r.country].filter(Boolean).join('، ') || '—'; }
        function secDashRender() {
            const today = secDay(); const me = sdMine(); const hide = sdHideMine();
            const visToday = secDash.vis.filter(v => v.day === today && (!v.kind || v.kind === 'visit') && !(hide && v.dev === me.dev));
            const failToday = secDash.fail.filter(f => f.day === today);
            const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
            set('sdStVis', visToday.length); set('sdStNew', visToday.filter(v => v.st === 'new').length);
            set('sdStKnown', secDash.devs.length); set('sdStFail', failToday.length);
            const grp = {}; failToday.forEach(f => { const k = (f.acc || '—') + '|' + (f.ip || f.dev || ''); grp[k] = (grp[k] || 0) + 1; });
            const alerts = Object.keys(grp).filter(k => grp[k] >= 3).map(k => { const [a, ip] = k.split('|'); return `<div class="sd-alert"><i class="fa-solid fa-triangle-exclamation"></i> تخمين محتمل: ${grp[k]} محاولات فاشلة اليوم على رقم المستخدم <b>${escHtml(a)}</b>${ip ? ' من ' + escHtml(ip) : ''}</div>`; }).join('');
            const al = document.getElementById('sdAlerts'); if (al) al.innerHTML = alerts;
            const lim = secDash.lim; const more = n => n > lim ? `<button type="button" class="sd-more" onclick="secDash.lim+=300;secDashRender()">عرض المزيد (${n - lim})</button>` : '';
            if (secDash.tab === 'vis') {
                const rows = sdVisRows(); const b = document.getElementById('sdVisBody');
                if (b) b.innerHTML = rows.slice(0, lim).map(r => `<tr><td class="sd-nw">${escHtml(sdTime(r.t))}</td><td><span class="sd-chip ${SEC_ST[r.st][1]}">${SEC_ST[r.st][0]}</span></td><td>${r.who ? (r.st === 'known' ? 'جهاز مسجل مسبقاً باسم: ' : '') + '<b>' + escHtml(r.who) + '</b>' : '<span class="sd-mut">غير معروف</span>'}${r.what ? '<div class="sd-mut">' + escHtml(r.what) + '</div>' : ''}</td><td>${escHtml(sdPlace(r))}</td><td dir="ltr" class="sd-mono">${escHtml(r.ip || '—')}</td><td>${escHtml(r.isp || '—')}</td><td>${escHtml(sdDev(r) || '—')}</td><td>${escHtml(r.src || '—')}</td></tr>`).join('') || '<tr><td colspan="8" class="sd-empty">لا توجد زيارات في الفترة المحددة.</td></tr>';
                const m = document.getElementById('sdVisMore'); if (m) m.innerHTML = more(rows.length);
                set('sdVisCount', rows.length + ' سجل');
            } else if (secDash.tab === 'act') {
                const rows = sdActRows(); const b = document.getElementById('sdActBody');
                if (b) b.innerHTML = rows.slice(0, lim).map(a => `<tr><td class="sd-nw">${escHtml(sdTime(a.atMs))}</td><td><b>${escHtml(a.name || '—')}</b><div class="sd-mut sd-mono" dir="ltr">${escHtml(a.acc || '')}</div></td><td><span class="sd-chip sd-a-${escHtml(a.act || '')}">${escHtml(SEC_ACT_LABELS[a.act] || a.act || '')}</span></td><td>${escHtml(a.txt || '')}</td><td>${escHtml(sdDev(a) || '—')}${a.pwa ? '<div class="sd-mut">تطبيق مثبّت</div>' : ''}</td><td dir="ltr" class="sd-mono">${escHtml(a.ip || '—')}</td></tr>`).join('') || '<tr><td colspan="6" class="sd-empty">لا توجد إجراءات في الفترة المحددة.</td></tr>';
                const m = document.getElementById('sdActMore'); if (m) m.innerHTML = more(rows.length);
                set('sdActCount', rows.length + ' إجراء');
            } else if (secDash.tab === 'dev') {
                const b = document.getElementById('sdDevBody');
                const rows = secDash.devs.filter(d => !(hide && d.uid === me.uid));
                if (b) b.innerHTML = rows.map(d => `<tr><td><b>${escHtml(d.name || '—')}</b><div class="sd-mut">${escHtml(d.title || '')}</div></td><td dir="ltr" class="sd-mono">${escHtml(d.acc || '')}</td><td>${escHtml(sdDev(d) || '—')}</td><td class="sd-nw">${escHtml(sdTime(d.firstMs))}</td><td class="sd-nw">${escHtml(sdTime(d.lastMs))}</td><td dir="ltr" class="sd-mono sd-mut">${escHtml(String(d.dev || d._id || '').slice(0, 10))}…</td></tr>`).join('') || '<tr><td colspan="6" class="sd-empty">لا توجد أجهزة مسجلة بعد.</td></tr>';
            }
        }
        function secDashExport() {
            let rows = [], head = [];
            if (secDash.tab === 'act') { head = ['الوقت', 'المستخدم', 'رقم المستخدم', 'الإجراء', 'التفاصيل', 'الجهاز', 'IP']; rows = sdActRows().map(a => [sdTime(a.atMs), a.name, a.acc, SEC_ACT_LABELS[a.act] || a.act, a.txt, sdDev(a), a.ip]); }
            else { head = ['الوقت', 'الحالة', 'الجهاز المعروف / الحساب', 'التفاصيل', 'المدينة', 'الدولة', 'IP', 'مزود الخدمة', 'الجهاز', 'المصدر']; rows = sdVisRows().map(r => [sdTime(r.t), SEC_ST[r.st][0], r.who, r.what, r.city, r.country, r.ip, r.isp, sdDev(r), r.src]); }
            const csv = '﻿' + [head].concat(rows).map(r => r.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
            try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'سجل_ودّيها_الرقابي_' + secDay() + '.csv'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) {}
        }
        // =================================================================
        // عقودي التشغيلية — سجلات خاصة بحساب المؤسس فقط
        // =================================================================
        let secContracts = { items: [], loaded: false, loading: false, template: 'kah_free' };
        const SEC_CONTRACT_TEMPLATES = {
            kah_free: 'ترخيص مجاني محدود لمستشفى الملك عبدالعزيز بجدة',
            entity_license: 'ترخيص استخدام لجهة أخرى',
            service_agreement: 'اتفاق تعاون / خدمات تشغيلية'
        };
        function secContractEl(id) { return document.getElementById(id); }
        function secContractVal(id) { return String((secContractEl(id) || {}).value || '').trim(); }
        function secContractSet(id, value) { const e = secContractEl(id); if (e) e.value = value == null ? '' : String(value); }
        function secContractPartyTypeLabel(v) { return ({hospital:'مستشفى / منشأة صحية',lab:'مختبر',company:'شركة',government:'جهة حكومية',other:'جهة أخرى'})[v] || 'جهة أخرى'; }
        function secContractStatusLabel(v) { return ({draft:'مسودة',active:'ساري',paused:'معلق',ended:'منتهٍ'})[v] || 'مسودة'; }
        function secContractDefaultParty(key) { return key === 'kah_free' ? 'مستشفى الملك عبدالعزيز بجدة' : ''; }
        function secContractChooseTemplate(key) {
            if (!isFounderSession()) return;
            if (!SEC_CONTRACT_TEMPLATES[key]) key = 'kah_free';
            secContractResetForm(); secContractSet('sdContractTemplate', key);
            secContractSet('sdContractParty', secContractDefaultParty(key));
            secContractSet('sdContractPartyType', key === 'kah_free' ? 'hospital' : 'other');
            secContractSet('sdContractFee', key === 'kah_free' ? 'مجاني — 0 ريال' : 'يحدد في الاتفاق');
            secContracts.template = key;
            secContractGenerateText();
            try { secContractEl('sdContractFormCard').scrollIntoView({behavior:'smooth',block:'start'}); } catch (e) {}
        }
        const SEC_PRICING_PACKAGES = {
            essential: { name: 'الأساسية', monthly: 590, target: 520, floor: 450, setup: 1500, annual: 5900, scope: 'حزمة الأساسية: منشأة واحدة، حتى 15 مركبة، حتى 50 مستخدمًا، استقبال الطلبات والإسناد وواجهة السائق وإثبات التسليم والتقارير الأساسية. رسوم التهيئة الأولية مستقلة عن الاشتراك.' },
            professional: { name: 'الاحترافية', monthly: 1190, target: 990, floor: 850, setup: 4500, annual: 11900, scope: 'حزمة الاحترافية: حتى موقعين، حتى 50 مركبة، حتى 150 مستخدم، إدارة الأسطول والمناوبات والوثائق والتقارير المتقدمة وسجل التدقيق. رسوم التهيئة الأولية مستقلة عن الاشتراك.' },
            enterprise: { name: 'المؤسسية', monthly: 2490, target: 2190, floor: 1790, setup: 9500, annual: 24900, scope: 'حزمة المؤسسية: حتى 3 مواقع، حتى 150 مركبة، حتى 500 مستخدم، متابعة مركزية ولوحات موسعة وتدريب ودعم أولوية. رسوم التهيئة الأولية مستقلة عن الاشتراك.' },
            network: { name: 'شبكة مستشفيات', monthly: 4000, target: null, floor: null, setup: 12000, annual: 48000, scope: 'عرض شبكة مستشفيات استرشادي يبدأ من 48,000 ريال سنويًا، وتحدد السعة وعدد المنشآت والمستخدمين والتكاملات والاستضافة والدعم في عرض فني ومالي مستقل بعد تحليل النطاق.' }
        };
        function secContractApplyPackage(key) {
            if (!isFounderSession()) return;
            const p = SEC_PRICING_PACKAGES[key]; if (!p) return;
            if (secContractVal('sdContractTemplate') === 'kah_free') {
                secContractSet('sdContractTemplate', 'entity_license');
                secContractSet('sdContractPartyType', 'hospital');
            }
            secContractSet('sdContractFee', key === 'network' ? 'من 48,000 ر.س/سنة + تهيئة من 12,000 ر.س' : p.monthly.toLocaleString('en-US') + ' ر.س/شهر + تهيئة ' + p.setup.toLocaleString('en-US') + ' ر.س');
            secContractSet('sdContractPurpose', p.scope);
            secContractGenerateText();
            const msg = secContractEl('sdContractMsg'); if (msg) msg.textContent = 'تم تطبيق باقة ' + p.name + ' على مسودة العقد. راجع اسم الجهة والنطاق والمدة والمقابل قبل الحفظ.';
            try { secContractEl('sdContractFormCard').scrollIntoView({behavior:'smooth',block:'start'}); } catch (e) {}
        }
        function secContractGenerateText() {
            if (!isFounderSession()) return;
            const key = secContractVal('sdContractTemplate') || 'kah_free';
            const party = secContractVal('sdContractParty') || (key === 'kah_free' ? 'مستشفى الملك عبدالعزيز بجدة' : '[اسم الجهة]');
            const purpose = secContractVal('sdContractPurpose') || '[وصف الخدمة أو نطاق الاستخدام]';
            const no = secContractVal('sdContractNo') || '[رقم العقد / المرجع إن وجد]';
            const start = secContractVal('sdContractStart') || '[تاريخ البداية]';
            const end = secContractVal('sdContractEnd') || '[تاريخ النهاية]';
            const fee = secContractVal('sdContractFee') || (key === 'kah_free' ? 'مجاني — 0 ريال' : '[المقابل المالي وآلية السداد]');
            let lines = [];
            if (key === 'kah_free') {
                lines = [
                    'مسودة ترخيص استخدام مجاني ومحدود لمنصة «ودّيها»',
                    'رقم المرجع: ' + no,
                    'أولاً — أطراف الترخيص:',
                    'المرخِّص: فهد بن عطالله القرشي، مؤسس ومصمم ومطور منصة «ودّيها» وصاحب الحقوق في مصنفها البرمجي الأصلي، ويشار إليه بـ«المؤلف» أو «المرخِّص».',
                    'المرخَّص له: ' + party + '، ويشار إليه بـ«الجهة».',
                    'ثانياً — موضوع الترخيص ونطاقه:',
                    'يمنح المؤلف الجهة ترخيص استخدام مجانيًا، غير حصري، محدودًا، وغير قابل للتحويل أو الترخيص من الباطن، لاستخدام منصة «ودّيها» في نطاق أعمال الحركة والمواصلات والخدمات اللوجستية داخل ' + party + '، وللغرض التالي: ' + purpose + '.',
                    'ثالثاً — المقابل والمدة:',
                    'مقابل الترخيص: ' + fee + '. تبدأ المدة في ' + start + ' وتنتهي في ' + end + '، ولا يمتد الترخيص تلقائيًا إلا بموافقة مكتوبة من الطرفين.',
                    'رابعاً — الملكية الفكرية:',
                    'تبقى جميع حقوق الملكية الفكرية وحقوق المؤلف والشفرة المصدرية والتصميم والبنية والواجهات والعلامة والمواد البرمجية الخاصة بمنصة «ودّيها» للمؤلف. ولا ينشأ عن هذا الترخيص بيع للمصنف أو تنازل عنه أو نقل ملكية أو تسليم للشفرة المصدرية، ولا يجوز للجهة نسخ المنصة أو تعديلها أو إعادة نشرها أو بيعها أو إتاحتها لطرف آخر أو إنشاء أعمال مشتقة منها إلا بموافقة كتابية مستقلة من المؤلف.',
                    'خامساً — حدود الاستخدام والسرية:',
                    'تقتصر الاستفادة على الجهة وموظفيها المخولين وفي حدود الغرض المتفق عليه. وتلتزم الجهة بالمحافظة على سرية بيانات الدخول والمعلومات غير العامة، وباستخدام المنصة وفق سياساتها والأنظمة ذات الصلة، وعدم إدخال بيانات لا يلزم تداولها لأداء الخدمة.',
                    'سادساً — المساندة والتطوير:',
                    'لا يشمل الترخيص بذاته التزامًا بتطوير خصائص إضافية أو توفير دعم فني مستمر أو تكاملات خاصة؛ وتحدد أي خدمات إضافية ومددها ومقابلها في اتفاق مكتوب مستقل.',
                    'سابعاً — تعليق الميزة أو إنهاء الترخيص:',
                    'يقر الطرفان بأن هذا الترخيص المجاني ميزة ترخيصية خاصة ومحدودة، وليس تنازلًا دائمًا أو حقًا غير قابل للإنهاء. ويحتفظ المؤلف بحق عدم تجديد الترخيص أو إنهائه أو تعليق إتاحته بإشعار كتابي مسبق إلى الجهة، ويجوز التعليق الفوري عند الإخلال الجوهري أو إساءة الاستخدام أو وجود خطر أمني أو نظامي، مع مراعاة الأحكام الآمرة وأي التزامات مكتوبة نافذة. كما يحتفظ المؤلف بحق تعديل أو تعليق أو إزالة أداة «عقودي التشغيلية» داخل المنصة؛ ولا يعد إيقاف الأداة وحده إشعارًا بإنهاء هذا الترخيص ما لم يرد إشعار مستقل بذلك.',
                    'ثامناً — الاعتماد:',
                    'لا تصبح هذه المسودة نافذة أو ملزمة إلا بعد مراجعتها واستكمال بياناتها واعتمادها وتوقيعها من ممثلي الطرفين ذوي الصلاحية.',
                    'توقيع المؤلف / المرخِّص: ____________________    التاريخ: __________',
                    'توقيع ممثل الجهة / المرخَّص له: ____________________    الصفة: __________    التاريخ: __________'
                ];
            } else if (key === 'entity_license') {
                lines = [
                    'مسودة ترخيص استخدام محدود لمنصة «ودّيها»',
                    'رقم المرجع: ' + no,
                    'المرخِّص: فهد بن عطالله القرشي، مؤسس ومصمم ومطور منصة «ودّيها» وصاحب الحقوق في مصنفها البرمجي الأصلي.',
                    'المرخَّص له: ' + party + '.',
                    'موضوع الترخيص: منح الجهة حق استخدام محدود وغير حصري وغير قابل للتحويل أو الترخيص من الباطن لمنصة «ودّيها» لغرض: ' + purpose + '.',
                    'المقابل المالي: ' + fee + '. وتحدد الفواتير والضرائب وآلية السداد — إن وجدت — في ملحق مالي معتمد.',
                    'المدة: من ' + start + ' إلى ' + end + '، ولا تجدد إلا بموافقة مكتوبة.',
                    'الملكية الفكرية: تبقى حقوق المؤلف والشفرة المصدرية والتصميم والبنية والواجهات والعلامة والمواد الأصلية للمؤلف، ولا يعد هذا الترخيص بيعًا أو تنازلًا أو نقلًا للملكية أو إذنًا بتسليم الشفرة المصدرية أو إعادة البيع أو النشر أو النسخ أو التعديل أو الترخيص من الباطن.',
                    'التزامات الجهة: استخدام المنصة ضمن النطاق المحدد، وحماية بيانات الدخول والمعلومات، وقصر الوصول على المستخدمين المخولين، وعدم إساءة الاستخدام أو محاولة تجاوز الضوابط التقنية.',
                    'التعليق والإنهاء: يحدد هذا العقد حالات الإخلال والإشعار والمعالجة والإنهاء وآثاره. ويحتفظ المؤلف بحق عدم تجديد الترخيص أو إنهائه أو تعليق إتاحته وفق آلية الإشعار والإنهاء المتفق عليها في العقد، وبحق تعديل أو إيقاف أداة «عقودي التشغيلية» بصفتها أداة داخلية لإدارة السجلات، دون أن يؤدي إيقاف الأداة وحده إلى إلغاء عقد مستقل نافذ.',
                    'لا تصبح هذه المسودة ملزمة إلا بعد مراجعتها واعتمادها وتوقيعها من أصحاب الصلاحية لدى الطرفين.',
                    'توقيع المؤلف: ____________________    توقيع ممثل الجهة: ____________________    التاريخ: __________'
                ];
            } else {
                lines = [
                    'مسودة اتفاق تعاون / خدمات تشغيلية',
                    'رقم المرجع: ' + no,
                    'الطرف الأول: فهد بن عطالله القرشي، مؤسس ومطور منصة «ودّيها» وصاحب الحقوق الفكرية في مصنفها البرمجي.',
                    'الطرف الثاني: ' + party + '.',
                    'نطاق التعاون أو الخدمة: ' + purpose + '.',
                    'مدة الاتفاق: من ' + start + ' إلى ' + end + '.',
                    'المقابل وآلية السداد: ' + fee + '.',
                    'التزامات الطرف الأول: إتاحة نطاق الخدمة المتفق عليه وفق الإمكانات والضوابط المكتوبة، وتوضيح أي حدود أو متطلبات فنية لازمة.',
                    'التزامات الطرف الثاني: توفير ممثل معتمد ونقاط اتصال صحيحة، وتحديد المستخدمين المخولين، والالتزام بإجراءات الأمن والخصوصية والأنظمة ذات العلاقة، وعدم استخدام الخدمة خارج النطاق المحدد.',
                    'الملكية الفكرية: لا ينقل هذا الاتفاق ملكية منصة «ودّيها» أو شفرتها أو تصميمها أو بنيتها أو علامتها إلى الطرف الثاني. ويقتصر أي حق استخدام على ما يرد صراحة في هذا الاتفاق، ولا يجوز النسخ أو التعديل أو إعادة النشر أو النقل أو الترخيص من الباطن إلا بموافقة كتابية مستقلة.',
                    'البيانات والسرية: يحدد الطرفان نوع البيانات الضرورية وآلية تبادلها وحفظها وصلاحيات الوصول ومدة الاحتفاظ بها، مع استبعاد أي بيانات لا تلزم لأداء الخدمة.',
                    'مستوى الخدمة والدعم: يحدد في ملحق مستقل أوقات الاستجابة وقنوات البلاغات والصيانة والتحديثات والمسؤوليات، ولا يفترض التزام دعم مستمر ما لم ينص عليه صراحة.',
                    'التعليق والإنهاء: تحدد حالات الإخلال والإشعار ومدة المعالجة وآثار الإنهاء كتابة. ويحتفظ المؤلف بحق تعديل أو تعليق أو إزالة ميزة «عقودي التشغيلية» كأداة داخلية في المنصة، دون أن يمس ذلك تلقائيًا باتفاق مستقل نافذ أو حقوق مكتسبة بموجبه. ولا يجوز إنهاء أي خدمة أو ترخيص مستقل إلا وفق آلية الإنهاء والإشعار المحددة في الاتفاق المعتمد.',
                    'لا تصبح هذه المسودة نافذة إلا بعد مراجعتها واعتمادها وتوقيعها من أصحاب الصلاحية لدى الطرفين.',
                    'توقيع الطرف الأول: ____________________    توقيع الطرف الثاني: ____________________    التاريخ: __________'
                ];
            }
            secContractSet('sdContractText', lines.join('\n\n'));
        }
        function secContractResetForm() {
            if (!isFounderSession()) return;
            ['sdContractId','sdContractNo','sdContractPurpose','sdContractStart','sdContractEnd','sdContractNotes'].forEach(id => secContractSet(id, ''));
            secContractSet('sdContractTemplate','kah_free'); secContractSet('sdContractParty', 'مستشفى الملك عبدالعزيز بجدة');
            secContractSet('sdContractPartyType','hospital'); secContractSet('sdContractFee','مجاني — 0 ريال'); secContractSet('sdContractStatus','draft');
            secContractSet('sdContractText','');
            const m = secContractEl('sdContractMsg'); if (m) m.textContent = 'نموذج جديد — اختر القالب وأكمل بيانات الجهة والمدة.';
            secContractGenerateText();
        }
        async function secContractsLoad(force) {
            if (!isFounderSession()) return;
            if (secContracts.loading || (secContracts.loaded && !force)) { secContractRenderList(); return; }
            const status = secContractEl('sdContractsStatus');
            if (!firestoreDb) { if (status) status.textContent = 'تعذر الاتصال بقاعدة البيانات. سجلات العقود لا تحفظ محليًا حتى لا تُفقد أو تختلط بين الأجهزة.'; return; }
            secContracts.loading = true; if (status) status.textContent = 'جارٍ تحميل السجلات الخاصة بالمؤسس…';
            try {
                const snap = await firestoreDb.collection('kah_operational_contracts').limit(200).get();
                secContracts.items = []; snap.forEach(d => secContracts.items.push(Object.assign({ _id:d.id }, d.data())));
                secContracts.items.sort((a,b) => (Number(b.updatedAtMs)||0) - (Number(a.updatedAtMs)||0));
                secContracts.loaded = true;
                if (status) status.textContent = secContracts.items.length + ' سجل محفوظ — لا يطلع عليه إلا حساب المؤسس.';
                secContractRenderList();
            } catch (e) {
                if (status) status.textContent = 'تعذر تحميل العقود (' + ((e && e.code) || 'error') + '). تأكد من نشر قاعدة Firestore المرفقة.';
            } finally { secContracts.loading = false; }
        }
        function secContractRenderList() {
            const box = secContractEl('sdContractsList'); if (!box) return;
            if (!isFounderSession()) { box.innerHTML = ''; return; }
            if (!secContracts.items.length) { box.innerHTML = '<div class="sd-empty" style="padding:16px;text-align:center">لا توجد سجلات بعد. اختر قالبًا وأنشئ أول سجل تعاقد.</div>'; return; }
            box.innerHTML = secContracts.items.map(c => {
                const id = String(c._id || c.id || '');
                const period = [c.startDate || '—', c.endDate || '—'].join(' إلى ');
                const badge = c.status === 'active' ? '#166534' : c.status === 'ended' ? '#64748b' : c.status === 'paused' ? '#b45309' : '#0e7490';
                return '<div style="border:1px solid #e2e8f0;border-radius:14px;background:#fff;padding:12px;display:grid;gap:7px">'
                    + '<div style="display:flex;justify-content:space-between;align-items:start;gap:8px;flex-wrap:wrap"><div style="font-weight:1000;color:#0f172a;font-size:13px">' + escHtml(c.partyName || 'جهة غير محددة') + '</div><span style="border-radius:20px;padding:3px 9px;color:#fff;background:' + badge + ';font-size:10px;font-weight:900">' + escHtml(secContractStatusLabel(c.status)) + '</span></div>'
                    + '<div style="font-size:10.5px;color:#64748b;font-weight:800">' + escHtml(SEC_CONTRACT_TEMPLATES[c.templateKey] || 'اتفاق تشغيلي') + ' • ' + escHtml(secContractPartyTypeLabel(c.partyType)) + '</div>'
                    + '<div style="font-size:11px;color:#334155;font-weight:800;line-height:1.8">' + escHtml(c.purpose || 'لم يحدد نطاق الاستخدام') + '</div>'
                    + '<div style="display:flex;gap:12px;flex-wrap:wrap;font-size:10.5px;color:#64748b;font-weight:800"><span>المدة: ' + escHtml(period) + '</span><span>المقابل: ' + escHtml(c.fee || '—') + '</span><span>المرجع: ' + escHtml(c.contractNo || '—') + '</span></div>'
                    + '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="sd-btn" onclick="secContractEdit(\'' + escHtml(id) + '\')"><i class="fa-solid fa-pen"></i> فتح / تعديل</button><button type="button" class="sd-btn alt" onclick="secContractCopyRecord(\'' + escHtml(id) + '\')"><i class="fa-regular fa-copy"></i> نسخ النص</button><button type="button" class="sd-btn" style="background:#991b1b" onclick="secContractDelete(\'' + escHtml(id) + '\')"><i class="fa-solid fa-trash"></i> حذف</button></div>'
                    + '</div>';
            }).join('');
        }
        function secContractEdit(id) {
            if (!isFounderSession()) return;
            const c = secContracts.items.find(x => String(x._id || x.id) === String(id)); if (!c) return;
            secContractSet('sdContractId', c._id || c.id); secContractSet('sdContractTemplate', c.templateKey || 'kah_free');
            secContractSet('sdContractParty', c.partyName); secContractSet('sdContractPartyType', c.partyType || 'other'); secContractSet('sdContractNo', c.contractNo);
            secContractSet('sdContractPurpose', c.purpose); secContractSet('sdContractFee', c.fee); secContractSet('sdContractStart', c.startDate); secContractSet('sdContractEnd', c.endDate);
            secContractSet('sdContractStatus', c.status || 'draft'); secContractSet('sdContractText', c.agreementText); secContractSet('sdContractNotes', c.notes);
            const m = secContractEl('sdContractMsg'); if (m) m.textContent = 'تحرير سجل محفوظ: ' + (c.partyName || '');
            try { secContractEl('sdContractFormCard').scrollIntoView({behavior:'smooth',block:'start'}); } catch (e) {}
        }
        async function secContractSave() {
            if (!isFounderSession() || !firestoreDb) return;
            const msg = secContractEl('sdContractMsg');
            const partyName = secContractVal('sdContractParty'); const purpose = secContractVal('sdContractPurpose'); const agreementText = secContractVal('sdContractText');
            if (partyName.length < 2) { if (msg) msg.textContent = 'أدخل اسم الجهة المتعاقدة.'; return; }
            if (!purpose) { if (msg) msg.textContent = 'حدد الخدمة أو نطاق الاستخدام.'; return; }
            if (agreementText.length < 100) { if (msg) msg.textContent = 'أنشئ نص المسودة وراجعه قبل الحفظ.'; return; }
            const cu = firebaseAuth && firebaseAuth.currentUser; if (!cu) { if (msg) msg.textContent = 'يجب تسجيل الدخول بحساب المؤسس.'; return; }
            const now = Date.now(); const editingId = secContractVal('sdContractId');
            const old = editingId ? secContracts.items.find(x => String(x._id || x.id) === editingId) : null;
            const ref = editingId ? firestoreDb.collection('kah_operational_contracts').doc(editingId) : firestoreDb.collection('kah_operational_contracts').doc();
            const data = {
                id: ref.id, partyName: partyName.slice(0,160), partyType: secContractVal('sdContractPartyType') || 'other',
                templateKey: secContractVal('sdContractTemplate') || 'kah_free', contractNo: secContractVal('sdContractNo').slice(0,80),
                purpose: purpose.slice(0,1200), fee: secContractVal('sdContractFee').slice(0,80), startDate: secContractVal('sdContractStart').slice(0,20),
                endDate: secContractVal('sdContractEnd').slice(0,20), status: secContractVal('sdContractStatus') || 'draft',
                agreementText: agreementText.slice(0,14000), notes: secContractVal('sdContractNotes').slice(0,1200),
                createdAtMs: old ? Number(old.createdAtMs) : now, updatedAtMs: now,
                createdByUid: old ? old.createdByUid : cu.uid,
                createdByName: old ? old.createdByName : cleanPersonName((activeStaffMember || {}).arName || 'مؤسس المنصة').slice(0,80)
            };
            if (!['hospital','lab','company','government','other'].includes(data.partyType) || !Object.keys(SEC_CONTRACT_TEMPLATES).includes(data.templateKey) || !['draft','active','paused','ended'].includes(data.status)) { if (msg) msg.textContent = 'راجع اختيارات نوع الجهة أو القالب أو الحالة.'; return; }
            if (data.startDate && data.endDate && data.endDate < data.startDate) { if (msg) msg.textContent = 'تاريخ نهاية الترخيص يسبق تاريخ بدايته.'; return; }
            try {
                await ref.set(data);
                const saved = Object.assign({ _id: ref.id }, data); const ix = secContracts.items.findIndex(x => String(x._id || x.id) === ref.id);
                if (ix >= 0) secContracts.items[ix] = saved; else secContracts.items.unshift(saved);
                secContracts.items.sort((a,b) => (Number(b.updatedAtMs)||0) - (Number(a.updatedAtMs)||0));
                secContracts.loaded = true; secContractRenderList(); if (msg) msg.textContent = 'تم حفظ السجل بنجاح في قاعدة البيانات الخاصة بالمؤسس.';
                try { secAct('audit', 'حفظ / تحديث سجل تعاقد تشغيلي: ' + partyName.slice(0,100)); } catch (e) {}
            } catch (e) { if (msg) msg.textContent = 'تعذر الحفظ (' + ((e && e.code) || 'error') + '). انشر قواعد Firestore المرفقة ثم أعد المحاولة.'; }
        }
        async function secContractDelete(id) {
            if (!isFounderSession() || !firestoreDb) return;
            const c = secContracts.items.find(x => String(x._id || x.id) === String(id)); if (!c) return;
            if (!confirm('تأكيد حذف سجل التعاقد مع «' + (c.partyName || '') + '»؟ لا يمكن التراجع عن الحذف.')) return;
            try { await firestoreDb.collection('kah_operational_contracts').doc(String(id)).delete(); secContracts.items = secContracts.items.filter(x => String(x._id || x.id) !== String(id)); secContractRenderList(); const m=secContractEl('sdContractsStatus'); if(m)m.textContent='تم حذف السجل.'; secAct('delete','حذف سجل تعاقد تشغيلي: '+String(c.partyName||'').slice(0,100)); }
            catch (e) { const m=secContractEl('sdContractsStatus'); if(m)m.textContent='تعذر حذف السجل ('+((e&&e.code)||'error')+').'; }
        }
        async function secContractCopyText() {
            if (!isFounderSession()) return;
            const value = secContractVal('sdContractText'); if (!value) return;
            try { await navigator.clipboard.writeText(value); const m=secContractEl('sdContractMsg'); if(m)m.textContent='تم نسخ المسودة.'; }
            catch (e) { const t=secContractEl('sdContractText'); if(t){t.focus();t.select();try{document.execCommand('copy');}catch(x){}} const m=secContractEl('sdContractMsg'); if(m)m.textContent='حدد النص وانسخه يدويًا إذا لم يكتمل النسخ التلقائي.'; }
        }
        function secContractPrintText() {
            if (!isFounderSession()) return;
            const text = secContractVal('sdContractText'); if (!text) return;
            const party = secContractVal('sdContractParty') || 'مسودة تعاقدية';
            const w = window.open('', '_blank');
            if (!w) { const m=secContractEl('sdContractMsg'); if(m)m.textContent='اسمح بفتح نافذة الطباعة ثم أعد المحاولة.'; return; }
            const safe = escHtml(text).replace(/\n/g, '<br>');
            w.document.open();
            w.document.write('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>مسودة تعاقد — '+escHtml(party)+'</title><style>body{font-family:Tahoma,Arial,sans-serif;color:#172033;margin:0;padding:34px;direction:rtl}header{border-bottom:3px solid #b18a43;padding:0 0 14px;margin-bottom:22px}h1{font-size:22px;margin:0 0 6px;color:#12384a}small{color:#64748b;font-weight:bold}article{font-size:14px;line-height:2.1;white-space:normal}footer{margin-top:34px;border-top:1px solid #cbd5e1;padding-top:12px;color:#64748b;font-size:10px}@media print{body{padding:18mm}}</style></head><body><header><h1>منصة «ودّيها»</h1><small>مسودة تعاقدية — '+escHtml(party)+'</small></header><article>'+safe+'</article><footer>مسودة أولية للمراجعة والاعتماد والتوقيع من أصحاب الصلاحية — لا تعد نافذة بذاتها قبل استكمال إجراءات اعتمادها.</footer><script>window.onload=function(){window.focus();window.print();};<\/script></body></html>');
            w.document.close();
        }
        async function secContractCopyRecord(id) {
            if (!isFounderSession()) return;
            const c = secContracts.items.find(x => String(x._id || x.id) === String(id)); if (!c) return;
            try { await navigator.clipboard.writeText(String(c.agreementText || '')); const m=secContractEl('sdContractsStatus'); if(m)m.textContent='تم نسخ نص العقد: '+(c.partyName||''); }
            catch (e) { secContractEdit(id); secContractCopyText(); }
        }

        function persistBruteForceState() {
            try {
                localStorage.setItem('kah_lockout_state_v10', JSON.stringify({
                    failedPinAttempts,
                    lockoutUntilTimestamp
                }));
            } catch (e) {}
        }

        function restoreBruteForceStateOnLoad() {
            try {
                const raw = localStorage.getItem('kah_lockout_state_v10');
                if (raw) {
                    const parsed = JSON.parse(raw);
                    failedPinAttempts = parsed.failedPinAttempts || 0;
                    lockoutUntilTimestamp = parsed.lockoutUntilTimestamp || 0;
                    if (Date.now() < lockoutUntilTimestamp) {
                        startLockoutCountdownTimer();
                    } else if (lockoutUntilTimestamp > 0) {
                        failedPinAttempts = 0;
                        lockoutUntilTimestamp = 0;
                        persistBruteForceState();
                    }
                }
                const savedAudit = localStorage.getItem('kah_persistent_audit_log_v10');
                if (savedAudit) {
                    cyberAuditLog = JSON.parse(savedAudit);
                }
            } catch (e) {}
        }

        function openCyberSecurityModal() {
            logCyberEvent('فحص سجل التدقيق الأمني ودرع الحماية السيبراني.');
            const m = document.getElementById('cyberSecurityModal');
            m.classList.remove('hidden');
            m.classList.add('flex');
        }

        function closeCyberSecurityModal() {
            const m = document.getElementById('cyberSecurityModal');
            m.classList.add('hidden');
            m.classList.remove('flex');
        }

        function updatePinDotsAndInput() {
            const inputEl = document.getElementById('gatePinInput');
            if (inputEl && inputEl.value !== enteredPinBuffer) inputEl.value = enteredPinBuffer;
            for (let i = 0; i < 4; i++) {
                const dot = document.getElementById(`pinDot${i}`);
                if (dot) dot.className = i < enteredPinBuffer.length
                    ? 'w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)] scale-110 transition-all'
                    : 'w-2.5 h-2.5 rounded-full bg-slate-700 transition-all';
            }
        }

        function pressPinDigit(digit) {
            if (Date.now() < lockoutUntilTimestamp) return;
            if (enteredPinBuffer.length < 4) {
                enteredPinBuffer += digit;
                updatePinDotsAndInput();
                if (enteredPinBuffer.length === 4) setTimeout(() => verifyGatePin(), 120);
            }
        }

        function clearPinDigits() {
            enteredPinBuffer = '';
            updatePinDotsAndInput();
            document.getElementById('gatePinError').classList.add('hidden');
        }

        function onPinInputChange(val) {
            if (Date.now() < lockoutUntilTimestamp) {
                enteredPinBuffer = '';
                updatePinDotsAndInput();
                return;
            }
            const clean = String(val).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '').slice(0, 4);
            enteredPinBuffer = clean;
            updatePinDotsAndInput();
            if (enteredPinBuffer.length === 4) verifyGatePin();
        }

        function startLockoutCountdownTimer() {
            const banner = document.getElementById('cyberLockoutBanner');
            const secEl = document.getElementById('lockoutCountdownSec');
            if (banner) banner.classList.remove('hidden');

            if (lockoutIntervalId) clearInterval(lockoutIntervalId);
            lockoutIntervalId = setInterval(() => {
                const remain = Math.ceil((lockoutUntilTimestamp - Date.now()) / 1000);
                if (remain <= 0) {
                    clearInterval(lockoutIntervalId);
                    lockoutUntilTimestamp = 0;
                    failedPinAttempts = 0;
                    persistBruteForceState();
                    if (banner) banner.classList.add('hidden');
                    document.getElementById('gatePinError').classList.add('hidden');
                    logCyberEvent('انتهاء مهلة القفل السيبراني المؤقت وإعادة تفعيل البوابة.');
                } else if (secEl) {
                    secEl.textContent = String(remain);
                }
            }, 500);
        }

        function triggerCyberBruteForceLockout() {
            lockoutUntilTimestamp = Date.now() + 60000;
            persistBruteForceState();
            logCyberEvent('🚨 تنبيه أمني: قفل البوابة 60 ثانية (محفوظ ضد إعادة التحميل) بسبب 3 محاولات دخول خاطئة!');
            playIncomingOrderAlertTone();
            startLockoutCountdownTimer();
        }

        let authInFlight = false;

        function showGateError(msg) {
            const errBox = document.getElementById('gatePinError');
            const errTxt = document.getElementById('uiLockErrorText');
            if (errBox && errTxt) {
                errBox.classList.remove('hidden');
                errTxt.textContent = msg;
            }
        }

        function registerFailedPinAttempt(chosenAccId) {
            failedPinAttempts++;
            persistBruteForceState();
            enteredPinBuffer = '';
            updatePinDotsAndInput();
            const rem = Math.max(0, 3 - failedPinAttempts);
            showGateError(currentLang === 'ar'
                ? `رقم المستخدم أو الرمز السري غير صحيح! المحاولات المتبقية قبل القفل: ${rem}`
                : `Invalid PIN! Attempts remaining before lockout: ${rem}`);
            // لا يُسجَّل الرمز الخاطئ أبداً
            logCyberEvent(`محاولة دخول فاشلة للحساب (${chosenAccId}) — الرمز المدخل محجوب أمنياً [REDACTED].`);
            try { secFail(chosenAccId, 'رقم مستخدم أو رمز خاطئ'); } catch (e) {}
            if (failedPinAttempts >= 3) triggerCyberBruteForceLockout();
        }

        async function verifyGatePin() {
            if (Date.now() < lockoutUntilTimestamp || authInFlight) return;
            const pin = enteredPinBuffer.trim();
            if (pin.length < 4) return;

            const chosenAccountEl = document.getElementById('staffAccountSelect');
            const chosenAccId = resolveAccId(chosenAccountEl ? chosenAccountEl.value : '');
            if (!chosenAccId) { enteredPinBuffer = ''; updatePinDotsAndInput(); showGateError(currentLang === 'ar' ? 'أدخل رقم المستخدم أولاً.' : 'Enter your user number first.'); return; }

            if (!isFirebaseCloudActive || !firebaseAuth) {
                enteredPinBuffer = '';
                updatePinDotsAndInput();
                showGateError(currentLang === 'ar'
                    ? 'تعذّر الاتصال بخادم الدخول. تأكد من الإنترنت وأعد تحميل الصفحة.'
                    : 'Cannot reach the login server. Check your connection and reload.');
                return;
            }

            authInFlight = true;
            document.getElementById('gatePinError').classList.add('hidden');
            try {
                const cred = await firebaseAuth.signInWithEmailAndPassword(accountEmail(chosenAccId), accountPassword(pin));
                const profSnap = await firestoreDb.collection('users').doc(cred.user.uid).get();
                const prof = profSnap.exists ? profSnap.data() : null;
                const perm = (prof && String(prof.roleKey) !== '8090') ? permissionMatrix[prof.roleKey] : null; // حساب الزائر أُلغي
                if (prof && (prof.status === 'blocked' || (Number(prof.suspendedUntilMs) || 0) > Date.now())) {
                    try { secFail(chosenAccId, prof.status === 'blocked' ? 'محاولة دخول لحساب محظور' : 'محاولة دخول لحساب موقوف'); } catch (e) {}
                    await firebaseAuth.signOut();
                    enteredPinBuffer = '';
                    updatePinDotsAndInput();
                    showGateError(prof.status === 'blocked'
                        ? (currentLang === 'ar' ? 'هذا الحساب محظور. راجع مدير الإدارة.' : 'This account is blocked. Contact the Director.')
                        : (currentLang === 'ar' ? 'هذا الحساب موقوف مؤقتاً حتى ' + fmtDateTime(prof.suspendedUntilMs) : 'This account is temporarily suspended.'));
                    return;
                }
                if (!perm) {
                    try { secFail(chosenAccId, 'حساب غير مفعّل'); } catch (e) {}
                    await firebaseAuth.signOut();
                    enteredPinBuffer = '';
                    updatePinDotsAndInput();
                    showGateError(currentLang === 'ar'
                        ? 'الحساب غير مفعّل في النظام. راجع مدير الإدارة.'
                        : 'This account is not provisioned. Contact the Director.');
                    return;
                }
                const resolvedRoleKey = prof.roleKey;
                const dirProfile = staffAccountsDirectory[chosenAccId] || {};
                kahMyProf = prof || {}; window.__kahLoginAt = Date.now(); try { attStaff = null; attRows = []; attPendingSeen = -1; fileStaff = []; fileRows = []; } catch (e) {}
                activeStaffMember = {
                    id: chosenAccId,
                    arName: dirProfile.arName || (prof.name ? (ELITE_TITLE_AR[String(prof.roleKey)] ? cleanPersonName(prof.name) + ' (' + ELITE_TITLE_AR[String(prof.roleKey)] + ')' : prof.name + ((prof.jobTitle && !/\(/.test(prof.name)) ? ' (' + prof.jobTitle + ')' : '')) : perm.arName),
                    enName: dirProfile.enName || prof.name || perm.enName,
                    roleKey: resolvedRoleKey,
                    driverId: prof.driverId || dirProfile.driverId || null
                };
                if (String(resolvedRoleKey) === '4050' && activeStaffMember.driverId) {
                    ensureDriverRosterRecord(activeStaffMember.driverId, prof.name || dirProfile.arName || chosenAccId, dirProfile.enName || '', 'غير محددة', '');
                }

                failedPinAttempts = 0;
                lockoutUntilTimestamp = 0;
                persistBruteForceState();
                isAuthenticated = true;
                activePermissionKey = resolvedRoleKey;
                stopContinuousRingtone();
                logCyberEvent(`تم تسجيل دخول ناجح للموظف الفردي: ${activeStaffMember.arName}`);
                try { secOnLogin(cred.user.uid, prof); } catch (e) {}

                await loadDriverPhones(resolvedRoleKey);
                startCloudListeners(resolvedRoleKey);
                if (isDirectorSession() || String(resolvedRoleKey) === '5060') refreshDriverRosterFromCloud();
                restoreMapsPreference();
                startPresenceAndLogin().catch(() => {});
                startSelfStatusWatch();
                setTimeout(() => { try { runYearEndArchive(); } catch (e) {} }, 4000);

                document.getElementById('securityLockGate').classList.add('hidden');
                document.getElementById('appMainHeader').classList.remove('hidden');
                document.getElementById('appMainWorkspace').classList.remove('hidden');
                document.getElementById('appMainFooter').classList.remove('hidden');

                const wasPortalGate = gatePortal;
                applyPortalMode();
                switchRole(perm.defaultTab);
                renderAll();
                playQuickSendConfirmationBeep();

                showToast(
                    currentLang === 'ar' ? `مرحباً، ${ELITE_TITLE_AR[String(resolvedRoleKey)] ? cleanPersonName(activeStaffMember.arName) : activeStaffMember.arName} ✓` : `Welcome, ${activeStaffMember.enName} ✓`,
                    ELITE_TITLE_AR[String(resolvedRoleKey)] ? (currentLang === 'ar' ? ELITE_TITLE_AR[String(resolvedRoleKey)] + ' — ' + (String(resolvedRoleKey) === '2030' ? 'الصلاحية الماسية' : 'الصلاحية كاملة') : ELITE_TITLE_EN[String(resolvedRoleKey)]) : (currentLang === 'ar' ? perm.arName : perm.enName),
                    'fa-shield-halved',
                    'teal'
                );
            } catch (err) {
                const code = (err && err.code) || '';
                if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email', 'auth/invalid-login-credentials'].includes(code)) {
                    registerFailedPinAttempt(chosenAccId);
                } else if (code === 'auth/too-many-requests') {
                    try { secFail(chosenAccId, 'إيقاف مؤقت من الخادم لكثرة المحاولات'); } catch (e) {}
                    enteredPinBuffer = '';
                    updatePinDotsAndInput();
                    showGateError(currentLang === 'ar'
                        ? 'تم إيقاف الدخول مؤقتاً من الخادم بسبب كثرة المحاولات. حاول بعد قليل.'
                        : 'Login temporarily blocked by the server due to too many attempts. Try again later.');
                    triggerCyberBruteForceLockout();
                } else if (code === 'auth/network-request-failed' || code === 'unavailable') {
                    enteredPinBuffer = '';
                    updatePinDotsAndInput();
                    showGateError(currentLang === 'ar' ? 'لا يوجد اتصال بالإنترنت. حاول مرة أخرى.' : 'No internet connection. Try again.');
                } else {
                    try { console.error('[KAH] login error', err); } catch (e) {}
                    try { if (firebaseAuth) await firebaseAuth.signOut(); } catch (e) {}
                    enteredPinBuffer = '';
                    updatePinDotsAndInput();
                    showGateError(currentLang === 'ar' ? `تعذّر تسجيل الدخول (${code || 'خطأ'}).` : `Login failed (${code || 'error'}).`);
                }
            } finally {
                authInFlight = false;
            }
        }


        // ===== معلومات مفيدة لكل أيقونة: مؤشر الفأرة (title) + ضغطة مطوّلة على الجوال =====
        const INFO_HINTS = {
            'uiTrialModeBadge': ['مرحلة التشغيل', 'المنصة في مرحلة التشغيل الأولي بإصدار تجريبي معتمد، وبياناتك محفوظة.', 'Operating stage', 'Approved pilot release in initial operation. Your data is kept.'],
            'liveNetStatusBadge': ['متصل / غير متصل', 'اضغط للتبديل: متصل = تصلك الطلبات الجديدة بالنغمة، غير متصل = لا تصلك الطلبات. ويظهر هنا أيضاً انقطاع الإنترنت.', 'Online / Offline', 'Tap to switch: Online = new orders reach you with the tone; Offline = they do not. Internet loss also shows here.'],
            'menuTripDeleteBtn': ['حذف سجل الرحلات', 'حذف رحلات محددة أو منتهية، وتنتقل إلى سجل المحذوفات.', 'Delete trip records', 'Delete selected or finished trips; they move to the Trash.'],
            'menuTrashBtn': ['سجل المحذوفات', 'استرداد الرحلات المحذوفة خلال 30 يوماً قبل حذفها نهائياً.', 'Trash', 'Restore deleted trips within 30 days before permanent removal.'],
            'btnEnablePush': ['إشعارات الخلفية', 'فعّلها ليصلك تنبيه الطلب الجديد حتى والشاشة مقفلة.', 'Background alerts', 'Enable to get new-request alerts even with the screen locked.'],
            'moreMenuBtn': ['القائمة', 'الإعدادات: السمة واللغة والنغمة والصورة وشرح النظام.', 'Menu', 'Settings: theme, language, tones, photo and user guide.'],
            'tab-driver': ['مركز التحكم والسائقين', 'متابعة الطلبات الحية وتوجيهها للسائقين، وحالة كل سائق.', 'Control center', 'Live requests, dispatching and driver status.'],
            'tab-requester': ['بوابة الطوارئ والطلبات', 'إنشاء طلب نقل جديد ومتابعة حالته حتى التسليم، ثم تقييم الخدمة.', 'ER gate', 'Create a transport request, track it and rate the service.'],
            'tab-schedules': ['جداول المناوبات', 'جداول الورديات المعتمدة للسائقين والمدراء المناوبين.', 'Schedules', 'Approved shift schedules.'],
            'tab-admin': ['الأسطول والإحصائيات', 'حالة المركبات (جيدة/غير جيدة/عطلانة) وأداء السائقين والإحصائيات.', 'Fleet & stats', 'Vehicle health, driver performance and statistics.'],
            'uiLockBtnClear': ['مسح', 'يمسح الأرقام المدخلة لتبدأ من جديد.', 'Clear', 'Clears the entered digits.'],
            'uiLockBtnEnter': ['دخول', 'يتحقق من رقم المستخدم والرمز ويفتح النظام حسب صلاحيتك.', 'Enter', 'Verifies your number and PIN.'],
            'staffAccountSelect': ['رقم المستخدم', 'الرقم الذي سلّمه لك مدير الإدارة. كل مستخدم له رقم ورمز خاص.', 'User number', 'The number given to you by the Director.'],
            'headerAppIconImg': ['أيقونة التطبيق', 'اضغط لمعاينة أيقونة التطبيق الرسمية.', 'App icon', 'Tap to preview the official app icon.']
        };
        function hintFor(id) { const h = INFO_HINTS[id]; if (!h) return null; return currentLang === 'ar' ? [h[0], h[1]] : [h[2], h[3]]; }
        function applyInfoHints() {
            Object.keys(INFO_HINTS).forEach(id => {
                const el = document.getElementById(id); if (!el) return;
                const host = el.closest('button, [onclick], #liveNetStatusBadge, span') || el;
                const h = hintFor(id); if (!h) return;
                host.setAttribute('data-info', h[0] + '||' + h[1]); host.setAttribute('title', h[0] + ' — ' + h[1]);
            });
            document.querySelectorAll('#appMainHeader button, #moreMenuPanel button').forEach(b => {
                if (b.hasAttribute('data-info') && !b.hasAttribute('data-info-auto')) return;
                if (b.classList.contains('mm-tile') || b.querySelector('.i18n') || b.classList.contains('mm-iconbtn')) return;
                const d = b.querySelector('.kah-desc'); const lab = b.querySelector('span > span:not(.kah-desc)') || b.querySelector('span'); const t = (lab || b).textContent.trim();
                if (d && d.textContent.trim()) { b.setAttribute('data-info-auto', '1'); b.setAttribute('data-info', t + '||' + d.textContent.trim()); b.setAttribute('title', t + ' — ' + d.textContent.trim()); }
            });
            const lo = document.querySelector('#appMainHeader button[onclick^="logoutAllUsers"]');
            if (lo) { const t = currentLang === 'ar' ? ['خروج آمن', 'يُنهي جلستك ويقفل النظام. يُسجَّل الخروج في سجل التدقيق.'] : ['Secure sign-out', 'Ends your session and locks the system.']; lo.setAttribute('data-info', t.join('||')); lo.setAttribute('title', t.join(' — ')); }
            const lang = document.querySelector('#securityLockGate button[onclick^="toggleLanguage"]');
            if (lang) lang.setAttribute('title', currentLang === 'ar' ? 'تبديل لغة الواجهة بين العربية والإنجليزية' : 'Switch interface language');
        }
        (function setupInfoLongPress() {
            let timer = null;
            const start = e => {
                const host = e.target.closest && e.target.closest('[data-info]'); if (!host) return;
                clearTimeout(timer);
                timer = setTimeout(() => { const [t, d] = host.getAttribute('data-info').split('||'); showToast(t, d, 'fa-circle-info', 'amber'); }, 550);
            };
            const stop = () => clearTimeout(timer);
            document.addEventListener('touchstart', start, { passive: true });
            ['touchend', 'touchmove', 'touchcancel', 'mouseup'].forEach(ev => document.addEventListener(ev, stop, { passive: true }));
        })();

        // ===== طبقة الترجمة الشاملة للإنجليزية (تكمل القاموس الأساسي وتغطي كل النصوص) =====
        const EN_MAP = {
            'تعذّر تحميل النظام': 'The system could not be loaded',
            'تأكد من اتصال الإنترنت ثم أعد فتح الرابط، أو افتحه من Safari مباشرة.': 'Check your internet connection, then reopen the link (or open it directly in Safari).',
            'إعادة المحاولة': 'Try again',
            'اكتب رأيك': 'Write your opinion',
            'صورة المستخدم': 'User photo',
            'المتصلون والإحصائيات': 'Online users & stats',
            'سجل الزوار والآراء': 'Guestbook & feedback',
            'إخفاء الخريطة': 'Hide the map',
            'إظهار الخريطة': 'Show the map',
            'شرح النظام وطريقة التثبيت': 'User guide & install steps',
            'إدارة المستخدمين': 'User management',
            'موقعك': 'Your location',
            'قمر صناعي': 'Satellite',
            'تحديث موقعي': 'Refresh my location',
            '☀️ الوردية الأولى (الصباح)': '☀️ 1st Shift (Morning)',
            '🌇 الوردية الثانية (المساء)': '🌇 2nd Shift (Evening)',
            '🌙 الوردية الثالثة (الليلية)': '🌙 3rd Shift (Night)',
            'التقارير الدورية والسجل الدائم للطلبات المنتهية والنشطة': 'Periodic reports & permanent log of completed and active orders',
            'تصدير سجل العمليات الموثق إلى ملف Excel (CSV يدعم العربية) أو تقرير PDF رسمي للطباعة والاعتماد': 'Export the documented operations log to Excel (CSV) or an official PDF report for printing and approval',
            'تصدير لتقرير Excel (CSV)': 'Export Excel report (CSV)',
            'تصدير وطباعة تقرير PDF رسمي': 'Export & print official PDF report',
            '📊 السجل الدائم لكافة الطلبات الموثقة (النشطة والمنتهية)': '📊 Permanent log of all documented orders (active & completed)',
            'رقم الطلب': 'Order No.', 'التوقيت': 'Time', 'المهمة (دون بيانات مرضى)': 'Task (no patient data)',
            'من ← إلى': 'From → To', 'السائق والمركبة': 'Driver & vehicle', 'منفّذ الإجراء': 'Performed by', 'الحالة والتقييم': 'Status & rating',
            'شرح النظام بالكامل وطريقة تثبيته على الجوال': 'Full system guide and how to install it on your phone',
            'دليل مبسّط: الأدوار، إنشاء الطلب وقبوله، التنبيهات، وتثبيت التطبيق على الآيفون والأندرويد بزر المشاركة.': 'A simple guide: roles, creating and accepting orders, alerts, and installing the app on iPhone and Android.',
            'فتح الدليل': 'Open the guide',
            'أيقونة التطبيق الرسمية للجوال': 'Official mobile app icon',
            'تم تصميم أيقونة التطبيق الرسمية بهوية تجمع جدة الصحي الأول ومستشفى الملك عبدالعزيز وإدارة الحركة والمواصلات.': 'The official app icon carries the identity of Jeddah First Health Cluster, King Abdulaziz Hospital and the Transport & Mobility Department.',
            'معاينة أيقونة التطبيق': 'Preview the app icon',
            'مشاركة النظام': 'Share the system',
            'مشاركة رابط النظام مع بقية المستخدمين.': 'Share the system link with other users.',
            'نسخ ومشاركة النظام': 'Copy & share the system',
            '🔔 نغمة 1': '🔔 Tone 1', '🎵 نغمة 2': '🎵 Tone 2', 'نغمة 1': 'Tone 1', 'نغمة 2': 'Tone 2',
            'صوت عالي': 'High', 'معتدل': 'Medium', 'منخفض': 'Low',
            'معاينة': 'Preview', 'سماع نغمة الطلب': 'Play order tone',
            'اشرح باختصار سبب الرفض (يصل لمشرف وحدة السائقين):': 'Briefly explain the reason for declining (sent to the drivers supervisor):',
            'من يستخدم النظام الآن، وسجل الدخول باليوم والشهر والسنة': 'Who is using the system now, and the login log by day, month and year',
            '🟢 المتصلون الآن': '🟢 Online now', '📊 السجل والإحصائيات': '📊 Log & statistics',
            'يوم': 'Day', 'شهر': 'Month', 'سنة': 'Year', 'تحديث': 'Refresh', 'توزيع الدخول': 'Login distribution',
            'حسب المستخدم': 'By user', 'آخر عمليات الدخول (حتى 120)': 'Latest logins (up to 120)',
            'انطباعات من اطّلعوا على البرنامج — تظهر بعد اعتماد المدير أو مساعده': 'Impressions from those who viewed the program — shown after approval by the Director or Assistant',
            'اكتب رأيك وانطباعك عن البرنامج': 'Write your opinion about the program',
            'إرسال للاعتماد': 'Send for approval', 'بانتظار اعتمادك': 'Awaiting your approval', 'الآراء المعتمدة': 'Approved feedback',
            'لا توجد آراء معتمدة بعد. كن أول من يشاركنا انطباعه.': 'No approved feedback yet. Be the first to share your impression.',
            'إنشاء حساب، حظر، إيقاف مؤقت، أو حذف نهائي': 'Create an account, block, suspend temporarily, or delete permanently',
            'طلب إنشاء مستخدم جديد': 'Create a new user',
            'المدير المناوب (بوابة الطوارئ)': 'Duty Manager (ER gate)', 'سائق': 'Driver', 'مشرف وحدة السائقين': 'Drivers unit supervisor',
            'مشرف أسطول السيارات': 'Fleet supervisor', 'إداري (إحصائيات)': 'Admin (statistics)', 'زائر (اطلاع فقط)': 'Visitor (view only)',
            'الرمز السري:': 'PIN:', 'إنشاء المستخدم': 'Create user',
            'الاسم الكامل': 'Full name', 'الإدارة التي يتبع لها': 'Department', 'المسمى الوظيفي': 'Job title',
            "جدول قسم الحركة والمواصلات — نوفمبر 2026م": "Transport & Mobility Section roster — November 2026",
            "من 01/11/2026م إلى 09/12/2026م": "From 01/11/2026 to 09/12/2026",
            "• يُمنع خروج أي سيارة إلا بمهمة عمل رسمية، وتُسجَّل في سجل الحركة وأمر المهمة.": "• No vehicle may leave without an official work mission, recorded in the movement log and mission order.",
            "• الالتزام بنظام «حيّاك» لكل الورديات.": "• All shifts must comply with the “Hayyak” attendance system.",
            "رئيس القسم: أ. يوسف محمد خيري": "Head of Section: Mr. Yousef Mohammed Khairi",
            "يوسف محمد خيري": "Yousef Mohammed Khairi",
            "خالد المولد": "Khaled Al-Mowalad",
            "علي صالح القرني": "Ali Saleh Al-Qarni",
            "عبدالعزيز المالكي": "Abdulaziz Al-Maliki",
            "عبدالعزيز العامري": "Abdulaziz Al-Amri",
            "عائض عوض القرني": "Ayedh Awad Al-Qarni",
            "فهد عطاالله القرشي": "Fahad Atallah Al-Qurashi",
            "أ. عائض عوض القرني": "Mr. Ayedh Awad Al-Qarni",
            "أ. يوسف محمد خيري": "Mr. Yousef Mohammed Khairi",
            "ص. ريم عبد الحفيظ محجوب": "Ph. Reem Abdulhafeez Mahjoub",
            "أ. فهد سعد القرني": "Mr. Fahad Saad Al-Qarni",
            "د. هاني سراج الجدلي": "Dr. Hani Siraj Al-Jadali",
            "المسؤوليات 3.1–3.5": "Responsibilities 3.1–3.5",
            "الإجراء 4.3–4.5": "Procedure 4.3–4.5",
            "الإجراء 4.7": "Procedure 4.7",
            "النموذج 5.1 وملاحظة الجدول": "Form 5.1 & roster note",
            "الهدف 2.4": "Objective 2.4",
            "الإجراء 4.10": "Procedure 4.10",
            "لا يوجد ملاحظات": "No remarks",
            "المركبة بحالة جيدة": "Vehicle in good condition",
            "المركبة بحالة جيدة مع ملاحظات": "Good condition with remarks",
            "بحاجة لإصلاحات متعددة: مقصات ومساعدات، تهريب بالمكينة، فلاتر، بطارية، ومقاعد": "Needs multiple repairs: suspension and shocks, engine leak, filters, battery and seats",
            "يجب تكهين السيارة — أعطالها كثيرة وموديلها قديم": "Scrapping recommended — frequent faults and old model",
            "الماكينة تالفة": "Engine damaged",
            "المركبة لا تعمل": "Vehicle not working",
            "كثيرة الأعطال": "Frequent faults",
            "يجب تكهين السيارة — موديلها قديم": "Scrapping recommended — old model",
            "السيارة لا تعمل: عطل بالجيربوكس والمكيف والكلتش والدركسون والكويلات والدينمو والبطارية": "Not working: gearbox, AC, clutch, steering, coils, alternator and battery faults",
            "الأبواب الخلفية مكسورة، التكييف الخلفي عطلان، بطارية": "Rear doors broken, rear AC faulty, battery",
            "بوابة الطلبات": "Requests Portal",
            "طلبات الإسناد": "Assignment requests",
            "طلبات تأمين المركبات": "Vehicle requests",
            "نوع الإسناد:": "Assignment type:",
            "إسناد استلام": "Pickup assignment",
            "إسناد تسليم": "Delivery assignment",
            "يصل هذا الطلب إلى مشرف وحدة أسطول السيارات لاعتماده وتأمين المركبة.": "This request goes to the fleet supervisor for approval and vehicle assignment.",
            "الإدارة / الجهة الطالبة:": "Requesting department / unit:",
            "الغرض:": "Purpose:",
            "الوجهة:": "Destination:",
            "التاريخ:": "Date:",
            "من الساعة:": "From:",
            "إلى الساعة:": "To:",
            "عدد الركاب:": "Passengers:",
            "نوع المركبة:": "Vehicle type:",
            "السائق:": "Driver:",
            "المسؤول ورقم التواصل:": "Contact person & phone:",
            "مهمة عمل رسمية": "Official work mission",
            "نقل منسوبين": "Staff transport",
            "مراسلات": "Correspondence",
            "مناسبة / زيارة رسمية": "Event / official visit",
            "رحلة / برنامج": "Trip / program",
            "مطار": "Airport",
            "أي مركبة متاحة": "Any available",
            "سيارة صغيرة": "Small car",
            "جيب": "SUV",
            "فان": "Van",
            "باص": "Bus",
            "بكب / ثلاجة": "Pickup / refrigerated",
            "مع سائق من الإدارة": "With a department driver",
            "بدون سائق (يستلمها موظف الجهة)": "Without driver (unit employee drives)",
            'حظر': 'Block', 'الأرشيف': 'Archive', 'حذف سجل الرحلات': 'Delete trip records', 'تصلك الطلبات فوراً': 'Receiving orders', 'اضغط للإيقاف': 'Tap to stop', 'سجل المحذوفات': 'Trash', 'طلبات السنوات السابقة تُنقل إليه تلقائياً': "Previous years' orders move here automatically", 'تُنقل طلبات كل سنة ميلادية إليه تلقائياً بعد نهايتها، وتبدأ التقارير السنة الجديدة من الصفر': 'Each calendar year’s orders move here automatically after it ends; reports start the new year from zero', 'بوابة إسناد المهمات': 'Task Assignment Portal', 'لتقديم طلبات إسناد مهمة وللسائق المسندة إليه': 'To submit task assignment requests, and for the assigned driver', 'طالب خدمة / مدير مناوب (بوابة الطلبات)': 'Requester / duty manager (Requests portal)', 'أدخل رقم المستخدم والرمز السري للبدء': 'Enter your user number and PIN to start', 'السياسة العامة المعتمدة لقسم الحركة والمواصلات، والهيكل التنظيمي، وكيف تطبّقها المنصة.': 'The approved general policy of the Transport & Mobility Section, its org structure, and how the platform applies it.', 'عرض السياسات': 'View policy', 'جدول الموظفين بالقسم': 'Section staff roster', 'جدول إسناد المهمات': 'Task assignment schedule', 'جدول المهمات': 'Task schedule', 'تحميل الجدول كصورة / مشاركة في واتساب': 'Download schedule image / share on WhatsApp', 'جدول الموظفين بالقسم (أيام العمل والراحة) وجدول المهمات (المناوب المكلف بإيصال العينات والمستلزمات)': 'Section staff roster (work/off days) and task assignment schedule (on-duty staff for samples & supplies)', 'السياسات والهيكل التنظيمي': 'Department policy & structure', 'السياسة العامة والهيكل التنظيمي لمنصة ودّيها': 'Waddiha platform policy & organization model', 'السياسات العامة والهيكل التنظيمي': 'General policy & org structure', 'قسم الحركة والمواصلات — AD/Transportation/001': 'Transport & Mobility Section — AD/Transportation/001', 'سياسة القسم المعتمدة وهيكله': 'Approved section policy & structure', 'الجهة والتقرير الفني': 'Unit & technical report', 'بيانات المركبة': 'Vehicle data', 'مراسلات خارجية رسمية': 'Official external correspondence', 'نقل فنيي عينات الدم': 'Blood-sample technicians transport', 'مواصلات للمطار (ساكنو سكن المستشفى)': 'Airport transport (hospital housing residents)', 'رحلة / برنامج لمنسوبي المستشفى': 'Staff trip / program', 'رقم أمر المهمة (إن وُجد)': 'Mission order number (if any)', 'الحركة والمواصلات': 'Transport & Mobility', 'مركز الفضيلة': 'Al-Fadeela Center', 'الأمن': 'Security', 'نبذة المنصة • السياسات • الأيقونة • المشاركة': 'About • Policy • Icon • Share', 'إدارة الجداول والإجازات': 'Manage schedules & leaves', 'للمدير ومساعده — تظهر التعديلات لجميع المستخدمين': 'Director & Assistant only — changes apply to everyone', 'جداول المناوبات المعتمدة — تتجدد تلقائياً': 'Approved duty schedules — auto-renewing', 'إصدار أرقام ورموز جديدة لجميع الحسابات': 'Issue new numbers & PINs for all accounts', 'نسخ الكل': 'Copy all', 'تنزيل البطاقات للطباعة': 'Download printable cards', 'رقم ورمز جديد': 'New number & PIN', 'نسخ البيانات': 'Copy details', 'رفع الحظر': 'Unblock', 'إيقاف مؤقت': 'Suspend', 'إلغاء الإيقاف': 'End suspension', 'حذف نهائي': 'Delete permanently',
            'حساب إدارة — محمي': 'Management account — protected', 'نشط': 'Active', 'محظور': 'Blocked', 'مدة الإيقاف:': 'Suspension period:',
            'يوم': 'Day', '3 أيام': '3 days', 'أسبوع': 'Week', 'إلغاء': 'Cancel',
            'لا يوجد مستخدمون.': 'No users.', 'جارٍ التحميل…': 'Loading…',
            'دليل سريع لكل مستخدم': 'A quick guide for every user', 'نسخ ومشاركة رابط النظام': 'Copy & share the system link', 'إغلاق': 'Close',
            'إنشاء طلب نقل جديد': 'Create a new transport order',
            'يُرسل بنغمة تأكيد خفيفة للمرسل ويفتح شاشة استلام متواصلة للمستقبل': 'Sent with a light confirmation tone and rings full-screen on the receiver',
            'تسليم مهمة': 'Hand over task', 'استلام مهمة': 'Pick up task', 'نوع المهمة:': 'Task type:',
            'المدة الزمنية المتوقعة:': 'Expected duration:', 'عاجل': 'Urgent', 'ربع ساعة': 'Quarter hour', 'نصف ساعة': 'Half an hour', '45 دقيقة': '45 min', 'ساعة': '1 hour',
            'أدوية': 'Medications', 'أخرى…': 'Other…', 'حدّد العينة أو المستلزم أو الطلب...': 'Specify the sample, supply or request...',
            'اسم المدير المناوب (قسم الطوارئ):': 'Duty Manager name (ER):',
            'من (جهة الطلب / المرسل):': 'From (requesting party / sender):',
            '🏥 الطوارئ - المدير المناوب': '🏥 ER - Duty Manager', '👤 طلبات أفراد': '👤 Individual requests', '🏢 إدارة الحركة والمواصلات': '🏢 Transport & Mobility Dept.',
            'المدة الزمنية المتوقعة (دقائق):': 'Expected duration (minutes):',
            '⏱️ 5 دقائق (حرج STAT)': '⏱️ 5 min (critical STAT)', '⏱️ 8 دقائق (قياسي)': '⏱️ 8 min (standard)', '⏱️ 12 دقيقة': '⏱️ 12 min', '⏱️ 15 دقيقة': '⏱️ 15 min',
            '👤 اسم المدير المناوب (قسم الطوارئ):': '👤 Duty Manager name (ER):',
            'تفاصيل جهة الاستلام / اسم صاحب الطلب:': 'Receiving party details / requester name:',
            'نوع العينة أو المستلزم / الطلب:': 'Sample / supply / request type:',
            'عينات سموم وكيمياء شرعية عاجلة': 'Urgent toxicology & forensic chemistry samples',
            'طلب استلام طرد / مستلزمات طبية': 'Parcel / medical supplies pickup',
            'وحدات دم وبلازما (بنك الدم)': 'Blood & plasma units (blood bank)',
            'مستلزمات طبية وجراحية عاجلة': 'Urgent medical & surgical supplies',
            'طلب نقل أفراد / مهمة رسمية': 'Staff transport / official mission',
            'إلى (الجهة المستلمة):': 'To (receiving facility):',
            'مختبر السموم والكيمياء الطبية': 'Toxicology & Medical Chemistry Lab',
            'مستشفى شرق جدة': 'East Jeddah Hospital', 'مستشفى الثغر بجدة': 'Al-Thagher Hospital, Jeddah',
            'مدينة الملك عبدالعزيز الطبية بجدة': 'King Abdulaziz Medical City, Jeddah',
            'مستشفى الملك فيصل التخصصي بجدة': 'King Faisal Specialist Hospital, Jeddah',
            'مستشفى القوات المسلحة بالحرس الوطني بجدة': 'National Guard Armed Forces Hospital, Jeddah',
            'مستشفى الملك فهد العسكري بجدة': 'King Fahad Armed Forces Hospital, Jeddah',
            'مستشفى الملك فهد العام (تجمع جدة الصحي الأول) بجدة': 'King Fahad General Hospital (Jeddah First Health Cluster)',
            'تجمع جدة الصحي الثاني بجدة': 'Jeddah Second Health Cluster', 'مجمع الملك عبدالله الطبي بجدة': 'King Abdullah Medical Complex, Jeddah',
            'مدينة الملك عبدالله الطبية بمكة المكرمة': 'King Abdullah Medical City, Makkah',
            'مركز الأسنان التخصصي بحي النزهة': 'Specialized Dental Center, Al-Nuzha', 'مركز الأسنان التخصصي بالسليمانية': 'Specialized Dental Center, Al-Sulaymaniyah',
            'مطار الملك عبدالعزيز بجدة': 'King Abdulaziz Airport, Jeddah', 'جهات أخرى…': 'Other…',
            'فتح مربع اختياري قبل إرسال الطلب (ملاحظات / رقم تحويلة)': 'Open an optional box before sending (notes / extension number)',
            'إرسال الطلب الآن': 'Send the order now',
            'اكتب اسم المدير المناوب في قسم الطوارئ...': 'Type the ER duty manager name...',
            'اكتب اسم الموظف أو القسم...': 'Type the employee or department name...',
            'اكتب اسم الجهة المستلمة...': 'Type the receiving facility name...',
            'اكتب أي ملاحظة اختيارية أو توجيه للسائق قبل إرسال الطلب...': 'Type any optional note or instruction for the driver before sending...',
            'مثال: السيارة معطلة / خارج الوردية / في مهمة أخرى': 'e.g. vehicle out of order / off shift / on another mission',
            'اسمك (اختياري)': 'Your name (optional)', 'ما رأيك في البرنامج؟ وما انطباعك بعد الاطلاع عليه؟': 'What do you think of the program? What is your impression?',
            'اكتب اسمك أو القسم...': 'Type your name or department...', 'اشرح تفاصيل طلب الدعم أو الشكوى أو الاستفسار...': 'Describe your support request, complaint or inquiry...',
            'رقم المستخدم': 'User number',
            'تجمع جدة الصحي الأول • مستشفى الملك عبدالعزيز': 'Jeddah First Health Cluster • King Abdulaziz Hospital',
            'مقدمة منصة ودّيها': 'Introduction to Waddiha',
            'تُعد «منصة ودّيها لإدارة الحركة والمواصلات» بمستشفى الملك عبدالعزيز بجدة (تجمع جدة الصحي الأول) نقلة نوعية في أتمتة وحوكمة عمليات نقل العينات المخبرية الحرجة، ووحدات الدم، وعينات السموم، والمستلزمات الطبية، وطلبات الاستلام والأفراد على مدار الساعة (24/7).': 'The “Waddiha — Transportation & Mobility Management Platform” at King Abdulaziz Hospital, Jeddah (Jeddah First Health Cluster) is a qualitative leap in automating and governing the transport of critical lab samples, blood units, toxicology samples, medical supplies, pickups and staff — around the clock (24/7).',
            '⚡ استجابة فورية وتقييم الخدمة': '⚡ Instant response & service rating',
            'تنبيه فوري عند استقبال الطلب مع احتساب المدة الزمنية وإمكانية تقييم جودة الخدمة من قِبل طالب الخدمة.': 'Instant alert on receiving an order, with elapsed-time tracking and the ability for the requester to rate service quality.',
            '🛡️ حوكمة الصلاحيات والأمان': '🛡️ Access governance & security',
            'دخول بحساب شخصي لكل موظف، وصلاحيات تُفرض من الخادم، وسجل تدقيق للعمليات.': 'Personal sign-in for every employee, server-enforced permissions and an audit log of operations.',
            'الجهة المشرفة والمشغلة للنظام:': 'Supervising & operating body:',
            'إدارة الحركة والمواصلات — مستشفى الملك عبدالعزيز بجدة': 'Transport & Mobility Department — King Abdulaziz Hospital, Jeddah',
            'منشئ النظام: فهد بن عطاالله القرشي': 'System founder: Fahad bin Atallah Al-Qurashi',
            'إغلاق المقدمة': 'Close introduction',
            'أيقونة التطبيق الرسمية': 'Official app icon',
            'هوية تجمع جدة الصحي الأول — إدارة الحركة والمواصلات': 'Identity of Jeddah First Health Cluster — Transport & Mobility Dept.',
            'تجمع جدة الصحي الأول • مستشفى الملك عبدالعزيز بجدة': 'Jeddah First Health Cluster • King Abdulaziz Hospital, Jeddah',
            'إدارة الحركة والمواصلات': 'Transport & Mobility Department',
            'نقل آمن .. خدمة متميزة .. صحة أفضل': 'Safe transport .. Distinguished service .. Better health',
            'الحماية والأمان في المنصة': 'Platform security & protection',
            'حماية البوابة ضد التخمين': 'Gate brute-force protection',
            'قفل تلقائي للبوابة لمدة 60 ثانية مع إنذار صوتي عند إدخال الرمز السري خطأ 3 مرات متتالية.': 'Automatic 60-second gate lock with an audible alarm after 3 consecutive wrong PIN entries.',
            'فلترة وتعقيم المدخلات (XSS Shield)': 'Input filtering & sanitization (XSS Shield)',
            'فحص وتعقيم جميع الحقول النصية لمنع حقن الأكواد الخبيثة أو التلاعب ببيانات الطلبات.': 'All text fields are checked and sanitized to prevent malicious code injection or tampering with order data.',
            '📋 سجل الرصد الأمني (Security Audit Log):': '📋 Security Audit Log:',
            'مركز الدعم الفني والبلاغات': 'Technical support & reports center',
            'تصل إلى صندوق الشكاوى لدى المدير ومساعده داخل المنصة': 'Delivered to the Director’s and Assistant’s in-app inbox',
            'اسم المرسل / القسم:': 'Sender / department:', 'تصنيف الطلب:': 'Request category:',
            '🛠️ دعم فني في النظام': '🛠️ Technical support', '📍 مشكلة في الخريطة أو GPS': '📍 Map or GPS issue',
            '⚠️ شكوى تشغيلية': '⚠️ Operational complaint', '💡 استفسار أو مقترح': '💡 Inquiry or suggestion',
            'الأهمية:': 'Priority:', '🚨 عاجل': '🚨 Urgent', '⚡ متوسط': '⚡ Medium', '📋 اعتيادي': '📋 Routine',
            'تفاصيل الرسالة / البلاغ:': 'Message / report details:', 'إرسال للمدير': 'Send to the Director',
            'خاص بمدير الإدارة ومساعده فقط': 'For the Director and Assistant only',
            'صندوق البريد واستقبال الشكاوى والاستفسارات الحقيقية': 'Inbox for real complaints and inquiries',
            'تغيير سمة الألوان': 'Change color theme', 'اتصال مباشر': 'Call directly', 'واتساب مباشر': 'WhatsApp directly',
            'صوت عالي (100%)': 'High volume (100%)', 'صوت معتدل (60%)': 'Medium volume (60%)', 'صوت منخفض (25%)': 'Low volume (25%)',
            'تجربة النغمة ومستوى الصوت المختار': 'Test the selected tone and volume',
            'أيقونة التطبيق الرسمية — اضغط للمعاينة أو التخصيص': 'Official app icon — tap to preview',
            'الوردية الأولى (الصباح)': '1st Shift (Morning)',
            'الجدول الرسمي للمناوبين المكلفين بإيصال العينات الطبية (مركز السموم ومستلزمات المستشفى) — بداية السريان: الأحد 8 نوفمبر 2026م': 'Official schedule of on-duty staff assigned to deliver medical samples (Toxicology Center and hospital supplies) — effective from Sunday 8 November 2026',
            'الأسبوع / Week': 'Week',
            'الأحد Sun': 'Sun', 'الاثنين Mon': 'Mon', 'الثلاثاء Tue': 'Tue', 'الأربعاء Wed': 'Wed', 'الخميس Thu': 'Thu', 'الجمعة Fri': 'Fri', 'السبت Sat': 'Sat',
            'الأسبوع الأول (08/11 - 14/11)': 'Week 1 (08/11 - 14/11)', 'الأسبوع الثاني (15/11 - 21/11)': 'Week 2 (15/11 - 21/11)',
            'الأسبوع الثالث (22/11 - 28/11)': 'Week 3 (22/11 - 28/11)', 'الأسبوع الرابع — إعادة الدورة (29/11 - 05/12)': 'Week 4 — cycle restarts (29/11 - 05/12)',
            'إفادة وتوجيه للسادة المسؤولين، المديرين المناوبين، والكادر الطبي والتمريضي: الموظف الموضح اسمه ورقم جواله في كل تاريخ أعلاه هو المناوب الرسمي المستلم في الوردية الأولى (الصباح: 07:30 - 15:30) والمكلف بتأمين حركة المركبات وإيصال العينات الطبية الطارئة (مركز السموم والمختبرات المرجعية) ومستلزمات المستشفى.': 'Notice to officials, duty managers and medical & nursing staff: the employee named (with phone number) on each date above is the official on-duty receiver for the 1st shift (morning: 07:30 - 15:30), assigned to secure vehicle movement and deliver urgent medical samples (Toxicology Center and reference labs) and hospital supplies.',
            'لا توجد طلبات مسجلة في السجل الدائم حالياً (0 طلبات).': 'No orders in the permanent log yet (0 orders).',
            'الصباح (07:30 - 15:30)': 'Morning (07:30 - 15:30)', 'المساء (15:30 - 23:30)': 'Evening (15:30 - 23:30)', 'الليلية (23:30 - 07:30)': 'Night (23:30 - 07:30)',
            'جيدة': 'Good', 'غير جيدة': 'Fair', 'عطلانة': 'Out of order',
            'المدير المناوب — قسم الطوارئ (إنشاء ومتابعة وتقييم الطلبات)': 'Duty Manager — ER (create, track and rate orders)',
            'زائر / مستعرض (اطلاع على الجداول والمنظومة دون أرقام شخصية)': 'Visitor / viewer (schedules and system, no personal numbers)',
            'السائق المناوب (استقبال وتنفيذ الطلبات الميدانية)': 'On-duty driver (receive and carry out field orders)',
            'تم إيقاف الدخول مؤقتاً بعد 3 محاولات خاطئة': 'Sign-in paused after 3 wrong attempts',
            'تم رصد 3 محاولات خاطئة. يرجى الانتظار': '3 wrong attempts detected. Please wait',
            'ثانية.': 'seconds.',
            'نبذة عن المنصة وكلمات القيادة': 'About the platform & leadership messages', 'مقدمة منصة ودّيها، وكلمة مدير إدارة الحركة والمواصلات، وكلمة مؤسس المنصة.': 'Introduction to the system, plus messages from the Transport & Mobility Director and the platform founder.', 'قراءة النبذة': 'Read more', 'مؤسس منصة ودّيها: أ. فهد بن عطاالله القرشي': 'Platform founder & general supervisor: Mr. Fahad bin Atallah Al-Qurashi',
            'صورتك الشخصية في النظام': 'Your personal photo in the system', 'من يستخدم النظام الآن وإحصائيات الدخول': 'Who is using the system now + login stats', 'آراء الزوار المعتمدة': 'Approved visitor feedback', 'إظهار أو إخفاء الخريطة': 'Show or hide the tracking map', 'دليل الاستخدام وطريقة التثبيت': 'User guide & install steps', 'إنشاء وحظر وحذف الحسابات': 'Create, block or delete accounts', 'أرسل مشكلة أو اقتراحاً للمدير': 'Report an issue to the Director', 'رسائل الدعم الواردة': 'Incoming support messages', 'تغيير مظهر ألوان النظام': 'Change the app colors', 'حالة الحماية والتشفير': 'Security & encryption status', 'تبديل لغة الواجهة': 'Switch interface language',
            'متصل الآن': 'Online now',
            'عينات دم وغازات دم حرجة (STAT)': 'Critical blood & blood-gas samples (STAT)',
            'الطوارئ - المدير المناوب': 'ER - Duty Manager',
            'مركز السموم والكيمياء الطبية': 'Toxicology & Medical Chemistry Center',
            'إدارة الحركة والمواصلات | Transportation & Mobility': 'Transportation & Mobility Management',
            'الوردية الأولى (الصباح) | 1st Shift (Morning) • 07:30 - 15:30 (07:30 AM - 03:30 PM)': '1st Shift (Morning) • 07:30 - 15:30 (07:30 AM - 03:30 PM)'
        };
        const PLATE_EN = { 'ا': 'A', 'أ': 'A', 'ب': 'B', 'ح': 'J', 'د': 'D', 'ر': 'R', 'س': 'S', 'ص': 'X', 'ط': 'T', 'ع': 'E', 'ق': 'G', 'ك': 'K', 'ل': 'L', 'م': 'Z', 'ن': 'N', 'هـ': 'H', 'ه': 'H', 'و': 'U', 'ى': 'V', 'ي': 'V' };
        function plateToEn(txt) { return txt.replace(/((?:[؀-ۿ]ـ?\s?){2,3})(\d{3,4})/g, (m, l, d) => l.trim().split(/\s+/).map(c => PLATE_EN[c] || c).join(' ') + ' ' + d); }
        const EN_WORDS = { 'هونداي': 'Hyundai', 'فان': 'Van', 'مازدا': 'Mazda', 'اكس': 'X', 'فورد': 'Ford', 'اكسبدشين': 'Expedition', 'شفرلايت': 'Chevrolet', 'كروز': 'Cruze', 'ونيت غماره': 'Double-cab', 'ميستوبيشي': 'Mitsubishi', 'جيب': 'SUV', 'دباب': 'Scooter', 'سوزوكي': 'Suzuki', 'دايهاتسو': 'Daihatsu', 'اكس بلور': 'Explorer', 'باص': 'Bus', 'نيسان': 'Nissan', 'شاسيه': 'Chassis', 'برداه': 'Prado', 'بكب ثلاجه': 'Refrigerated pickup', 'ايسوزو': 'Isuzu', 'سطر': 'Line' };
        const EN_PATTERNS = [
            [/^(\d+) طلبات$/, (m) => m[1] + ' orders'], [/^(\d+) طلب$/, (m) => m[1] + ' orders'],
            [/^(\d+) د$/, (m) => m[1] + ' min'], [/^(\d+:\d+) دقائق$/, (m) => m[1] + ' min'], [/^(\d+) دقيقة$/, (m) => m[1] + ' min'],
            [/^(\d+)\. (.+)$/, (m) => { const r = enTranslate(m[2]); return m[1] + '. ' + (r == null ? m[2] : r.trim()); }],
            [/^محاولات خاطئة: (\d+)$/, (m) => 'Failed attempts: ' + m[1]],
            [/^رقم الدخول: (.*)$/, (m) => 'Login number: ' + m[1]],
            [/^موقوف حتى (.*)$/, (m) => 'Suspended until ' + m[1]],
            [/^صندوق القبول \((\d+)\)$/, (m) => 'Accepted box (' + m[1] + ')'],
            [/^صندوق الرفض بالشرح \((\d+)\)$/, (m) => 'Declined box (with reasons) (' + m[1] + ')'],
            [/^(\d+) ثانية\.?$/, (m) => m[1] + ' seconds.'],
            [/^الرمز السري غير صحيح! المحاولات المتبقية: (\d+)$/, (m) => 'Wrong PIN! Attempts left: ' + m[1]]
        ];
        let ENG_NAMES = null;
        function buildEngNames() { ENG_NAMES = {}; try { Object.values(staffAccountsDirectory).forEach(a => { if (a.arName && a.enName) { ENG_NAMES[a.arName] = a.enName; ENG_NAMES[a.arName.replace(/\s*\(.*\)$/, '').trim()] = a.enName.replace(/\s*\(.*\)$/, '').trim(); } }); driversRoster.forEach(d => { if (d.name && d.enName) ENG_NAMES[d.name] = d.enName; }); Object.values(permissionMatrix).forEach(m => { if (m.arName && m.enName) ENG_NAMES[m.arName] = m.enName; }); } catch (e) {} }
        const _origText = new WeakMap(); const _origAttr = new WeakMap();
        function enTranslate(str) {
            const t = str.trim(); if (!t || !/[؀-ۿ]/.test(t)) return null;
            if (/^[؀-ۿ\s]+\d{3,4}$/.test(t) && t.length < 16) return str.replace(t, plateToEn(t));
            const bi = t.match(/^[؀-ۿ()\s]+ \| ([A-Za-z0-9].+)$/); if (bi) return str.replace(t, bi[1]);
            let r = EN_MAP[t];
            if (r) return str.replace(t, r);
            if (t.indexOf(' — ') > 0) { const parts = t.split(' — ').map(x => EN_MAP[x.trim()] || (x.trim() === 'العربية' ? 'Arabic' : null) || x.trim()); if (parts.some((x, i) => x !== t.split(' — ')[i].trim())) return str.replace(t, parts.join(' — ')); }
            for (const [re, fn] of EN_PATTERNS) { const m = t.match(re); if (m) return str.replace(t, fn(m)); }
            const nm = (typeof ENG_NAMES !== 'undefined') && ENG_NAMES;
            if (nm) {
                const m2 = t.match(/^(.+?)\s*\([A-Za-z ]+\)$/); const core = m2 ? m2[1].trim() : t;
                if (nm[core]) return str.replace(t, nm[core]);
                const m3 = t.match(/^(.+?)\s*\((.+)\)$/); if (m3 && nm[m3[1].trim()] && EN_MAP[m3[2].trim()]) return str.replace(t, nm[m3[1].trim()] + ' (' + EN_MAP[m3[2].trim()] + ')');
            }
            for (const sep of [' ← ', ' \u2B05\uFE0F ', ' • ', ' — ']) {
                if (t.indexOf(sep) > 0) { const ps = t.split(sep); const tr = ps.map(x => { const r2 = enTranslate(x); return r2 == null ? x : r2.trim(); }); if (tr.some((x, i) => x !== ps[i])) return str.replace(t, tr.join(sep === ' ← ' || sep === ' \u2B05\uFE0F ' ? ' → ' : sep)); }
            }
            const pm = t.match(/^(.+?)\s*\((.+)\)$/);
            if (pm) { const x1 = enTranslate(pm[1]); const x2 = enTranslate(pm[2]); if (x1 != null || x2 != null) return str.replace(t, (x1 == null ? pm[1] : x1.trim()) + ' (' + (x2 == null ? pm[2] : x2.trim()) + ')'); }
            const em = t.match(/^([^\u0600-\u06FF\w]+)\s*(.+)$/u);
            if (em) { const x3 = enTranslate(em[2]); if (x3 != null) return str.replace(t, em[1] + ' ' + x3.trim()); }
            if (/^سطر \d+:/.test(t) || /^(هونداي|مازدا|فورد|شفرلايت|ونيت|جيب|دباب|دايهاتسو|اكس|باص|شاسيه|برداه|بكب|سوزوكي|ميستوبيشي|نيسان|ايسوزو|فان|كروز|اكسبدشين)/.test(t)) {
                let o = t; Object.keys(EN_WORDS).sort((a, b) => b.length - a.length).forEach(k => { o = o.split(k).join(EN_WORDS[k]); }); o = plateToEn(o);
                return str.replace(t, o);
            }
            return null;
        }
        let _i18nBusy = false;
        function translateNodeTree(root) {
            if (!root) return;
            if (currentLang === 'en') {
                _i18nBusy = true;
                try {
                    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; const nodes = [];
                    while ((n = w.nextNode())) nodes.push(n);
                    nodes.forEach(nd => {
                        const p = nd.parentElement; if (!p || p.tagName === 'SCRIPT' || p.tagName === 'STYLE' || p.closest('#cyberAuditLogList')) return;
                        const v = nd.nodeValue; if (!/[؀-ۿ]/.test(v)) return;
                        const tr = enTranslate(v);
                        if (tr != null && tr !== v) { _origText.set(nd, v); nd.nodeValue = tr; }
                    });
                    const els = root.querySelectorAll ? root.querySelectorAll('[placeholder],[title]') : [];
                    els.forEach(el => {
                        ['placeholder', 'title'].forEach(a => {
                            const v = el.getAttribute(a); if (!v || !/[؀-ۿ]/.test(v)) return;
                            let tr = enTranslate(v);
                            if (tr == null && a === 'title' && el.hasAttribute('data-info')) tr = null;
                            if (tr != null && tr !== v) { const o = _origAttr.get(el) || {}; o[a] = v; _origAttr.set(el, o); el.setAttribute(a, tr); }
                        });
                    });
                } finally { _i18nBusy = false; }
            }
        }
        function restoreArabicText() {
            _i18nBusy = true;
            try {
                const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
                while ((n = w.nextNode())) { const o = _origText.get(n); if (o != null) { n.nodeValue = o; _origText.delete(n); } }
                document.querySelectorAll('[placeholder],[title]').forEach(el => { const o = _origAttr.get(el); if (o) { Object.keys(o).forEach(a => el.setAttribute(a, o[a])); _origAttr.delete(el); } });
            } finally { _i18nBusy = false; }
        }
        let _i18nTimer = null;
        function scheduleTranslate() { clearTimeout(_i18nTimer); _i18nTimer = setTimeout(() => { if (currentLang === 'en') translateNodeTree(document.body); }, 60); }
        function applyFullLanguage() { if (!ENG_NAMES) buildEngNames(); if (currentLang === 'en') translateNodeTree(document.body); else restoreArabicText(); }
        (function setupI18nObserver() {
            try {
                new MutationObserver(muts => { if (_i18nBusy || currentLang !== 'en') return; if (!ENG_NAMES) buildEngNames(); scheduleTranslate(); })
                    .observe(document.body, { childList: true, subtree: true, characterData: true });
            } catch (e) {}
        })();


        // ===== طلبات تأمين المركبات للإدارات والجهات الأخرى (يستقبلها مشرف وحدة الأسطول) =====
        const VREQ_PURPOSES = [['mission', 'مهمة عمل رسمية', 'Official work mission'], ['staff', 'نقل منسوبين', 'Staff transport'], ['mail', 'مراسلات', 'Correspondence'], ['event', 'مناسبة / زيارة رسمية', 'Event / official visit'], ['trip', 'رحلة / برنامج', 'Trip / program'], ['airport', 'مطار', 'Airport'], ['other', 'أخرى', 'Other']];
        const VREQ_TYPES = [['any', 'أي مركبة متاحة', 'Any available'], ['car', 'سيارة صغيرة', 'Small car'], ['suv', 'جيب', 'SUV'], ['van', 'فان', 'Van'], ['bus', 'باص', 'Bus'], ['pickup', 'بكب / ثلاجة', 'Pickup / refrigerated']];
        const VREQ_HANDLERS = ['6070', '1020', '2030', '1010'];
        let vehicleRequests = []; let reqCategory = 'assign';
        function vLabel(list, k) { const x = list.find(i => i[0] === k); return x ? (currentLang === 'ar' ? x[1] : x[2]) : (k || ''); }
        function vStatus(st) {
            const ar = currentLang === 'ar';
            return st === 'approved' ? [ar ? '✓ تم قبول الطلب وتأمين المركبة' : '✓ Request accepted — vehicle assigned', 'bg-emerald-100 text-emerald-800'] : st === 'rejected' ? [ar ? '✗ تم رفض الطلب' : '✗ Request declined', 'bg-rose-100 text-rose-800'] : st === 'cancelled' ? [ar ? 'ملغى' : 'Cancelled', 'bg-slate-200 text-slate-600'] : st === 'done' ? [ar ? 'أُعيدت المركبة' : 'Vehicle returned', 'bg-sky-100 text-sky-800'] : [ar ? '⏳ بانتظار مشرف الأسطول' : '⏳ Awaiting fleet supervisor', 'bg-amber-100 text-amber-900'];
        }
        function setReqCategory(c) {
            reqCategory = c === 'vehicle' ? 'vehicle' : 'assign';
            const f = document.getElementById('newReqForm'); if (f) f.setAttribute('data-cat', reqCategory);
            ['assign', 'vehicle'].forEach(k => { const b = document.getElementById('reqCatBtn-' + k); if (b) b.className = 'flex-1 px-3 py-2.5 rounded-xl text-xs font-black cursor-pointer transition ' + (k === reqCategory ? 'bg-slate-900 text-white shadow' : 'bg-slate-100 text-slate-700'); });
            const vd = document.getElementById('vqDate'); if (vd && !vd.value) vd.value = numToIso(todayNum());
            const dp = document.getElementById('vqDept'); if (dp && !dp.value) { try { dp.value = (scheduleConfig && activeStaffMember && activeStaffMember.dept) || ''; } catch (e) {} }
        }
        async function submitVehicleRequest() {
            const g = id => sanitizeHtmlInput(((document.getElementById(id) || {}).value || '').trim());
            const dept = g('vqDept').slice(0, 60), purpose = g('vqPurpose'), dest = g('vqDest').slice(0, 80), date = g('vqDate'), from = g('vqFrom'), to = g('vqTo');
            const pax = Math.max(0, Math.min(99, parseInt(g('vqPax') || '0', 10) || 0)), vtype = g('vqType'), contact = g('vqContact').slice(0, 60);
            const note = g('formOptionalNote').slice(0, 300), missionOrderNo = g('formMissionOrder').slice(0, 30);
            if (dept.length < 2 || !date || !from) { showToast(currentLang === 'ar' ? 'أكمل اسم الإدارة/الجهة والتاريخ ووقت البداية' : 'Fill in the department, date and start time', '', 'fa-triangle-exclamation', 'amber'); return; }
            const id = generateCollisionFreeId('VR');
            const u = firebaseAuth && firebaseAuth.currentUser;
            const rec = { id, kind: 'vehicle', dept, purpose, dest, date, from, to, pax, vtype, contact, note, missionOrderNo, status: 'pending',
                createdByActor: activeStaffMember ? activeStaffMember.arName : '', createdByUid: u ? u.uid : '', createdAtMs: Date.now(), vehicleLine: 0, vehicleLabel: '', decidedBy: '', decidedAtMs: 0, reason: '' };
            try {
                if (firestoreDb) await firestoreDb.collection('kah_vehicle_requests').doc(id).set(rec);
                vehicleRequests = [rec].concat(vehicleRequests.filter(x => x.id !== id));
                ['vqDest', 'vqFrom', 'vqTo', 'vqPax', 'vqContact', 'formOptionalNote', 'formMissionOrder'].forEach(k => { const el = document.getElementById(k); if (el) el.value = ''; });
                closeNewRequestModal();
                logCyberEvent('طلب تأمين مركبة (#' + id + ') من ' + dept);
                playQuickSendConfirmationBeep();
                showToast(currentLang === 'ar' ? 'تم إرسال طلب تأمين المركبة ✓' : 'Vehicle request sent ✓', currentLang === 'ar' ? 'يصل إلى مشرف وحدة أسطول السيارات للاعتماد.' : 'Sent to the fleet supervisor for approval.', 'fa-car-side', 'teal');
                renderAll();
            } catch (e) { showToast(currentLang === 'ar' ? 'تعذّر الإرسال — تأكد من نشر القواعد الجديدة' : 'Failed — publish the new rules', (e && e.code) || '', 'fa-triangle-exclamation', 'rose'); }
        }
        // «جهة التواصل الآن» لطالبي الخدمة من خارج الإدارة: اسم ورقم السائق المناوب للوردية الحالية والورديتين التاليتين فقط + مشرف وحدة السائقين
        // يُنشرها أي منسوب للإدارة متصل — فلا تصل للحساب الخارجي بقية الأرقام ولا الجدول ولا الإجازات حتى تقنياً
        function rawPhoneOf(name) {
            const nz = x => normName(String(x || '').replace(/^(أ\.|د\.|م\.)\s*/, '').replace(/\s*\(.*\)\s*$/, '')).replace(/ئ/g, 'ي');
            const t = nz(name); if (!t) return '';
            try { const d = driversRoster.find(x => nz(x.name) === t); if (d && driverPhones[d.id]) return driverPhones[d.id]; } catch (e) {}
            const m = allScheduleStaff(); const k = Object.keys(m).find(x => m[x] && nz(x) === t);
            return k ? m[k] : '';
        }
        function dutySlotsAhead(count) {
            const order = ['morning', 'evening', 'night']; const start = { morning: [7, 30], evening: [15, 30], night: [23, 30] };
            let k = currentShiftKey(); let n = shiftDutyDay(k); const out = [];
            for (let i = 0; i < count; i++) {
                const iso = numToIso(n).split('-').map(Number); const st = start[k];
                const from = new Date(iso[0], iso[1] - 1, iso[2], st[0], st[1], 0, 0).getTime();
                const nm = escPlainName(assignCell(k, n).shown || '');
                out.push({ k, fromMs: from, toMs: from + 8 * 3600000, name: nm, phone: nm ? String(rawPhoneOf(nm) || '') : '' });
                const idx = order.indexOf(k); if (idx === 2) { k = 'morning'; n = n + 1; } else k = order[idx + 1];
            }
            return out;
        }
        function publishDutyDoc() {
            if (!firestoreDb || !isAuthenticated || isErReq() || isVisitorReadOnly()) return;
            let slots = []; try { slots = dutySlotsAhead(3); } catch (e) { return; }
            const supAcc = staffAccountsDirectory[ESC_SUP_ID] || {}; const supName = escPlainName(supAcc.arName || '').replace(/^(أ\.|د\.|م\.)\s*/, '');
            const sup = { name: supName, phone: String(rawPhoneOf(supName) || '') };
            const j = JSON.stringify({ slots, sup }); if (j === dutyPubJson) return; dutyPubJson = j;
            firestoreDb.collection('kah_schedule').doc('duty').set({ slots, sup, atMs: Date.now() }).catch(() => {});
        }
        function extDutyNow() {
            const d = extDutyDoc; if (!d || !Array.isArray(d.slots)) return null; const now = Date.now();
            return d.slots.find(x => x && now >= x.fromMs && now < x.toMs) || null;
        }
        setInterval(() => { try { publishDutyDoc(); } catch (e) {} try { if (isErReq()) renderErControlCard(); } catch (e) {} }, 5 * 60000); // تحديث تلقائي عند تبدّل الوردية
        function startVehicleRequestsListener() {
            if (!firestoreDb || String(activePermissionKey) === '8090') return;
            try {
                const vqExt = isErReq();
                const vq = vqExt ? (() => { const u = firebaseAuth && firebaseAuth.currentUser; return firestoreDb.collection('kah_vehicle_requests').where('createdByUid', '==', u ? u.uid : 'X').limit(80); })()
                    : firestoreDb.collection('kah_vehicle_requests').orderBy('createdAtMs', 'desc').limit(80);
                cloudUnsubs.push(vq.onSnapshot(snap => {
                    const prev = {}; vehicleRequests.forEach(r => { prev[r.id] = r.status; });
                    const arr = []; snap.forEach(d => arr.push(d.data())); if (vqExt) arr.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
                    const first = !vehicleRequests.length && !window.__vreqLoaded; window.__vreqLoaded = true;
                    vehicleRequests = arr;
                    if (!first && VREQ_HANDLERS.includes(String(activePermissionKey))) {
                        arr.filter(r => r.status === 'pending' && !prev[r.id]).forEach(r => {
                            playQuickSendConfirmationBeep();
                            showToast(currentLang === 'ar' ? '🚐 طلب تأمين مركبة جديد' : '🚐 New vehicle request', (r.dept || '') + ' — ' + (r.date || '') + ' ' + (r.from || ''), 'fa-car-side', 'amber');
                            try { triggerNativeBackgroundNotification('🚐 طلب تأمين مركبة', (r.dept || '') + ' — ' + (r.date || '')); } catch (e) {}
                        });
                    }
                    const me = activeStaffMember ? activeStaffMember.arName : '';
                    arr.filter(r => r.createdByActor === me && prev[r.id] === 'pending' && r.status !== 'pending').forEach(r => {
                        showToast(r.status === 'approved' ? (currentLang === 'ar' ? '✓ تم قبول طلب تأمين المركبة' : '✓ Your vehicle request was accepted') : (currentLang === 'ar' ? '✗ تم رفض طلب تأمين المركبة' : '✗ Your vehicle request was declined'), r.status === 'approved' ? (r.vehicleLabel || '') : (r.reason || ''), 'fa-car-side', r.status === 'approved' ? 'teal' : 'amber');
                    });
                    if (isAuthenticated) renderAll();
                }, () => {}));
            } catch (e) {}
        }
        function vreqCard(r, handler) {
            const ar = currentLang === 'ar'; const [st, cls] = vStatus(r.status);
            const line = (k, v) => v ? `<div><span class="text-slate-400">${k}</span> <b>${escHtml(v)}</b></div>` : '';
            let acts = '';
            if (handler && r.status === 'pending') {
                const assignable = fleetVehicles.filter(v => fleetAvailabilityStatus(v.line) === 'available' && (fleetHealth[String(v.line)] || {}).status !== 'broken' && ((VEHICLE_INFO[v.line] || {}).base !== 'broken'));
                const opts = assignable.map(v => { const s = (fleetHealth[String(v.line)] || {}).status || (VEHICLE_INFO[v.line] || {}).base || 'good'; return `<option value="${v.line}">${ar ? 'سطر' : 'Line'} ${v.line}: ${escHtml(v.name + ' ' + v.type)} (${escHtml(v.plate)})${s === 'fair' ? (ar ? ' — غير جيدة' : ' — fair') : ''}</option>`; }).join('');
                acts = `<div class="mt-2 space-y-1.5 rounded-xl bg-slate-50 border border-slate-200 p-2">
                    <select id="vqVeh_${r.id}" ${assignable.length ? '' : 'disabled'} class="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-bold text-[11.5px]">${opts || `<option value="">${ar ? 'لا توجد مركبات متاحة حاليًا' : 'No vehicles currently available'}</option>`}</select>
                    <div class="flex gap-1.5"><button type="button" onclick="decideVehicleRequest('${r.id}','approved')" class="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white font-black text-[11.5px] cursor-pointer">${ar ? '✓ قبول الطلب وتأمين المركبة' : '✓ Accept & assign vehicle'}</button><button type="button" onclick="decideVehicleRequest('${r.id}','rejected')" class="flex-1 py-1.5 rounded-lg bg-rose-600 text-white font-black text-[11.5px] cursor-pointer">${ar ? '✗ رفض مع ذكر السبب' : '✗ Decline with reason'}</button></div></div>`;
            } else if (handler && r.status === 'approved') {
                acts = `<button type="button" onclick="decideVehicleRequest('${r.id}','done')" class="mt-2 w-full py-1.5 rounded-lg bg-sky-700 text-white font-black text-[11.5px] cursor-pointer">${ar ? 'تسجيل إعادة المركبة' : 'Record vehicle return'}</button>`;
            } else if (!handler && r.status === 'pending' && activeStaffMember && r.createdByActor === activeStaffMember.arName) {
                acts = `<button type="button" onclick="decideVehicleRequest('${r.id}','cancelled')" class="mt-2 px-3 py-1.5 rounded-lg bg-slate-200 text-slate-800 font-black text-[11px] cursor-pointer">${ar ? 'إلغاء الطلب' : 'Cancel request'}</button>`;
            }
            return `<div class="rounded-2xl border border-slate-200 bg-white p-3 text-[11.5px] space-y-0.5">
                <div class="flex items-center justify-between gap-2 mb-1"><span class="font-black text-slate-900">🚐 ${escHtml(r.dept || '')}</span><span class="px-2 py-0.5 rounded-lg text-[10.5px] font-black ${cls}">${st}</span></div>
                ${line(ar ? 'الغرض:' : 'Purpose:', vLabel(VREQ_PURPOSES, r.purpose))}${line(ar ? 'الوجهة:' : 'Destination:', r.dest)}
                ${line(ar ? 'الموعد:' : 'When:', (r.date || '') + ' ' + (r.from || '') + (r.to ? ' → ' + r.to : ''))}
                ${line(ar ? 'الركاب / المركبة:' : 'Passengers / vehicle:', (r.pax ? r.pax + ' — ' : '') + vLabel(VREQ_TYPES, r.vtype))}
                ${line(ar ? 'التواصل:' : 'Contact:', r.contact)}${line(ar ? 'أمر المهمة:' : 'Mission order:', r.missionOrderNo)}${line(ar ? 'ملاحظات:' : 'Notes:', r.note)}
                ${line(ar ? 'مقدّم الطلب:' : 'Requested by:', r.createdByActor)}
                ${r.status === 'approved' || r.status === 'done' ? line(ar ? 'المركبة المؤمّنة:' : 'Assigned vehicle:', r.vehicleLabel) : ''}
                ${r.status === 'rejected' ? line(ar ? 'سبب الرفض:' : 'Reason:', r.reason) : ''}
                ${r.decidedBy ? `<div class="text-[10.5px] text-slate-400">${escHtml(r.decidedBy)} — ${fmtDateTime(r.decidedAtMs)}</div>` : ''}
                ${acts}</div>`;
        }
        async function decideVehicleRequest(id, status) {
            const r = vehicleRequests.find(x => x.id === id); if (!r || !firestoreDb) return;
            const handler = VREQ_HANDLERS.includes(String(activePermissionKey));
            const patch = { status, decidedBy: activeStaffMember ? activeStaffMember.arName : '', decidedAtMs: Date.now() };
            if (status === 'approved') {
                if (!handler) return;
                const line = Number((document.getElementById('vqVeh_' + id) || {}).value || 0); const v = fleetVehicles.find(x => x.line === line);
                if (!v) { showToast(currentLang === 'ar' ? 'اختر مركبة متاحة أولًا' : 'Select an available vehicle first', '', 'fa-triangle-exclamation', 'amber'); return; }
                if (fleetAvailabilityStatus(line) !== 'available' || activeVehicleLoan(line)) { showToast(currentLang === 'ar' ? 'هذه المركبة لم تعد متاحة؛ اختر مركبة أخرى' : 'This vehicle is no longer available; choose another', '', 'fa-triangle-exclamation', 'amber'); renderAll(); return; }
                patch.vehicleLine = line; patch.vehicleLabel = (currentLang === 'ar' ? 'سطر ' : 'Line ') + line + ': ' + v.name + ' ' + v.type + ' (' + v.plate + ')';
            } else if (status === 'rejected') {
                if (!handler) return;
                const reason = prompt(currentLang === 'ar' ? 'اكتب سبب الرفض باختصار (يظهر للجهة الطالبة):' : 'Briefly state the reason (shown to the requester):');
                if (!reason || reason.trim().length < 3) return;
                patch.reason = sanitizeHtmlInput(reason.trim()).slice(0, 200);
            } else if (status === 'done') { if (!handler || r.status !== 'approved') return; }
            else if (status === 'cancelled') { if (r.status !== 'pending' || !confirm(currentLang === 'ar' ? 'إلغاء هذا الطلب؟' : 'Cancel this request?')) return; }
            else return;
            try {
                const reqRef = firestoreDb.collection('kah_vehicle_requests').doc(id);
                const line = status === 'approved' ? Number(patch.vehicleLine) : Number(r.vehicleLine || 0);
                const fleetRef = line ? firestoreDb.collection('kah_fleet').doc('v' + line) : null;
                await firestoreDb.runTransaction(async tx => {
                    const reqSnap = await tx.get(reqRef);
                    if (!reqSnap.exists) throw new Error('REQUEST_NOT_FOUND');
                    const freshReq = reqSnap.data() || {};
                    if (status === 'approved' && freshReq.status !== 'pending') throw new Error('REQUEST_NOT_PENDING');
                    if (status === 'rejected' && freshReq.status !== 'pending') throw new Error('REQUEST_NOT_PENDING');
                    if (status === 'cancelled' && freshReq.status !== 'pending') throw new Error('REQUEST_NOT_PENDING');
                    if (status === 'done' && freshReq.status !== 'approved') throw new Error('REQUEST_NOT_ACTIVE');
                    if (status === 'approved' || status === 'done') {
                        const fleetSnap = await tx.get(fleetRef);
                        const fleetRec = fleetSnap.exists ? (fleetSnap.data() || {}) : {};
                        if (status === 'approved') {
                            if (fleetRec.availabilityStatus && fleetRec.availabilityStatus !== 'available') throw new Error('VEHICLE_NOT_AVAILABLE');
                            if ((fleetRec.status || (VEHICLE_INFO[String(line)] || {}).base) === 'broken') throw new Error('VEHICLE_BROKEN');
                            tx.set(fleetRef, { line, availabilityStatus: 'loaned', loanRequestId: id, loanDept: freshReq.dept || r.dept || '', loanStartedAtMs: Date.now(), availabilityBy: activeStaffMember ? activeStaffMember.arName : '', availabilityAtMs: Date.now() }, { merge: true });
                        } else {
                            if (fleetRec.loanRequestId && String(fleetRec.loanRequestId) !== String(id)) throw new Error('VEHICLE_LOAN_MISMATCH');
                            tx.set(fleetRef, { line, availabilityStatus: fleetRec.status === 'broken' ? 'unavailable' : 'available', loanRequestId: '', loanDept: '', loanStartedAtMs: 0, loanReturnedAtMs: Date.now(), availabilityBy: activeStaffMember ? activeStaffMember.arName : '', availabilityAtMs: Date.now() }, { merge: true });
                        }
                    }
                    tx.update(reqRef, patch);
                });
                Object.assign(r, patch);
                if (line && fleetHealth[String(line)]) {
                    fleetHealth[String(line)].availabilityStatus = status === 'approved' ? 'loaned' : status === 'done' ? (fleetHealth[String(line)].status === 'broken' ? 'unavailable' : 'available') : fleetHealth[String(line)].availabilityStatus;
                    if (status === 'done') { fleetHealth[String(line)].loanRequestId = ''; fleetHealth[String(line)].loanDept = ''; }
                    else if (status === 'approved') { fleetHealth[String(line)].loanRequestId = id; fleetHealth[String(line)].loanDept = r.dept || ''; }
                }
                logCyberEvent('طلب تأمين مركبة (#' + id + '): ' + status + (line ? ' — سطر المركبة ' + line + (status === 'approved' ? ' أُعيرت إلى ' + (r.dept || '') : status === 'done' ? ' أُعيدت وأصبحت متاحة' : '') : ''));
                showToast(status === 'approved' ? (currentLang === 'ar' ? 'تم اعتماد الطلب وإعارة المركبة للجهة ✓' : 'Request approved and vehicle loaned ✓') : status === 'done' ? (currentLang === 'ar' ? 'تم تسجيل إعادة المركبة وإتاحتها للتشغيل ✓' : 'Vehicle returned and released ✓') : (currentLang === 'ar' ? 'تم تحديث حالة الطلب ✓' : 'Request updated ✓'), '', 'fa-car-side', 'teal');
                renderAll();
            } catch (e) {
                const code = e && e.message || e && e.code || '';
                const msg = code === 'VEHICLE_NOT_AVAILABLE' ? 'المركبة مرتبطة بحالة أخرى أو معارة بالفعل' : code === 'VEHICLE_BROKEN' ? 'لا يمكن تأمين مركبة حالتها الفنية عطلانة' : code === 'VEHICLE_LOAN_MISMATCH' ? 'لا يمكن إنهاء الطلب؛ سجل الإعارة مرتبط بطلب آخر' : code === 'REQUEST_NOT_PENDING' ? 'تمت معالجة الطلب مسبقًا أو لم يعد معلقًا' : code === 'REQUEST_NOT_ACTIVE' ? 'الطلب لم يعد في حالة إعارة نشطة' : 'تعذّر تنفيذ الإجراء — تحقق من اتصال قاعدة البيانات وصلاحيات Firestore';
                showToast(currentLang === 'ar' ? msg : 'Unable to complete the vehicle request action', code, 'fa-triangle-exclamation', 'rose');
                renderAll();
            }
        }
        function renderVehicleRequestBoxes() {
            const ar = currentLang === 'ar';
            const fb = document.getElementById('fleetRequestsBox');
            if (fb) {
                const handler = VREQ_HANDLERS.includes(String(activePermissionKey)) || String(activePermissionKey) === '5060';
                if (!handler) { fb.innerHTML = ''; } else {
                    const pend = vehicleRequests.filter(r => r.status === 'pending'), act = vehicleRequests.filter(r => r.status === 'approved'), rest = vehicleRequests.filter(r => !['pending', 'approved'].includes(r.status)).slice(0, 6);
                    const canAct = VREQ_HANDLERS.includes(String(activePermissionKey));
                    fb.innerHTML = `<div class="premium-card rounded-3xl overflow-hidden"><div class="luxury-Command-card text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2"><span class="font-black text-sm">🚐 ${ar ? 'طلبات تأمين المركبات للإدارات والجهات الأخرى' : 'Vehicle requests from departments & other units'}</span><span class="text-[11px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full font-black">${ar ? 'جديدة: ' : 'New: '}${pend.length}</span></div>
                        <div class="p-3 space-y-2">${pend.map(r => vreqCard(r, canAct)).join('') || `<div class="text-[11.5px] text-slate-400 font-bold">${ar ? 'لا توجد طلبات جديدة.' : 'No new requests.'}</div>`}
                        ${act.length ? `<div class="font-black text-slate-700 text-[12px] pt-1">${ar ? 'مركبات مؤمّنة حالياً' : 'Currently assigned'}</div>` + act.map(r => vreqCard(r, canAct)).join('') : ''}
                        ${rest.length ? `<details class="rounded-xl border border-slate-200"><summary class="cursor-pointer px-3 py-2 font-black text-[12px] text-slate-600">${ar ? 'آخر الطلبات المغلقة' : 'Recently closed'}</summary><div class="p-2 space-y-2">${rest.map(r => vreqCard(r, false)).join('')}</div></details>` : ''}</div></div>`;
                }
            }
            const rb = document.getElementById('myVehicleRequestsBox');
            if (rb) {
                const me = activeStaffMember ? activeStaffMember.arName : '';
                const mine = vehicleRequests.filter(r => r.createdByActor === me).slice(0, 8);
                rb.innerHTML = mine.length ? `<div class="premium-card rounded-3xl p-4 space-y-2"><div class="font-black text-sm">🚐 ${ar ? 'طلباتي لتأمين المركبات' : 'My vehicle requests'}</div>${mine.map(r => vreqCard(r, false)).join('')}</div>` : '';
            }
        }

        // ===== بوابة إسناد المهمات (لطالبي الخدمة من خارج الإدارة والسائقين) =====
        const PORTAL_ROLES = ['3040', '4050'];
        let gatePortal = false; let portalActive = false;
        function setGatePortal(on) { gatePortal = !!on; try { localStorage.setItem('kah_gate_portal', gatePortal ? '1' : '0'); } catch (e) {} applyGateMode(); }
        function applyGateMode() {
            const ar = currentLang === 'ar'; const g = document.getElementById('securityLockGate'); if (!g) return;
            gatePortal = false; g.classList.remove('gate-portal');
            const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
            if (gatePortal) {
                set('uiLockMainTitle', ar ? 'بوابة إسناد المهمات' : 'Task Assignment Portal');
                set('uiLockSubTitle', ar ? 'لتقديم طلبات إسناد مهمة وللسائق المسندة إليه — أدخل رقم المستخدم والرمز' : 'To submit task assignment requests, and for the assigned driver — enter your number and PIN');
                set('gatePortalBtnTitle', ar ? 'أنت في بوابة إسناد المهمات ✓' : 'You are in the Task Assignment Portal ✓');
                set('gatePortalBtnSub', ar ? 'اضغط للعودة إلى منصة الإدارة' : 'Tap to return to the management platform');
            } else {
                set('uiLockMainTitle', ar ? 'ودّيها' : 'Waddiha');
                set('uiLockSubTitle', ar ? 'أدخل رقم المستخدم والرمز السري للبدء' : 'Enter your user number and PIN to start');
                set('gatePortalBtnTitle', ar ? 'بوابة إسناد المهمات' : 'Task Assignment Portal');
                set('gatePortalBtnSub', ar ? 'لتقديم طلبات إسناد مهمة وللسائق المسندة إليه' : 'To submit task assignment requests, and for the assigned driver');
            }
        }
        function applyPortalMode() {
            const rk = String(activePermissionKey || ''); const ar = currentLang === 'ar';
            portalActive = false;
            document.body.classList.toggle('portal-mode', portalActive);
            document.body.classList.toggle('portal-driver', portalActive && rk === '4050');
            document.body.classList.toggle('portal-req', portalActive && rk === '3040');
            const t = document.getElementById('uiAppTitle');
            if (t) { if (portalActive) t.textContent = ar ? 'بوابة إسناد المهمات' : 'Task Assignment Portal'; else t.innerHTML = ar ? 'ودّيها <span dir="ltr" class="text-cyan-400 text-sm sm:text-base font-black" style="font-family:Inter,sans-serif">Waddiha</span>' : 'Waddiha <span class="text-cyan-400 text-sm sm:text-base font-black">ودّيها</span>'; }
            if (portalActive && typeof activeSchedView !== 'undefined') activeSchedView = 'assign';
        }
        function clearPortalMode() { portalActive = false; ['portal-mode', 'portal-driver', 'portal-req'].forEach(c => document.body.classList.remove(c)); }
        function myRosterDriverName() {
            try { const id = activeStaffMember && activeStaffMember.driverId; const d = id ? driversRoster.find(x => x.id === id) : null; return d ? d.name : ''; } catch (e) { return ''; }
        }
        function viewRequestsForDriverList() {
            return requests;
            const me = activeStaffMember ? activeStaffMember.arName : ''; const dn = myRosterDriverName();
            return requests.filter(r => r.status === 'pending' || r.status === 'declined_needs_supervisor' || (me && r.acceptedByActor === me) || (dn && r.driver === dn));
        }
        function viewRequestsForRequester() {
            return requests;
        }


        // ===== الأرشيف السنوي التلقائي (إعادة ضبط تقارير الطلبات كل نهاية سنة ميلادية) =====
        const ARCHIVE_ROLES = ['1020', '2030', '1010', '5060', '6070', '7080'];
        const ARCHIVE_FIRST_YEAR = 2026;
        let archiveRunning = false; let archiveRows = []; let archiveYearSel = null;
        function startOfYearMs(y) { return new Date(y, 0, 1, 0, 0, 0, 0).getTime(); }
        async function runYearEndArchive() {
            if (archiveRunning || !isDirectorSession() || !firestoreDb || !isFirebaseCloudActive) return;
            archiveRunning = true;
            try {
                const cutoff = startOfYearMs(new Date().getFullYear());
                const snap = await firestoreDb.collection('kah_requests').where('createdAtMs', '<', cutoff).limit(200).get();
                const docs = []; snap.forEach(d => docs.push({ id: d.id, data: d.data() }));
                let moved = 0;
                for (const d of docs) {
                    if (d.data.status !== 'delivered' && Date.now() - (Number(d.data.createdAtMs) || 0) < 3 * 864e5) continue;
                    const y = new Date(Number(d.data.createdAtMs) || cutoff - 1).getFullYear();
                    const rec = Object.assign({}, d.data, { archivedYear: y, archivedAtMs: Date.now(), archivedBy: activeStaffMember ? activeStaffMember.arName : '' });
                    let ok = false;
                    try { await firestoreDb.collection('kah_archive').doc(d.id).set(rec); ok = true; }
                    catch (e) { try { const ex = await firestoreDb.collection('kah_archive').doc(d.id).get(); ok = !!(ex && ex.exists); } catch (e2) {} }
                    if (ok) { try { await firestoreDb.collection('kah_requests').doc(d.id).delete(); moved++; } catch (e) {} }
                }
                if (moved) {
                    logCyberEvent('أرشفة تلقائية لنهاية السنة: نُقل ' + moved + ' طلب إلى الأرشيف.');
                    showToast(currentLang === 'ar' ? '📦 أرشفة نهاية السنة' : '📦 Year-end archive', (currentLang === 'ar' ? 'نُقل ' + moved + ' طلب من السنة السابقة إلى الأرشيف، وبدأت تقارير السنة الجديدة.' : moved + ' orders moved to the archive; new-year reports started.'), 'fa-box-archive', 'teal');
                }
            } catch (e) {}
            archiveRunning = false;
        }
        setInterval(() => { try { runYearEndArchive(); } catch (e) {} }, 60 * 60 * 1000);
        function archiveYears() { const out = []; for (let y = new Date().getFullYear() - 1; y >= ARCHIVE_FIRST_YEAR; y--) out.push(y); return out; }
        function openArchiveModal() {
            if (!ARCHIVE_ROLES.includes(String(activePermissionKey))) return;
            const years = archiveYears(); archiveYearSel = archiveYearSel || years[0] || null;
            setDisplay('archiveModal', true, 'flex'); renderArchive(true);
        }
        async function renderArchive(load) {
            const box = document.getElementById('archiveBody'); if (!box) return; const ar = currentLang === 'ar';
            const years = archiveYears();
            if (!years.length) {
                box.innerHTML = `<div class="text-center py-8 space-y-2"><div class="text-4xl">📦</div><div class="font-black text-sm">${ar ? 'لا يوجد أرشيف بعد' : 'No archive yet'}</div><div class="text-slate-500 font-bold leading-6">${ar ? 'في أول دخول للمدير أو مساعده بعد 1 يناير ' + (new Date().getFullYear() + 1) + ' تُنقل طلبات سنة ' + new Date().getFullYear() + ' كلها إلى هنا تلقائياً، وتبدأ التقارير والإحصائيات السنة الجديدة من الصفر. لا يُحذف أي طلب.' : 'On the first Director/Assistant sign-in after 1 January ' + (new Date().getFullYear() + 1) + ', all ' + new Date().getFullYear() + ' orders move here automatically and reports start the new year from zero. Nothing is deleted.'}</div></div>`;
                return;
            }
            box.innerHTML = `<div class="flex flex-wrap items-center gap-2 mb-3"><span class="font-black">${ar ? 'السنة:' : 'Year:'}</span>${years.map(y => `<button type="button" onclick="archiveYearSel=${y}; renderArchive(true)" class="px-3 py-1.5 rounded-lg font-black cursor-pointer ${y === archiveYearSel ? 'bg-stone-700 text-white' : 'bg-slate-100 text-slate-700'}">${y}</button>`).join('')}<button type="button" onclick="exportArchiveCsv()" class="mr-auto px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-black cursor-pointer"><i class="fa-solid fa-file-excel"></i> ${ar ? 'تصدير Excel' : 'Export Excel'}</button></div><div id="archiveTable" class="text-center text-slate-500 font-bold py-6">${ar ? 'جارٍ التحميل…' : 'Loading…'}</div>`;
            if (load) {
                try { const snap = await firestoreDb.collection('kah_archive').where('archivedYear', '==', archiveYearSel).get(); archiveRows = []; snap.forEach(d => archiveRows.push(d.data())); archiveRows.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)); }
                catch (e) { archiveRows = []; const t = document.getElementById('archiveTable'); if (t) t.textContent = ar ? 'تعذّر تحميل الأرشيف — تأكد من نشر القواعد الجديدة.' : 'Could not load the archive — publish the new rules.'; return; }
            }
            const rated = archiveRows.filter(r => r.ratingStars > 0); const avg = rated.length ? (rated.reduce((a, r) => a + r.ratingStars, 0) / rated.length).toFixed(1) : '—';
            const t = document.getElementById('archiveTable'); if (!t) return;
            t.innerHTML = `<div class="grid grid-cols-3 gap-2 mb-3 text-slate-900">${[[archiveRows.length, ar ? 'إجمالي الطلبات' : 'Total orders'], [archiveRows.filter(r => r.status === 'delivered').length, ar ? 'تم تسليمها' : 'Delivered'], [avg, ar ? 'متوسط التقييم' : 'Avg rating']].map(c => `<div class="rounded-2xl bg-stone-50 border border-stone-200 p-2.5"><div class="text-lg font-black">${c[0]}</div><div class="text-[11px] font-black text-stone-600">${c[1]}</div></div>`).join('')}</div>
                ${archiveRows.length ? `<div class="overflow-x-auto"><table class="w-full text-[11px] text-right border-collapse"><thead class="bg-slate-100 font-black"><tr><th class="p-2 border border-slate-200">#</th><th class="p-2 border border-slate-200">${ar ? 'التاريخ' : 'Date'}</th><th class="p-2 border border-slate-200">${ar ? 'المهمة' : 'Task'}</th><th class="p-2 border border-slate-200">${ar ? 'من ← إلى' : 'From → To'}</th><th class="p-2 border border-slate-200">${ar ? 'السائق' : 'Driver'}</th><th class="p-2 border border-slate-200">${ar ? 'الحالة' : 'Status'}</th></tr></thead><tbody>${archiveRows.map(r => `<tr><td class="p-2 border border-slate-200 font-mono">${escHtml(r.id || '')}</td><td class="p-2 border border-slate-200 whitespace-nowrap">${escHtml(r.requestedAt24 || fmtDateTime(r.createdAtMs))}</td><td class="p-2 border border-slate-200">${escHtml(r.title || '')}</td><td class="p-2 border border-slate-200">${escHtml((r.pickup || '') + ' ← ' + (r.destination || ''))}</td><td class="p-2 border border-slate-200">${escHtml(r.driver || '')}</td><td class="p-2 border border-slate-200 whitespace-nowrap">${escHtml(statusLabel(r.status))}${r.ratingStars > 0 ? ' ' + '★'.repeat(r.ratingStars) : ''}</td></tr>`).join('')}</tbody></table></div>` : `<div class="py-4">${ar ? 'لا توجد طلبات مؤرشفة لهذه السنة.' : 'No archived orders for this year.'}</div>`}`;
        }
        function exportArchiveCsv() {
            if (!archiveRows.length) return;
            const head = ['رقم الطلب', 'التاريخ', 'المهمة', 'من', 'إلى', 'السائق', 'المركبة', 'الحالة', 'التقييم', 'رقم أمر المهمة'];
            const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
            const rows = archiveRows.map(r => [r.id, r.requestedAt24 || fmtDateTime(r.createdAtMs), r.title, r.pickup, r.destination, r.driver, r.vehicleLine, statusLabel(r.status).replace(/^[^\p{L}]+/u, ''), r.ratingStars || '', r.missionOrderNo || ''].map(q).join(','));
            try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + [head.map(q).join(',')].concat(rows).join('\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'أرشيف_الطلبات_' + archiveYearSel + '.csv'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) {}
        }

        // نشر الشعار المعتمد في كل مكان يحمل data-brand-logo
        (function () { try { const src = document.getElementById('lockBrandLogo').src; document.querySelectorAll('img[data-brand-logo="full"]').forEach(i => { i.src = src; }); } catch (e) {} })();
        // ===== حذف سجل الرحلات + سجل المحذوفات (استرداد خلال 30 يوماً) — للمدير ومساعده =====
        const TRASH_DAYS = 30;
        let tripDelRows = [], tripDelSel = new Set(), tripDelFilter = 'done', tripDelConfirm = false, tripDelBusy = false;
        let trashRows = [], trashBusy = false, trashArm = '';
        const TRIP_DONE = ['delivered', 'cancelled', 'rejected', 'done'];
        function tripLine(r) {
            const ar = currentLang === 'ar';
            return `<div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-1.5"><span class="font-black text-[12.5px] text-slate-900">${escHtml(r.title || (ar ? 'طلب نقل' : 'Transport order'))}</span><span class="text-[10px] font-black px-1.5 py-0.5 rounded-full ${TRIP_DONE.includes(r.status) ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}">${escHtml(r.status === 'cancelled' ? (ar ? 'ملغى' : 'Cancelled') : statusLabel(r.status))}</span></div>
                <div class="text-[11px] font-bold text-slate-600 mt-0.5 truncate">${escHtml(r.pickup || '—')} ← ${escHtml(r.destination || '—')}</div>
                <div class="text-[10.5px] font-bold text-slate-400 mt-0.5"><span dir="ltr">#${escHtml(r.id)}</span> • <span dir="ltr">${escHtml(r.requestedAt24 || fmtDateTime(r.createdAtMs))}</span>${r.driver ? ' • ' + escHtml(r.driver) : ''}</div></div>`;
        }
        async function openTripDeleteModal() {
            if (!isDirectorSession()) return;
            tripDelSel = new Set(); tripDelConfirm = false; tripDelFilter = 'done';
            setDisplay('tripDeleteModal', true, 'flex'); renderTripDelete(true);
        }
        async function renderTripDelete(load) {
            const box = document.getElementById('tripDeleteBody'); if (!box) return; const ar = currentLang === 'ar';
            if (load) {
                box.innerHTML = `<div class="text-center py-8 font-bold text-slate-400">${ar ? 'جارٍ التحميل…' : 'Loading…'}</div>`;
                try { const snap = await firestoreDb.collection('kah_requests').orderBy('createdAtMs', 'desc').limit(300).get(); tripDelRows = []; snap.forEach(d => tripDelRows.push(Object.assign({ id: d.id }, d.data()))); }
                catch (e) { tripDelRows = requests.slice(); }
            }
            const list = tripDelRows.filter(r => tripDelFilter === 'all' ? true : tripDelFilter === 'done' ? TRIP_DONE.includes(r.status) : !TRIP_DONE.includes(r.status));
            [...tripDelSel].forEach(id => { if (!tripDelRows.some(r => r.id === id)) tripDelSel.delete(id); });
            const allOn = list.length && list.every(r => tripDelSel.has(r.id));
            const cnt = k => tripDelRows.filter(r => k === 'all' ? true : k === 'done' ? TRIP_DONE.includes(r.status) : !TRIP_DONE.includes(r.status)).length;
            const tab = (k, t) => `<button type="button" onclick="tripDelFilter='${k}'; tripDelConfirm=false; renderTripDelete(false)" class="flex-1 px-2 py-2 rounded-xl text-[11.5px] font-black cursor-pointer ${tripDelFilter === k ? 'bg-slate-900 text-white shadow' : 'bg-slate-100 text-slate-700'}">${t} (${cnt(k)})</button>`;
            const n = tripDelSel.size;
            box.innerHTML = `<div class="flex gap-1.5 mb-3">${tab('done', ar ? 'منتهية' : 'Finished')}${tab('active', ar ? 'نشطة' : 'Active')}${tab('all', ar ? 'الكل' : 'All')}</div>
                ${tripDelFilter !== 'done' ? `<div class="mb-3 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold text-[11px]">⚠️ ${ar ? 'حذف رحلة نشطة يوقفها عند السائق والمرسل.' : 'Deleting an active trip removes it for the driver and sender.'}</div>` : ''}
                ${list.length ? `<label class="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 mb-2 font-black cursor-pointer"><input type="checkbox" class="w-4 h-4 accent-rose-600" ${allOn ? 'checked' : ''} onchange="tripDelToggleAll(this.checked)"> ${ar ? 'تحديد الكل' : 'Select all'} <span class="text-slate-400 font-bold">(${list.length})</span></label>
                <div class="space-y-1.5">${list.map(r => `<label class="flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer ${tripDelSel.has(r.id) ? 'border-rose-300 bg-rose-50/60' : 'border-slate-200 bg-white'}"><input type="checkbox" class="mt-1 w-4 h-4 accent-rose-600 shrink-0" ${tripDelSel.has(r.id) ? 'checked' : ''} onchange="tripDelToggle('${escHtml(r.id)}', this.checked)">${tripLine(r)}</label>`).join('')}</div>`
                : `<div class="text-center py-8"><div class="text-3xl">🗂️</div><div class="font-black text-slate-500 mt-1">${ar ? 'لا توجد رحلات في هذا التصنيف' : 'No trips in this category'}</div></div>`}
                <div class="sticky bottom-0 -mx-4 -mb-4 mt-3 px-4 py-3 bg-white/95 backdrop-blur border-t border-slate-200 flex flex-wrap items-center gap-2">
                    ${tripDelConfirm ? `<div class="w-full text-[11.5px] font-black text-rose-700">${ar ? `تأكيد حذف ${n} رحلة؟ ستنتقل إلى سجل المحذوفات (استرداد خلال 30 يوماً).` : `Delete ${n} trip(s)? They will move to the Trash (restorable for 30 days).`}</div>
                    <button type="button" onclick="doDeleteTrips()" ${tripDelBusy ? 'disabled' : ''} class="flex-1 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black cursor-pointer"><i class="fa-solid fa-trash-can"></i> ${tripDelBusy ? (ar ? 'جارٍ الحذف…' : 'Deleting…') : (ar ? 'نعم، احذف' : 'Yes, delete')}</button><button type="button" onclick="tripDelConfirm=false; renderTripDelete(false)" class="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-black cursor-pointer">${ar ? 'تراجع' : 'Back'}</button>`
                    : `<button type="button" onclick="if(tripDelSel.size){tripDelConfirm=true; renderTripDelete(false);}" ${n ? '' : 'disabled'} class="flex-1 px-4 py-2.5 rounded-xl font-black ${n ? 'bg-rose-600 hover:bg-rose-500 text-white cursor-pointer' : 'bg-slate-100 text-slate-400 cursor-not-allowed'}"><i class="fa-solid fa-trash-can"></i> ${ar ? `حذف المحدد (${n})` : `Delete selected (${n})`}</button><button type="button" onclick="setDisplay('tripDeleteModal', false); openTrashModal()" class="px-4 py-2.5 rounded-xl bg-orange-50 text-orange-800 border border-orange-200 font-black cursor-pointer"><i class="fa-solid fa-trash-arrow-up"></i> ${ar ? 'سجل المحذوفات' : 'Trash'}</button>`}
                </div>`;
        }
        function tripDelToggle(id, on) { if (on) tripDelSel.add(id); else tripDelSel.delete(id); tripDelConfirm = false; renderTripDelete(false); }
        function tripDelToggleAll(on) { const list = tripDelRows.filter(r => tripDelFilter === 'all' ? true : tripDelFilter === 'done' ? TRIP_DONE.includes(r.status) : !TRIP_DONE.includes(r.status)); list.forEach(r => on ? tripDelSel.add(r.id) : tripDelSel.delete(r.id)); tripDelConfirm = false; renderTripDelete(false); }
        async function doDeleteTrips() {
            if (tripDelBusy || !isDirectorSession() || !firestoreDb) return; const ar = currentLang === 'ar';
            tripDelBusy = true; renderTripDelete(false);
            const now = Date.now(); const by = activeStaffMember ? activeStaffMember.arName : ''; let done = 0, fail = 0;
            for (const id of [...tripDelSel]) {
                const r = tripDelRows.find(x => x.id === id); if (!r) continue;
                try {
                    await firestoreDb.collection('kah_trash').doc(id).set(Object.assign({}, r, { id, deletedAtMs: now, deletedBy: by, purgeAtMs: now + TRASH_DAYS * 864e5 }));
                    await firestoreDb.collection('kah_requests').doc(id).delete();
                    tripDelRows = tripDelRows.filter(x => x.id !== id); requests = requests.filter(x => x.id !== id); delete cloudSyncedJson[id]; tripDelSel.delete(id); done++;
                } catch (e) { fail++; }
            }
            tripDelBusy = false; tripDelConfirm = false;
            if (done) { try { logCyberEvent('حذف ' + done + ' رحلة من السجل ونقلها إلى سجل المحذوفات.'); } catch (e) {} try { renderAll(); } catch (e) {} }
            showToast(ar ? (done ? '🗑️ تم الحذف' : '⚠️ تعذّر الحذف') : (done ? '🗑️ Deleted' : '⚠️ Delete failed'), ar ? `نُقلت ${done} رحلة إلى سجل المحذوفات — يمكن استردادها خلال 30 يوماً${fail ? ` (تعذّر ${fail})` : ''}` : `${done} trip(s) moved to Trash — restorable for 30 days${fail ? ` (${fail} failed)` : ''}`, done ? 'fa-trash-can' : 'fa-triangle-exclamation', done ? 'rose' : 'rose');
            renderTripDelete(false);
        }
        function openTrashModal() {
            if (!isDirectorSession()) return; trashArm = '';
            setDisplay('trashModal', true, 'flex'); renderTrash(true);
        }
        async function renderTrash(load) {
            const box = document.getElementById('trashBody'); if (!box) return; const ar = currentLang === 'ar'; const now = Date.now();
            if (load) {
                box.innerHTML = `<div class="text-center py-8 font-bold text-slate-400">${ar ? 'جارٍ التحميل…' : 'Loading…'}</div>`;
                try {
                    const snap = await firestoreDb.collection('kah_trash').orderBy('deletedAtMs', 'desc').limit(300).get(); trashRows = []; snap.forEach(d => trashRows.push(Object.assign({ id: d.id }, d.data())));
                    const expired = trashRows.filter(r => (Number(r.purgeAtMs) || (Number(r.deletedAtMs) || 0) + TRASH_DAYS * 864e5) <= now);
                    for (const r of expired) { try { await firestoreDb.collection('kah_trash').doc(r.id).delete(); } catch (e) {} }
                    trashRows = trashRows.filter(r => !expired.includes(r));
                } catch (e) { trashRows = []; box.innerHTML = `<div class="text-center py-8 font-bold text-rose-600">${ar ? 'تعذّر تحميل سجل المحذوفات — تأكد من نشر قواعد Firestore الجديدة.' : 'Could not load the Trash — publish the new Firestore rules.'}</div>`; return; }
            }
            const left = r => Math.max(0, Math.ceil(((Number(r.purgeAtMs) || (Number(r.deletedAtMs) || 0) + TRASH_DAYS * 864e5) - now) / 864e5));
            const dw = n => ar ? (n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : n <= 10 ? n + ' أيام' : n + ' يوماً') : n + (n === 1 ? ' day' : ' days');
            box.innerHTML = trashRows.length ? `<div class="flex items-center justify-between gap-2 mb-3"><span class="font-black text-slate-700">${ar ? 'المحذوفات' : 'Deleted'} (${trashRows.length})</span><button type="button" onclick="restoreTrips(trashRows.map(r=>r.id))" ${trashBusy ? 'disabled' : ''} class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black cursor-pointer"><i class="fa-solid fa-rotate-left"></i> ${ar ? 'استرداد الكل' : 'Restore all'}</button></div>
                <div class="space-y-2">${trashRows.map(r => { const d = left(r); return `<div class="p-2.5 rounded-xl border border-slate-200 bg-white">
                    <div class="flex items-start gap-2.5"><div class="shrink-0 w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center"><i class="fa-solid fa-trash-arrow-up"></i></div>${tripLine(r)}</div>
                    <div class="mt-2 flex flex-wrap items-center justify-between gap-2"><div class="text-[10.5px] font-bold text-slate-500">${ar ? 'حُذفت' : 'Deleted'} <span dir="ltr">${escHtml(fmtDateTime(r.deletedAtMs))}</span>${r.deletedBy ? (ar ? ' بواسطة ' : ' by ') + escHtml(r.deletedBy) : ''} • <span class="font-black ${d <= 5 ? 'text-rose-600' : 'text-orange-700'}">${ar ? 'تُحذف نهائياً بعد ' : 'Permanent in '}${dw(d)}</span></div>
                    <div class="flex gap-1.5"><button type="button" onclick="restoreTrips(['${escHtml(r.id)}'])" ${trashBusy ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black cursor-pointer"><i class="fa-solid fa-rotate-left"></i> ${ar ? 'استرداد' : 'Restore'}</button><button type="button" onclick="purgeTrip('${escHtml(r.id)}')" class="px-3 py-1.5 rounded-lg font-black cursor-pointer ${trashArm === r.id ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700 border border-rose-200'}">${trashArm === r.id ? (ar ? 'تأكيد الحذف النهائي' : 'Confirm delete') : (ar ? 'حذف نهائي' : 'Delete forever')}</button></div></div></div>`; }).join('')}</div>`
                : `<div class="text-center py-10"><div class="text-4xl">🧺</div><div class="font-black text-slate-600 mt-2">${ar ? 'سجل المحذوفات فارغ' : 'The Trash is empty'}</div><div class="font-bold text-slate-400 mt-1">${ar ? 'الرحلات المحذوفة تظهر هنا لمدة 30 يوماً' : 'Deleted trips appear here for 30 days'}</div></div>`;
        }
        async function restoreTrips(ids) {
            if (trashBusy || !isDirectorSession() || !firestoreDb || !ids.length) return; const ar = currentLang === 'ar';
            trashBusy = true; renderTrash(false); let done = 0;
            for (const id of ids) {
                const r = trashRows.find(x => x.id === id); if (!r) continue;
                const rec = Object.assign({}, r); delete rec.deletedAtMs; delete rec.deletedBy; delete rec.purgeAtMs;
                try { await firestoreDb.collection('kah_requests').doc(id).set(rec); await firestoreDb.collection('kah_trash').doc(id).delete(); trashRows = trashRows.filter(x => x.id !== id); done++; } catch (e) {}
            }
            trashBusy = false;
            if (done) { try { logCyberEvent('استرداد ' + done + ' رحلة من سجل المحذوفات.'); } catch (e) {} }
            showToast(ar ? (done ? '♻️ تم الاسترداد' : '⚠️ تعذّر الاسترداد') : (done ? '♻️ Restored' : '⚠️ Restore failed'), ar ? `أُعيدت ${done} رحلة إلى سجل الرحلات` : `${done} trip(s) restored to the log`, done ? 'fa-rotate-left' : 'fa-triangle-exclamation', done ? 'teal' : 'rose');
            renderTrash(false);
        }
        async function purgeTrip(id) {
            if (trashArm !== id) { trashArm = id; renderTrash(false); setTimeout(() => { if (trashArm === id) { trashArm = ''; renderTrash(false); } }, 4000); return; }
            trashArm = '';
            try { await firestoreDb.collection('kah_trash').doc(id).delete(); trashRows = trashRows.filter(x => x.id !== id); try { logCyberEvent('حذف نهائي للرحلة #' + id + ' من سجل المحذوفات.'); } catch (e) {} } catch (e) {}
            renderTrash(false);
        }

        // ===== الفيديو التعريفي (ملف waddiha-intro.mp4 بجانب index.html في GitHub) =====
        function openIntroVideo() {
            setDisplay('introVideoModal', true, 'flex');
            const v = document.getElementById('introVideoPlayer'); const miss = document.getElementById('introVideoMissing');
            if (!v) return;
            v.onerror = null; const src = v.querySelector('source'); if (src) src.onerror = () => { if (miss) miss.classList.remove('hidden'); };
            try { if (v.readyState === 0) v.load(); const p = v.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
        }
        function closeIntroVideo() { const v = document.getElementById('introVideoPlayer'); try { if (v) v.pause(); } catch (e) {} setDisplay('introVideoModal', false); }
        function introVideoFullscreen() { const v = document.getElementById('introVideoPlayer'); if (!v) return; try { if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); else if (v.requestFullscreen) v.requestFullscreen(); } catch (e) {} }
        async function shareIntroVideo() {
            const url = new URL('waddiha-intro.mp4?v=20261201a', location.href).href; const ar = currentLang === 'ar';
            const text = ar ? 'الفيديو التعريفي لمنصة ودّيها لإدارة الحركة والمواصلات' : 'Waddiha platform intro video';
            try { if (navigator.share) { await navigator.share({ title: 'ودّيها | Waddiha', text, url }); return; } } catch (e) { return; }
            try { await navigator.clipboard.writeText(url); showToast(ar ? '🔗 تم نسخ رابط الفيديو' : '🔗 Video link copied', url, 'fa-link', 'teal'); } catch (e) {}
        }
        let selfWatchUnsub = null;
        function startSelfStatusWatch() {
            try { if (selfWatchUnsub) selfWatchUnsub(); } catch (e) {}
            selfWatchUnsub = null;
            try {
                const u = firebaseAuth && firebaseAuth.currentUser; if (!u) return;
                selfWatchUnsub = firestoreDb.collection('users').doc(u.uid).onSnapshot(snap => {
                    if (!isAuthenticated) return;
                    const d = snap.exists ? snap.data() : null;
                    if (!d || d.status === 'blocked' || (Number(d.suspendedUntilMs) || 0) > Date.now()) {
                        showToast(!d ? 'تم إلغاء هذا الحساب' : (d.status === 'blocked' ? 'تم حظر حسابك' : 'تم إيقاف حسابك مؤقتاً'), 'راجع مدير الإدارة', 'fa-ban', 'rose');
                        logoutAllUsers();
                    }
                }, () => {});
            } catch (e) {}
        }

        function logoutAllUsers() {
            try { if (selfWatchUnsub) selfWatchUnsub(); } catch (e) {}
            clearPortalMode();
            selfWatchUnsub = null;
            if (isAuthenticated && activeStaffMember) {
                logCyberEvent(`تسجيل خروج آمن للموظف: ${activeStaffMember.arName}`);
            }
            try { secFlush(); } catch (e) {}
            try { markLocationOffline(); } catch (e) {}
            const offlineP = markPresenceOfflineAndGetPromise();
            stopCloudListeners();
            const outAt = Date.now(); const doSignOut = () => { if ((window.__kahLoginAt || 0) > outAt || authInFlight) return; /* لا تُخرج جلسة دخول جديدة تمت خلال الثواني التالية */ try { if (firebaseAuth) firebaseAuth.signOut().catch(() => {}); } catch (e) {} };
            if (offlineP && offlineP.then) { offlineP.then(doSignOut, doSignOut); setTimeout(doSignOut, 3000); } else { doSignOut(); }
            presenceDocs = {}; feedbackDocs = []; fleetHealth = {}; vehicleRequests = []; window.__vreqLoaded = false;
            ['presenceModal', 'guestbookModal', 'guideModal', 'usersModal', 'scheduleAdminModal', 'vehicleInfoModal', 'policyModal', 'archiveModal'].forEach(id => setDisplay(id, false));
            const mp = document.getElementById('moreMenuPanel'); if (mp) mp.classList.add('hidden'); document.body.classList.remove('mm-open');
            // لا تبقى أي بيانات طلبات أو أرقام في الذاكرة بعد الخروج
            requests = [];
            supportTickets = [];
            driverPhones = {};
            selectedRequestId = null;
            radarActiveReqId = null;
            isAuthenticated = false;
            activePermissionKey = null;
            activeStaffMember = null;
            enteredPinBuffer = '';
            updatePinDotsAndInput();
            stopContinuousRingtone();

            const radar = document.getElementById('incomingOrderCenterModal');
            if (radar) { radar.classList.add('hidden'); radar.classList.remove('flex'); }
            document.getElementById('securityLockGate').classList.remove('hidden');
            document.getElementById('appMainHeader').classList.add('hidden');
            document.getElementById('appMainWorkspace').classList.add('hidden');
            document.getElementById('appMainFooter').classList.add('hidden');
        }

        // =================================================================
        // 10. ORDERS WORKFLOW, SENDER vs RECEIVER TONE & SERVICE RATING
        // =================================================================
        function sanitizeHtmlInput(str) {
            if (!str) return '';
            return String(str).replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag));
        }

        function onSenderTypeChange(val) {
            const box = document.getElementById('individualRequesterBox');
            const dutyBox = document.getElementById('dutyManagerNameBox');
            if (val === 'الطوارئ - المدير المناوب') {
                if (dutyBox) dutyBox.classList.remove('hidden');
                if (box) box.classList.add('hidden');
            } else {
                if (dutyBox) dutyBox.classList.add('hidden');
                if (box) box.classList.remove('hidden');
            }
        }

        function togglePreSendOptionalBox() {
            document.getElementById('preSendOptionalBoxBody').classList.toggle('hidden');
            document.getElementById('optionalBoxChevron').classList.toggle('rotate-180');
        }

        // حساب القسم: «من» ثابت على اسم القسم، ويُكتب اسم صاحب الطلب إلزامياً
        function applyDeptSenderLock() {
            const sel = document.getElementById('formSenderType'); if (!sel) return;
            const old = sel.querySelector('option[data-dept]');
            const lbl = document.querySelector('#individualRequesterLabel span');
            const inp = document.getElementById('formIndividualName');
            if (isDeptAcc()) {
                const dn = String((kahMyProf && kahMyProf.name) || (activeStaffMember && hrPlainName(activeStaffMember.arName)) || 'قسم').slice(0, 60);
                let o = old; if (!o) { o = document.createElement('option'); o.setAttribute('data-dept', '1'); sel.insertBefore(o, sel.firstChild); }
                o.value = dn; o.textContent = '🏬 ' + dn; sel.value = dn; sel.disabled = true;
                onSenderTypeChange(dn);
                if (lbl) lbl.textContent = currentLang === 'ar' ? 'اسم صاحب الطلب في القسم (إلزامي):' : 'Requester name in the department (required):';
                if (inp) inp.placeholder = currentLang === 'ar' ? 'اكتب اسم الموظف الذي يطلب الخدمة…' : 'Employee requesting the service…';
            } else {
                if (old) old.remove(); sel.disabled = false;
                if (lbl) lbl.textContent = currentLang === 'ar' ? 'تفاصيل جهة الاستلام / اسم صاحب الطلب:' : 'Receiving entity / requester name:';
                if (inp) inp.placeholder = currentLang === 'ar' ? 'اكتب اسم الموظف أو القسم...' : 'Employee or department name...';
            }
        }
        function openNewRequestModal() {
            if (!isAuthenticated) return;
            if (isVisitorReadOnly()) {
                showVisitorReadOnlyAlert();
                return;
            }
            if (String(activePermissionKey) === '4050') return; // السائق يستقبل الطلبات ولا يُنشئها
            document.getElementById('newRequestModal').classList.remove('hidden');
            document.getElementById('newRequestModal').classList.add('flex');
            try { setReqCategory(reqCategory); } catch (e) {}
            try { applyDeptSenderLock(); } catch (e) {}
            try {
                const dm = document.getElementById('formDutyManagerName');
                if (dm && !dm.value && activeStaffMember && String(activeStaffMember.id).indexOf('er_manager_') === 0) {
                    dm.value = String(activeStaffMember.arName).replace(/\s*\(.*?\)\s*$/, '');
                }
            } catch (e) {}
        }

        function closeNewRequestModal() {
            document.getElementById('newRequestModal').classList.add('hidden');
            document.getElementById('newRequestModal').classList.remove('flex');
        }

        function submitNewRequest(e) {
            e.preventDefault();
            if (isVisitorReadOnly()) {
                showVisitorReadOnlyAlert();
                return;
            }
            if (reqCategory === 'vehicle') { submitVehicleRequest(); return; }
            const assignKind = ((document.querySelector('input[name="assignKind"]:checked') || {}).value) || 'تسليم مهمة';
            const senderType = sanitizeHtmlInput(document.getElementById('formSenderType').value);
            const dutyManagerName = sanitizeHtmlInput(document.getElementById('formDutyManagerName').value.trim());
            const indivName = sanitizeHtmlInput(document.getElementById('formIndividualName').value.trim());
            const optionalNote = sanitizeHtmlInput(document.getElementById('formOptionalNote').value.trim());
            const missionOrderNo = sanitizeHtmlInput(((document.getElementById('formMissionOrder') || {}).value || '').trim()).slice(0, 30);

            let senderFinal = senderType;
            if (isDeptAcc() && indivName.length < 3) {
                showToast(currentLang === 'ar' ? 'اكتب اسم صاحب الطلب في القسم' : 'Enter the requester name', currentLang === 'ar' ? 'حساب القسم مشترك، فيلزم اسم الموظف الذي طلب الخدمة.' : 'Department account is shared.', 'fa-id-badge', 'amber');
                try { document.getElementById('formIndividualName').focus(); } catch (e2) {}
                return;
            }
            if (senderType === 'الطوارئ - المدير المناوب' && dutyManagerName) {
                senderFinal = `${senderType} (${dutyManagerName})`;
            } else if (indivName) {
                senderFinal = `${senderType} (${indivName})`;
            }

            const etaPickVal = ((document.querySelector('input[name="etaPick"]:checked') || {}).value) || 'urgent';
            const etaUrgent = etaPickVal === 'urgent';
            const etaMinutes = etaUrgent ? 10 : (parseInt(etaPickVal, 10) || 15);
            const typeSelVal = document.getElementById('formType').value;
            const typeFinal = typeSelVal === '__other__' ? sanitizeHtmlInput(((document.getElementById('formTypeOther') || {}).value || '').trim()).slice(0, 80) : typeSelVal;
            if (!typeFinal) {
                showToast(currentLang === 'ar' ? 'حدّد العينة أو المستلزم أو الطلب' : 'Specify the sample, supply or request', '', 'fa-pen', 'amber');
                try { document.getElementById('formTypeOther').focus(); } catch (e2) {}
                return;
            }
            const title = sanitizeHtmlInput(assignKind + ' — ' + typeFinal);
            const destSelEl = document.getElementById('formDestSelect');
            const destRaw = (destSelEl && destSelEl.value === '__other__') ? document.getElementById('formDest').value.trim() : (destSelEl ? destSelEl.value : '');
            if (destSelEl && destSelEl.value === '__other__' && !destRaw) {
                showToast(currentLang === 'ar' ? 'اكتب اسم الجهة المستلمة' : 'Enter the receiving entity', '', 'fa-pen', 'amber');
                return;
            }
            const destination = sanitizeHtmlInput(destRaw) || 'مختبر السموم والكيمياء الطبية';
            // Fix #9: Collision-free Order ID
            const newId = generateCollisionFreeId('TR');

            const availDriver = driversRoster.find(d => d.available) || driversRoster[0];
            const actorName = activeStaffMember ? activeStaffMember.arName : senderFinal;

            const newReq = {
                id: newId,
                title,
                pickup: senderFinal,
                dutyManagerName,
                optionalNote,
                missionOrderNo,
                assignKind,
                destination,
                status: 'pending',
                etaMinutes,
                etaUrgent,
                driver: '',
                driverId: '',
                driverUid: '',
                vehicleLine: '',
                requestedAt24: getFormatted24hTimestamp(),
                createdAtMs: Date.now(),
                createdByActor: actorName,
                createdByUid: (() => { try { const u = firebaseAuth && firebaseAuth.currentUser; return u ? u.uid : ''; } catch (e) { return ''; } })(),
                extGrp: myExtGrp(),
                acceptedByActor: '',
                acceptedByUid: '',
                acceptedAtMs: 0,
                lockVersion: 1,
                ratingStars: 0,
                pickupGeo: (newRequestGeoTargets && newRequestGeoTargets.pickup) ? newRequestGeoTargets.pickup : null,
                destinationGeo: (newRequestGeoTargets && newRequestGeoTargets.destination) ? newRequestGeoTargets.destination : null
            };

            requests.unshift(newReq);
            selectedRequestId = newId;
            document.getElementById('formOptionalNote').value = '';
            try { document.getElementById('formMissionOrder').value = ''; } catch (e) {}
            closeNewRequestModal();
            saveStateToLocal(newId);
            logCyberEvent(`إنشاء طلب نقل جديد (#${newId}) من ${senderFinal} إلى ${destination}.`);

            // Trigger OS / Background Notification if permitted (Fix #14)
            triggerNativeBackgroundNotification(
                `🚨 طلب نقل جديد #${newId}`,
                `${title} — من: ${senderFinal} ← إلى: ${destination}`
            );

            if (isErReq()) {
                playQuickSendConfirmationBeep();
                showToast(
                    currentLang === 'ar' ? `تم إرسال الطلب #${newId} إلى السائق المناوب ✓` : `Order #${newId} Sent to On-Duty Driver ✓`,
                    currentLang === 'ar' ? 'يظهر الطلب الآن بملء الشاشة لدى السائق المناوب مع نغمة الاستقبال.' : 'Order is now ringing full-screen on the on-duty driver device.',
                    'fa-paper-plane',
                    'teal'
                );
            } else {
                playQuickSendConfirmationBeep();
                showToast(
                    currentLang === 'ar' ? `تم إرسال الطلب #${newId} ✓` : `Order #${newId} sent ✓`,
                    currentLang === 'ar' ? 'يظهر الآن بملء الشاشة عند السائقين مع نغمة الاستقبال.' : 'Now ringing full-screen on drivers\' devices.',
                    'fa-paper-plane',
                    'teal'
                );
            }

            renderAll();
        }


        // ===== مراحل الطلب + الخرائط + عدّاد الانتظار =====
        function statusLabel(st) {
            const ar = currentLang === 'ar';
            const m = {
                pending: ar ? '🔔 بانتظار القبول' : '🔔 Awaiting acceptance',
                declined_needs_supervisor: ar ? '⚠️ بانتظار سائق' : '⚠️ Awaiting a driver',
                en_route_er: ar ? '🚗 السائق في الطريق للاستلام' : '🚗 Driver heading to pickup',
                arrived_pickup: ar ? '📍 السائق وصل جهة الاستلام' : '📍 Driver arrived at pickup',
                en_route_dest: ar ? '🚚 في الطريق لجهة التسليم' : '🚚 Heading to destination',
                delivered: ar ? '✓ تم التسليم' : '✓ Delivered'
            };
            return m[st] || m.en_route_er;
        }
        function statusColor(st) {
            return st === 'delivered' ? 'bg-emerald-100 text-emerald-900' : (st === 'pending' || st === 'declined_needs_supervisor') ? 'bg-amber-100 text-amber-900 animate-pulse' : st === 'arrived_pickup' ? 'bg-violet-100 text-violet-900' : 'bg-cyan-100 text-cyan-900';
        }
        function openMapsTo(place, kind) {
            const base = String(place || '').trim();
            const q = kind === 'pickup' ? (base + '، مستشفى الملك عبدالعزيز، جدة') : (/مكة|جدة|Jeddah|Makkah/i.test(base) ? base : base + '، جدة');
            try { window.open('https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(q) + '&travelmode=driving', '_blank', 'noopener'); } catch (e) {}
        }
        function canOperateOrders() { return ['4050', '1020', '2030', '1010', '5060'].includes(String(activePermissionKey)); }
        function fmtWait(sec) { sec = Math.max(0, Math.floor(sec)); return pad2(Math.floor(sec / 60)) + ':' + pad2(sec % 60); }
        function driverGoToPickup(reqId) {
            const req = requests.find(r => r.id === reqId); if (!req || !canOperateOrders()) return;
            if (!req.navPickupAtMs) { req.navPickupAtMs = Date.now(); saveStateToLocal(); }
            openMapsTo(req.pickup, 'pickup');
        }
        function driverArrivedPickup(reqId) {
            const req = requests.find(r => r.id === reqId); if (!req || !canOperateOrders() || req.status !== 'en_route_er') return;
            req.status = 'arrived_pickup'; req.arrivedPickupAtMs = Date.now();
            saveStateToLocal(); playQuickSendConfirmationBeep();
            logCyberEvent('وصول السائق لجهة الاستلام (#' + req.id + ')');
            showToast(currentLang === 'ar' ? '📍 تم تسجيل الوصول وإشعار طالب الخدمة' : '📍 Arrival recorded — requester notified', currentLang === 'ar' ? 'بدأ عدّاد الانتظار.' : 'Waiting timer started.', 'fa-location-dot', 'teal');
            renderAll();
        }
        function driverGoToDestination(reqId) {
            const req = requests.find(r => r.id === reqId); if (!req || !canOperateOrders()) return;
            if (req.status === 'arrived_pickup') {
                req.waitSeconds = Math.round((Date.now() - (req.arrivedPickupAtMs || Date.now())) / 1000);
                req.status = 'en_route_dest'; req.departedAtMs = Date.now();
                saveStateToLocal(); renderAll();
            }
            openMapsTo(req.destination, 'dest');
        }
        function tickWaitTimers() {
            document.querySelectorAll('.kah-wait').forEach(el => {
                const since = Number(el.getAttribute('data-since')) || 0; if (since) el.textContent = fmtWait((Date.now() - since) / 1000);
            });
        }
        setInterval(tickWaitTimers, 1000);

        // ===== إفادة عدم وصول السائق / عدم قبول الطلب — تصل لمشرف وحدة السائقين والمساعد والمدير =====
        const ESC_ROLES = ['1020', '2030', '1010', '5060'];
        const ESC_CONTACT_IDS = ['sup_drivers_ayedh', 'assistant_fahad', 'director_yousef'];
        // التوجيه المتدرّج: المستوى الأول = مناوب الوردية الحالية (حسب جدول المهمات) + مشرف وحدة السائقين خلال دوامه الرسمي
        // المستوى الثاني = مساعد المدير والمدير: تنبيه فوري إذا لم يوجد مستلم، أو بعد 10 دقائق دون معالجة
        const ESC_SUP_ID = 'sup_drivers_ayedh', ESC_TIER2_ROLES = ['1020', '2030', '1010'], ESC_UP_MIN = 10;
        function escSupOnDuty(ms) { const d = new Date(ms || Date.now()); const wd = d.getDay(), m = d.getHours() * 60 + d.getMinutes(); return wd <= 4 && m >= 450 && m < 930; } // الأحد–الخميس 07:30–15:30
        function escShiftDuty() { try { if (isErReq()) { const x = extDutyNow(); return x ? (x.name || '') : ''; } const k = currentShiftKey(); return assignCell(k, shiftDutyDay(k)).shown || ''; } catch (e) { return ''; } }
        function escAccByName(nm) { if (!nm) return null; return Object.values(staffAccountsDirectory).find(a => a && a.roleKey === '4050' && samePerson(escPlainName(a.arName), nm)) || null; }
        function escRoute(req, type) {
            const tier1 = []; let dutyName = escShiftDuty();
            if (dutyName && type === 'no_show' && req.driver && samePerson(req.driver, dutyName)) dutyName = ''; // لا تُوجَّه الإفادة للسائق المعني نفسه
            const acc = escAccByName(dutyName); if (acc) tier1.push(acc.arName);
            const supOn = escSupOnDuty(); if (supOn && staffAccountsDirectory[ESC_SUP_ID]) tier1.push(staffAccountsDirectory[ESC_SUP_ID].arName);
            return { tier1, dutyName, supOn };
        }
        function escMe() { return activeStaffMember ? activeStaffMember.arName : ''; }
        function escMine(e) { const me = escMe(); return !!me && (e.tier1 || []).includes(me); }
        function escIsUp(e) { return !(e.tier1 && e.tier1.length) || (Date.now() - (Number(e.atMs) || 0)) >= ESC_UP_MIN * 60000; }
        function escCanSee(e) { const rk = String(activePermissionKey); return escMine(e) || ESC_TIER2_ROLES.includes(rk) || rk === '5060'; }
        function escAlertFor(e) { const rk = String(activePermissionKey); return escMine(e) || (ESC_TIER2_ROLES.includes(rk) && escIsUp(e)); }
        function escCanResolve(e) { return escMine(e) || ['1020', '2030', '1010', '5060'].includes(String(activePermissionKey)); }
        function escNames(list) { return (list || []).map(escPlainName).join('، '); }
        function escNoShowAfterMin(req) { const eta = req.etaUrgent ? 30 : (Number(req.etaMinutes) || 30); return Math.min(60, Math.max(30, eta)); }
        function escState(req) {
            if (!req || !req.createdAtMs) return null;
            const t0 = Number(req.createdAtMs) || 0, age = (Date.now() - t0) / 60000;
            if (req.status === 'pending' || req.status === 'declined_needs_supervisor') return { type: 'no_accept', due: age >= 30, atMs: t0 + 30 * 60000 };
            if (req.status === 'en_route_er') { const m = escNoShowAfterMin(req); return { type: 'no_show', due: age >= m, atMs: t0 + m * 60000 }; }
            return null;
        }
        function escOpen(req, type) { return (req.escalations || []).find(e => e.type === type && !e.resolved); }
        function escHHMM(ms) { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
        // سياسة إظهار أرقام الجوالات: يظهر رقم الموظف فقط أثناء نوبته الحالية في جدول المهمات، ويظهر رقم مشرف وحدة السائقين دائماً لخدمة المستفيدين
        // (مدير الإدارة ومؤسس النظام ومشرف وحدة السائقين يطّلعون على كل الأرقام بحكم الإدارة والتنسيق)
        function phonesFullAccess() { return isAuthenticated && !isErReq() && !isVisitorReadOnly(); } // منسوبو الإدارة يطّلعون على أرقام زملائهم — والقيد على طالبي الخدمة من خارج الإدارة
        function isSupName(name) { try { const st = staffAccountsDirectory[ESC_SUP_ID]; return !!(name && st && samePerson(escPlainName(st.arName), escPlainName(name))); } catch (e) { return false; } }
        function isOnDutyNow(name) { try { const d = escShiftDuty(); return !!(name && d && samePerson(d, escPlainName(name))); } catch (e) { return false; } }
        function phoneAllowed(name, slotNow) {
            if (!isAuthenticated || isVisitorReadOnly()) return false;
            if (phonesFullAccess() || isSupName(name)) return true;
            return slotNow === undefined ? isOnDutyNow(name) : !!slotNow;
        }
        const PHONE_MASK_HTML = '<span class="inline-flex items-center gap-1 text-slate-400 font-mono" dir="ltr"><i class="fa-solid fa-lock text-[9px]"></i>05••••••••</span>';
        function phoneForName(name) {
            if (!name || isVisitorReadOnly() || !phoneAllowed(name)) return '';
            try { const d = driversRoster.find(x => samePerson(x.name, name)); if (d && driverPhones[d.id]) return driverPhones[d.id]; } catch (e) {}
            try { const m = allScheduleStaff(); const k = Object.keys(m).find(n => m[n] && samePerson(n, name)); if (k) return m[k]; } catch (e) {}
            return '';
        }
        function escPlainName(arName) { return String(arName || '').replace(/\s*\(.*\)\s*$/, '').trim(); }
        function escContactsHtml(req, type) {
            const ar = currentLang === 'ar';
            const roles = { sup_drivers_ayedh: ar ? 'مشرف وحدة السائقين' : 'Drivers supervisor', assistant_fahad: ar ? 'مؤسس النظام' : 'System founder', director_yousef: ar ? 'مدير الإدارة' : 'Director' };
            const rows = [];
            if (type === 'no_show' && req.driver) rows.push({ nm: req.driver, rl: ar ? 'السائق المكلّف' : 'Assigned driver', ph: phoneForName(req.driver) });
            const dn = escShiftDuty();
            if (dn && !(type === 'no_show' && req.driver && samePerson(req.driver, dn))) rows.push({ nm: dn, rl: ar ? 'مناوب الوردية الحالية' : 'Current shift duty', ph: phoneForName(dn) });
            const supOn = escSupOnDuty();
            ESC_CONTACT_IDS.forEach(id => { const st = staffAccountsDirectory[id]; if (st) rows.push({ nm: escPlainName(ar ? st.arName : st.enName), rl: roles[id] + (id === ESC_SUP_ID && !supOn ? (ar ? ' — خارج الدوام الآن' : ' — off duty now') : ''), ph: phoneForName(escPlainName(st.arName)) }); });
            return `<div class="esc-contacts"><div class="ttl"><i class="fa-solid fa-headset text-rose-600"></i> ${ar ? 'التواصل المباشر' : 'Direct contact'}</div>${rows.map(r => `<div class="esc-c"><div><div class="nm">${escHtml(r.nm)}</div><div class="rl">${escHtml(r.rl)}</div></div><div class="flex gap-1.5">${r.ph ? `<a href="tel:${escHtml(r.ph)}" class="bg-cyan-600" title="${ar ? 'اتصال' : 'Call'}"><i class="fa-solid fa-phone"></i></a><a href="https://wa.me/966${escHtml(String(r.ph).replace(/^0/, ''))}" target="_blank" rel="noopener noreferrer" class="bg-emerald-600" title="WhatsApp"><i class="fa-brands fa-whatsapp"></i></a>` : `<span class="text-[10.5px] font-black text-slate-500 self-center">${ar ? 'تصله الإفادة على المنصة' : 'Notified in-app'}</span>`}</div></div>`).join('')}</div>`;
        }
        function escResolvedHtml(req) {
            const ar = currentLang === 'ar';
            const done = (req.escalations || []).filter(e => e.resolved);
            if (!done.length) return '';
            return done.map(e => `<div class="esc-resolved"><i class="fa-solid fa-circle-check"></i><span>${ar
                ? `تمت معالجة إفادتك (${e.type === 'no_show' ? 'عدم وصول السائق' : 'عدم قبول الطلب'}) بواسطة <b>${escHtml(escPlainName(e.resolvedBy) || 'الإدارة')}</b> الساعة <b dir="ltr">${escHHMM(e.resolvedAtMs || Date.now())}</b>`
                : `Your report (${e.type === 'no_show' ? "driver didn't arrive" : 'not accepted'}) was handled by <b>${escHtml(escPlainName(e.resolvedBy) || 'management')}</b> at <b>${escHHMM(e.resolvedAtMs || Date.now())}</b>`}</span></div>`).join('');
        }
        function renderEscalationBox(req) {
            const ar = currentLang === 'ar';
            if (isVisitorReadOnly() || String(activePermissionKey) === '4050') return '';
            const resolvedHtml = escResolvedHtml(req);
            const canReport = req.createdByUid === hrUid() || req.driverUid === hrUid() || ['1020', '2030', '1010', '5060'].includes(String(activePermissionKey));
            if (!canReport) return resolvedHtml;
            const st = escState(req); if (!st) return resolvedHtml;
            if (!st.due) return resolvedHtml + `<div class="esc-hint"><i class="fa-regular fa-clock ml-1"></i>${st.type === 'no_show'
                ? (ar ? `إذا لم يصل السائق حتى الساعة <b dir="ltr">${escHHMM(st.atMs)}</b> تظهر لك هنا خانة لإثبات عدم وصوله وإبلاغ المسؤولين.` : `If the driver hasn't arrived by <b>${escHHMM(st.atMs)}</b>, a box will appear here to report it.`)
                : (ar ? `إذا لم يُقبل الطلب حتى الساعة <b dir="ltr">${escHHMM(st.atMs)}</b> تظهر لك هنا خانة التواصل المباشر مع المسؤولين.` : `If no driver accepts by <b>${escHHMM(st.atMs)}</b>, direct contact with supervisors will open here.`)}</div>`;
            const open = escOpen(req, st.type);
            const title = st.type === 'no_show' ? (ar ? 'لم يصل السائق حتى الآن؟' : "Driver hasn't arrived?") : (ar ? 'لم يُقبل طلبك خلال 30 دقيقة؟' : 'Not accepted within 30 minutes?');
            const desc = st.type === 'no_show'
                ? (ar ? 'يمكنك إثبات عدم وصول السائق، وتصل الإفادة فوراً إلى مناوب الوردية المسؤول، وإن لم تُعالج خلال 10 دقائق تُرفع إلى مساعد المدير والمدير.' : 'Confirm the driver has not arrived; the report goes to the responsible shift duty at once, and is escalated to the assistant director and director if not handled within 10 minutes.')
                : (ar ? 'مضت 30 دقيقة دون قبول الطلب. أرسل الإفادة لتصل فوراً إلى مناوب الوردية المسؤول، أو تواصل مباشرة مع المسؤولين.' : '30 minutes have passed without acceptance. Send a report or contact the supervisors directly.');
            const body = open
                ? `<div class="esc-done"><i class="fa-solid fa-circle-check ml-1"></i>${ar ? `تم إرسال الإفادة الساعة <b dir="ltr">${escHHMM(open.atMs)}</b> — بانتظار إجراء المسؤولين.` : `Report sent at <b>${escHHMM(open.atMs)}</b> — awaiting action.`}</div>`
                : `<textarea id="escNote-${escHtml(req.id)}" maxlength="200" placeholder="${ar ? 'ملاحظة اختيارية (مثال: حاولت الاتصال بالسائق ولم يرد)' : 'Optional note (e.g. tried calling the driver, no answer)'}"></textarea>
                   <button type="button" class="esc-send" onclick="submitEscalation('${escHtml(req.id)}','${st.type}')"><i class="fa-solid fa-triangle-exclamation"></i>${st.type === 'no_show' ? (ar ? 'تأكيد عدم وصول السائق وإرسال الإفادة' : "Confirm driver didn't arrive & report") : (ar ? 'إرسال إفادة عدم قبول الطلب' : 'Report: order not accepted')}</button>`;
            return resolvedHtml + `<div class="esc-box"><h4><i class="fa-solid fa-triangle-exclamation"></i>${title}</h4><p>${desc}</p>${body}${escContactsHtml(req, st.type)}</div>`;
        }
        function submitEscalation(reqId, type) {
            const ar = currentLang === 'ar';
            if (isVisitorReadOnly()) { showVisitorReadOnlyAlert(); return; }
            const req = requests.find(r => r.id === reqId); if (!req) return;
            const st = escState(req); if (!st || !st.due || st.type !== type || escOpen(req, type)) { renderAll(); return; }
            try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {}
            const note = sanitizeHtmlInput(((document.getElementById('escNote-' + reqId) || {}).value || '').trim()).slice(0, 200);
            const me = activeStaffMember ? activeStaffMember.arName : 'طالب الخدمة';
            const rt = escRoute(req, type);
            const e = { id: generateCollisionFreeId('ES'), type, byName: me, byUid: hrUid(), atMs: Date.now(), at24: getFormatted24hTimestamp(), note, tier1: rt.tier1, dutyName: rt.dutyName || '', resolved: false, resolvedBy: '', resolvedByUid: '', resolvedAtMs: 0 };
            req.escalations = (req.escalations || []).concat([e]);
            saveStateToLocal();
            const cat = type === 'no_show' ? 'إفادة عدم وصول السائق' : 'إفادة عدم قبول الطلب خلال 30 دقيقة';
            const tk = { id: generateCollisionFreeId('TK'), sender: me, category: cat, message: `الطلب #${req.id} — ${req.title} — ${req.pickup} ← ${req.destination}${req.driver ? ' — السائق: ' + req.driver : ''}${note ? ' — ملاحظة: ' + note : ''}`, createdAt: e.at24, createdAtMs: e.atMs, resolved: false };
            supportTickets.unshift(tk);
            if (isFirebaseCloudActive && firestoreDb) firestoreDb.collection('kah_tickets').doc(tk.id).set(tk).catch(() => {});
            logCyberEvent(`${cat} للطلب #${req.id} بواسطة ${me}.`);
            playQuickSendConfirmationBeep();
            showToast(ar ? 'تم إرسال الإفادة ✓' : 'Report sent ✓', rt.tier1.length ? (ar ? 'وصلت إلى: ' + escNames(rt.tier1) + '، وتُرفع للإدارة إن لم تُعالج خلال 10 دقائق.' : 'Sent to: ' + rt.tier1.map(escPlainName).join(', ') + '; escalated if not handled in 10 min.') : (ar ? 'وصلت مباشرة إلى مساعد المدير والمدير.' : 'Sent directly to the assistant director and director.'), 'fa-triangle-exclamation', 'amber');
            renderAll();
        }
        function resolveEscalation(reqId, escId) {
            if (isVisitorReadOnly()) return;
            const req = requests.find(r => r.id === reqId); if (!req) return;
            const rows = (req.escalations || []).slice(); const at = rows.findIndex(x => x.id === escId);
            if (at < 0 || rows[at].resolved || !escCanResolve(rows[at])) return;
            const e = rows.splice(at, 1)[0]; e.resolved = true;
            e.resolvedBy = activeStaffMember ? activeStaffMember.arName : ''; e.resolvedByUid = hrUid(); e.resolvedAtMs = Date.now();
            rows.push(e); req.escalations = rows; // يضع الإفادة المعالجة في آخر القائمة حتى تتحقق قاعدة Firestore دون إعادة تحرير السجلات السابقة
            saveStateToLocal();
            logCyberEvent(`معالجة إفادة (${e.type === 'no_show' ? 'عدم وصول السائق' : 'عدم قبول الطلب'}) للطلب #${req.id} بواسطة ${e.resolvedBy}.`);
            showToast(currentLang === 'ar' ? 'تم إغلاق الإفادة ✓' : 'Report closed ✓', '', 'fa-circle-check', 'teal');
            renderAll();
        }
        function sysNotify(title, body, tag) {
            try {
                if ('Notification' in window && Notification.permission === 'granted') {
                    new Notification(title, { body, tag: tag || 'waddiha-esc', renotify: true, icon: (document.querySelector('link[rel="apple-touch-icon"]') || {}).href || undefined });
                }
            } catch (e) {}
            try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {}
        }
        function escNotifiedGet() { try { return JSON.parse(localStorage.getItem('kah_esc_resolved_seen') || '{}') || {}; } catch (e) { return {}; } }
        function escNotifiedSet(o) { try { localStorage.setItem('kah_esc_resolved_seen', JSON.stringify(o)); } catch (e) {} }
        function checkEscalationResolvedNotices() {
            if (!isAuthenticated || isVisitorReadOnly() || !activeStaffMember) return;
            const ar = currentLang === 'ar';
            const me = activeStaffMember.arName;
            const seen = escNotifiedGet(); let changed = false;
            requests.forEach(r => (r.escalations || []).forEach(e => {
                if (!e.resolved || seen[e.id] || e.byName !== me) return;
                seen[e.id] = 1; changed = true;
                if (Date.now() - (Number(e.resolvedAtMs) || 0) > 12 * 3600000) return;
                const who = escPlainName(e.resolvedBy) || (ar ? 'الإدارة' : 'management');
                const t = ar ? '✅ تمت معالجة إفادتك' : '✅ Your report was handled';
                const b = ar ? `الطلب #${r.id} — عالجها ${who} الساعة ${escHHMM(e.resolvedAtMs || Date.now())}` : `Order #${r.id} — handled by ${who} at ${escHHMM(e.resolvedAtMs || Date.now())}`;
                try { playQuickSendConfirmationBeep(); } catch (x) {}
                showToast(t, b, 'fa-circle-check', 'teal');
                sysNotify(t, b, 'waddiha-esc-' + e.id);
            }));
            if (changed) escNotifiedSet(seen);
        }
        let escAlertedIds = {};
        function renderEscalationAlerts() {
            const box = document.getElementById('escalationAlertsPanel'); if (!box) return;
            const ar = currentLang === 'ar';
            if (!isAuthenticated || isVisitorReadOnly()) { box.style.display = 'none'; box.innerHTML = ''; return; }
            const items = [];
            requests.forEach(r => (r.escalations || []).forEach(e => { if (!e.resolved && escCanSee(e)) items.push({ r, e, hot: escAlertFor(e) }); }));
            items.sort((a, b) => (b.hot - a.hot) || ((b.e.atMs || 0) - (a.e.atMs || 0)));
            if (!items.length) { box.style.display = 'none'; box.innerHTML = ''; return; }
            const fresh = items.filter(x => x.hot && !escAlertedIds[x.e.id]);
            if (fresh.length) {
                fresh.forEach(x => { escAlertedIds[x.e.id] = 1; });
                const f = fresh[0]; const up = !escMine(f.e) && f.e.tier1 && f.e.tier1.length;
                const t = up ? (ar ? '⏫ إفادة لم تُعالج خلال 10 دقائق' : '⏫ Report not handled in 10 min') : (ar ? '🚨 إفادة جديدة من طالب خدمة' : '🚨 New requester report');
                const bd = ar ? `${f.e.type === 'no_show' ? 'عدم وصول السائق' : 'عدم قبول الطلب'} — الطلب #${f.r.id}` : `Order #${f.r.id}`;
                try { playIncomingOrderAlertTone(); } catch (e) {}
                sysNotify(t, bd, 'waddiha-esc-' + f.e.id);
                showToast(t, bd, 'fa-triangle-exclamation', 'amber');
            }
            const hot = items.filter(x => x.hot), quiet = items.filter(x => !x.hot);
            const row = (x) => {
                const { r, e } = x; const ph = e.type === 'no_show' ? phoneForName(r.driver) : '';
                const waited = Math.max(0, Math.round((Date.now() - (Number(e.atMs) || Date.now())) / 60000));
                const left = Math.max(0, ESC_UP_MIN - waited);
                const recv = (e.tier1 && e.tier1.length) ? escNames(e.tier1) : (ar ? 'لا يوجد مناوب متاح — رُفعت مباشرة للإدارة' : 'No duty available — sent to management');
                const upTag = (e.tier1 && e.tier1.length && escIsUp(e)) ? `<span class="esc-tag bg-violet-100 text-violet-800">${ar ? 'مرفوعة للإدارة' : 'Escalated'}</span>` : '';
                return `<div class="esc-item"><div class="flex flex-wrap items-center gap-2"><span class="esc-tag ${e.type === 'no_show' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900'}">${e.type === 'no_show' ? (ar ? 'لم يصل السائق' : "Driver didn't arrive") : (ar ? 'لم يُقبل الطلب' : 'Not accepted')}</span>${upTag}<span class="text-[11px] font-black text-slate-500" dir="ltr">#${escHtml(r.id)}</span><span class="text-[11px] font-bold text-slate-500">${ar ? `منذ ${waited} دقيقة` : `${waited} min ago`}</span></div>
                    <div class="font-black text-slate-900">${escHtml(r.title)}</div>
                    <div class="text-[11.5px] font-bold text-slate-600">${escHtml(r.pickup)} ← ${escHtml(r.destination)}</div>
                    <div class="text-[11.5px] font-bold text-slate-600">${ar ? 'طالب الخدمة' : 'Requester'}: <b class="text-slate-900">${escHtml(e.byName)}</b>${r.driver && e.type === 'no_show' ? ` • ${ar ? 'السائق' : 'Driver'}: <b class="text-slate-900">${escHtml(r.driver)}</b>` : ''}</div>
                    <div class="text-[11.5px] font-bold text-slate-600">${ar ? 'المستلم' : 'Assigned to'}: <b class="text-slate-900">${escHtml(recv)}</b>${!x.hot && e.tier1 && e.tier1.length ? ` • <span class="text-violet-700 font-black">${ar ? `تُرفع إليك بعد ${left} دقيقة إن لم تُعالج` : `escalates to you in ${left} min`}</span>` : ''}</div>
                    ${e.note ? `<div class="text-[11.5px] font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">${escHtml(e.note)}</div>` : ''}
                    <div class="esc-act">${ph ? `<a href="tel:${escHtml(ph)}" class="bg-cyan-600 text-white"><i class="fa-solid fa-phone"></i>${ar ? 'اتصال بالسائق' : 'Call driver'}</a>` : ''}${escCanResolve(e) ? `<button type="button" onclick="resolveEscalation('${escHtml(r.id)}','${escHtml(e.id)}')" class="bg-emerald-600 text-white"><i class="fa-solid fa-check"></i>${ar ? 'تمت المعالجة' : 'Mark handled'}</button>` : ''}</div></div>`;
            };
            box.style.display = '';
            box.innerHTML = (hot.length ? `<div class="esc-panel"><div class="esc-head"><span><i class="fa-solid fa-triangle-exclamation ml-1"></i>${ar ? 'إفادات طالبي الخدمة بانتظار إجرائك' : 'Requester reports awaiting your action'}</span><span class="bg-white text-rose-700 rounded-full px-2.5 py-0.5 text-[11px] font-black">${hot.length}</span></div>${hot.map(row).join('')}</div>` : '')
                + (quiet.length ? `<details class="esc-quiet ${hot.length ? 'mt-3' : ''}"><summary><span><i class="fa-regular fa-eye ml-1"></i>${ar ? 'إفادات لدى المناوب (للاطلاع — دون تنبيه)' : 'Reports with the shift duty (for info)'}</span><span class="cnt">${quiet.length}</span></summary>${quiet.map(row).join('')}</details>` : '');
        }
        // ===== سجل الإفادات (للمدير والمساعد ومشرف وحدة السائقين) =====
        function escLogAllowed() { return isAuthenticated && !isVisitorReadOnly() && ['1020', '2030', '1010', '5060'].includes(String(activePermissionKey)); }
        function openEscLogModal() { if (!escLogAllowed()) return; try { toggleMoreMenu(false); } catch (e) {} openAttModal('esc'); }
        function renderEscLog(target) {
            const box = target || document.getElementById('escLogBody'); if (!box) return; const ar = currentLang === 'ar';
            const all = []; requests.forEach(r => (r.escalations || []).forEach(e => all.push({ r, e })));
            all.sort((a, b) => (b.e.atMs || 0) - (a.e.atMs || 0));
            const done = all.filter(x => x.e.resolved), mins = done.map(x => Math.max(0, Math.round(((x.e.resolvedAtMs || 0) - (x.e.atMs || 0)) / 60000)));
            const avg = mins.length ? Math.round(mins.reduce((a, b) => a + b, 0) / mins.length) : 0;
            const upN = all.filter(x => !(x.e.tier1 && x.e.tier1.length) || (x.e.resolved ? ((x.e.resolvedAtMs || 0) - (x.e.atMs || 0)) >= ESC_UP_MIN * 60000 : escIsUp(x.e))).length;
            const stat = (n, l, c) => `<div class="rounded-2xl border ${c} p-3 text-center"><div class="text-xl font-black">${n}</div><div class="text-[10.5px] font-black opacity-80">${l}</div></div>`;
            const head = `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">${stat(all.length, ar ? 'إجمالي الإفادات' : 'Total', 'border-slate-200 bg-slate-50')}${stat(all.length - done.length, ar ? 'بانتظار المعالجة' : 'Open', 'border-rose-200 bg-rose-50 text-rose-800')}${stat(upN, ar ? 'رُفعت للإدارة' : 'Escalated', 'border-violet-200 bg-violet-50 text-violet-800')}${stat(mins.length ? avg + (ar ? ' د' : ' m') : '—', ar ? 'متوسط زمن المعالجة' : 'Avg handling', 'border-emerald-200 bg-emerald-50 text-emerald-800')}</div>`;
            if (!all.length) { box.innerHTML = head + `<div class="text-center py-8 font-bold text-slate-400">${ar ? 'لا توجد إفادات حتى الآن.' : 'No reports yet.'}</div>`; return; }
            box.innerHTML = head + all.slice(0, 200).map(({ r, e }) => {
                const m = e.resolved ? Math.max(0, Math.round(((e.resolvedAtMs || 0) - (e.atMs || 0)) / 60000)) : 0;
                const st = e.resolved
                    ? `<span class="esc-tag bg-emerald-100 text-emerald-800">${ar ? `عولجت بواسطة ${escHtml(escPlainName(e.resolvedBy))} خلال ${m} دقيقة` : `Handled by ${escHtml(escPlainName(e.resolvedBy))} in ${m} min`}</span>`
                    : (escIsUp(e) ? `<span class="esc-tag bg-violet-100 text-violet-800">${ar ? 'مرفوعة للإدارة — بانتظار المعالجة' : 'Escalated — open'}</span>` : `<span class="esc-tag bg-amber-100 text-amber-900">${ar ? 'لدى المناوب — بانتظار المعالجة' : 'With shift duty — open'}</span>`);
                const recv = (e.tier1 && e.tier1.length) ? escNames(e.tier1) : (ar ? 'الإدارة مباشرة' : 'Management directly');
                return `<div class="border border-slate-200 rounded-2xl p-3 mb-2 grid gap-1"><div class="flex flex-wrap items-center gap-1.5"><span class="esc-tag ${e.type === 'no_show' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900'}">${e.type === 'no_show' ? (ar ? 'لم يصل السائق' : "Driver didn't arrive") : (ar ? 'لم يُقبل الطلب' : 'Not accepted')}</span>${st}</div>
                    <div class="font-black text-slate-900">${escHtml(r.title)} <span class="text-slate-400 font-bold" dir="ltr">#${escHtml(r.id)}</span></div>
                    <div class="font-bold text-slate-600">${ar ? 'أرسلها' : 'By'}: <b class="text-slate-900">${escHtml(e.byName)}</b> • <span dir="ltr">${escHtml(e.at24 || '')}</span></div>
                    <div class="font-bold text-slate-600">${ar ? 'استلمها' : 'Received by'}: <b class="text-slate-900">${escHtml(recv)}</b>${r.driver && e.type === 'no_show' ? ` • ${ar ? 'السائق' : 'Driver'}: <b class="text-slate-900">${escHtml(r.driver)}</b>` : ''}</div>
                    ${e.note ? `<div class="font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">${escHtml(e.note)}</div>` : ''}
                    ${attKindsICanIssue().includes(e.type === 'no_show' ? 'late_deliver' : 'no_accept') ? `<div><button type="button" class="hr-btn sec sm" onclick="escToAtt('${escHtml(r.id)}','${e.type === 'no_show' ? 'late_deliver' : 'no_accept'}')"><i class="fa-solid fa-file-pen"></i>${ar ? 'إصدار إفادة للموظف المعني' : 'Issue a statement'}</button></div>` : ''}</div>`;
            }).join('');
        }
        function escToAtt(rid, kind) {
            const r = (requests || []).find(x => x.id === rid); if (!r) return;
            const e = (r.escalations || []).slice().reverse().find(x => (kind === 'late_deliver') === (x.type === 'no_show')) || {};
            const name = kind === 'late_deliver' ? (r.driver || '') : (e.dutyName || '');
            attPrefill = { kind, rid, name }; attKind = kind; attTab = 'issue'; attOpen = ''; renderAtt();
        }
        let escDueSig = '';
        setInterval(() => {
            if (!isAuthenticated) return;
            const sig = requests.map(r => { const st = escState(r); return st && st.due ? r.id + st.type : ''; }).join('|');
            if (sig !== escDueSig) { escDueSig = sig; try { renderErRequesterView(); } catch (e) {} }
            try { renderEscalationAlerts(); } catch (e) {}
        }, 20000);
        function notifyRequesterIfNeeded(prevMap, list) {
            if (!activeStaffMember) return;
            list.forEach(r => {
                const pv = prevMap[r.id];
                if (pv && pv !== r.status && r.status === 'arrived_pickup' && r.createdByActor === activeStaffMember.arName) {
                    playQuickSendConfirmationBeep();
                    showToast(currentLang === 'ar' ? '📍 وصل السائق لجهة الاستلام' : '📍 The driver has arrived', (r.driver || '') + ' — #' + r.id, 'fa-location-dot', 'amber');
                    try { triggerNativeBackgroundNotification('📍 وصل السائق', (r.driver || '') + ' — #' + r.id); } catch (e) {}
                }
                if (activePermissionKey === '5060' && r.declines && r.declines.length && (prevMap['d_' + r.id] || 0) < r.declines.length && prevMap['d_' + r.id] !== undefined) {
                    const d = r.declines[r.declines.length - 1];
                    playQuickSendConfirmationBeep();
                    showToast(currentLang === 'ar' ? '❌ رفض طلب #' + r.id : '❌ Order #' + r.id + ' declined', (d.by || '') + ': ' + (d.reason || ''), 'fa-ban', 'amber');
                }
            });
        }


        // =================================================================
        // شؤون الموظفين: (1) إفادات الدوام — غياب/تأخير/انسحاب/عدم إثبات البصمة
        //                 (2) ملفات الموظفين — شهادات/دورات/سيرة ذاتية
        // =================================================================
        let kahMyProf = {};
        // من يُصدر الإفادات: المدير والمساعد (الدوام) — مشرف وحدة السائقين (الطلبات المرفوضة)
        const ATT_DIR_ROLES = ['1020', '2030', '1010'], ATT_SUP_ROLE = '5060';
        const ATT_TYPES = {
            rejected: { ar: 'رفض طلب إسناد مهمة', en: 'Declined order', ic: 'fa-ban', box: '#e11d48', tag: 'bg-rose-100 text-rose-800' },
            absence: { ar: 'غياب', en: 'Absence', ic: 'fa-user-xmark', box: '#dc2626', tag: 'bg-red-100 text-red-800' },
            late: { ar: 'تأخير', en: 'Lateness', ic: 'fa-clock', box: '#d97706', tag: 'bg-amber-100 text-amber-900' },
            early: { ar: 'انسحاب', en: 'Early leave', ic: 'fa-person-walking-arrow-right', box: '#7c3aed', tag: 'bg-violet-100 text-violet-800' },
            nofp: { ar: 'عدم إثبات البصمة (حضور / خروج)', en: 'Missed fingerprint (in/out)', ic: 'fa-fingerprint', box: '#0284c7', tag: 'bg-sky-100 text-sky-800' },
            no_accept: { ar: 'عدم قبول طلب إسناد مهمة', en: 'Order not accepted', ic: 'fa-bell-slash', box: '#be123c', tag: 'bg-rose-100 text-rose-800' },
            late_accept: { ar: 'التأخر في قبول طلب إسناد مهمة', en: 'Late order acceptance', ic: 'fa-hourglass-end', box: '#c2410c', tag: 'bg-orange-100 text-orange-800' },
            no_deliver: { ar: 'عدم تسليم العيّنة أو المستلزم أو الدواء', en: 'Item not delivered', ic: 'fa-box-open', box: '#9f1239', tag: 'bg-rose-100 text-rose-900' },
            late_deliver: { ar: 'التأخر في التسليم لجهة الاستلام', en: 'Late delivery', ic: 'fa-truck-fast', box: '#b45309', tag: 'bg-amber-100 text-amber-900' },
            no_show: { ar: 'قبول الطلب وعدم الوصول لموقع الاستلام', en: 'Accepted but no-show at pickup', ic: 'fa-location-dot', box: '#9d174d', tag: 'bg-pink-100 text-pink-800' },
            no_platform: { ar: 'عدم تنفيذ المهمة عبر منصة ودّيها', en: 'Task not run through Waddiha', ic: 'fa-mobile-screen-button', box: '#0e7490', tag: 'bg-cyan-100 text-cyan-800' },
            no_instr: { ar: 'عدم الالتزام بتوجيهات المشرفين والإدارة', en: 'Not following instructions', ic: 'fa-user-shield', box: '#4338ca', tag: 'bg-indigo-100 text-indigo-800' },
            left_post: { ar: 'ترك موقع العمل أثناء المناوبة دون إذن', en: 'Left post during shift', ic: 'fa-door-open', box: '#7e22ce', tag: 'bg-purple-100 text-purple-800' },
            no_check: { ar: 'عدم إجراء الفحص اليومي للمركبة', en: 'Daily vehicle check not done', ic: 'fa-clipboard-list', box: '#a16207', tag: 'bg-yellow-100 text-yellow-900' },
            traffic: { ar: 'مخالفة التعليمات المرورية أثناء تنفيذ المهمة', en: 'Traffic violation during a task', ic: 'fa-traffic-light', box: '#ca8a04', tag: 'bg-yellow-100 text-yellow-900' },
            conduct: { ar: 'سوء التعامل مع المراجعين أو الزملاء', en: 'Misconduct with staff or visitors', ic: 'fa-comments', box: '#b91c1c', tag: 'bg-red-100 text-red-800' },
            other: { ar: 'أخرى', en: 'Other', ic: 'fa-pen-to-square', box: '#475569', tag: 'bg-slate-100 text-slate-800' }
        };
        // مخالفات المهام (إسناد المهمة والتسليم) — يصدرها المدير ومساعده ومشرف وحدة السائقين، وتُعالج داخلياً (رد ثم قرار)
        const ATT_TASK_KINDS = ['no_accept', 'rejected', 'late_accept', 'no_show', 'no_deliver', 'late_deliver', 'no_platform'];
        // الانضباط والالتزام — تُعالج داخلياً
        const ATT_CONDUCT_KINDS = ['no_instr', 'traffic', 'left_post', 'no_check', 'conduct'];
        const ATT_SUP_EXTRA = ['no_instr', 'traffic', 'no_check']; // يصدرها مشرف وحدة السائقين أيضاً
        const ATT_DUTY_KINDS = ['absence', 'late', 'early', 'nofp'];
        function attInternal(k) { return ATT_TASK_KINDS.includes(k) || ATT_CONDUCT_KINDS.includes(k) || k === 'other'; }
        function attDated(k) { return ATT_CONDUCT_KINDS.includes(k) || k === 'no_platform'; }
        function attSupKinds() { return ATT_TASK_KINDS.concat(ATT_SUP_EXTRA); }
        function attTaskReq(k) { return ['no_accept', 'late_accept', 'no_show', 'no_deliver', 'late_deliver'].includes(k); }
        const ATT_STATUS = {
            issued: { ar: 'بانتظار ردّ الموظف', en: 'Awaiting employee reply', tag: 'bg-amber-100 text-amber-900', ic: 'fa-hourglass-half' },
            replied: { ar: 'ردّ الموظف — بانتظار رأي الرئيس المباشر', en: 'Replied — awaiting supervisor', tag: 'bg-sky-100 text-sky-800', ic: 'fa-reply' },
            reviewed: { ar: 'تمت المراجعة — جاهزة للطباعة', en: 'Reviewed — ready to print', tag: 'bg-indigo-100 text-indigo-800', ic: 'fa-file-signature' },
            sent: { ar: 'رُفعت لإدارة مراقبة الدوام', en: 'Sent to attendance office', tag: 'bg-emerald-100 text-emerald-800', ic: 'fa-paper-plane' },
            closed: { ar: 'أُغلقت', en: 'Closed', tag: 'bg-emerald-100 text-emerald-800', ic: 'fa-circle-check' }
        };
        let attRows = [], attTab = '', attKind = 'absence', attOpen = '', attBusy = false, attPendingN = 0, attPendingSeen = -1, attStaff = null, attPrefill = null;
        function hrUid() { try { return (firebaseAuth && firebaseAuth.currentUser && firebaseAuth.currentUser.uid) || ''; } catch (e) { return ''; } }
        function hrStaffOk() { return isAuthenticated && !isVisitorReadOnly() && !['8090', '3040', '9010'].includes(String(activePermissionKey)); } // المدير المناوب (الطوارئ) ليس من منسوبي الإدارة
        function isErReq() { return isAuthenticated && ['3040', '9010'].includes(String(activePermissionKey)); } // طالبو الخدمة من خارج الإدارة (الطوارئ وحسابات الأقسام): يرون طلباتهم فقط
        function isErDuty() { return isAuthenticated && String(activePermissionKey) === '3040'; }
        function isDeptAcc() { return isAuthenticated && String(activePermissionKey) === '9010'; }
        function myExtGrp() { const rk = String(activePermissionKey || ''); if (rk === '3040') return 'ER'; if (rk === '9010') { try { const u = firebaseAuth && firebaseAuth.currentUser; return u ? u.uid : 'X'; } catch (e) { return 'X'; } } return 'INT'; }
        function attIsDir() { return isAuthenticated && !isVisitorReadOnly() && ATT_DIR_ROLES.includes(String(activePermissionKey)); }
        function attIsSup() { return isAuthenticated && !isVisitorReadOnly() && String(activePermissionKey) === ATT_SUP_ROLE; }
        function hrReviewer() { return attIsDir() || attIsSup(); }
        function attKindsICanIssue() { return attIsDir() ? ATT_DUTY_KINDS.concat(ATT_TASK_KINDS, ATT_CONDUCT_KINDS, ['other']) : attIsSup() ? attSupKinds() : []; }
        function attCanManage(r) { return attIsDir() || (attIsSup() && attSupKinds().includes(r.kind)); }
        function hrPlainName(s) { return String(s || '').replace(/\s*\(.*\)\s*$/, '').replace(/^(أ\.|د\.|م\.)\s*/, '').trim(); }
        function hrJobOf(s) { const m = String(s || '').match(/\(([^)]+)\)\s*$/); return m ? m[1].trim() : ''; }
        function hrMyName() { return (kahMyProf && kahMyProf.name) || hrPlainName(activeStaffMember && activeStaffMember.arName); }
        function hrMyJob() { return (kahMyProf && kahMyProf.jobTitle) || hrJobOf(activeStaffMember && activeStaffMember.arName) || ''; }
        function hrDate(v) { if (!v) return '—'; const p = String(v).split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : v; }
        function hrNum(v, max) { const n = parseInt(v, 10); return isNaN(n) || n < 0 ? 0 : Math.min(n, max || 99999); }
        function hrClean(v, n) { return sanitizeHtmlInput(String(v || '').trim()).slice(0, n || 120); }
        function hrNoDb() { showToast(currentLang === 'ar' ? 'تعذّر الاتصال بقاعدة البيانات' : 'Database unavailable', currentLang === 'ar' ? 'تأكد من الاتصال بالإنترنت ونشر القواعد الجديدة.' : '', 'fa-triangle-exclamation', 'amber'); }
        function attBox(kind, big) { const t = ATT_TYPES[kind] || ATT_TYPES.absence; const ar = currentLang === 'ar'; return `<span class="att-kbox${big ? ' big' : ''}" style="--k:${t.box}"><i class="fa-solid ${t.ic}"></i><span>${ar ? t.ar : t.en}</span></span>`; }

        // ---------- (1) الإفادات ----------
        function openAttModal(tab, prefill) {
            if (!hrStaffOk()) { if (isVisitorReadOnly()) showVisitorReadOnlyAlert(); return; }
            attPrefill = prefill || null; attOpen = '';
            if (prefill && attKindsICanIssue().includes(prefill.kind)) { attKind = prefill.kind; attTab = 'issue'; }
            else attTab = tab || (hrReviewer() ? 'follow' : 'mine');
            setDisplay('attModal', true, 'flex'); renderAtt(); loadAtt();
        }
        async function loadAtt() {
            if (!firestoreDb || !hrUid()) { attRows = []; renderAtt(); return; }
            try {
                const rows = []; const seen = {};
                const add = s => s.forEach(d => { if (!seen[d.id]) { seen[d.id] = 1; rows.push(Object.assign({ id: d.id }, d.data())); } });
                if (attIsDir()) add(await firestoreDb.collection('kah_att_reports').orderBy('issuedAtMs', 'desc').limit(400).get());
                else if (attIsSup()) add(await firestoreDb.collection('kah_att_reports').where('kind', 'in', attSupKinds()).get());
                add(await firestoreDb.collection('kah_att_reports').where('uid', '==', hrUid()).get());
                rows.sort((a, b) => (b.issuedAtMs || 0) - (a.issuedAtMs || 0)); attRows = rows; attRecount();
            } catch (e) { attRows = null; }
            renderAtt();
        }
        function attRecount() {
            const me = hrUid(); const rows = attRows || [];
            const mine = rows.filter(r => r.uid === me && r.status === 'issued').length;
            const rev = rows.filter(r => r.status === 'replied' && attCanManage(r)).length;
            attPendingN = mine + rev; hrBadges();
        }
        async function loadAttStaff() {
            if (attStaff || !firestoreDb) return;
            try {
                const us = await firestoreDb.collection('users').get(); const list = [];
                (us.docs || []).forEach(d => { const u = d.data() || {}; const rk = String(u.roleKey || ''); if (['3040', '9010', '8090', '1020'].includes(rk) || u.status === 'blocked' || d.id === hrUid()) return; if (attIsSup() && rk !== '4050') return; const dir = staffAccountsDirectory[u.accId] || {}; list.push({ uid: d.id, name: u.name || hrPlainName(dir.arName) || u.accId, job: u.jobTitle || hrJobOf(dir.arName) || '', rk, dept: u.dept || '' }); });
                list.sort((a, b) => a.name.localeCompare(b.name, 'ar')); attStaff = list;
            } catch (e) { attStaff = []; }
        }
        function attTabsHtml() {
            const ar = currentLang === 'ar'; const me = hrUid(); const rows = attRows || [];
            const newMine = rows.filter(r => r.uid === me && r.status === 'issued').length; const allMine = rows.filter(r => r.uid === me).length;
            const rev = rows.filter(r => r.status === 'replied' && attCanManage(r)).length;
            const t = (k, ic, lab, n, red) => `<button type="button" class="hr-tab ${attTab === k ? 'on' : ''}" onclick="attTab='${k}';attOpen='';renderAtt()"><i class="fa-solid ${ic}"></i>${lab}${n ? `<span class="hr-cnt" style="${red ? '' : 'background:#64748b'}">${n}</span>` : ''}</button>`;
            let h = '';
            if (hrReviewer()) h += t('issue', 'fa-pen-to-square', ar ? 'إصدار إفادة' : 'Issue', 0) + t('follow', 'fa-list-check', ar ? 'متابعة الإفادات' : 'Follow-up', rev, true);
            if (escLogAllowed()) { const escOpen = (requests || []).reduce((n, r) => n + (r.escalations || []).filter(e => !e.resolved).length, 0); h += t('esc', 'fa-bullhorn', ar ? 'بلاغات الطلبات' : 'Order reports', escOpen, true); }
            if (String(activePermissionKey) !== '1020') h += t('mine', 'fa-inbox', ar ? 'إفاداتي' : 'My statements', newMine, true) + t('track', 'fa-route', ar ? 'متابعة إفاداتي' : 'Track mine', 0);
            return `<div class="hr-tabs">${h}</div>`;
        }
        function renderAtt() {
            const box = document.getElementById('attBody'); if (!box) return; const ar = currentLang === 'ar';
            if (!hrReviewer() && (attTab === 'issue' || attTab === 'follow')) attTab = 'mine';
            if (attTab === 'esc') { if (!escLogAllowed()) attTab = 'mine'; else { box.innerHTML = attTabsHtml() + `<div class="hr-note mb-3"><i class="fa-solid fa-circle-info"></i><span>${ar ? 'بلاغات طالبي الخدمة عن عدم قبول الطلب أو تأخر السائق. ومن كل بلاغ يمكنك إصدار إفادة للموظف المعني مباشرة.' : 'Requester reports; issue a statement from any report.'}</span></div><div id="attEscBox"></div>`; renderEscLog(document.getElementById('attEscBox')); return; } }
            if (attTab === 'issue') { box.innerHTML = attTabsHtml() + `<div id="attIssueBox"><div class="hr-empty"><i class="fa-solid fa-spinner fa-spin"></i>${ar ? 'جارٍ تحميل الموظفين…' : 'Loading…'}</div></div>`; loadAttStaff().then(() => { const b = document.getElementById('attIssueBox'); if (b && attTab === 'issue') { b.innerHTML = attIssueHtml(); attSyncKind(); attFillFromEmp(true); } }); return; }
            if (attRows === null) { box.innerHTML = attTabsHtml() + `<div class="hr-empty"><i class="fa-solid fa-plug-circle-xmark"></i>${ar ? 'تعذّر تحميل الإفادات — تأكد من الاتصال ونشر القواعد الجديدة.' : 'Could not load statements.'}</div>`; return; }
            const me = hrUid(); let list; let intro = '';
            if (attTab === 'mine') { list = attRows.filter(r => r.uid === me && r.status === 'issued'); intro = `<div class="hr-note mb-3"><i class="fa-solid fa-circle-info"></i><span>${ar ? 'هذه إفادات صادرة لك من الإدارة وتنتظر ردّك. اكتب إفادتك بوضوح ثم اضغط «إرسال ردّي».' : 'Statements issued to you that await your reply.'}</span></div>`; }
            else if (attTab === 'track') list = attRows.filter(r => r.uid === me);
            else {
                list = attRows.filter(r => attCanManage(r));
                const f = window.attFilter || 'all'; const ks = ['all', 'issued', 'replied', 'reviewed', 'sent', 'closed'];
                intro = `<div class="flex flex-wrap gap-1.5 mb-3">${ks.map(k => `<button type="button" onclick="attFilter='${k}';renderAtt()" class="hr-tag ${f === k ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300 text-slate-700'}" style="padding:6px 12px">${k === 'all' ? (ar ? 'الكل' : 'All') : (ar ? ATT_STATUS[k].ar.split(' — ')[0] : ATT_STATUS[k].en)}</button>`).join('')}</div>`;
                if (f !== 'all') list = list.filter(r => r.status === f);
            }
            const empty = attTab === 'mine' ? (ar ? 'لا توجد إفادات بانتظار ردّك ✓' : 'Nothing awaiting your reply ✓') : (ar ? 'لا توجد إفادات.' : 'No statements.');
            box.innerHTML = attTabsHtml() + intro + (list.length ? `<div class="grid gap-2.5">${list.map(attCardHtml).join('')}</div>` : `<div class="hr-empty"><i class="fa-regular fa-folder-open"></i>${empty}</div>`);
        }
        function attSummary(r) {
            const ar = currentLang === 'ar';
            if (r.kind === 'rejected') return ar ? `رفض الطلب #${r.reqId || '—'}${r.reqTitle ? ' — ' + r.reqTitle : ''}${r.declineAt ? ' — ' + r.declineAt : ''}` : `Declined order #${r.reqId}`;
            if (attTaskReq(r.kind)) return ar ? `الطلب #${r.reqId || '—'}${r.reqTitle ? ' — ' + r.reqTitle : ''}${r.taskMin ? ' — ' + r.taskMin + ' دقيقة' : ''}` : `Order #${r.reqId}${r.taskMin ? ' — ' + r.taskMin + ' min' : ''}`;
            if (attDated(r.kind)) return ar ? `بتاريخ ${hrDate(r.cDate)}${r.cTime ? ' — الساعة ' + r.cTime : ''}${r.mgmtNote ? ' — ' + String(r.mgmtNote).slice(0, 60) : ''}` : `On ${hrDate(r.cDate)}`;
            if (r.kind === 'other') return ar ? `${r.otherTitle || '—'}${r.otherDate ? ' — بتاريخ ' + hrDate(r.otherDate) : ''}` : `${r.otherTitle || ''}`;
            if (r.kind === 'absence') return ar ? `${r.absDays || '—'} ${hrNum(r.absDays) === 1 ? 'يوم' : 'أيام'} — من ${hrDate(r.absFrom)} إلى ${hrDate(r.absTo)}` : `${r.absDays} day(s) ${hrDate(r.absFrom)} → ${hrDate(r.absTo)}`;
            if (r.kind === 'late') return ar ? `${r.lateMin || '—'} دقيقة — بتاريخ ${hrDate(r.lateDate)}` : `${r.lateMin} min on ${hrDate(r.lateDate)}`;
            if (r.kind === 'early') return ar ? `من الساعة ${r.earlyFrom || '—'} إلى ${r.earlyTo || '—'} — بتاريخ ${hrDate(r.earlyDate)}` : `${r.earlyFrom}–${r.earlyTo} on ${hrDate(r.earlyDate)}`;
            return ar ? `${r.fpKind === 'out' ? 'الانصراف' : 'الحضور'} — بتاريخ ${hrDate(r.fpDate)}` : `${r.fpKind === 'out' ? 'Departure' : 'Arrival'} on ${hrDate(r.fpDate)}`;
        }
        function attCardHtml(r) {
            const ar = currentLang === 'ar'; const st = ATT_STATUS[r.status] || ATT_STATUS.issued;
            const me = hrUid(); const mine = r.uid === me; const mgr = attCanManage(r); const id = escHtml(r.id); const open = attOpen === r.id;
            const reply = mine && r.status === 'issued';
            const steps = attInternal(r.kind) ? ['issued', 'replied', 'closed'] : ['issued', 'replied', 'reviewed', 'sent'];
            const si = steps.indexOf(r.status);
            const stepLab = { issued: ar ? 'صدرت' : 'Issued', replied: ar ? 'ردّ الموظف' : 'Replied', reviewed: ar ? 'رأي الرئيس' : 'Reviewed', sent: ar ? 'رُفعت للدوام' : 'Sent', closed: ar ? 'أُغلقت' : 'Closed' };
            const track = `<div class="att-steps">${steps.map((k, i) => `<span class="${i <= si ? 'on' : ''}">${i < si || (i === si && (k === 'sent' || k === 'closed')) ? '<i class="fa-solid fa-check"></i>' : i + 1} ${stepLab[k]}</span>`).join('<b></b>')}</div>`;
            return `<div class="hr-card att-card" style="--k:${(ATT_TYPES[r.kind] || ATT_TYPES.absence).box}">
                <div class="flex items-start gap-2.5">${attBox(r.kind, true)}
                  <div class="flex-1 min-w-0"><div class="flex flex-wrap items-center gap-1.5"><span class="hr-tag ${st.tag}"><i class="fa-solid ${st.ic}"></i>${ar ? st.ar : st.en}</span><span class="text-[10.5px] font-bold text-slate-400" dir="ltr">${escHtml(r.issuedAt24 || '')}</span></div>
                  <div class="font-black text-slate-900 text-[13px] mt-1">${escHtml(r.empName || '')} <span class="text-slate-500 font-bold text-[11.5px]">${r.jobTitle ? '— ' + escHtml(r.jobTitle) : ''}</span></div>
                  <div class="font-bold text-slate-600">${escHtml(attSummary(r))}</div></div></div>
                ${track}
                ${r.mgmtNote ? `<div class="rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5"><div class="text-[10.5px] font-black text-amber-800"><i class="fa-solid fa-building-user ml-1"></i>${ar ? 'من الإدارة' : 'From management'} — ${escHtml(hrPlainName(r.issuedBy))}</div><div class="font-bold text-slate-800 leading-7">${escHtml(r.mgmtNote)}</div></div>` : ''}
                ${r.declineReason ? `<div class="text-[11px] font-bold text-rose-700"><i class="fa-solid fa-ban ml-1"></i>${ar ? 'سبب الرفض المسجّل' : 'Recorded reason'}: ${escHtml(r.declineReason)}</div>` : ''}
                ${r.statement ? `<div class="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5"><div class="text-[10.5px] font-black text-slate-600"><i class="fa-solid fa-comment-dots ml-1"></i>${ar ? 'إفادة الموظف' : 'Employee statement'}${r.stmtAt24 ? ` — <span dir="ltr">${escHtml(r.stmtAt24)}</span>` : ''}</div><div class="font-bold text-slate-800 leading-7">${escHtml(r.statement)}</div>${r.attach ? `<div class="text-[10.5px] font-bold text-slate-500 mt-1"><i class="fa-solid fa-paperclip ml-1"></i>${escHtml(r.attach)}</div>` : ''}</div>` : ''}
                ${r.supOpinion ? `<div class="rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1.5"><div class="text-[10.5px] font-black text-sky-800"><i class="fa-solid fa-user-tie ml-1"></i>${attInternal(r.kind) ? (ar ? 'القرار بعد الاطلاع على الإفادة' : 'Decision') : (ar ? 'رأي الرئيس المباشر' : 'Supervisor opinion')} — ${escHtml(hrPlainName(r.supName))}</div><div class="font-bold text-slate-800 leading-7">${escHtml(r.supOpinion)}</div></div>` : ''}
                ${reply ? `<div class="hr-box"><label class="hr-lbl"><i class="fa-solid fa-pen"></i>${ar ? 'إفادتك (السبب)' : 'Your statement'} <span class="req">*</span></label><textarea id="attSt-${id}" maxlength="1200" class="hr-in" placeholder="${ar ? 'اكتب إفادتك بوضوح…' : 'Write your statement…'}"></textarea>
                    ${!attInternal(r.kind) && !r.empNo ? `<input id="attNo-${id}" class="hr-in" maxlength="20" inputmode="numeric" placeholder="${ar ? 'رقمك الوظيفي' : 'Employee no.'}">` : ''}
                    <input id="attAt-${id}" class="hr-in" maxlength="120" placeholder="${ar ? 'المرفقات (اختياري) — مثال: تقرير طبي' : 'Attachments (optional)'}">
                    <button type="button" class="hr-btn pri" ${attBusy ? 'disabled' : ''} onclick="replyAtt('${id}')"><i class="fa-solid fa-paper-plane"></i>${ar ? 'إرسال ردّي' : 'Send my reply'}</button></div>` : ''}
                ${open ? `<div class="hr-box"><label class="hr-lbl"><i class="fa-solid fa-user-tie"></i>${attInternal(r.kind) ? (ar ? 'قرار المشرف بعد الاطلاع على الإفادة' : 'Decision') : (ar ? 'رأي الرئيس المباشر وتأثير المخالفة على سير العمل' : 'Supervisor opinion')}</label><textarea id="attOp-${id}" maxlength="800" class="hr-in">${escHtml(r.supOpinion || '')}</textarea><div class="flex gap-2"><button type="button" class="hr-btn ok sm" ${attBusy ? 'disabled' : ''} onclick="saveAttOpinion('${id}')"><i class="fa-solid fa-check"></i>${attInternal(r.kind) ? (ar ? 'حفظ وإغلاق الإفادة' : 'Save & close') : (ar ? 'حفظ الرأي' : 'Save')}</button><button type="button" class="hr-btn sec sm" onclick="attOpen='';renderAtt()">${ar ? 'إلغاء' : 'Cancel'}</button></div></div>` : ''}
                <div class="flex flex-wrap gap-1.5">
                    ${!attInternal(r.kind) ? `<button type="button" class="hr-btn sec sm" onclick="openAttPrint('${id}')"><i class="fa-solid fa-print"></i>${ar ? 'عرض النموذج' : 'View form'}</button>` : ''}
                    ${mgr && !open && r.status === 'replied' ? `<button type="button" class="hr-btn pri sm" onclick="attOpen='${id}';renderAtt()"><i class="fa-solid fa-user-tie"></i>${attInternal(r.kind) ? (ar ? 'اتخاذ القرار' : 'Decide') : (ar ? 'إضافة رأي الرئيس المباشر' : 'Add opinion')}</button>` : ''}
                    ${mgr && !open && r.status === 'reviewed' ? `<button type="button" class="hr-btn sec sm" onclick="attOpen='${id}';renderAtt()"><i class="fa-solid fa-pen"></i>${ar ? 'تعديل الرأي' : 'Edit'}</button><button type="button" class="hr-btn ok sm" ${attBusy ? 'disabled' : ''} onclick="markAttSent('${id}')"><i class="fa-solid fa-paper-plane"></i>${ar ? 'تم الرفع لإدارة الدوام' : 'Mark as sent'}</button>` : ''}
                    ${mgr && (isDirectorSession() || r.issuedByUid === me) && r.status === 'issued' ? `<button type="button" class="hr-btn del sm" ${attBusy ? 'disabled' : ''} onclick="deleteAtt('${id}')"><i class="fa-solid fa-trash-can"></i>${ar ? 'سحب الإفادة' : 'Withdraw'}</button>` : ''}
                </div></div>`;
        }
        function attIssueHtml() {
            const ar = currentLang === 'ar'; const today = dayKeyOf(new Date()); const kinds = attKindsICanIssue(); const pf = attPrefill || {};
            if (!kinds.includes(attKind)) attKind = kinds[0];
            const staff = attStaff || [];
            const opt = (n, v, lab, ic, chk) => `<label class="hr-opt"><input type="radio" name="${n}" value="${v}" ${chk ? 'checked' : ''} ${n === 'attKind' ? 'onchange="setAttKind(this.value)"' : ''}><span>${ic ? `<i class="fa-solid ${ic}"></i>` : ''}${lab}</span></label>`;
            const L = (ic, t, req) => `<div class="hr-lbl"><i class="fa-solid ${ic}"></i>${t}${req ? ' <span class="req">*</span>' : ''}</div>`;
            const pfU = pf.uid || ((staff.find(s => pf.name && samePerson(s.name, pf.name)) || {}).uid) || '';
            return `<form id="attForm" class="hr-f" onsubmit="event.preventDefault();issueAtt()">
              <div class="hr-box">
                <div>${L('fa-triangle-exclamation', ar ? 'نوع الإفادة' : 'Type', 1)}${[[ar ? 'الدوام' : 'Attendance', ATT_DUTY_KINDS], [ar ? 'مهام إسناد الطلبات والتسليم' : 'Task orders & delivery', ATT_TASK_KINDS], [ar ? 'الانضباط والالتزام' : 'Conduct & compliance', ATT_CONDUCT_KINDS.concat(['other'])]].map(([g, ks]) => { const kk = ks.filter(k => kinds.includes(k)); return kk.length ? `<div class="att-grp">${g}</div><div class="hr-seg grid-cols-2">${kk.map(k => opt('attKind', k, ar ? ATT_TYPES[k].ar : ATT_TYPES[k].en, ATT_TYPES[k].ic, attKind === k)).join('')}</div>` : ''; }).join('')}</div>
                <div>${L('fa-user', ar ? 'الموظف' : 'Employee', 1)}<select id="atEmp" class="hr-in" onchange="attFillFromEmp()"><option value="">${ar ? '— اختر الموظف —' : '— Choose —'}</option>${staff.map(s => `<option value="${escHtml(s.uid)}" ${s.uid === pfU ? 'selected' : ''}>${escHtml(s.name)}${s.job ? ' — ' + escHtml(s.job) : ''}</option>`).join('')}</select>${staff.length ? '' : `<div class="text-[11px] font-bold text-rose-600 mt-1">${ar ? 'تعذّر تحميل قائمة الموظفين — تأكد من نشر القواعد الجديدة.' : 'Could not load staff.'}</div>`}</div>
                <div data-k="att" class="hr-row2"><div>${L('fa-briefcase', ar ? 'المسمى الوظيفي' : 'Job title', 0)}<input id="atJob" class="hr-in" maxlength="60"></div><div>${L('fa-hashtag', ar ? 'الرقم الوظيفي' : 'Employee no.', 0)}<input id="atNo" class="hr-in" maxlength="20" inputmode="numeric" placeholder="${ar ? 'إن كان معروفاً' : 'If known'}"></div></div>
                <div data-k="att" class="hr-row2"><div>${L('fa-building', ar ? 'الإدارة / القسم' : 'Department', 0)}<input id="atDept" class="hr-in" maxlength="60" value="${ar ? 'إدارة الحركة والمواصلات' : 'Transportation & Mobility'}"></div><div>${L('fa-file-contract', ar ? 'نوع العقد' : 'Contract', 0)}<div class="hr-seg grid-cols-2">${opt('atContract', 'MOH', 'MOH', '', 1)}${opt('atContract', 'HOP', 'HOP', '', 0)}</div></div></div>
              </div>
              <div class="hr-box">
                <div data-k="rejected">${L('fa-ban', ar ? 'الطلب المرفوض' : 'Declined order', 1)}<select id="atReq" class="hr-in" onchange="attFillReq()"></select><div id="atReqInfo" class="text-[11px] font-bold text-slate-500 mt-1"></div></div>
                <div data-k="taskreq">${L('fa-clipboard-list', ar ? 'الطلب المعني' : 'Related order', 1)}<select id="atTaskReq" class="hr-in" onchange="attFillTask()">${attTaskReqOptions(pf.rid)}</select><div id="atTaskInfo" class="text-[11px] font-bold text-slate-500 mt-1"></div></div>
                <div data-k="taskmin">${L('fa-hourglass-half', ar ? 'مدة التأخير (بالدقائق)' : 'Delay (minutes)', 0)}<input id="atTaskMin" type="number" min="0" max="1440" class="hr-in" placeholder="${ar ? 'تُحسب تلقائياً من الطلب' : 'Auto-calculated'}"></div>
                <div data-k="other" class="hr-row2"><div>${L('fa-heading', ar ? 'موضوع الإفادة' : 'Subject', 1)}<input id="atOtherTitle" class="hr-in" maxlength="100" placeholder="${ar ? 'مثال: عدم الالتزام بتعليمات السلامة' : 'Subject'}"></div><div>${L('fa-calendar-day', ar ? 'التاريخ' : 'Date', 1)}<input id="atOtherDate" type="date" class="hr-in" value="${today}"></div></div>
                <div data-k="cdate" class="hr-row2"><div>${L('fa-calendar-day', ar ? 'تاريخ الواقعة' : 'Date', 1)}<input id="atCDate" type="date" class="hr-in" value="${today}"></div><div>${L('fa-clock', ar ? 'الوقت (اختياري)' : 'Time (optional)', 0)}<input id="atCTime" type="time" class="hr-in"></div></div>
                <div data-k="absence" class="hr-row2"><div>${L('fa-calendar-day', ar ? 'من تاريخ' : 'From', 1)}<input id="atAbsFrom" type="date" class="hr-in" value="${today}" onchange="attCalcDays()"></div><div>${L('fa-calendar-check', ar ? 'إلى تاريخ' : 'To', 1)}<input id="atAbsTo" type="date" class="hr-in" value="${today}" onchange="attCalcDays()"></div><div>${L('fa-list-ol', ar ? 'عدد أيام الغياب' : 'Days', 1)}<input id="atAbsDays" type="number" min="1" max="365" class="hr-in" value="1"></div></div>
                <div data-k="late" class="hr-row2"><div>${L('fa-hourglass-half', ar ? 'مدة التأخير (بالدقائق)' : 'Minutes late', 1)}<input id="atLateMin" type="number" min="1" max="600" class="hr-in" placeholder="${ar ? 'مثال: 25' : 'e.g. 25'}"></div><div>${L('fa-calendar-day', ar ? 'تاريخ التأخير' : 'Date', 1)}<input id="atLateDate" type="date" class="hr-in" value="${today}"></div></div>
                <div data-k="early" class="hr-row2"><div>${L('fa-clock', ar ? 'من الساعة' : 'From', 1)}<input id="atEarlyFrom" type="time" class="hr-in"></div><div>${L('fa-clock', ar ? 'إلى الساعة' : 'To', 0)}<input id="atEarlyTo" type="time" class="hr-in"></div><div>${L('fa-calendar-day', ar ? 'تاريخ الانسحاب' : 'Date', 1)}<input id="atEarlyDate" type="date" class="hr-in" value="${today}"></div></div>
                <div data-k="nofp" class="hr-row2"><div>${L('fa-fingerprint', ar ? 'البصمة غير المثبتة' : 'Missed', 1)}<div class="hr-seg grid-cols-2">${opt('atFp', 'in', ar ? 'حضور' : 'Arrival', 'fa-right-to-bracket', 1)}${opt('atFp', 'out', ar ? 'انصراف' : 'Departure', 'fa-right-from-bracket', 0)}</div></div><div>${L('fa-calendar-day', ar ? 'بتاريخ' : 'Date', 1)}<input id="atFpDate" type="date" class="hr-in" value="${today}"></div></div>
                <div>${L('fa-comment', ar ? 'ملاحظة الإدارة للموظف (اختياري)' : 'Note to employee (optional)', 0)}<textarea id="atNote" class="hr-in" maxlength="500" style="min-height:70px" placeholder="${ar ? 'مثال: نأمل إفادتنا بسبب الرفض خلال 24 ساعة.' : 'e.g. please reply within 24 hours.'}"></textarea></div>
              </div>
              <div class="hr-note"><i class="fa-solid fa-circle-info"></i><span>${ar ? 'تصل الإفادة للموظف في «إفاداتي» مع تنبيه، فيكتب ردّه، ثم تعود إليك في «متابعة الإفادات» لإضافة الرأي' + (attIsDir() ? ' والطباعة والرفع لإدارة مراقبة الدوام.' : ' وإغلاقها.') : 'The employee replies, then it returns to you for review.'}</span></div>
              <button type="submit" class="hr-btn pri w-full" ${attBusy ? 'disabled' : ''}><i class="fa-solid fa-paper-plane"></i>${ar ? 'إصدار الإفادة وإرسالها للموظف' : 'Issue statement'}</button>
            </form>`;
        }
        function setAttKind(v) { if (ATT_TYPES[v]) attKind = v; attSyncKind(); attFillReq(true); }
        function attSyncKind() { document.querySelectorAll('#attForm [data-k]').forEach(el => { const k = el.getAttribute('data-k'); el.style.display = (k === attKind || (k === 'att' && !attInternal(attKind)) || (k === 'taskreq' && attTaskReq(attKind)) || (k === 'taskmin' && (attKind === 'late_accept' || attKind === 'late_deliver')) || (k === 'cdate' && attDated(attKind))) ? '' : 'none'; }); attFillTask(); }
        function attTaskReqOptions(sel) {
            const ar = currentLang === 'ar'; const list = (requests || []).slice().sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)).slice(0, 80);
            if (!list.length) return `<option value="">${ar ? 'لا توجد طلبات مسجلة' : 'No orders'}</option>`;
            return `<option value="">${ar ? '— اختر الطلب —' : '— Choose —'}</option>` + list.map(r => `<option value="${escHtml(r.id)}" ${sel === r.id ? 'selected' : ''}>#${escHtml(r.id)} — ${escHtml(String(r.title || '').slice(0, 40))} (${r.createdAtMs ? fmtDateTime(r.createdAtMs) : ''})</option>`).join('');
        }
        function attFillTask() {
            const sel = document.getElementById('atTaskReq'); const info = document.getElementById('atTaskInfo'); const mn = document.getElementById('atTaskMin'); if (!sel) return;
            const ar = currentLang === 'ar'; const r = (requests || []).find(x => x.id === sel.value);
            if (info) info.innerHTML = r ? `${ar ? 'السائق' : 'Driver'}: <b>${escHtml(r.driver || '—')}</b> • ${ar ? 'من' : 'From'}: ${escHtml(String(r.pickup || '').slice(0, 40))} ← ${escHtml(String(r.destination || '').slice(0, 40))} • ${ar ? 'الحالة' : 'Status'}: <b>${escHtml(statusLabel(r.status))}</b>` : '';
            if (mn && r && !mn.value) { let m = 0; if (attKind === 'late_accept' && r.acceptedAtMs && r.createdAtMs) m = Math.round((r.acceptedAtMs - r.createdAtMs) / 60000); if (attKind === 'late_deliver' && r.deliveredAtMs && r.createdAtMs) m = Math.round((r.deliveredAtMs - r.createdAtMs) / 60000); if (m > 0) mn.value = m; }
        }
        function attCalcDays() { const a = document.getElementById('atAbsFrom'), b = document.getElementById('atAbsTo'), d = document.getElementById('atAbsDays'); if (!a || !b || !d || !a.value || !b.value) return; const n = Math.round((new Date(b.value) - new Date(a.value)) / 864e5) + 1; if (n >= 1) d.value = n; }
        function attEmp() { const v = (document.getElementById('atEmp') || {}).value; return (attStaff || []).find(s => s.uid === v) || null; }
        function attFillFromEmp(first) { const s = attEmp(); const j = document.getElementById('atJob'); if (j && s) j.value = s.job || ''; attFillReq(first); }
        function attDeclinesFor(name) {
            const out = [];
            requests.forEach(r => (r.declines || []).forEach(d => { if (name && samePerson(hrPlainName(d.by), name)) out.push({ rid: r.id, title: r.title, reason: d.reason || '', atMs: d.atMs || 0 }); }));
            return out.sort((a, b) => b.atMs - a.atMs).slice(0, 40);
        }
        function attFillReq(first) {
            const sel = document.getElementById('atReq'); if (!sel) return; const ar = currentLang === 'ar'; const s = attEmp();
            const list = s ? attDeclinesFor(s.name) : []; const pf = attPrefill || {};
            sel.innerHTML = list.length ? list.map(d => `<option value="${escHtml(d.rid + '|' + d.atMs)}" ${first && pf.rid === d.rid ? 'selected' : ''}>#${escHtml(d.rid)} — ${escHtml(d.title || '')} (${d.atMs ? fmtDateTime(d.atMs) : ''})</option>`).join('') : `<option value="">${s ? (ar ? 'لا توجد طلبات مرفوضة مسجّلة لهذا الموظف' : 'No declined orders') : (ar ? 'اختر الموظف أولاً' : 'Choose employee first')}</option>`;
            const info = document.getElementById('atReqInfo'); const d = list.find(x => (x.rid + '|' + x.atMs) === sel.value);
            if (info) info.innerHTML = d ? `${ar ? 'سبب الرفض المسجّل' : 'Recorded reason'}: <b class="text-rose-700">${escHtml(d.reason || '—')}</b>` : '';
        }
        async function issueAtt() {
            const ar = currentLang === 'ar'; if (attBusy || !hrReviewer()) return; if (!firestoreDb || !hrUid()) { hrNoDb(); return; }
            if (!attKindsICanIssue().includes(attKind)) return;
            const v = id => ((document.getElementById(id) || {}).value || '').trim(); const radio = n => ((document.querySelector(`input[name="${n}"]:checked`) || {}).value || '');
            const s = attEmp(); const need = [];
            if (!s) need.push(ar ? 'الموظف' : 'employee');
            const r = { kind: attKind, mgmtNote: hrClean(v('atNote'), 500) };
            if (attTaskReq(attKind)) {
                const q = (requests || []).find(x => x.id === v('atTaskReq'));
                if (!q) need.push(ar ? 'الطلب المعني' : 'order'); else Object.assign(r, { reqId: q.id, reqTitle: hrClean(q.title, 120), reqAt: q.createdAtMs ? fmtDateTime(q.createdAtMs) : '' });
                if (attKind === 'late_accept' || attKind === 'late_deliver') r.taskMin = hrNum(v('atTaskMin'), 1440);
            } else if (attDated(attKind)) {
                r.cDate = v('atCDate'); r.cTime = v('atCTime'); if (!r.cDate) need.push(ar ? 'تاريخ الواقعة' : 'date');
            } else if (attKind === 'other') {
                r.otherTitle = hrClean(v('atOtherTitle'), 100); r.otherDate = v('atOtherDate'); if (!r.otherTitle || !r.otherDate) need.push(ar ? 'موضوع الإفادة وتاريخها' : 'subject & date');
            } else if (attKind === 'rejected') {
                const d = s ? attDeclinesFor(s.name).find(x => (x.rid + '|' + x.atMs) === v('atReq')) : null;
                if (!d) need.push(ar ? 'الطلب المرفوض' : 'declined order'); else Object.assign(r, { reqId: d.rid, reqTitle: hrClean(d.title, 120), declineReason: hrClean(d.reason, 200), declineAt: d.atMs ? fmtDateTime(d.atMs) : '' });
            } else {
                Object.assign(r, { jobTitle: hrClean(v('atJob'), 60), empNo: hrClean(v('atNo'), 20), dept: hrClean(v('atDept'), 60), contract: radio('atContract') === 'HOP' ? 'HOP' : 'MOH' });
                if (attKind === 'absence') { r.absFrom = v('atAbsFrom'); r.absTo = v('atAbsTo'); r.absDays = hrNum(v('atAbsDays'), 365); if (!r.absFrom || !r.absTo || !r.absDays) need.push(ar ? 'تواريخ الغياب' : 'dates'); else if (r.absTo < r.absFrom) need.push(ar ? '«إلى تاريخ» قبل «من تاريخ»' : 'date order'); }
                if (attKind === 'late') { r.lateMin = hrNum(v('atLateMin'), 600); r.lateDate = v('atLateDate'); if (!r.lateMin || !r.lateDate) need.push(ar ? 'مدة التأخير وتاريخه' : 'minutes & date'); }
                if (attKind === 'early') { r.earlyFrom = v('atEarlyFrom'); r.earlyTo = v('atEarlyTo'); r.earlyDate = v('atEarlyDate'); if (!r.earlyFrom || !r.earlyDate) need.push(ar ? 'وقت الانسحاب وتاريخه' : 'time & date'); }
                if (attKind === 'nofp') { r.fpKind = radio('atFp') === 'out' ? 'out' : 'in'; r.fpDate = v('atFpDate'); if (!r.fpDate) need.push(ar ? 'التاريخ' : 'date'); }
            }
            if (need.length) { showToast(ar ? 'أكمل الحقول المطلوبة' : 'Complete required fields', need.join('، '), 'fa-pen', 'amber'); return; }
            const id = generateCollisionFreeId('AT');
            const doc = Object.assign({ jobTitle: s.job || '', dept: '', empNo: '', contract: 'MOH' }, r, { id, uid: s.uid, empName: hrClean(s.name, 60), issuedBy: activeStaffMember ? activeStaffMember.arName : '', issuedByUid: hrUid(), issuedAtMs: Date.now(), issuedAt24: getFormatted24hTimestamp(), status: 'issued', statement: '', attach: '', stmtAtMs: 0, stmtAt24: '', supOpinion: '', supName: '', supAtMs: 0, sentAtMs: 0 });
            attBusy = true;
            try {
                await firestoreDb.collection('kah_att_reports').doc(id).set(doc);
                logCyberEvent(`إصدار إفادة (${ATT_TYPES[attKind].ar}) للموظف ${doc.empName}.`);
                try { playQuickSendConfirmationBeep(); } catch (e) {}
                showToast(ar ? 'صدرت الإفادة ✓' : 'Statement issued ✓', ar ? `وصلت إلى ${doc.empName} في «إفاداتي».` : '', 'fa-paper-plane', 'teal');
                attBusy = false; attPrefill = null; attTab = 'follow'; await loadAtt();
            } catch (e) { attBusy = false; hrNoDb(); }
        }
        async function replyAtt(id) {
            const ar = currentLang === 'ar'; const r = (attRows || []).find(x => x.id === id); if (!r || attBusy || r.uid !== hrUid() || r.status !== 'issued') return;
            const st = hrClean((document.getElementById('attSt-' + id) || {}).value, 1200);
            if (st.length < 5) { showToast(ar ? 'اكتب إفادتك أولاً' : 'Write your statement first', '', 'fa-pen', 'amber'); return; }
            const upd = { statement: st, attach: hrClean((document.getElementById('attAt-' + id) || {}).value, 120), stmtAtMs: Date.now(), stmtAt24: getFormatted24hTimestamp(), status: 'replied' };
            const no = document.getElementById('attNo-' + id); if (no && no.value.trim()) upd.empNo = hrClean(no.value, 20);
            attBusy = true;
            try { await firestoreDb.collection('kah_att_reports').doc(id).update(upd); Object.assign(r, upd); logCyberEvent(`ردّ الموظف ${r.empName} على إفادة (${(ATT_TYPES[r.kind] || {}).ar}).`); try { playQuickSendConfirmationBeep(); } catch (e) {} showToast(ar ? 'تم إرسال ردّك ✓' : 'Reply sent ✓', ar ? 'تابع حالتها في «متابعة إفاداتي».' : '', 'fa-paper-plane', 'teal'); }
            catch (e) { hrNoDb(); }
            attBusy = false; attRecount(); renderAtt();
        }
        async function saveAttOpinion(id) {
            const ar = currentLang === 'ar'; const r = (attRows || []).find(x => x.id === id); if (attBusy || !r || !attCanManage(r)) return;
            const op = hrClean((document.getElementById('attOp-' + id) || {}).value, 800);
            if (op.length < 3) { showToast(ar ? 'اكتب الرأي أولاً' : 'Write it first', '', 'fa-pen', 'amber'); return; }
            attBusy = true;
            try {
                const upd = { supOpinion: op, supName: activeStaffMember ? activeStaffMember.arName : '', supAtMs: Date.now(), status: attInternal(r.kind) ? 'closed' : (r.status === 'sent' ? 'sent' : 'reviewed') };
                await firestoreDb.collection('kah_att_reports').doc(id).update(upd); Object.assign(r, upd);
                logCyberEvent(`${attInternal(r.kind) ? 'إغلاق' : 'رأي الرئيس المباشر على'} إفادة (${r.empName}).`);
                showToast(ar ? 'تم الحفظ ✓' : 'Saved ✓', attInternal(r.kind) ? (ar ? 'أُغلقت الإفادة.' : '') : (ar ? 'الإفادة جاهزة للطباعة والرفع.' : ''), 'fa-check', 'teal');
            } catch (e) { hrNoDb(); }
            attBusy = false; attOpen = ''; attRecount(); renderAtt();
        }
        async function markAttSent(id) {
            if (attBusy || !attIsDir()) return; const r = (attRows || []).find(x => x.id === id); if (!r) return; attBusy = true;
            try { const upd = { status: 'sent', sentAtMs: Date.now() }; await firestoreDb.collection('kah_att_reports').doc(id).update(upd); Object.assign(r, upd); logCyberEvent(`رفع إفادة (${r.empName}) لإدارة مراقبة الدوام.`); } catch (e) { hrNoDb(); }
            attBusy = false; renderAtt();
        }
        async function deleteAtt(id) {
            const ar = currentLang === 'ar'; const r = (attRows || []).find(x => x.id === id); if (!r || attBusy || !attCanManage(r)) return;
            if (!confirm(ar ? 'سحب هذه الإفادة وحذفها؟' : 'Withdraw this statement?')) return; attBusy = true;
            try { await firestoreDb.collection('kah_att_reports').doc(id).delete(); attRows = attRows.filter(x => x.id !== id); logCyberEvent(`سحب إفادة (${r.empName}).`); } catch (e) { hrNoDb(); }
            attBusy = false; attRecount(); renderAtt();
        }
        // ---------- نموذج «إفادة موظف» للطباعة ----------
        let attPrintRow = null;
        function openAttPrint(id) {
            const r = (attRows || []).find(x => x.id === id); if (!r || attInternal(r.kind)) return; attPrintRow = r;
            const ck = b => `<span class="ck">${b ? '✓' : ''}</span>`; const k = r.kind; const e = escHtml;
            const supNm = hrPlainName(r.supName);
            document.getElementById('attSheet').innerHTML = `
              <div class="ah"><div class="org">إدارة الحركة والمواصلات<br><span style="font-weight:700;font-size:10.5px">منصة ودّيها — نموذج إلكتروني</span></div>
                <table><tr><td>رقم المعاملة:</td></tr><tr><td>تاريخ المعاملة:</td></tr></table></div>
              <div class="ttl">إفـــادة موظـــف</div>
              <table class="at">
                <tr><th>اسم الموظف الثلاثي</th><td>${e(r.empName)}</td><th>المسمى الوظيفي</th><td>${e(r.jobTitle)}</td></tr>
                <tr><th>الرقم الوظيفي</th><td dir="ltr" style="text-align:right">${e(r.empNo || '')}</td><th>نوع العقد</th><td>${ck(r.contract !== 'HOP')} خدمة مدنية (MOH) &nbsp; ${ck(r.contract === 'HOP')} تشغيل ذاتي (HOP)</td></tr>
                <tr><th>رقم الهوية</th><td><span class="idb" id="attIdBoxes">${'<b></b>'.repeat(10)}</span></td><th>الإدارة / القسم</th><td>${e(r.dept || '')}</td></tr>
                <tr><th colspan="4" style="text-align:center">نوع المخالفة</th></tr>
                <tr><td colspan="4">${ck(k === 'absence')} <b>الغياب</b> — عدد أيام الغياب: <b>${k === 'absence' ? e(r.absDays) : '……'}</b> &nbsp; من تاريخ: <b>${k === 'absence' ? hrDate(r.absFrom) : '…/…/……'}</b> &nbsp; إلى تاريخ: <b>${k === 'absence' ? hrDate(r.absTo) : '…/…/……'}</b></td></tr>
                <tr><td colspan="4">${ck(k === 'late')} <b>تأخير</b> — المدة بالدقائق: <b>${k === 'late' ? e(r.lateMin) : '……'}</b> &nbsp; تاريخ التأخير: <b>${k === 'late' ? hrDate(r.lateDate) : '…/…/……'}</b></td></tr>
                <tr><td colspan="4">${ck(k === 'early')} <b>انسحاب</b> — من الساعة: <b dir="ltr">${k === 'early' ? e(r.earlyFrom) : '…:…'}</b> &nbsp; إلى الساعة: <b dir="ltr">${k === 'early' ? e(r.earlyTo || '—') : '…:…'}</b> &nbsp; تاريخ الانسحاب: <b>${k === 'early' ? hrDate(r.earlyDate) : '…/…/……'}</b></td></tr>
                <tr><td colspan="4">${ck(k === 'nofp')} <b>عدم إثبات البصمة</b> — ${ck(k === 'nofp' && r.fpKind !== 'out')} حضور &nbsp; ${ck(k === 'nofp' && r.fpKind === 'out')} انصراف &nbsp; في يوم بتاريخ: <b>${k === 'nofp' ? hrDate(r.fpDate) : '…/…/……'}</b></td></tr>
              </table>
              <div class="sec"><h5>إفادة الموظف:</h5><div class="txt">${e(r.statement || '')}</div>
                <div class="sig"><span>اسم الموظف: ${e(r.empName)}</span><span>التوقيع:</span><span>التاريخ: ${r.stmtAtMs ? hrDate(dayKeyOf(new Date(r.stmtAtMs))) : ''}</span></div>
                <div style="font-size:10.5px;margin-top:5px">• إرفاق الإجازات والمستندات المتعلقة بالمخالفة: ${e(r.attach || '—')} &nbsp; — الملف الوظيفي: (&nbsp;&nbsp;&nbsp;&nbsp;)</div></div>
              <div class="sec"><h5>رأي الرئيس المباشر وتأثير المخالفة على سير العمل:</h5><div class="txt">${e(r.supOpinion || '')}</div>
                <div class="sig"><span>الاسم: ${e(supNm)}</span><span>التوقيع:</span><span>التاريخ: ${r.supAtMs ? hrDate(dayKeyOf(new Date(r.supAtMs))) : ''}</span></div></div>
              <div class="sec"><h5>توصيات إدارة مراقبة الدوام:</h5><div class="lines"><div></div><div></div><div></div></div>
                <div style="margin-top:8px;font-weight:900;font-size:11px">مدير إدارة مراقبة انتظام الموارد البشرية</div><div style="height:26px"></div></div>
              <div class="foot"><span>تُرفع إلى: إدارة مراقبة انتظام الموارد البشرية — JED-KAH-Attendance@moh.gov.sa</span><span>رقم الإفادة في المنصة: ${e(r.id)}</span></div>`;
            const inp = document.getElementById('apvId'); if (inp) inp.value = '';
            document.getElementById('attPrintView').style.display = 'block';
        }
        function fillAttId(v) { const bs = document.querySelectorAll('#attIdBoxes b'); bs.forEach((b, i) => { b.textContent = v[i] || ''; }); }
        function closeAttPrint() { document.getElementById('attPrintView').style.display = 'none'; const inp = document.getElementById('apvId'); if (inp) inp.value = ''; fillAttId(''); document.body.classList.remove('att-printing'); }
        function printAttSheet() {
            document.body.classList.add('att-printing');
            const done = () => { document.body.classList.remove('att-printing'); window.removeEventListener('afterprint', done); };
            window.addEventListener('afterprint', done);
            try { logCyberEvent(`طباعة نموذج إفادة موظف (${attPrintRow ? attPrintRow.empName : ''}).`); } catch (e) {}
            setTimeout(() => { window.print(); setTimeout(done, 1500); }, 60);
        }
        // تنبيه الموظف بالإفادات الجديدة، وتنبيه الإدارة بالردود (كل دقيقة)
        async function pollAttPending() {
            if (!hrStaffOk() || !firestoreDb || !hrUid()) { attPendingN = 0; hrBadges(); return; }
            try {
                const ar = currentLang === 'ar'; let mine = 0, rev = 0;
                const s1 = await firestoreDb.collection('kah_att_reports').where('uid', '==', hrUid()).get(); s1.forEach(d => { if ((d.data() || {}).status === 'issued') mine++; });
                if (attIsDir()) { const s2 = await firestoreDb.collection('kah_att_reports').where('status', '==', 'replied').get(); s2.forEach(() => rev++); }
                else if (attIsSup()) { const s2 = await firestoreDb.collection('kah_att_reports').where('kind', '==', 'rejected').get(); s2.forEach(d => { if ((d.data() || {}).status === 'replied') rev++; }); }
                const n = mine + rev;
                if (attPendingSeen >= 0 && n > attPendingSeen) {
                    const t = mine && !rev ? (ar ? '📝 إفادة جديدة صادرة لك' : '📝 New statement for you') : (ar ? '📝 ردّ جديد على إفادة' : '📝 New reply');
                    const b = mine && !rev ? (ar ? 'افتح «شؤون الموظفين ← الإفادات ← إفاداتي» واكتب ردّك.' : 'Open My statements to reply.') : (ar ? 'بانتظار رأيك في «متابعة الإفادات».' : 'Awaiting your review.');
                    try { playQuickSendConfirmationBeep(); } catch (e) {} showToast(t, b, 'fa-file-pen', 'amber'); try { sysNotify(t, b, 'waddiha-att'); } catch (e) {}
                }
                attPendingSeen = n; attPendingN = n; hrBadges();
            } catch (e) {}
        }
        setInterval(() => { if (isAuthenticated) pollAttPending(); }, 60000);
        function hrBadges() {
            const n = attPendingN || 0;
            ['menuAttCount', 'mmStaffCount'].forEach(id => { const el = document.getElementById(id); if (el) { el.textContent = n; el.style.display = n ? '' : 'none'; } });
        }

        // ---------- (2) ملفات الموظفين ----------
        const FILE_CATS = {
            cv: { ar: 'السيرة الذاتية', en: 'CV', ic: 'fa-id-card', c: '#0e7490' },
            cert: { ar: 'شهادة', en: 'Certificate', ic: 'fa-graduation-cap', c: '#7c3aed' },
            course: { ar: 'دورة تدريبية', en: 'Course', ic: 'fa-chalkboard-user', c: '#b45309' },
            other: { ar: 'مستند آخر', en: 'Other', ic: 'fa-file-lines', c: '#475569' }
        };
        const FILE_MAX = 4 * 1024 * 1024, FILE_CHUNK = 900000;
        let fileStaff = [], fileRows = [], fileOpen = '', fileBusy = false, fileQ = '', filePick = {};
        function filesAdmin() { return isDirectorSession(); }
        async function openFilesModal() {
            if (!hrStaffOk()) { if (isVisitorReadOnly()) showVisitorReadOnlyAlert(); return; }
            fileOpen = filesAdmin() ? '' : hrUid(); fileQ = '';
            setDisplay('filesModal', true, 'flex');
            document.getElementById('filesBody').innerHTML = `<div class="hr-empty"><i class="fa-solid fa-spinner fa-spin"></i>${currentLang === 'ar' ? 'جارٍ التحميل…' : 'Loading…'}</div>`;
            await loadFiles(); renderFiles();
        }
        async function loadFiles() {
            const me = { uid: hrUid(), name: hrMyName(), job: hrMyJob(), roleKey: String(activePermissionKey) };
            if (!firestoreDb || !me.uid) { fileStaff = null; return; }
            try {
                fileRows = [];
                if (filesAdmin()) {
                    const us = await firestoreDb.collection('users').get(); const list = [];
                    (us.docs || []).forEach(d => { const u = d.data() || {}; const rk = String(u.roleKey || ''); if (['3040', '9010', '8090'].includes(rk) || u.status === 'blocked') return; const dir = staffAccountsDirectory[u.accId] || {}; list.push({ uid: d.id, name: u.name || hrPlainName(dir.arName) || u.accId, job: u.jobTitle || hrJobOf(dir.arName) || '', roleKey: rk }); });
                    if (!list.find(x => x.uid === me.uid)) list.push(me);
                    list.sort((a, b) => String(a.roleKey).localeCompare(String(b.roleKey)) || a.name.localeCompare(b.name, 'ar'));
                    fileStaff = list;
                    const fs = await firestoreDb.collection('kah_staff_files').get(); fs.forEach(d => fileRows.push(Object.assign({ id: d.id }, d.data())));
                } else {
                    fileStaff = [me];
                    const fs = await firestoreDb.collection('kah_staff_files').where('ownerUid', '==', me.uid).get(); fs.forEach(d => fileRows.push(Object.assign({ id: d.id }, d.data())));
                }
                fileRows.sort((a, b) => (b.atMs || 0) - (a.atMs || 0));
            } catch (e) { console.warn('loadFiles', e); window.__lfErr = String(e && (e.stack || e.message || e)); fileStaff = null; }
        }
        function fmtSize(n) { n = Number(n) || 0; return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
        function hrInitials(n) { const p = String(n || '').split(/\s+/).filter(Boolean); return (p[0] || '؟').charAt(0) + (p[1] ? ' ' + p[1].charAt(0) : ''); }
        function renderFiles() {
            const box = document.getElementById('filesBody'); if (!box) return; const ar = currentLang === 'ar';
            if (fileStaff === null) { box.innerHTML = `<div class="hr-empty"><i class="fa-solid fa-plug-circle-xmark"></i>${ar ? 'تعذّر تحميل الملفات — تأكد من الاتصال ونشر القواعد الجديدة.' : 'Could not load files.'}</div>`; return; }
            const q = fileQ.trim(); const staff = fileStaff.filter(s => !q || s.name.includes(q) || (s.job || '').includes(q));
            const total = fileRows.length;
            const head = filesAdmin() ? `<div class="flex flex-wrap items-center gap-2 mb-3"><div class="relative flex-1 min-w-[180px]"><i class="fa-solid fa-magnifying-glass absolute top-1/2 -translate-y-1/2 right-3 text-slate-400"></i><input class="hr-in" style="padding-right:36px" placeholder="${ar ? 'ابحث باسم الموظف أو المسمى…' : 'Search…'}" value="${escHtml(fileQ)}" oninput="fileQ=this.value;renderFilesList()"></div><span class="hr-tag bg-slate-900 text-white" style="padding:8px 12px">${ar ? 'الموظفون' : 'Staff'}: ${fileStaff.length} • ${ar ? 'الملفات' : 'Files'}: ${total}</span></div>` : `<div class="hr-note mb-3"><i class="fa-solid fa-lock"></i><span>${ar ? 'ملفك الوظيفي خاص بك ويطّلع عليه مدير الإدارة ومساعده فقط. ارفع شهاداتك ودوراتك وسيرتك الذاتية (PDF أو صورة أو Word — حتى 4 ميغابايت للملف).' : 'Your file is visible only to you and the directors.'}</span></div>`;
            box.innerHTML = head + `<div id="filesList" class="grid gap-2.5"></div>`; renderFilesList();
        }
        function renderFilesList() {
            const el = document.getElementById('filesList'); if (!el) return; const ar = currentLang === 'ar';
            const q = fileQ.trim(); const staff = (fileStaff || []).filter(s => !q || s.name.includes(q) || (s.job || '').includes(q));
            if (!staff.length) { el.innerHTML = `<div class="hr-empty"><i class="fa-solid fa-user-slash"></i>${ar ? 'لا يوجد موظف بهذا الاسم.' : 'No match.'}</div>`; return; }
            el.innerHTML = staff.map(s => {
                const fl = fileRows.filter(f => f.ownerUid === s.uid); const open = fileOpen === s.uid; const u = escHtml(s.uid);
                const chips = Object.keys(FILE_CATS).map(k => { const n = fl.filter(f => f.cat === k).length; return n ? `<span class="hr-tag" style="background:${FILE_CATS[k].c}1a;color:${FILE_CATS[k].c}"><i class="fa-solid ${FILE_CATS[k].ic}"></i>${ar ? FILE_CATS[k].ar : FILE_CATS[k].en}${n > 1 ? ' ' + n : ''}</span>` : ''; }).join('');
                return `<div class="hr-emp"><div class="hr-emp-h" onclick="fileOpen=fileOpen==='${u}'?'':'${u}';renderFilesList()">
                    <div class="hr-av">${escHtml(hrInitials(s.name))}</div>
                    <div class="flex-1 min-w-0"><div class="font-black text-slate-900 text-[13px] truncate">${escHtml(s.name)}</div><div class="text-[11px] font-bold text-slate-500 truncate">${escHtml(s.job || '—')}</div>${chips ? `<div class="flex flex-wrap gap-1 mt-1">${chips}</div>` : ''}</div>
                    <span class="hr-tag ${fl.length ? 'bg-cyan-100 text-cyan-800' : 'bg-slate-100 text-slate-500'}" style="padding:6px 10px"><i class="fa-solid fa-paperclip"></i>${fl.length}</span><i class="fa-solid fa-chevron-${open ? 'up' : 'down'} text-slate-400"></i></div>
                    ${open ? `<div class="hr-emp-b">${fl.length ? fl.map(f => fileRowHtml(f)).join('') : `<div class="text-center font-bold text-slate-400 py-2">${ar ? 'لا توجد ملفات مرفوعة بعد.' : 'No files yet.'}</div>`}${fileUpHtml(s)}</div>` : ''}</div>`;
            }).join('');
        }
        function fileRowHtml(f) {
            const ar = currentLang === 'ar'; const c = FILE_CATS[f.cat] || FILE_CATS.other; const id = escHtml(f.id);
            const canDel = filesAdmin() || f.ownerUid === hrUid();
            return `<div class="hr-file"><div class="fi" style="background:${c.c}"><i class="fa-solid ${c.ic}"></i></div>
                <div class="flex-1 min-w-0"><div class="font-black text-slate-900 truncate">${escHtml(f.title || f.fileName)}</div><div class="text-[10.5px] font-bold text-slate-500 truncate">${ar ? c.ar : c.en} • ${fmtSize(f.size)} • <span dir="ltr">${escHtml(f.at24 || '')}</span></div></div>
                <button type="button" class="hr-btn pri sm" ${fileBusy ? 'disabled' : ''} onclick="downloadStaffFile('${id}')" title="${ar ? 'تحميل' : 'Download'}"><i class="fa-solid fa-download"></i><span class="hidden sm:inline">${ar ? 'تحميل' : 'Download'}</span></button>
                ${canDel ? `<button type="button" class="hr-btn del sm" ${fileBusy ? 'disabled' : ''} onclick="deleteStaffFile('${id}')" title="${ar ? 'حذف' : 'Delete'}"><i class="fa-solid fa-trash-can"></i></button>` : ''}</div>`;
        }
        function fileUpHtml(s) {
            const ar = currentLang === 'ar'; const u = escHtml(s.uid); const pk = filePick[s.uid];
            return `<div class="hr-up"><div class="font-black text-slate-800"><i class="fa-solid fa-cloud-arrow-up text-cyan-600 ml-1"></i>${ar ? 'رفع ملف جديد' : 'Upload a file'}</div>
                <div class="hr-row2"><select id="fuCat-${u}" class="hr-in">${Object.keys(FILE_CATS).map(k => `<option value="${k}">${ar ? FILE_CATS[k].ar : FILE_CATS[k].en}</option>`).join('')}</select>
                <input id="fuTitle-${u}" class="hr-in" maxlength="80" placeholder="${ar ? 'عنوان الملف (مثال: دورة الإسعافات الأولية)' : 'File title'}"></div>
                <label class="hr-pick"><input type="file" class="hidden" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" onchange="pickStaffFile('${u}', this)"><i class="fa-solid fa-paperclip"></i><span id="fuName-${u}">${pk ? escHtml(pk.name) + ' (' + fmtSize(pk.size) + ')' : (ar ? 'اختر ملفاً — PDF أو صورة أو Word (حتى 4 ميغابايت)' : 'Choose a file (max 4 MB)')}</span></label>
                <button type="button" class="hr-btn ok" ${fileBusy ? 'disabled' : ''} onclick="uploadStaffFile('${u}')"><i class="fa-solid fa-upload"></i><span id="fuBtn-${u}">${ar ? 'رفع الملف' : 'Upload'}</span></button></div>`;
        }
        function pickStaffFile(uid, inp) {
            const f = inp.files && inp.files[0]; if (!f) return; const ar = currentLang === 'ar';
            if (f.size > FILE_MAX) { showToast(ar ? 'حجم الملف أكبر من 4 ميغابايت' : 'File larger than 4 MB', ar ? 'اضغط الملف أو صوّره بدقة أقل.' : '', 'fa-file-circle-xmark', 'amber'); inp.value = ''; return; }
            filePick[uid] = f; const n = document.getElementById('fuName-' + uid); if (n) n.textContent = f.name + ' (' + fmtSize(f.size) + ')';
            const t = document.getElementById('fuTitle-' + uid); if (t && !t.value) t.value = f.name.replace(/\.[^.]+$/, '').slice(0, 80);
        }
        function readAsB64(f) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(f); }); }
        async function uploadStaffFile(uid) {
            const ar = currentLang === 'ar'; if (fileBusy) return;
            if (!(filesAdmin() || uid === hrUid())) return;
            const f = filePick[uid]; if (!f) { showToast(ar ? 'اختر ملفاً أولاً' : 'Choose a file first', '', 'fa-paperclip', 'amber'); return; }
            if (!firestoreDb) { hrNoDb(); return; }
            const cat = (document.getElementById('fuCat-' + uid) || {}).value || 'other';
            const title = hrClean((document.getElementById('fuTitle-' + uid) || {}).value || f.name, 80);
            const s = (fileStaff || []).find(x => x.uid === uid) || {};
            fileBusy = true; const btn = document.getElementById('fuBtn-' + uid); if (btn) btn.textContent = ar ? 'جارٍ الرفع…' : 'Uploading…';
            const id = generateCollisionFreeId('SF'); const written = [];
            try {
                const b64 = await readAsB64(f); const n = Math.max(1, Math.ceil(b64.length / FILE_CHUNK));
                for (let i = 0; i < n; i++) {
                    const cid = id + '_' + i; await firestoreDb.collection('kah_staff_file_chunks').doc(cid).set({ fileId: id, i, ownerUid: uid, data: b64.slice(i * FILE_CHUNK, (i + 1) * FILE_CHUNK) }); written.push(cid);
                    if (btn) btn.textContent = (ar ? 'جارٍ الرفع… ' : 'Uploading… ') + Math.round((i + 1) / n * 100) + '%';
                }
                const meta = { id, ownerUid: uid, ownerName: hrClean(s.name, 60), cat: FILE_CATS[cat] ? cat : 'other', title, fileName: hrClean(f.name, 120), mime: String(f.type || 'application/octet-stream').slice(0, 100), size: f.size, chunks: n, byName: activeStaffMember ? activeStaffMember.arName : '', atMs: Date.now(), at24: getFormatted24hTimestamp() };
                await firestoreDb.collection('kah_staff_files').doc(id).set(meta); fileRows.unshift(meta); delete filePick[uid];
                logCyberEvent(`رفع ملف (${FILE_CATS[meta.cat].ar}: ${title}) لملف الموظف ${meta.ownerName}.`);
                showToast(ar ? 'تم رفع الملف ✓' : 'File uploaded ✓', title, 'fa-cloud-arrow-up', 'teal');
            } catch (e) { for (const c of written) { try { await firestoreDb.collection('kah_staff_file_chunks').doc(c).delete(); } catch (x) {} } hrNoDb(); }
            fileBusy = false; renderFilesList();
        }
        async function downloadStaffFile(id) {
            const ar = currentLang === 'ar'; const f = fileRows.find(x => x.id === id); if (!f || fileBusy || !firestoreDb) return;
            fileBusy = true; showToast(ar ? 'جارٍ تجهيز الملف…' : 'Preparing file…', f.title || f.fileName, 'fa-download', 'teal');
            try {
                let b64 = ''; for (let i = 0; i < (Number(f.chunks) || 1); i++) { const d = await firestoreDb.collection('kah_staff_file_chunks').doc(id + '_' + i).get(); if (!d.exists) throw new Error('missing'); b64 += (d.data() || {}).data || ''; }
                const bin = atob(b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
                const url = URL.createObjectURL(new Blob([u8], { type: f.mime || 'application/octet-stream' }));
                const a = document.createElement('a'); a.href = url; a.download = f.fileName || ((f.title || 'file') + ''); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
                logCyberEvent(`تحميل ملف (${f.title}) من ملف الموظف ${f.ownerName}.`);
            } catch (e) { showToast(ar ? 'تعذّر تحميل الملف' : 'Download failed', '', 'fa-triangle-exclamation', 'amber'); }
            fileBusy = false; renderFilesList();
        }
        async function deleteStaffFile(id) {
            const ar = currentLang === 'ar'; const f = fileRows.find(x => x.id === id); if (!f || fileBusy) return;
            if (!(filesAdmin() || f.ownerUid === hrUid())) return;
            if (!confirm((ar ? 'حذف الملف «' : 'Delete «') + (f.title || f.fileName) + (ar ? '» نهائياً؟' : '»?'))) return;
            fileBusy = true;
            try { await firestoreDb.collection('kah_staff_files').doc(id).delete(); for (let i = 0; i < (Number(f.chunks) || 1); i++) { try { await firestoreDb.collection('kah_staff_file_chunks').doc(id + '_' + i).delete(); } catch (x) {} } fileRows = fileRows.filter(x => x.id !== id); logCyberEvent(`حذف ملف (${f.title}) من ملف الموظف ${f.ownerName}.`); }
            catch (e) { hrNoDb(); }
            fileBusy = false; renderFilesList();
        }

        // ===== شاشة الاستقبال بملء الشاشة (عامة لكل السائقين بغض النظر عن الجدول) =====
        let dismissedRadarIds = {};

        function radarVehicleLabel(v) { return `سطر ${v.line}: ${v.name} ${v.type} (${v.plate})`; }

        function fillRadarSelects(req) {
            const dSel = document.getElementById('radarDriverSelect');
            const vSel = document.getElementById('radarVehicleSelect');
            if (!dSel || !vSel) return;
            const myDriverId = activeStaffMember && activeStaffMember.driverId ? activeStaffMember.driverId : null;
            const me = myDriverId ? driversRoster.find(d => d.id === myDriverId) : null;
            dSel.innerHTML = driversRoster.map(d => `<option value="${d.name}">${currentLang === 'ar' ? d.name : (d.enName || d.name)}</option>`).join('');
            vSel.innerHTML = fleetVehicles.map(v => `<option value="${radarVehicleLabel(v)}">${radarVehicleLabel(v)}</option>`).join('');
            const pick = me || driversRoster.find(d => d.name === req.driver) || driversRoster[0];
            if (pick) {
                dSel.value = pick.name;
                if (pick.vehicleLine) vSel.value = pick.vehicleLine;
            }
            dSel.onchange = function () {
                const d = driversRoster.find(x => x.name === dSel.value);
                if (d && d.vehicleLine) vSel.value = d.vehicleLine;
            };
        }

        function closeRadarModal() {
            const m = document.getElementById('incomingOrderCenterModal');
            if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
            stopContinuousRingtone(); try { stopTitleFlash(); } catch (e) {}
        }

        function openRadarModalForOrder(reqId) {
            if (!isAuthenticated || isVisitorReadOnly()) return;
            const req = requests.find(r => r.id === reqId);
            if (!req) return;
            if (req.status !== 'pending' && req.status !== 'declined_needs_supervisor') return;
            if (dismissedRadarIds[reqId]) return;
            const modal = document.getElementById('incomingOrderCenterModal');
            if (!modal) return;
            const alreadyOpen = radarActiveReqId === reqId && !modal.classList.contains('hidden');
            if (alreadyOpen) return;

            radarActiveReqId = reqId;
            const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            setTxt('radarOrderTitle', req.title || '');
            setTxt('radarOrderFrom', req.pickup || '');
            setTxt('radarDutyManagerName', req.dutyManagerName ? `👤 ${req.dutyManagerName}` : '');
            setTxt('radarOrderTo', req.destination || '');
            setTxt('radarOrderTimestamp', req.requestedAt24 || '');
            setTxt('radarOrderDuration', fmtEta(req));
            setTxt('radarDurationBigText', req.etaUrgent ? (currentLang === 'ar' ? '⚡ عاجل' : '⚡ Urgent') : fmtEta(req));
            const noteBox = document.getElementById('radarOptionalNoteBox');
            if (noteBox) {
                const hasNote = !!(req.optionalNote && String(req.optionalNote).trim());
                noteBox.classList.toggle('hidden', !hasNote);
                setTxt('radarOptionalNoteText', hasNote ? req.optionalNote : '');
            }
            fillRadarSelects(req);
            try { document.getElementById('radarDeclineBox').classList.add('hidden'); document.getElementById('radarDeclineReason').value = ''; document.getElementById('radarDeclineErr').classList.add('hidden'); const _b = document.getElementById('uiRadarBtnDecline'); if (_b) _b.textContent = currentLang === 'ar' ? 'رفض / اعتذار (مع ذكر السبب)' : 'Decline (with reason)'; } catch (e) {}
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            try { triggerNativeBackgroundNotification(`🚨 طلب نقل جديد #${req.id}`, `${req.title || ''} — ${req.pickup || ''}`); } catch (e) {}
            startContinuousRingtone(); try { startTitleFlash(); } catch (e) {}
        }

        async function acceptOrderFromRadar() {
            const req = requests.find(r => r.id === radarActiveReqId);
            if (!req) return;
            if (req.status !== 'pending' && req.status !== 'declined_needs_supervisor') {
                stopContinuousRingtone();
                document.getElementById('incomingOrderCenterModal').classList.add('hidden');
                document.getElementById('incomingOrderCenterModal').classList.remove('flex');
                showToast(currentLang === 'ar' ? 'سبق قبول هذا الطلب' : 'This order has already been accepted', '', 'fa-lock', 'amber');
                renderAll(); return;
            }
            const chosenDriver = document.getElementById('radarDriverSelect').value || '';
            const chosenVehicle = document.getElementById('radarVehicleSelect').value || '';
            const driverRec = (driversRoster || []).find(d => d.name === chosenDriver || d.enName === chosenDriver);
            const driverId = driverRec && driverRec.id;
            const actorUid = hrUid();
            const actorName = activeStaffMember ? activeStaffMember.arName : '';
            const rk = String(activePermissionKey || '');
            if (!driverId || !actorUid) {
                showToast(currentLang === 'ar' ? 'تعذر التحقق من حساب السائق' : 'Unable to verify driver account', '', 'fa-triangle-exclamation', 'rose');
                return;
            }
            if (rk === '4050' && (!activeStaffMember || activeStaffMember.driverId !== driverId)) {
                showToast(currentLang === 'ar' ? 'لا يمكنك قبول الطلب باسم سائق آخر' : 'You cannot accept for another driver', '', 'fa-triangle-exclamation', 'rose');
                return;
            }
            stopContinuousRingtone();
            let driverUid = '';
            if (isFirebaseCloudActive && firestoreDb) {
                try {
                    if (rk === '4050') {
                        driverUid = actorUid;
                    } else {
                        if (!['1020', '2030', '1010', '5060'].includes(rk)) throw new Error('NOT_AUTHORIZED');
                        const snap = await firestoreDb.collection('users')
                            .where('roleKey', '==', '4050').where('driverId', '==', driverId).where('status', '==', 'active').limit(2).get();
                        if (snap.size !== 1) throw new Error('DRIVER_ACCOUNT_NOT_UNIQUE');
                        driverUid = snap.docs[0].id;
                    }
                    const docRef = firestoreDb.collection('kah_requests').doc(req.id);
                    const acceptedAtMs = Date.now();
                    const nextVersion = (Number(req.lockVersion) || 1) + 1;
                    await firestoreDb.runTransaction(async transaction => {
                        const snap = await transaction.get(docRef);
                        if (!snap.exists) throw new Error('ORDER_NOT_FOUND');
                        const current = snap.data() || {};
                        if (!['pending', 'declined_needs_supervisor'].includes(current.status)) throw new Error('ORDER_ALREADY_TAKEN');
                        transaction.update(docRef, {
                            status: 'en_route_er', driver: driverRec.name, driverId, driverUid,
                            vehicleLine: chosenVehicle, acceptedByActor: actorName, acceptedByUid: actorUid,
                            acceptedAtMs, lockVersion: (Number(current.lockVersion) || 1) + 1
                        });
                    });
                    Object.assign(req, { status: 'en_route_er', driver: driverRec.name, driverId, driverUid,
                        vehicleLine: chosenVehicle, acceptedByActor: actorName, acceptedByUid: actorUid,
                        acceptedAtMs, lockVersion: nextVersion });
                    cloudSyncedJson[req.id] = stableJson(req);
                } catch (txErr) {
                    const msg = txErr && txErr.message;
                    const ar = currentLang === 'ar';
                    const textMsg = msg === 'ORDER_ALREADY_TAKEN' ? (ar ? 'سبقك مستخدم آخر لقبول الطلب.' : 'Another user accepted this order first.')
                        : msg === 'DRIVER_ACCOUNT_NOT_UNIQUE' ? (ar ? 'لا يوجد حساب نشط واحد فقط مرتبط بهذا السائق. راجع حسابات السائقين.' : 'This driver does not have exactly one active linked account.')
                        : msg === 'NOT_AUTHORIZED' ? (ar ? 'صلاحيتك لا تسمح بإسناد الطلب.' : 'Your role cannot assign this order.')
                        : (ar ? 'فشل حفظ قبول الطلب في قاعدة البيانات؛ لم يتم تغيير حالة الطلب.' : 'Order acceptance was not saved; its status was not changed.');
                    showToast(textMsg, (txErr && txErr.code) || '', 'fa-triangle-exclamation', 'rose');
                    return;
                }
            } else {
                // Local preview only. A server-linked driver UID is assigned only after Firebase verification.
                Object.assign(req, { status: 'en_route_er', driver: driverRec.name, driverId, driverUid: '',
                    vehicleLine: chosenVehicle, acceptedByActor: actorName, acceptedByUid: actorUid,
                    acceptedAtMs: Date.now(), lockVersion: (Number(req.lockVersion) || 1) + 1 });
            }
            document.getElementById('incomingOrderCenterModal').classList.add('hidden');
            document.getElementById('incomingOrderCenterModal').classList.remove('flex');
            saveStateToLocal();
            logCyberEvent(`قبول الطلب (#${req.id}) بواسطة (${actorName}) — السائق: ${req.driver}.`);
            playQuickSendConfirmationBeep();
            showToast(currentLang === 'ar' ? `تم قبول الطلب #${req.id}` : `Order #${req.id} accepted`, `${req.driver} • ${req.vehicleLine}`, 'fa-circle-check', 'teal');
            renderAll();
        }

        async function declineOrderFromRadar() {
            const req = requests.find(r => r.id === radarActiveReqId);
            if (!req) { closeRadarModal(); return; }
            const box = document.getElementById('radarDeclineBox');
            const btnTxt = document.getElementById('uiRadarBtnDecline');
            if (box.classList.contains('hidden')) {
                box.classList.remove('hidden');
                if (btnTxt) btnTxt.textContent = currentLang === 'ar' ? 'اعتذار وإتاحة الطلب لسائق آخر' : 'Decline and leave request available';
                try { document.getElementById('radarDeclineReason').focus(); } catch (e) {}
                return;
            }
            const reason = (document.getElementById('radarDeclineReason').value || '').trim().replace(/\s+/g, ' ');
            const err = document.getElementById('radarDeclineErr');
            if (reason.length < 3) {
                err.textContent = currentLang === 'ar' ? 'اكتب سبب الرفض (3 أحرف على الأقل).' : 'Please enter a reason (3+ characters).';
                err.classList.remove('hidden'); return;
            }
            const uid = hrUid();
            if (String(activePermissionKey) !== '4050' || !uid || (req.driverUid && req.driverUid !== uid)) {
                showToast(currentLang === 'ar' ? 'لا يمكنك الاعتذار عن طلب غير متاح لحسابك' : 'You cannot decline a request assigned to another driver', '', 'fa-lock', 'rose');
                return;
            }
            const actor = activeStaffMember ? activeStaffMember.arName : '';
            const entry = { by: actor, byUid: uid, reason: reason.slice(0, 200), atMs: Date.now() };
            const wasPreassignedToMe = req.driverUid === uid;
            const updates = { declines: (req.declines || []).concat([entry]) };
            if (wasPreassignedToMe) Object.assign(updates, {
                status: 'declined_needs_supervisor', driver: '', driverId: '', driverUid: '', vehicleLine: '',
                acceptedByActor: '', acceptedByUid: '', acceptedAtMs: 0
            });
            try {
                if (isFirebaseCloudActive && firestoreDb) {
                    const ref = firestoreDb.collection('kah_requests').doc(req.id);
                    await firestoreDb.runTransaction(async function(tx) {
                        const snap = await tx.get(ref);
                        if (!snap.exists) throw new Error('ORDER_NOT_FOUND');
                        const current = snap.data() || {};
                        if (!['pending', 'declined_needs_supervisor'].includes(current.status) ||
                            (current.driverUid && current.driverUid !== uid) ||
                            (!!current.driverUid !== wasPreassignedToMe)) throw new Error('REQUEST_CHANGED');
                        const currentUpdates = { declines: (current.declines || []).concat([entry]) };
                        if (current.driverUid === uid) Object.assign(currentUpdates, {
                            status: 'declined_needs_supervisor', driver: '', driverId: '', driverUid: '', vehicleLine: '',
                            acceptedByActor: '', acceptedByUid: '', acceptedAtMs: 0
                        });
                        tx.update(ref, currentUpdates);
                        Object.assign(updates, currentUpdates);
                    });
                } else {
                    if (wasPreassignedToMe) Object.assign(req, updates);
                    else req.declines = updates.declines;
                    saveStateToLocal();
                }
                Object.assign(req, updates);
                cloudSyncedJson[req.id] = stableJson(req);
                dismissedRadarIds[req.id] = true;
                closeRadarModal();
                logCyberEvent('اعتذار عن الطلب (#' + req.id + ') من ' + actor + ' — بقي الطلب متاحاً للسائقين الآخرين.');
                showToast(currentLang === 'ar' ? 'تم الاعتذار عن الطلب' : 'Request declined',
                    currentLang === 'ar' ? 'أصبح الطلب متاحًا لبقية السائقين المتصلين.' : 'The request is available to other connected drivers.',
                    'fa-paper-plane', 'amber');
                renderAll();
            } catch (e) {
                showToast(currentLang === 'ar' ? 'تعذر تسجيل الاعتذار' : 'Could not record decline',
                    currentLang === 'ar' ? 'تغيرت حالة الطلب؛ حدّث القائمة وحاول مجددًا.' : 'The request changed. Refresh and retry.',
                    'fa-triangle-exclamation', 'rose');
            }
        }

        function rateRequestService(reqId, stars) {
            if (isVisitorReadOnly()) {
                showVisitorReadOnlyAlert();
                return;
            }
            if (String(activePermissionKey) === '4050') return;
            stars = Math.round(Number(stars));
            if (!(stars >= 1 && stars <= 5)) return;
            const req = requests.find(r => r.id === reqId);
            if (!req || req.status !== 'delivered' || req.ratingStars > 0 || req.createdByUid !== hrUid()) return;
            req.ratingStars = stars;
            saveStateToLocal();
            playQuickSendConfirmationBeep();
            showToast(
                currentLang === 'ar' ? `⭐ شكراً لتقييمك الخدمة (${stars} من 5 نجوم)` : `⭐ Thank you for rating (${stars}/5 stars)`,
                currentLang === 'ar' ? 'تم توثيق تقييمك في سجل جودة الأداء بإدارة الحركة.' : 'Your rating has been saved in the quality performance log.',
                'fa-star',
                'teal'
            );
            renderAll();
        }

        function rateRequester(reqId, stars) {
            if (String(activePermissionKey) !== '4050') return;
            stars = Math.round(Number(stars));
            if (!(stars >= 1 && stars <= 5)) return;
            const req = requests.find(r => r.id === reqId);
            if (!req || req.status !== 'delivered' || req.requesterRatingStars > 0 || req.driverUid !== hrUid()) return;
            req.requesterRatingStars = stars;
            saveStateToLocal();
            playQuickSendConfirmationBeep();
            showToast(currentLang === 'ar' ? `⭐ تم تقييم طالب الخدمة (${stars} من 5)` : `⭐ Requester rated (${stars}/5)`, '', 'fa-star', 'teal');
            renderAll();
        }

        // =================================================================
        // 11. OFFICIAL 3 SHIFT SCHEDULES (EXACT MATCH TO THE 3 PDFS)
        // =================================================================
        function switchScheduleShift(shift) {
            activeScheduleShift = shift;
            ['morning', 'evening', 'night'].forEach(s => {
                const btn = document.getElementById(`shiftTab-${s}`);
                if (!btn) return;
                btn.className = s === shift
                    ? 'flex-1 px-3 py-2.5 rounded-xl text-xs font-black transition bg-emerald-700 text-white shadow cursor-pointer'
                    : 'flex-1 px-3 py-2.5 rounded-xl text-xs font-black transition bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 cursor-pointer';
            });
            renderSchedulesView();
        }

        // ===== بيانات المركبات التفصيلية (كشف القسم + تقرير الحالة الفنية من الورشة) =====
        const VEHICLE_INFO = {
            1: { dept: 'الحركة والمواصلات', vin: 'KMJWA37R3G4748218', note: 'لا يوجد ملاحظات', rec: 'المركبة بحالة جيدة', base: 'good', scrap: false, flag: 'رقم اللوحة في تقرير الورشة (ح ق س 2949) يختلف عن الكشف (4949) — يُرجى التحقق' },
            2: { dept: 'الحركة والمواصلات', vin: 'JM7TB19A590113812', note: 'لا يوجد ملاحظات', rec: 'المركبة بحالة جيدة', base: 'good', scrap: false, flag: 'الموديل في كشف القسم 2019 وفي تقرير الورشة 2009 (رقم الشاسيه يشير إلى 2009) — يُرجى التحقق' },
            3: { dept: 'الحركة والمواصلات', vin: '1FMJU1F51DEF10010', note: 'لا يوجد ملاحظات', rec: 'المركبة بحالة جيدة', base: 'good', scrap: false },
            4: { dept: 'الحركة والمواصلات', vin: 'KL1PJ5C54DK012122', note: 'بحاجة لإصلاحات متعددة: مقصات ومساعدات، تهريب بالمكينة، فلاتر، بطارية، ومقاعد', rec: 'يجب تكهين السيارة — أعطالها كثيرة وموديلها قديم', base: 'fair', scrap: true },
            5: { dept: 'الحركة والمواصلات', vin: 'MMBMG21H7DD015813', note: 'الماكينة تالفة', rec: 'المركبة لا تعمل', base: 'broken', scrap: false },
            6: { dept: 'الحركة والمواصلات', vin: 'TMAJ28132JJ576825', note: 'لا يوجد ملاحظات', rec: 'المركبة بحالة جيدة', base: 'good', scrap: false },
            7: { dept: 'الحركة والمواصلات', vin: 'MNYDN71V8AJ300513', note: 'لا يوجد ملاحظات', rec: 'المركبة بحالة جيدة', base: 'good', scrap: false, flag: 'رقم اللوحة في تقرير الورشة (ا د ق 3297) يختلف عن الكشف (أ و ق 3397) — يُرجى التحقق' },
            8: { dept: 'مركز الفضيلة', vin: '', note: 'لا يوجد ملاحظات', rec: 'المركبة بحالة جيدة', base: 'good', scrap: false },
            9: { dept: 'الحركة والمواصلات', vin: '1FMEU73E0QUA02956', note: 'لا يوجد ملاحظات', rec: 'المركبة بحالة جيدة', base: 'good', scrap: false },
            10: { dept: 'الحركة والمواصلات', vin: 'JN6DW12576Z025106', note: 'لا يوجد ملاحظات', rec: 'المركبة بحالة جيدة', base: 'good', scrap: false },
            11: { dept: 'الأمن', vin: 'JS3JB43V494101157', note: 'كثيرة الأعطال', rec: 'يجب تكهين السيارة — موديلها قديم', base: 'fair', scrap: true },
            12: { dept: 'الأمن', vin: 'JS3JB43V394101151', note: 'السيارة لا تعمل: عطل بالجيربوكس والمكيف والكلتش والدركسون والكويلات والدينمو والبطارية', rec: 'يجب تكهين السيارة — موديلها قديم', base: 'broken', scrap: true },
            13: { dept: 'الحركة والمواصلات', vin: 'KMFGA17C9DC214268', note: 'لا يوجد ملاحظات', rec: 'المركبة بحالة جيدة', base: 'good', scrap: false },
            14: { dept: 'الحركة والمواصلات', vin: 'JL68CE6K84K001551', note: 'الأبواب الخلفية مكسورة، التكييف الخلفي عطلان، بطارية', rec: 'المركبة بحالة جيدة مع ملاحظات', base: 'fair', scrap: false },
            15: { dept: 'الحركة والمواصلات', vin: 'JAMLP4452E7P25484', note: 'الأبواب الخلفية مكسورة، التكييف الخلفي عطلان، بطارية', rec: 'المركبة بحالة جيدة مع ملاحظات', base: 'fair', scrap: false },
            16: { dept: 'الحركة والمواصلات', vin: 'JAMLP4457E7P26128', note: 'الأبواب الخلفية مكسورة، التكييف الخلفي عطلان، بطارية', rec: 'المركبة بحالة جيدة مع ملاحظات', base: 'fair', scrap: false }
        };
        function vehicleAge(v) { return Math.max(0, new Date().getFullYear() - (Number(v.model) || new Date().getFullYear())); }
        function canSeeVin() { return ['1020', '2030', '1010', '5060', '6070'].includes(String(activePermissionKey)); }
        function vehicleInfoCell(v) {
            const info = VEHICLE_INFO[v.line] || {}; const age = vehicleAge(v); const ar = currentLang === 'ar';
            return `<div class="flex flex-wrap gap-1 items-center">
                <span class="px-2 py-0.5 rounded-lg text-[10.5px] font-black ${info.dept === 'الحركة والمواصلات' ? 'bg-cyan-50 text-cyan-800' : 'bg-violet-100 text-violet-800'}">${escHtml(info.dept || '')}</span>
                <span class="px-2 py-0.5 rounded-lg text-[10.5px] font-black ${age >= 10 ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700'}">${age} ${ar ? 'سنة' : 'yrs'}${age >= 10 ? (ar ? ' • ضمن خطة الإحلال' : ' • replacement plan') : ''}</span>
                ${info.scrap ? `<span class="px-2 py-0.5 rounded-lg text-[10.5px] font-black bg-rose-100 text-rose-800">${ar ? 'توصية بالتكهين' : 'Scrap recommended'}</span>` : ''}
                ${info.flag ? `<span class="px-2 py-0.5 rounded-lg text-[10.5px] font-black bg-orange-100 text-orange-800">⚠️ ${ar ? 'بيان يحتاج تحقق' : 'Needs verification'}</span>` : ''}
                <button type="button" onclick="openVehicleInfo(${v.line})" class="px-2 py-0.5 rounded-lg text-[10.5px] font-black bg-slate-900 text-white cursor-pointer"><i class="fa-solid fa-file-lines"></i> ${ar ? 'التفاصيل' : 'Details'}</button>
            </div>`;
        }
        function openVehicleInfo(line) {
            const v = fleetVehicles.find(x => x.line === line); if (!v) return;
            const info = VEHICLE_INFO[line] || {}; const ar = currentLang === 'ar';
            const st = (fleetHealth[String(line)] || {});
            const row = (k, val) => `<div class="flex justify-between gap-3 border-b border-slate-100 py-1.5"><span class="text-slate-500 font-bold">${k}</span><span class="font-black text-slate-900 text-left">${val}</span></div>`;
            document.getElementById('vehicleInfoBody').innerHTML =
                row(ar ? 'السطر' : 'Line', v.line) + row(ar ? 'المركبة' : 'Vehicle', escHtml(v.name + ' ' + v.type)) + row(ar ? 'الموديل' : 'Model', escHtml(v.model) + ' (' + vehicleAge(v) + (ar ? ' سنة)' : ' yrs)')) +
                row(ar ? 'رقم اللوحة' : 'Plate', escHtml(v.plate)) + row(ar ? 'الجهة المستخدمة' : 'Used by', escHtml(info.dept || '')) +
                row(ar ? 'رقم الشاسيه' : 'VIN', canSeeVin() ? `<span dir="ltr" class="font-mono">${escHtml(info.vin || '—')}</span>` : (ar ? 'للمدير والمشرفين فقط' : 'Supervisors only')) +
                row(ar ? 'الحالة الفنية (تقرير الورشة)' : 'Technical condition (workshop)', escHtml(info.note || '—')) +
                row(ar ? 'التوصية' : 'Recommendation', escHtml(info.rec || '—')) +
                row(ar ? 'آخر تحديث للحالة' : 'Last status update', st.atMs ? escHtml((st.byName || '') + ' — ' + fmtDateTime(st.atMs)) : (ar ? 'من تقرير الورشة' : 'From workshop report')) +
                (info.flag ? `<div class="mt-2 p-2 rounded-xl bg-orange-50 border border-orange-200 text-orange-900 font-bold">⚠️ ${escHtml(info.flag)}</div>` : '') +
                (vehicleAge(v) >= 10 ? `<div class="mt-2 p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold">${ar ? 'مضى عليها أكثر من 10 سنوات — تُدرج في خطة الإحلال السنوية (السياسة، بند 2.4).' : 'Over 10 years old — include in the annual replacement plan (policy 2.4).'}</div>` : '');
            document.getElementById('vehicleInfoTitle').textContent = (ar ? 'بيانات المركبة — سطر ' : 'Vehicle data — line ') + line;
            setDisplay('vehicleInfoModal', true, 'flex');
        }
        function fleetSummaryHtml() {
            const ar = currentLang === 'ar'; const c = { good: 0, fair: 0, broken: 0 }; const avail = { available: 0, unavailable: 0, loaned: 0 }; let old = 0, scrap = 0, ext = 0;
            fleetVehicles.forEach(v => { const info = VEHICLE_INFO[v.line] || {}; const s = (fleetHealth[String(v.line)] || {}).status || info.base || 'good'; c[s] = (c[s] || 0) + 1; avail[fleetAvailabilityStatus(v.line)]++; if (vehicleAge(v) >= 10) old++; if (info.scrap) scrap++; if (info.dept && info.dept !== 'الحركة والمواصلات') ext++; });
            const card = (n, t, cls) => `<div class="rounded-2xl ${cls} p-3 text-center"><div class="text-xl font-black">${n}</div><div class="text-[11px] font-black">${t}</div></div>`;
            return `<div class="p-4 grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-9 gap-2 bg-slate-50 border-b border-slate-200">
                ${card(avail.available, ar ? 'متاحة للتشغيل' : 'Available', 'bg-emerald-50 text-emerald-800 border border-emerald-200')}
                ${card(avail.unavailable, ar ? 'غير متاحة' : 'Unavailable', 'bg-rose-50 text-rose-800 border border-rose-200')}
                ${card(avail.loaned, ar ? 'معارة لجهة إدارية' : 'Loaned', 'bg-violet-50 text-violet-800 border border-violet-200')}
                ${card(c.good || 0, ar ? 'جيدة فنيًا' : 'Good condition', 'bg-emerald-50 text-emerald-800 border border-emerald-200')}
                ${card(c.fair || 0, ar ? 'غير جيدة' : 'Fair', 'bg-amber-50 text-amber-800 border border-amber-200')}
                ${card(c.broken || 0, ar ? 'عطلانة' : 'Out of order', 'bg-rose-50 text-rose-800 border border-rose-200')}
                ${card(old, ar ? 'عمرها +10 سنوات' : '10+ years old', 'bg-orange-50 text-orange-800 border border-orange-200')}
                ${card(scrap, ar ? 'توصية بالتكهين' : 'Scrap recommended', 'bg-slate-900 text-white')}
                ${card(ext, ar ? 'لدى جهات أخرى' : 'With other units', 'bg-violet-50 text-violet-800 border border-violet-200')}
            </div>`;
        }

        // ===== جدول الموظفين بالقسم (أيام العمل والراحة) =====
        const DEFAULT_ROSTER = {
            title: 'جدول قسم الحركة والمواصلات — نوفمبر 2026م',
            period: 'من 01/11/2026م إلى 09/12/2026م',
            shifts: {
                morning: [{ n: 'يوسف محمد خيري', off: [5, 6] }, { n: 'علي القرشي', off: [3, 4] }, { n: 'خالد المولد', off: [5, 6] }, { n: 'خالد الزهراني', off: [5, 6] }, { n: 'محمد المشعلي', off: [5, 6] }, { n: 'علي صالح القرني', off: [5, 6] }, { n: 'عبدالعزيز المالكي', off: [5, 6] }],
                evening: [{ n: 'سعد الغامدي', off: [5, 6] }, { n: 'عبدالعزيز العامري', off: [3, 4] }, { n: 'عائض عوض القرني', off: [5, 6] }],
                night: [{ n: 'فهد عطاالله القرشي', off: [5, 6] }, { n: 'ياسين البارقي', off: [3, 4] }, { n: 'حسن حداد', off: [5, 6] }]
            },
            notes: ['يُمنع خروج أي سيارة إلا بمهمة عمل رسمية، وتُسجَّل في سجل الحركة وأمر المهمة.', 'الالتزام بنظام «حيّاك» لكل الورديات.'],
            signedBy: 'رئيس القسم: أ. يوسف محمد خيري'
        };
        let activeSchedView = 'roster';
        function getRoster() { return (scheduleConfig && scheduleConfig.roster && scheduleConfig.roster.shifts) ? scheduleConfig.roster : DEFAULT_ROSTER; }
        function normName(s) { return String(s || '').replace(/\s+/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه'); }
        // نفس الشخص حتى لو اختلفت كتابة الاسم بين الجدولين (فهد القرشي = فهد عطاالله القرشي، عايض = عائض)
        function nameTokens(s) { return String(s || '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ئ/g, 'ي').replace(/^(أ|ا|د|م)\.\s*/, '').replace(/عبد\s+/g, 'عبد').trim().split(/\s+/).filter(Boolean); }
        function samePerson(a, b) {
            if (normName(a) === normName(b)) return true;
            const x = nameTokens(a), y = nameTokens(b); if (!x.length || !y.length) return false;
            if (x.join('') === y.join('')) return true;
            return x.length >= 2 && y.length >= 2 && x[0] === y[0] && x[x.length - 1] === y[y.length - 1];
        }
        function switchSchedView(v) {
            activeSchedView = v;
            ['roster', 'assign'].forEach(k => { const b = document.getElementById('schedViewBtn-' + k); if (b) b.className = 'flex-1 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-black cursor-pointer transition ' + (k === v ? (k === 'assign' ? 'bg-emerald-700 text-white shadow' : 'bg-slate-900 text-white shadow') : (k === 'assign' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-700')); });
            const sb = document.getElementById('schedShiftBtns'); if (sb) sb.style.display = v === 'assign' ? '' : 'none';
            if (v === 'assign') { switchScheduleShift(currentShiftKey()); return; } // يفتح تلقائياً على الوردية القائمة الآن
            renderSchedulesView();
        }
        // ===== قالب جدول المهمات (جميع الورديات في صفحة واحدة) =====
        const SHIFT_ICON = { morning: '☀️', evening: '🌇', night: '🌙' };
        function currentShiftKey() { const d = new Date(); const m = d.getHours() * 60 + d.getMinutes(); return m >= 450 && m < 930 ? 'morning' : m >= 930 && m < 1410 ? 'evening' : 'night'; }
        // يوم الدوام: يبدأ مع الوردية الأولى 07:30 — فقبل 07:30 (أثناء الليلية) يُحسب اليوم السابق لكل الورديات
        function shiftDutyDay(key) { const d = new Date(); const m = d.getHours() * 60 + d.getMinutes(); return m < 450 ? todayNum() - 1 : todayNum(); } // يوم الدوام يبدأ 07:30 لكل الورديات
        // دورة التوزيع: 21 يوماً (7/7/7) تبدأ من تاريخ البداية وتتجدد تلقائياً بعد نهاية كل دورة
        function cycleLen() { return 21; }
        function cycleStartFor(n) { const ep = dayNum(scheduleConfig.epoch || '2026-11-08'); const L = cycleLen(); return ep + Math.floor((n - ep) / L) * L; }
        function assignCell(key, n) { const base = assigneeFor(key, n); const lv = base ? leaveFor(base, n) : null; return { base, lv, shown: lv ? (lv.sub || '') : base }; }
        function renderAssignView(container) {
            const keys = [activeScheduleShift in SHIFT_META ? activeScheduleShift : 'morning'];
            const ar = currentLang === 'ar'; const t0 = shiftDutyDay(keys[0]); const wd = new Date(t0 * 864e5).getUTCDay(); const start = cycleStartFor(t0); const curW = Math.floor((t0 - start) / 7); const cDay = t0 - start + 1;
            const phones = allScheduleStaff(); const vis = isVisitorReadOnly(); const nowKey = currentShiftKey();
            const daysAr = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            const shared = ar ? 'يتوزع على البقية' : 'Shared by the rest';
            const contact = (ph, big, nm, slotNow) => !ph ? '' : (vis || !phoneAllowed(nm, slotNow)) ? `<div class="text-[10.5px] ${big ? 'mt-2' : 'mt-1'}">${PHONE_MASK_HTML}</div>` : `<div class="flex items-center justify-center gap-1.5 ${big ? 'mt-2' : 'mt-1'}"><a href="tel:${ph}" class="${big ? 'px-3 py-1.5 text-[12px]' : 'px-1.5 py-0.5 text-[10px]'} rounded-lg bg-white/90 border border-slate-200 text-slate-800 font-mono font-black hover:bg-cyan-50" dir="ltr">📞${big ? ' ' + ph : '<span class="hidden sm:inline"> ' + ph + '</span>'}</a><a href="https://wa.me/966${ph.substring(1)}" target="_blank" rel="noopener noreferrer" class="${big ? 'w-8 h-8 text-base' : 'w-6 h-6 text-[12px]'} rounded-lg bg-emerald-500 text-white flex items-center justify-center"><i class="fa-brands fa-whatsapp"></i></a></div>`;
            // بطاقات «مناوبو اليوم»
            const hero = keys.map(k => {
                const meta = SHIFT_META[k]; const c = assignCell(k, t0); const live = k === nowKey;
                return `<div class="relative rounded-3xl p-4 overflow-hidden ${live ? 'bg-gradient-to-br from-[#053b2f] to-[#0f766e] text-white ring-2 ring-amber-400 shadow-xl' : 'bg-white border border-emerald-200 shadow-sm'}">
                    ${live ? `<span class="absolute top-3 left-3 flex items-center gap-1 text-[10.5px] font-black bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full"><span class="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse"></span>${ar ? 'الآن' : 'Now'}</span>` : ''}
                    <div class="flex items-center gap-2"><span class="text-2xl">${SHIFT_ICON[k]}</span><div><div class="font-black text-[13px] ${live ? '' : 'text-slate-800'}">${ar ? meta.ar : meta.en}</div><div class="text-[11px] font-bold ${live ? 'text-emerald-100' : 'text-slate-500'}" dir="ltr">${meta.time}</div></div></div>
                    <div class="mt-3 text-[10.5px] font-black ${live ? 'text-amber-300' : 'text-slate-500'}">${ar ? 'المناوب اليوم' : 'On duty today'}</div>
                    ${c.lv ? `<div class="text-[11px] font-black ${live ? 'text-rose-200' : 'text-rose-700'}"><s>${escHtml(c.base)}</s> — 🏖️ ${ar ? 'إجازة' : 'leave'}</div>` : ''}
                    <div class="text-[17px] font-black mt-0.5 ${c.shown ? '' : (live ? 'text-amber-200' : 'text-amber-700')} ${live ? '' : 'text-slate-900'}">${c.shown ? (c.lv ? '🔁 ' : '') + escHtml(c.shown) : (c.lv ? shared : '—')}</div>
                    ${contact(phones[c.shown] || '', true, c.shown, live)}
                </div>`;
            }).join('');
            const tables = keys.map(k => {
                const meta = SHIFT_META[k];
                let rows = '';
                for (let w = 0; w < 3; w++) {
                    rows += `<tr><th class="sticky right-0 z-10 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.15)] ${w === curW ? 'bg-emerald-100' : 'bg-emerald-50'} border border-slate-200 px-1.5 py-2 text-center min-w-[74px] sm:min-w-[92px]"><div class="font-black text-[12px] text-slate-900">${ar ? 'الأسبوع ' : 'Week '}${w + 1}</div><div class="text-[10px] font-bold text-slate-500" dir="ltr">${numToDm(start + w * 7)} → ${numToDm(start + w * 7 + 6)}</div>${w === curW ? `<span class="inline-block mt-1 text-[9.5px] font-black bg-emerald-700 text-white px-2 rounded-full">${ar ? 'الحالي' : 'Current'}</span>` : ''}</th>`;
                    for (let i = 0; i < 7; i++) {
                        const n = start + w * 7 + i; const c = assignCell(k, n); const isT = n === t0; const past = n < t0;
                        rows += `<td ${isT ? 'data-today="1"' : ''} class="border border-slate-200 px-1 sm:px-1.5 py-2 text-center align-top min-w-[96px] sm:min-w-[108px] ${isT ? 'bg-amber-50 ring-2 ring-inset ring-amber-400' : c.lv ? 'bg-rose-50/60' : ''} ${past ? 'opacity-60' : ''}">
                            <span class="inline-block text-[10.5px] font-black px-2 py-0.5 rounded-full ${isT ? 'bg-amber-400 text-amber-950' : 'bg-emerald-100 text-emerald-800'}" dir="ltr">${numToDm(n)}${isT ? (ar ? ' • اليوم' : ' • today') : ''}</span>
                            ${c.lv ? `<div class="text-[11px] font-black text-rose-700 mt-1"><s>${escHtml(c.base)}</s></div><div class="text-[10px] font-black text-rose-600">🏖️ ${ar ? 'إجازة' : 'leave'}</div><div class="text-[11.5px] font-black mt-0.5 ${c.shown ? 'text-indigo-700' : 'text-amber-700'}">${c.shown ? '🔁 ' + escHtml(c.shown) : shared}</div>` : `<div class="text-[12.5px] font-black text-slate-900 mt-1.5 leading-5">${escHtml(c.shown || '—')}</div>`}
                            ${contact(phones[c.shown] || '', false, c.shown, n === t0 && k === nowKey)}
                        </td>`;
                    }
                    rows += '</tr>';
                }
                return `<div class="premium-card rounded-3xl overflow-hidden border-2 border-emerald-200">
                    <div class="text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-amber-400 bg-gradient-to-l from-[#053b2f] via-[#065f46] to-[#0f766e]"><span class="font-black text-sm sm:text-base">${SHIFT_ICON[k]} ${ar ? meta.ar : meta.en} <span class="inline-block mx-1 text-[11.5px] bg-white/15 border border-white/25 px-2 py-0.5 rounded-full font-black" dir="ltr">${meta.time}</span></span>${k === nowKey ? `<span class="text-[11px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full font-black">${ar ? 'الوردية الحالية' : 'Current shift'}</span>` : ''}</div>
                    <div class="overflow-x-auto assign-scroll"><table class="w-full border-collapse text-[12px]"><thead><tr class="bg-emerald-50"><th class="sticky right-0 z-10 bg-emerald-100 border border-slate-200 px-2 py-2 font-black text-slate-700">${ar ? 'الأسبوع' : 'Week'}</th>${(ar ? daysAr : daysEn).map((d, i) => `<th class="border border-slate-200 px-2 py-2 font-black ${i === wd ? 'bg-amber-200 text-amber-950' : 'text-emerald-900'}">${d}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
                </div>`;
            }).join('');
            container.innerHTML = `
                <div class="rounded-3xl p-4 sm:p-5 space-y-1 text-center text-white bg-gradient-to-l from-[#03241c] via-[#064e3b] to-[#0f766e] border-b-4 border-amber-400 shadow-lg"><div class="font-black text-sm sm:text-lg">${ar ? 'جدول المهمات — ' + SHIFT_META[keys[0]].ar : 'Task schedule — ' + SHIFT_META[keys[0]].en}</div><div class="text-[11.5px] sm:text-xs text-emerald-100 font-bold">${ar ? 'المناوب المكلف بإيصال العينات الطبية ومستلزمات المستشفى — يتجدد تلقائياً بنفس دورة التوزيع' : 'On-duty staff for medical samples & hospital supplies — renews automatically'}</div><div class="text-[11px] font-black text-amber-300" dir="ltr">${numToDm(start)} → ${numToDm(start + 20)}</div></div>
                <div class="flex flex-wrap items-center justify-center gap-2 rounded-2xl px-3 py-2.5 bg-amber-50 border border-amber-300 text-amber-950 text-[11.5px] font-black text-center"><span>🔁 ${ar ? 'دورة مدتها 21 يوماً (7 / 7 / 7) — تتجدد تلقائياً بعد نهاية كل دورة' : '21-day cycle (7 / 7 / 7) — renews automatically after each cycle'}</span><span class="px-2 py-0.5 rounded-full bg-amber-400 text-amber-950">${ar ? 'اليوم ' + cDay + ' من 21' : 'Day ' + cDay + ' of 21'}</span><span class="text-amber-800">${ar ? 'الدورة القادمة تبدأ' : 'Next cycle starts'} <span dir="ltr">${numToDm(start + 21)}</span></span></div>
                ${keys[0] !== nowKey ? (() => { const nc = assignCell(nowKey, shiftDutyDay(nowKey)); return `<button type="button" onclick="switchScheduleShift('${nowKey}')" class="w-full flex items-center justify-between gap-2 rounded-2xl px-4 py-3 bg-gradient-to-l from-[#053b2f] to-[#0f766e] text-white ring-2 ring-amber-400 shadow cursor-pointer text-right"><span class="flex items-center gap-2"><span class="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span><span class="text-[11.5px] font-black text-amber-300">${ar ? 'على رأس العمل الآن' : 'On duty now'}</span><span class="text-[12px] font-bold text-emerald-100">${SHIFT_ICON[nowKey]} ${ar ? SHIFT_META[nowKey].ar : SHIFT_META[nowKey].en}</span></span><span class="font-black text-[14px]">${escHtml(nc.shown || (nc.lv ? shared : '—'))} ←</span></button>`; })() : ''}
                <div class="grid grid-cols-1 gap-3">${hero}</div>
                ${leavePanelHtml('green')}
                ${tables}
                <div class="p-4 rounded-2xl bg-amber-50/90 border border-amber-300 text-xs font-bold text-amber-950 leading-7">${ar ? 'الموظف المدوّن في كل تاريخ هو المناوب الرسمي في ورديته. عند وجود إجازة يظهر البديل إن حُدِّد، وإلا يتوزع العمل على البقية. يُحدِّث المدير ومساعده الجداول والإجازات من زر «إدارة الجداول والإجازات».' : 'The employee on each date is the official on-duty staff for that shift. During a leave the substitute is shown, otherwise the work is shared. The Director and Assistant manage schedules and leaves.'}</div>`;
            try { container.querySelectorAll('.assign-scroll').forEach(sc => { const td = sc.querySelector('[data-today]'); if (!td) return; const th = sc.querySelector('th.sticky'); const off = (th ? th.offsetWidth : 0) + 8; const sr = sc.getBoundingClientRect(), tr = td.getBoundingClientRect(); if (tr.left < sr.left + 4 || tr.right > sr.right - off) sc.scrollLeft += (tr.right - (sr.right - off)) + (sr.width - off - tr.width) / 2 * -1; }); } catch (e) {}
        }
        let rosterWeek = 0;
        // ===== قالب «الموظفون في إجازة» =====
        function shiftOfName(n) { try { const R = getRoster(); for (const k of ['morning', 'evening', 'night']) { if ((R.shifts[k] || []).some(p => samePerson(p.n, n))) return k; } for (const k of ['morning', 'evening', 'night']) { if (((scheduleConfig.shifts[k] || {}).staff || []).some(p => samePerson(p.n, n))) return k; } } catch (e) {} return ''; }
        function leavePanelHtml(theme) {
            const ar = currentLang === 'ar'; const t0 = todayNum(); const dir = isDirectorSession();
            const cur = scheduleLeaves.filter(l => dayNum(l.from) <= t0 && t0 <= dayNum(l.to)).sort((a, b) => dayNum(a.to) - dayNum(b.to));
            const up = scheduleLeaves.filter(l => dayNum(l.from) > t0 && dayNum(l.from) <= t0 + 45).sort((a, b) => dayNum(a.from) - dayNum(b.from));
            const dw = n => ar ? (n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : n <= 10 ? n + ' أيام' : n + ' يوماً') : n + (n === 1 ? ' day' : ' days');
            const shName = k => k ? (ar ? { morning: 'الصباحية', evening: 'المسائية', night: 'الليلية' }[k] : { morning: 'Morning', evening: 'Evening', night: 'Night' }[k]) : '';
            const row = (l, now) => {
                const total = dayNum(l.to) - dayNum(l.from) + 1; const sk = shiftOfName(l.name);
                const badge = now ? `<span class="shrink-0 text-[10.5px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">${ar ? 'متبقي ' : ''}${dw(dayNum(l.to) - t0 + 1)}${ar ? '' : ' left'}</span>` : `<span class="shrink-0 text-[10.5px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">${ar ? 'تبدأ بعد ' : 'Starts in '}${dw(dayNum(l.from) - t0)}</span>`;
                const prog = now ? Math.round(((t0 - dayNum(l.from) + 1) / total) * 100) : 0;
                return `<div class="rounded-2xl border ${now ? 'border-rose-200 bg-white' : 'border-amber-200 bg-white'} p-3 shadow-sm">
                    <div class="flex items-start gap-2.5">
                        <div class="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-lg ${now ? 'bg-rose-50' : 'bg-amber-50'}">🏖️</div>
                        <div class="flex-1 min-w-0">
                            <div class="flex items-center justify-between gap-2"><span class="font-black text-[13px] text-slate-900 truncate">${escHtml(l.name)}</span>${badge}</div>
                            <div class="text-[11px] font-bold text-slate-500 mt-0.5">${sk ? (ar ? 'الوردية ' : '') + shName(sk) + (ar ? '' : ' shift') : ''}${sk && dir ? ' • ' : ''}${dir ? escHtml(leaveLabel(l.type)) : ''}</div>
                            <div class="flex items-center gap-1.5 mt-1.5 text-[11.5px] font-black text-slate-700" dir="ltr"><span>${dmy(dayNum(l.from))}</span><span class="text-slate-400">→</span><span>${dmy(dayNum(l.to))}</span><span class="text-slate-400 font-bold" dir="rtl">(${dw(total)})</span></div>
                            ${now ? `<div class="h-1.5 rounded-full bg-rose-100 mt-2 overflow-hidden"><div class="h-full bg-rose-500 rounded-full" style="width:${prog}%"></div></div>` : ''}
                            <div class="text-[11px] font-black mt-1.5 ${l.sub ? 'text-indigo-700' : 'text-slate-500'}">${l.sub ? (ar ? '🔁 البديل: ' : '🔁 Substitute: ') + escHtml(l.sub) : (ar ? '👥 يتوزع العمل على البقية' : '👥 Shared by the rest')}</div>
                        </div>
                    </div></div>`;
            };
            const sec = (title, arr, now) => arr.length ? `<div class="space-y-2"><div class="flex items-center gap-2 text-[11.5px] font-black ${now ? 'text-rose-700' : 'text-amber-800'}"><span class="w-2 h-2 rounded-full ${now ? 'bg-rose-500' : 'bg-amber-500'}"></span>${title} (${arr.length})</div>${arr.map(l => row(l, now)).join('')}</div>` : '';
            const body = sec(ar ? 'في إجازة حالياً' : 'On leave now', cur, true) + sec(ar ? 'إجازات قادمة (خلال 45 يوماً)' : 'Upcoming (next 45 days)', up, false);
            return `<div class="premium-card rounded-3xl overflow-hidden">
                <div class="${theme === 'green' ? 'bg-gradient-to-l from-[#053b2f] to-[#0f766e]' : 'luxury-Command-card'} text-white px-4 py-3 flex items-center justify-between gap-2"><span class="font-black text-sm">🏖️ ${ar ? 'الموظفون في إجازة' : 'Staff on leave'}</span><span class="text-[11px] bg-rose-500/25 border border-rose-300/40 px-2 py-0.5 rounded-full font-black">${ar ? 'اليوم: ' : 'Today: '}${cur.length}</span></div>
                <div class="p-3 space-y-3 bg-slate-50/70">${body || `<div class="text-center py-4"><div class="text-2xl">✅</div><div class="text-[12px] font-black text-slate-500 mt-1">${ar ? 'لا يوجد موظفون في إجازة حالياً أو قريباً' : 'No current or upcoming leaves'}</div></div>`}</div></div>`;
        }
        // عنوان وفترة جدول الموظفين: يتحدّثان تلقائياً مع بداية كل شهر
        function rosterAutoHeader() {
            const ar = currentLang === 'ar'; const d = new Date(); const y = d.getFullYear(), m = d.getMonth();
            const last = new Date(y, m + 1, 0).getDate(); const mAr = GREG_MONTHS_AR[m]; const mEn = d.toLocaleString('en', { month: 'long' });
            return { title: ar ? `جدول موظفي قسم الحركة والمواصلات — ${mAr} ${y}` : `Transport & Mobility Staff Roster — ${mEn} ${y}`,
                period: ar ? `من 01/${pad2(m + 1)}/${y}م إلى ${last}/${pad2(m + 1)}/${y}م` : `From 01/${pad2(m + 1)}/${y} to ${last}/${pad2(m + 1)}/${y}`,
                titleAr: `جدول موظفي قسم الحركة والمواصلات — ${mAr} ${y}`, periodAr: `من 01/${pad2(m + 1)}/${y}م إلى ${last}/${pad2(m + 1)}/${y}م` };
        }
        function rosterGoNow() { rosterWeek = 0; renderSchedulesView(); }
        function rosterGoWeek(d) { rosterWeek = Math.max(0, Math.min(8, rosterWeek + d)); renderSchedulesView(); }
        // ===== تحميل الجدول كصورة احترافية (للمشاركة في واتساب) =====
        const SIMG_SCALE = 2.5;
        function schedImgCanvas(w, h) {
            const c = document.createElement('canvas'); c.width = Math.round(w * SIMG_SCALE); c.height = Math.round(h * SIMG_SCALE);
            const x = c.getContext('2d'); x.scale(SIMG_SCALE, SIMG_SCALE); try { x.direction = 'rtl'; } catch (e) {}
            x.textBaseline = 'middle'; x.imageSmoothingQuality = 'high'; return { c, x };
        }
        const SIMG_FONT = "'Cairo', 'Tahoma', 'DejaVu Sans', sans-serif";
        function sFont(x, size, bold) { x.font = (bold ? '800 ' : '600 ') + size + 'px ' + SIMG_FONT; }
        function sText(x, t, px, py, size, color, bold, align) { sFont(x, size, bold); x.fillStyle = color; x.textAlign = align || 'right'; x.fillText(String(t), px, py); }
        function sFit(x, t, maxW, size, bold) { let s = size; sFont(x, s, bold); while (s > 10 && x.measureText(String(t)).width > maxW) { s--; sFont(x, s, bold); } return s; }
        function sRound(x, px, py, w, h, r, fill, stroke, lw) { x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw || 1; x.stroke(); } }
        function sChip(x, t, cx, cy, size, bg, fg, align) { sFont(x, size, true); const w = x.measureText(t).width + 28, h = size + 16; const px = align === 'left' ? cx : align === 'right' ? cx - w : cx - w / 2; sRound(x, px, cy - h / 2, w, h, h / 2, bg); sText(x, t, px + w / 2, cy + 1, size, fg, true, 'center'); return w; }
        function sGold(x, x0, y0, x1, y1) { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#a77b22'); g.addColorStop(0.35, '#f6dc86'); g.addColorStop(0.6, '#c9973a'); g.addColorStop(1, '#f5c84c'); return g; }
        let SIMG_THEME = null;
        const SIMG_GREEN = { h: ['#03241c', '#064e3b', '#0f766e'], s: ['#053b2f', '#0f766e'], th: '#ecfdf5', wk: '#d1fae5', chip: '#d1fae5', chipFg: '#065f46', cur: '#047857' };
        function sHeader(x, W, title, sub, chip) {
            const T = SIMG_THEME; const H = 196; const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, T ? T.h[0] : '#071528'); g.addColorStop(0.6, T ? T.h[1] : '#0d2c4a'); g.addColorStop(1, T ? T.h[2] : '#13506d'); x.fillStyle = g; x.fillRect(0, 0, W, H);
            x.save(); x.globalAlpha = 0.06; x.strokeStyle = '#ffffff'; x.lineWidth = 1; for (let i = -H; i < W; i += 26) { x.beginPath(); x.moveTo(i, H); x.lineTo(i + H, 0); x.stroke(); } x.restore();
            x.fillStyle = sGold(x, 0, 0, W, 0); x.fillRect(0, H, W, 6);
            const lg = document.getElementById('headerBrandLogo'); let chipX = 190;
            if (lg && lg.complete && lg.naturalWidth) { const lh = 112, lw = lg.naturalWidth * lh / lg.naturalHeight, lx = 36, ly = chip ? 18 : (H - lh) / 2; x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 14; x.shadowOffsetY = 4; try { x.drawImage(lg, lx, ly, lw, lh); } catch (e) {} x.restore(); chipX = lx + 6; }
            else { const im = document.getElementById('headerAppIconImg'); const S = 124, ix = 40, iy = (H - S) / 2;
            if (im && im.complete && im.naturalWidth) { x.save(); sRound(x, ix, iy, S, S, 28, null); x.clip(); try { x.drawImage(im, ix, iy, S, S); } catch (e) {} x.restore(); sRound(x, ix, iy, S, S, 28, null, sGold(x, ix, iy, ix + S, iy + S), 4); } }
            const R = W - 44;
            sText(x, 'ودّيها  •  منصة إدارة الحركة والمواصلات  •  تجمع جدة الصحي الأول  •  مستشفى الملك عبدالعزيز بجدة', R, 40, 16, '#f5c84c', true);
            sText(x, title, R, 88, sFit(x, title, W - 400, 36, true), '#ffffff', true);
            sText(x, sub, R, 134, sFit(x, sub, W - 560, 20, true), '#c9d8e6', true);
            if (chip) sChip(x, chip, chipX, 160, 19, sGold(x, 190, 140, 520, 180), '#0a1a2f', 'left');
            return H + 6;
        }
        function sLegend(x, W, y) {
            const items = [['💼  يوم عمل', '#ecfdf5', '#065f46'], ['🌴  يوم راحة', '#fffbeb', '#92400e'], ['🏖️  إجازة', '#fff1f2', '#9f1239']];
            sFont(x, 19, true); const ws = items.map(t => x.measureText(t[0]).width + 34); const tot = ws.reduce((a, b) => a + b, 0) + 16 * (items.length - 1);
            let px = W / 2 + tot / 2; items.forEach((t, i) => { sRound(x, px - ws[i], y, ws[i], 40, 20, t[1], t[2] + '33'); sText(x, t[0], px - ws[i] / 2, y + 21, 19, t[2], true, 'center'); px -= ws[i] + 16; });
            return y + 40;
        }
        function sSection(x, M, W, y, tH, title, right) {
            x.save(); x.shadowColor = 'rgba(15,23,42,.10)'; x.shadowBlur = 18; x.shadowOffsetY = 6; sRound(x, M, y, W - 2 * M, tH, 20, '#ffffff'); x.restore();
            sRound(x, M, y, W - 2 * M, tH, 20, null, '#d7dee8');
            x.save(); sRound(x, M, y, W - 2 * M, 62, 20, null); x.clip(); const g = x.createLinearGradient(M, y, W - M, y); g.addColorStop(0, SIMG_THEME ? SIMG_THEME.s[0] : '#0a1a2f'); g.addColorStop(1, SIMG_THEME ? SIMG_THEME.s[1] : '#0e5470'); x.fillStyle = g; x.fillRect(M, y, W - 2 * M, 62); x.fillStyle = sGold(x, M, 0, W - M, 0); x.fillRect(M, y + 59, W - 2 * M, 3); x.restore();
            sText(x, title, W - M - 24, y + 31, 22, '#ffffff', true);
            if (right) sChip(x, right, M + 22, y + 31, 16, 'rgba(16,185,129,.22)', '#a7f3d0', 'left');
        }
        function sLeaveBlock(x, W, M, y) {
            const t0 = todayNum();
            const list = scheduleLeaves.filter(l => dayNum(l.to) >= t0 && dayNum(l.from) <= t0 + 45).sort((a, b) => dayNum(a.from) - dayNum(b.from));
            const cols = 2, cw = (W - 2 * M - 24 - 16) / cols, ch = 92; const rows = Math.max(1, Math.ceil(list.length / cols));
            const h = 70 + rows * (ch + 12) + 8;
            sRound(x, M, y, W - 2 * M, h, 20, '#fffaf2', '#f6c98a');
            sText(x, '🏖️  الموظفون في إجازة', W - M - 24, y + 36, 23, '#9a3412', true);
            if (!list.length) sText(x, '✅  لا يوجد موظفون في إجازة حالياً أو قريباً', W / 2, y + 70 + ch / 2, 19, '#64748b', true, 'center');
            list.forEach((l, i) => {
                const now = dayNum(l.from) <= t0; const r = Math.floor(i / cols), cidx = i % cols;
                const px = W - M - 12 - (cidx + 1) * cw - cidx * 16, py = y + 66 + r * (ch + 12);
                sRound(x, px, py, cw, ch, 16, '#ffffff', now ? '#fda4af' : '#fcd34d', 1.5);
                x.fillStyle = now ? '#e11d48' : '#f59e0b'; x.fillRect(px + cw - 6, py + 12, 4, ch - 24);
                const total = dayNum(l.to) - dayNum(l.from) + 1; const dw = n => n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : n <= 10 ? n + ' أيام' : n + ' يوماً';
                sText(x, l.name, px + cw - 22, py + 26, sFit(x, l.name, cw - 230, 20, true), '#0f172a', true);
                sChip(x, now ? 'متبقي ' + dw(dayNum(l.to) - t0 + 1) : 'تبدأ بعد ' + dw(dayNum(l.from) - t0), px + 14, py + 26, 14, now ? '#ffe4e6' : '#fef3c7', now ? '#9f1239' : '#92400e', 'left');
                sText(x, dmy(dayNum(l.from)) + '  ←  ' + dmy(dayNum(l.to)) + '   (' + dw(total) + ')', px + cw - 22, py + 56, 16, now ? '#be123c' : '#b45309', true);
                sText(x, l.sub ? '🔁 البديل: ' + l.sub : '👥 يتوزع العمل على البقية', px + cw - 22, py + 79, 15, l.sub ? '#4338ca' : '#475569', true);
            });
            return y + h;
        }
        function sFooter(x, W, H) {
            const d = new Date(); const g = x.createLinearGradient(0, H - 62, W, H); g.addColorStop(0, '#071528'); g.addColorStop(1, '#0d2c4a');
            x.fillStyle = g; x.fillRect(0, H - 62, W, 62); x.fillStyle = sGold(x, 0, 0, W, 0); x.fillRect(0, H - 62, W, 3);
            sText(x, 'نقل آمن .. خدمة متميزة .. صحة أفضل', W - 40, H - 30, 18, '#f5c84c', true);
            sText(x, 'ودّيها  •  waddiha.net', W / 2, H - 30, 15, '#8fb3cf', true, 'center');
            sText(x, 'صدر من المنصة: ' + pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear() + '  ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()), 40, H - 30, 15, '#c9d8e6', true, 'left');
        }
        // توقيع رئيس القسم أ. يوسف محمد خيري (باللون الأزرق) — يظهر أسفل اسمه في جدول الموظفين
        const DIRECTOR_SIGNATURE_URL = new URL('assets/director-signature.png', document.baseURI).href;
        const DIRECTOR_SIGNATURE_IMG = (() => { try { const i = new Image(); i.src = DIRECTOR_SIGNATURE_URL; return i; } catch (e) { return null; } })();
        function sigReady() { return !!(DIRECTOR_SIGNATURE_IMG && DIRECTOR_SIGNATURE_IMG.complete && DIRECTOR_SIGNATURE_IMG.naturalWidth); }
        function leaveBlockHeight(W, M) { const t0 = todayNum(); const n = scheduleLeaves.filter(l => dayNum(l.to) >= t0 && dayNum(l.from) <= t0 + 45).length; return 70 + Math.max(1, Math.ceil(n / 2)) * (92 + 12) + 8; }
        function buildRosterImage() {
            const R = getRoster(); const t0 = todayNum(); const wd = new Date(t0 * 864e5).getUTCDay(); const ws = t0 - wd + rosterWeek * 7;
            const daysAr = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
            const W = 1400, M = 32, colNum = 58, colName = 340; const dayW = (W - 2 * M - colNum - colName) / 7;
            const shifts = ['morning', 'evening', 'night']; const rowH = 60, hdH = 62, thH = 60;
            const notes = (R.notes || []).filter(Boolean);
            let H = 202 + 26 + 40 + 26; shifts.forEach(k => { H += hdH + thH + Math.max(1, (R.shifts[k] || []).length) * rowH + 28; });
            H += leaveBlockHeight(W, M) + 26 + (notes.length || R.signedBy ? 40 + notes.length * 34 + (R.signedBy ? 44 + (sigReady() ? 84 : 0) : 0) + 20 : 0) + 30 + 62;
            const { c, x } = schedImgCanvas(W, H); const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#eef3f8'); bg.addColorStop(1, '#e4ebf3'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
            let y = sHeader(x, W, rosterAutoHeader().titleAr, rosterAutoHeader().periodAr, 'الأسبوع  ' + numToDm(ws) + '  ←  ' + numToDm(ws + 6)) + 26;
            y = sLegend(x, W, y) + 26;
            shifts.forEach(k => {
                const list = R.shifts[k] || []; const meta = SHIFT_META[k]; const tH = hdH + thH + Math.max(1, list.length) * rowH;
                const onNow = list.filter(p => !(p.off || []).includes(wd) && !leaveFor(p.n, t0)).length;
                sSection(x, M, W, y, tH, meta.ar + '  •  ' + meta.time, null);
                const xr = W - M; let yy = y + hdH;
                x.fillStyle = '#f1f5f9'; x.fillRect(M + 1, yy, W - 2 * M - 2, thH);
                sText(x, 'م', xr - colNum / 2, yy + thH / 2, 18, '#334155', true, 'center');
                sText(x, 'الاسم', xr - colNum - 16, yy + thH / 2, 18, '#334155', true);
                for (let i = 0; i < 7; i++) {
                    const cx = xr - colNum - colName - dayW * i - dayW / 2; const isT = false;
                    if (isT) { x.fillStyle = 'rgba(251,191,36,.20)'; x.fillRect(cx - dayW / 2, yy, dayW, thH + Math.max(1, list.length) * rowH - 1); x.fillStyle = '#fbbf24'; x.fillRect(cx - dayW / 2, yy, dayW, 4); }
                    sText(x, daysAr[i], cx, yy + 22, 17, isT ? '#78350f' : '#1e293b', true, 'center');
                    sText(x, isT ? numToDm(ws + i) + ' • اليوم' : numToDm(ws + i), cx, yy + 43, 13.5, isT ? '#92400e' : '#64748b', true, 'center');
                }
                yy += thH;
                if (!list.length) sText(x, 'لا يوجد موظفون', W / 2, yy + rowH / 2, 17, '#94a3b8', true, 'center');
                list.forEach((p, idx) => {
                    const lvw = [0, 1, 2, 3, 4, 5, 6].map(i => leaveFor(p.n, ws + i)); const anyLv = lvw.find(Boolean);
                    if (anyLv) { x.fillStyle = 'rgba(244,63,94,.07)'; x.fillRect(M + 1, yy, W - 2 * M - 2, rowH); }
                    else if (idx % 2) { x.fillStyle = 'rgba(148,163,184,.08)'; x.fillRect(M + 1, yy, colNum + colName, rowH); }
                    x.fillStyle = '#e2e8f0'; x.fillRect(M + 1, yy, W - 2 * M - 2, 1);
                    sRound(x, xr - colNum / 2 - 15, yy + rowH / 2 - 15, 30, 30, 15, '#e2e8f0'); sText(x, idx + 1, xr - colNum / 2, yy + rowH / 2 + 1, 16, '#0f172a', true, 'center');
                    if (anyLv) { sText(x, p.n, xr - colNum - 16, yy + 22, sFit(x, p.n, colName - 28, 19, true), '#0f172a', true); sText(x, '🏖️ إجازة ' + numToDm(dayNum(anyLv.from)) + ' ← ' + numToDm(dayNum(anyLv.to)), xr - colNum - 16, yy + 44, 14, '#be123c', true); }
                    else sText(x, p.n, xr - colNum - 16, yy + rowH / 2 + 1, sFit(x, p.n, colName - 28, 19, true), '#0f172a', true);
                    for (let i = 0; i < 7; i++) {
                        const cx = xr - colNum - colName - dayW * i - dayW / 2; const off = (p.off || []).includes(i);
                        const st = lvw[i] ? ['🏖️', '#fff1f2'] : off ? ['🌴', '#fffbeb'] : ['💼', null];
                        if (st[1]) sRound(x, cx - 26, yy + rowH / 2 - 22, 52, 44, 12, st[1]);
                        sText(x, st[0], cx, yy + rowH / 2 + 1, 25, '#000', false, 'center');
                    }
                    yy += rowH;
                });
                x.strokeStyle = '#e2e8f0'; x.lineWidth = 1; for (let i = 0; i < 7; i++) { const lx = xr - colNum - colName - dayW * i; x.beginPath(); x.moveTo(lx, y + hdH); x.lineTo(lx, y + tH - 1); x.stroke(); }
                x.beginPath(); x.moveTo(xr - colNum, y + hdH); x.lineTo(xr - colNum, y + tH - 1); x.stroke();
                y += tH + 28;
            });
            y = sLeaveBlock(x, W, M, y) + 26;
            if (notes.length || R.signedBy) {
                const sigH = R.signedBy && sigReady() ? 84 : 0;
                const nh = 40 + notes.length * 34 + (R.signedBy ? 44 : 0) + sigH + 20;
                sRound(x, M, y, W - 2 * M, nh, 20, '#ffffff', '#d7dee8');
                sText(x, '📌  ملاحظات', W - M - 24, y + 30, 20, '#0f172a', true);
                notes.forEach((n, i) => sText(x, '•  ' + n, W - M - 30, y + 66 + i * 34, sFit(x, '•  ' + n, W - 2 * M - 60, 17, false), '#334155', false));
                if (R.signedBy) {
                    sText(x, R.signedBy, M + 30, y + nh - 34 - sigH, 19, '#0f172a', true, 'left');
                    if (sigH) { const tw = (sFont(x, 19, true), x.measureText(R.signedBy).width); const sw = 180, sh = sw * DIRECTOR_SIGNATURE_IMG.naturalHeight / DIRECTOR_SIGNATURE_IMG.naturalWidth; x.drawImage(DIRECTOR_SIGNATURE_IMG, M + 30 + Math.max(0, (tw - sw) / 2), y + nh - 34 - sigH + 18, sw, sh); }
                }
                y += nh;
            }
            sFooter(x, W, H); return c;
        }
        function buildAssignImage() {
            SIMG_THEME = SIMG_GREEN; try {
            const t0 = shiftDutyDay('morning'); const start = cycleStartFor(t0);
            const phones = allScheduleStaff(); const vis = isVisitorReadOnly();
            const daysAr = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
            const keys = ['morning', 'evening', 'night'];
            const W = 1600, M = 32, colW = 156; const cellW = (W - 2 * M - colW) / 7, cellH = 120, hdH = 62, thH = 50;
            const tH = hdH + thH + 3 * cellH;
            const H = 202 + 30 + 3 * (tH + 28) + leaveBlockHeight(W, M) + 30 + 62;
            const { c, x } = schedImgCanvas(W, H); const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#eef7f2'); bg.addColorStop(1, '#e2efe8'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
            let y = sHeader(x, W, 'جدول المهمات — جميع الورديات', 'المناوب المكلف بإيصال العينات الطبية ومستلزمات المستشفى  •  دورة مدتها 21 يوماً (7/7/7) تتجدد تلقائياً بعد نهاية كل دورة', numToDm(start) + '  ←  ' + numToDm(start + 20)) + 30;
            const icons = { morning: '☀️', evening: '🌇', night: '🌙' };
            keys.forEach(key => {
                const meta = SHIFT_META[key];
                sSection(x, M, W, y, tH, icons[key] + '  ' + meta.ar + '  •  ' + meta.time, null);
                const xr = W - M; let yy = y + hdH; x.fillStyle = '#ecfdf5'; x.fillRect(M + 1, yy, W - 2 * M - 2, thH);
                sText(x, 'الأسبوع', xr - colW / 2, yy + thH / 2, 17, '#334155', true, 'center');
                for (let i = 0; i < 7; i++) sText(x, daysAr[i], xr - colW - cellW * i - cellW / 2, yy + thH / 2, 17, '#1e293b', true, 'center');
                yy += thH;
                for (let w = 0; w < 3; w++) {
                    x.fillStyle = '#e2e8f0'; x.fillRect(M + 1, yy, W - 2 * M - 2, 1);
                    x.fillStyle = '#f0fdf4'; x.fillRect(xr - colW, yy + 1, colW - 1, cellH - 1);
                    sText(x, 'الأسبوع ' + (w + 1), xr - colW / 2, yy + cellH / 2 - 12, 17, '#0f172a', true, 'center');
                    sText(x, numToDm(start + w * 7) + ' ← ' + numToDm(start + w * 7 + 6), xr - colW / 2, yy + cellH / 2 + 15, 13, '#64748b', true, 'center');
                    for (let i = 0; i < 7; i++) {
                        const n = start + w * 7 + i; const cx = xr - colW - cellW * i - cellW / 2; const base = assigneeFor(key, n); const lv = base ? leaveFor(base, n) : null;
                        const shown = lv ? (lv.sub || '') : base; const isT = false;
                        if (isT) { x.fillStyle = 'rgba(251,191,36,.18)'; x.fillRect(cx - cellW / 2 + 1, yy + 1, cellW - 2, cellH - 1); x.strokeStyle = '#f59e0b'; x.lineWidth = 3; x.strokeRect(cx - cellW / 2 + 3, yy + 3, cellW - 6, cellH - 6); }
                        else if (lv) { x.fillStyle = 'rgba(244,63,94,.05)'; x.fillRect(cx - cellW / 2 + 1, yy + 1, cellW - 2, cellH - 1); }
                        const dt = isT ? numToDm(n) + ' • اليوم' : numToDm(n);
                        sFont(x, 13.5, true); const dw2 = x.measureText(dt).width + 22; sRound(x, cx - dw2 / 2, yy + 10, dw2, 24, 12, isT ? '#fbbf24' : '#d1fae5'); sText(x, dt, cx, yy + 23, 13.5, isT ? '#78350f' : '#065f46', true, 'center');
                        if (lv) {
                            const fs = sFit(x, base, cellW - 18, 14, true); sText(x, base, cx, yy + 49, fs, '#be123c', true, 'center'); sFont(x, fs, true); const tw = Math.min(x.measureText(base).width, cellW - 18); x.fillStyle = '#be123c'; x.fillRect(cx - tw / 2, yy + 49, tw, 2);
                            sText(x, '🏖️ إجازة', cx, yy + 71, 13, '#be123c', true, 'center');
                            sText(x, shown ? '🔁 ' + shown : 'يتوزع على البقية', cx, yy + 97, sFit(x, shown ? '🔁 ' + shown : 'يتوزع على البقية', cellW - 18, 16, true), shown ? '#4338ca' : '#b45309', true, 'center');
                        } else {
                            sText(x, shown || '—', cx, yy + 60, sFit(x, shown || '—', cellW - 18, 19, true), '#0f172a', true, 'center');
                            const ph = phones[shown] || ''; if (ph) sText(x, '📞 ' + (vis ? '05••••••••' : ph), cx, yy + 92, 14, '#475569', true, 'center');
                        }
                    }
                    yy += cellH;
                }
                x.strokeStyle = '#e2e8f0'; x.lineWidth = 1; for (let i = 0; i < 7; i++) { const lx = xr - colW - cellW * i; x.beginPath(); x.moveTo(lx, y + hdH); x.lineTo(lx, y + tH - 1); x.stroke(); }
                y += tH + 28;
            });
            y = sLeaveBlock(x, W, M, y) + 30;
            sFooter(x, W, H); return c;
            } finally { SIMG_THEME = null; }
        }
        function shareScheduleImage() {
            try {
                const roster = activeSchedView === 'roster';
                const c = roster ? buildRosterImage() : buildAssignImage();
                const url = c.toDataURL('image/jpeg', 0.92);
                const d = new Date(); const fname = (roster ? 'جدول_الموظفين_' : 'جدول_المهمات_جميع_الورديات_') + d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + '.jpg';
                const bin = atob(url.split(',')[1]); const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
                const file = new File([arr], fname, { type: 'image/jpeg' });
                if (navigator.canShare && navigator.canShare({ files: [file] })) {
                    navigator.share({ files: [file], title: roster ? 'جدول الموظفين' : 'جدول المهمات' }).catch(() => {});
                } else {
                    const a = document.createElement('a'); a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
                    showToast(currentLang === 'ar' ? 'تم تحميل صورة الجدول ✓' : 'Schedule image downloaded ✓', fname, 'fa-image', 'teal');
                }
                logCyberEvent('تحميل صورة ' + (roster ? 'جدول الموظفين' : 'جدول المهمات'));
            } catch (e) { showToast(currentLang === 'ar' ? 'تعذّر إنشاء الصورة' : 'Could not create the image', String(e && e.message || ''), 'fa-triangle-exclamation', 'rose'); }
        }
        function renderRosterView(container) {
            const ar = currentLang === 'ar'; const R = getRoster(); const t0 = todayNum(); const wdToday = new Date(t0 * 864e5).getUTCDay();
            const ws = t0 - wdToday + rosterWeek * 7; const hl = rosterWeek === 0 ? wdToday : -1;
            const daysAr = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            const dir = isDirectorSession();
            const tbl = key => {
                const list = R.shifts[key] || []; const meta = SHIFT_META[key];
                const dd = shiftDutyDay(key), dwd = new Date(dd * 864e5).getUTCDay(); const onNow = list.filter(p => !(p.off || []).includes(dwd) && !leaveFor(p.n, dd)).length;
                return `<div class="premium-card rounded-3xl overflow-hidden">
                    <div class="luxury-Command-card text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2"><span class="font-black text-sm">${ar ? meta.ar : meta.en} • ${meta.time}</span><span class="text-[11px] bg-emerald-500/25 border border-emerald-300/40 px-2 py-0.5 rounded-full font-black">${ar ? 'على رأس العمل اليوم: ' : 'On duty today: '}${onNow} / ${list.length}</span></div>
                    <div class="sm:hidden p-2.5 space-y-2 bg-slate-50/60">${list.map(p => { const lv = leaveFor(p.n, t0) || [0, 1, 2, 3, 4, 5, 6].map(i => leaveFor(p.n, ws + i)).find(Boolean); const nx = lv ? null : nextLeaveFor(p.n, Math.max(t0, ws), 45); return `<div class="rounded-2xl border ${lv ? 'border-rose-200 bg-rose-50/50' : 'border-slate-200 bg-white'} p-2.5"><div class="font-black text-[13px] text-slate-900">${escHtml(p.n)}</div>${lv ? `<div class="text-[10.5px] font-black text-rose-700">🏖️ ${ar ? 'إجازة' : 'Leave'}${dir ? ' (' + escHtml(leaveLabel(lv.type)) + ')' : ''} <span dir="ltr">${numToDm(dayNum(lv.from))} → ${numToDm(dayNum(lv.to))}</span></div>` : nx ? `<div class="text-[10.5px] font-black text-amber-700">🏖️ ${ar ? 'إجازة قادمة' : 'Upcoming leave'} <span dir="ltr">${numToDm(dayNum(nx.from))} → ${numToDm(dayNum(nx.to))}</span></div>` : ''}<div class="grid grid-cols-7 gap-1 mt-2">${[0, 1, 2, 3, 4, 5, 6].map(i => { const off = (p.off || []).includes(i); const dl = leaveFor(p.n, ws + i); const ic = dl ? ['🏖️', 'bg-rose-50 border-rose-200'] : off ? ['🌴', 'bg-amber-50 border-amber-200'] : ['💼', 'bg-emerald-50/60 border-emerald-100']; return `<div class="rounded-lg border text-center py-1 ${ic[1]} ${i === hl ? 'ring-2 ring-amber-400' : ''}"><div class="text-[9.5px] font-black text-slate-600 leading-3">${(ar ? ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'] : daysEn)[i]}</div><div class="text-[8.5px] font-bold text-slate-400 leading-3" dir="ltr">${numToDm(ws + i)}</div><div class="text-[15px] leading-5">${ic[0]}</div></div>`; }).join('')}</div></div>`; }).join('') || `<div class="py-3 text-center text-slate-400 font-bold">${ar ? 'لا يوجد موظفون' : 'No staff'}</div>`}</div>
                    <div class="hidden sm:block overflow-x-auto"><table class="w-full text-[11.5px] text-center border-collapse"><thead class="bg-slate-100 font-black text-slate-700"><tr><th class="py-2 px-2 border border-slate-200">${ar ? 'م' : '#'}</th><th class="py-2 px-2 border border-slate-200 text-right">${ar ? 'الاسم' : 'Name'}</th>${(ar ? daysAr : daysEn).map((d, i) => `<th class="py-1.5 px-1 border border-slate-200 ${i === hl ? 'bg-amber-200 text-amber-950' : ''}">${d}<div class="text-[9.5px] font-bold text-slate-500">${numToDm(ws + i)}</div></th>`).join('')}</tr></thead><tbody>
                    ${list.map((p, idx) => { const lv = leaveFor(p.n, t0) || [0, 1, 2, 3, 4, 5, 6].map(i => leaveFor(p.n, ws + i)).find(Boolean); const nx = lv ? null : nextLeaveFor(p.n, Math.max(t0, ws), 45); return `<tr class="${lv ? 'bg-rose-50/60' : ''}"><td class="py-2 px-2 border border-slate-200 font-black">${idx + 1}</td><td class="py-2 px-2 border border-slate-200 text-right font-black whitespace-nowrap">${escHtml(p.n)}${lv ? `<div class="text-[10px] text-rose-700">🏖️ ${ar ? 'إجازة' : 'Leave'}${dir ? ' (' + escHtml(leaveLabel(lv.type)) + ')' : ''} <span dir="ltr">${numToDm(dayNum(lv.from))} → ${numToDm(dayNum(lv.to))}</span></div>` : nx ? `<div class="text-[10px] text-amber-700">🏖️ ${ar ? 'إجازة قادمة' : 'Upcoming leave'} <span dir="ltr">${numToDm(dayNum(nx.from))} → ${numToDm(dayNum(nx.to))}</span></div>` : ''}</td>${[0, 1, 2, 3, 4, 5, 6].map(i => { const off = (p.off || []).includes(i); const dl = leaveFor(p.n, ws + i); const ic = dl ? ['🏖️', 'bg-rose-50', ar ? 'إجازة' : 'Leave'] : off ? ['🌴', 'bg-amber-50', ar ? 'راحة' : 'Off'] : ['💼', '', ar ? 'عمل' : 'Work']; return `<td title="${ic[2]}" class="py-1.5 px-1 border border-slate-200 text-[16px] leading-5 ${i === hl ? 'ring-2 ring-inset ring-amber-400' : ''} ${ic[1]}">${ic[0]}</td>`; }).join('')}</tr>`; }).join('') || `<tr><td colspan="9" class="py-3 text-slate-400 font-bold">${ar ? 'لا يوجد موظفون' : 'No staff'}</td></tr>`}
                    </tbody></table></div></div>`;
            };
            container.innerHTML = `<div class="premium-card rounded-3xl p-4 text-center space-y-1"><div class="font-black text-sm sm:text-base">${escHtml(rosterAutoHeader().title)}</div><div class="text-xs text-slate-500 font-bold" dir="auto">${escHtml(rosterAutoHeader().period)}</div><div class="inline-flex items-center gap-1 mt-1 text-[10.5px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-0.5">🔄 ${ar ? 'يتحدّث تلقائياً مع بداية كل شهر' : 'Updates automatically every month'}</div></div>
                <div class="flex items-center justify-between gap-2 bg-white/80 border border-slate-200 rounded-2xl px-2 py-2"><button type="button" onclick="rosterGoWeek(-1)" ${rosterWeek === 0 ? 'disabled' : ''} class="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-black text-xs cursor-pointer disabled:opacity-30">${ar ? '→ السابق' : '← Prev'}</button><div class="text-center"><div class="font-black text-[12.5px] text-slate-800">${rosterWeek === 0 ? (ar ? 'الأسبوع الحالي' : 'This week') : rosterWeek === 1 ? (ar ? 'الأسبوع القادم' : 'Next week') : (ar ? 'بعد ' + rosterWeek + ' أسابيع' : 'In ' + rosterWeek + ' weeks')}</div><div class="text-[11px] font-bold text-slate-500" dir="ltr">${numToDm(ws)} — ${numToDm(ws + 6)}</div>${rosterWeek > 0 ? `<button type="button" onclick="rosterGoNow()" class="mt-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-amber-950 font-black text-[10.5px] cursor-pointer">${ar ? '↺ الأسبوع الحالي' : '↺ This week'}</button>` : ''}</div><button type="button" onclick="rosterGoWeek(1)" ${rosterWeek >= 8 ? 'disabled' : ''} class="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-black text-xs cursor-pointer disabled:opacity-30">${ar ? 'التالي ←' : 'Next →'}</button></div>
                <div class="flex flex-wrap justify-center gap-4 text-[12px] font-black text-slate-700 bg-white/70 border border-slate-200 rounded-2xl px-4 py-2"><span>💼 ${ar ? 'يوم عمل' : 'Work day'}</span><span>🌴 ${ar ? 'يوم راحة' : 'Day off'}</span><span>🏖️ ${ar ? 'إجازة' : 'On leave'}</span></div>
                <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start"><div class="space-y-4 min-w-0">${tbl('morning')}${tbl('evening')}${tbl('night')}</div><div class="order-first lg:order-last lg:sticky lg:top-32">${leavePanelHtml()}</div></div>
                <div class="p-4 rounded-2xl bg-amber-50/90 border border-amber-300 text-xs font-bold text-amber-950 leading-7"><div class="font-black mb-1">${ar ? 'ملاحظات:' : 'Notes:'}</div>${(R.notes || []).map(x => '• ' + escHtml(x)).join('<br>')}<div class="mt-2 text-left"><div class="inline-flex flex-col items-center"><span>${escHtml(R.signedBy || '')}</span>${R.signedBy ? `<img src="${DIRECTOR_SIGNATURE_URL}" alt="${ar ? 'توقيع رئيس القسم' : 'Head of section signature'}" class="h-14 sm:h-16 w-auto mt-1 select-none pointer-events-none" draggable="false">` : ''}</div></div></div>`;
        }

        // ===== السياسات العامة والهيكل التنظيمي =====
        const POLICY_DOC = {
            meta: [['الإدارة', 'إدارة الشؤون الإدارية والتشغيلية', 'Department', 'Administrative Services & Operations'], ['الرمز', 'AD/Transportation/001', 'Code', 'AD/Transportation/001'], ['رقم الإصدار', '2', 'Version', '2'], ['تاريخ الإصدار', '01/01/2026م', 'Issued', '01/01/2026'], ['تاريخ الاعتماد', '01/01/2026م', 'Approved', '01/01/2026'], ['تاريخ التفعيل', '01/02/2026م', 'Effective', '01/02/2026'], ['تاريخ المراجعة', '01/01/2029م', 'Review date', '01/01/2029'], ['الحالة', 'معتمد ومفعّل', 'Status', 'Approved & active']],
            ar: [
                ['1.0', 'السياسة', ['تحدد هذه السياسة أهم المهام والآليات الخاصة بعمل قسم الحركة والمواصلات بما يتوافق مع أعلى معايير الجودة والكفاءة التشغيلية بالمستشفى.']],
                ['2.0', 'الأهداف', ['توفير خدمات الحركة والنقل لجميع العاملين بتوفير متطلبات النقل الجماعي والنقل الخاص حسب الأنظمة واللوائح.', 'دعم جميع المستشفيات في مدينة جدة في حالة عدم تواجد سيارة تابعة للمستشفيات الطرفية والمراكز الصحية، والمشاركة في المناسبات والمهرجانات الوطنية والرياضية والزيارات الرسمية.', 'إعداد تصور مستقبلي لاحتياج المستشفى من السيارات وفق خطة المستشفى العامة.', 'إعداد خطة إحلال سنوية للسيارات والمعدات حسب أعمارها الافتراضية ووفقاً للواقع الفعلي.']],
                ['3.0', 'المسؤوليات', ['تقديم خدمات النقل لجميع المراسلات الخارجية داخل مدينة جدة وخارجها.', 'الدعم والمساندة لتوفير المواصلات للفنيين المختصين لنقل عينات الدم من وإلى المستشفى.', 'نقل منسوبي المستشفى من كادر طبي وإداري إلى المرافق الحكومية والخدمية الأخرى، وأن تكون بتوجيه رسمي.', 'توفير المواصلات للرحلات والبرامج الترفيهية والاجتماعية لمنسوبي المستشفى.', 'توفير النقل للرحلات الشهرية للموظفين والملاحظين الجدد (زيارة المسجد النبوي – أداء مناسك العمرة) بالتنسيق مع قسم التوعية الدينية.']],
                ['4.0', 'الإجراءات التشغيلية', ['توفير المركبات والمعدات المطلوبة لتنفيذ المهام حسب التوجيهات الصادرة.', 'الإشراف على تجهيز لوازم وإمدادات حركة المركبات والسائقين، وتوفير مستلزماتهم.', 'فحص المركبات للتأكد من صلاحيتها وجاهزيتها قبل تسليمها للجهة المستفيدة.', 'متابعة صيانة سيارات الحركة ميكانيكياً وفنياً بشكل يومي، حيث يقوم الفني المختص بفحص السيارات وتعبئة نموذج الصيانة الخاص بكل سيارة على حدة.', 'يقوم المسؤول بتشغيل وتفقد جميع السيارات يومياً والتأكد من فاعليتها وطلب صيانتها عند الحاجة.', 'عند حدوث أي عطل في السيارات يتم تسليمها لورشة الصيانة التابعة للإدارة الهندسية وتعبئة النموذج الخاص بدخول السيارة للصيانة.', 'حصر وتسجيل بيانات ومعلومات متكاملة عن حركة المركبات والمعدات وأماكن وجودها.', 'التنسيق المستمر مع دائرة الخدمات لصيانة المركبات.', 'التنسيق مع إدارة الموارد البشرية بشأن توفير الاحتياج من السائقين.', 'إعداد تقرير سنوي شامل عن إنجازات الإدارة والمعوقات والحلول المقترحة لها.']],
                ['5.0', 'النماذج المعتمدة', ['نموذج أمر المهمة الخاص بالقسم.', 'نموذج إدخال سيارة للورشة.', 'نموذج طلب مواصلات لمهمة عمل خاص بالأقسام.', 'نموذج طلب مواصلات للمطار خاص بالساكنين في سكن المستشفى.', 'نموذج فحص شامل للصيانة الدورية.', 'نموذج استلام سيارة خدمات.']],
                ['6.0', 'المراجع', ['اللائحة التنظيمية للعمل بالمستشفيات.', 'دليل إجراءات إدارة المشتريات بوزارة الصحة.']],
                ['7.0', 'دورية مراجعة السياسة', ['تتم مراجعة هذه السياسة كل ثلاث سنوات أو كلما دعت الحاجة لضمان استمرارية التطوير والمواكبة.']]
            ],
            en: [
                ['1.0', 'Policy statement', ['This policy defines the main tasks and mechanisms of the Transport & Mobility Section in line with the highest quality and operational-efficiency standards of the hospital.']],
                ['2.0', 'Objectives', ['Provide movement and transport services to all staff, covering group and private transport according to regulations.', 'Support all hospitals in Jeddah when peripheral hospitals and health centers have no vehicle, and take part in national and sports events and official visits.', 'Prepare a future view of the hospital’s vehicle needs according to the hospital’s general plan.', 'Prepare an annual replacement plan for vehicles and equipment according to their service life and actual condition.']],
                ['3.0', 'Responsibilities', ['Provide transport for all external correspondence inside and outside Jeddah.', 'Support transport for specialist technicians moving blood samples to and from the hospital.', 'Transport medical and administrative staff to other government and service facilities, under an official directive.', 'Provide transport for staff recreational and social trips and programs.', 'Provide transport for monthly trips of new employees and observers (Prophet’s Mosque visit – Umrah) in coordination with the Religious Awareness Section.']],
                ['4.0', 'Operating procedures', ['Provide the vehicles and equipment required for tasks according to issued directives.', 'Supervise preparation of vehicle-movement supplies and drivers, and provide their requirements.', 'Inspect vehicles for fitness and readiness before handing them to the requesting party.', 'Follow up daily mechanical and technical maintenance; the maintenance technician inspects each vehicle and fills in its maintenance form.', 'The officer runs and checks all vehicles daily, confirms they work and requests maintenance when needed.', 'When a fault occurs, the vehicle is handed to the Engineering Department workshop with the workshop-entry form.', 'Record complete data on vehicle and equipment movement and locations.', 'Coordinate continuously with the Services Department for vehicle maintenance.', 'Coordinate with Human Resources on driver requirements.', 'Prepare a comprehensive annual report on achievements, obstacles and proposed solutions.']],
                ['5.0', 'Approved forms', ['Section mission order form.', 'Vehicle workshop entry form.', 'Transport request for a work mission (departments).', 'Airport transport request (hospital housing residents).', 'Comprehensive periodic maintenance inspection form.', 'Service vehicle handover form.']],
                ['6.0', 'References', ['Hospitals’ organizational work regulations.', 'Ministry of Health procurement procedures manual.']],
                ['7.0', 'Policy review', ['This policy is reviewed every three years or whenever needed to ensure continuous development.']]
            ],
            signoff: [['إعداد', 'أ. عائض عوض القرني', 'نائب رئيس قسم الحركة والمواصلات', 'Prepared', 'Deputy Head, Transport & Mobility'], ['إعداد', 'أ. يوسف محمد خيري', 'رئيس قسم الحركة والمواصلات', 'Prepared', 'Head, Transport & Mobility'], ['مراجعة', 'ص. ريم عبد الحفيظ محجوب', 'مدير إدارة الجودة وسلامة المرضى', 'Reviewed', 'Director, Quality & Patient Safety'], ['اعتماد', 'أ. فهد سعد القرني', 'مساعد المشرف العام للشؤون الإدارية والتشغيلية', 'Approved', 'Assistant GS, Administrative Services & Operations'], ['اعتماد', 'د. هاني سراج الجدلي', 'المشرف العام على البرامج', 'Approved', 'General Supervisor of Programs']],
            platform: [
                ['المسؤوليات 3.1–3.5', 'أنواع الطلبات في المنصة تشمل المراسلات الخارجية، ونقل المنسوبين بتوجيه رسمي، ومواصلات المطار، والرحلات.', 'Request types cover external correspondence, official staff transport, airport transport and trips.'],
                ['الإجراء 4.3–4.5', 'حالة السيارة (جيدة/غير جيدة/عطلانة) تُحدَّث يومياً من مشرف الأسطول وتظهر للجميع.', 'Vehicle condition is updated daily by the fleet supervisor and visible to all.'],
                ['الإجراء 4.7', 'كل طلب يُسجَّل تلقائياً بالوقت والسائق والمركبة والجهات في السجل الدائم.', 'Every order is logged automatically with time, driver, vehicle and parties.'],
                ['النموذج 5.1 وملاحظة الجدول', 'حقل «رقم أمر المهمة» في نموذج الطلب، تطبيقاً لمنع خروج أي سيارة إلا بمهمة رسمية.', 'A “mission order number” field enforces that no vehicle leaves without an official mission.'],
                ['الهدف 2.4', 'المنصة تحسب عمر كل مركبة وتُبرز ما تجاوز 10 سنوات ضمن خطة الإحلال، مع توصيات التكهين من تقرير الورشة.', 'The platform flags vehicles over 10 years for the replacement plan, with workshop scrap recommendations.'],
                ['الإجراء 4.10', 'تصدير تقارير Excel وPDF يدعم إعداد التقرير السنوي.', 'Excel/PDF exports support the annual report.']
            ]
        };
        function openPolicyModal() {
            if (isErReq()) return;
            const ar = currentLang === 'ar'; const secs = ar ? POLICY_DOC.ar : POLICY_DOC.en;
            const meta = POLICY_DOC.meta.map(m => `<div class="rounded-xl bg-slate-50 border border-slate-200 p-2"><div class="text-[10px] text-slate-500 font-bold">${ar ? m[0] : m[2]}</div><div class="font-black text-[11.5px]" dir="auto">${escHtml(ar ? m[1] : m[3])}</div></div>`).join('');
            const sec = s => `<details class="rounded-2xl border border-slate-200 bg-white overflow-hidden" ${s[0] === '1.0' ? 'open' : ''}><summary class="cursor-pointer list-none px-3.5 py-2.5 font-black text-sm text-sky-900 bg-sky-50/60">${s[0]} ${escHtml(s[1])}</summary><ol class="px-4 py-2.5 space-y-1.5 text-[12.5px] leading-7 font-semibold text-slate-700">${s[2].map((x, i) => `<li><b class="text-sky-700">${s[0].split('.')[0]}.${i + 1}</b> ${escHtml(x)}</li>`).join('')}</ol></details>`;
            const org = (t, n, cls) => `<div class="mx-auto max-w-xs rounded-2xl px-3 py-2 text-center ${cls}"><div class="text-[10.5px] font-bold opacity-80">${t}</div><div class="font-black text-[12.5px]">${n}</div></div>`;
            const arrow = '<div class="text-center text-slate-400 leading-none my-0.5">▼</div>';
            const R = getRoster();
            const shiftBox = k => `<div class="rounded-xl border border-cyan-200 bg-cyan-50/70 p-2 text-center"><div class="font-black text-[11px] text-cyan-900">${ar ? SHIFT_META[k].ar : SHIFT_META[k].en}</div><div class="text-[10.5px] font-bold text-slate-700">${(R.shifts[k] || []).length} ${ar ? 'موظفين' : 'staff'}</div></div>`;
            const orgHtml = org(ar ? 'المشرف العام على البرامج' : 'General Supervisor of Programs', 'د. هاني سراج الجدلي', 'bg-slate-900 text-white') + arrow +
                org(ar ? 'مساعد المشرف العام للشؤون الإدارية والتشغيلية' : 'Assistant GS, Administrative Affairs & Operations', 'أ. فهد سعد القرني', 'bg-slate-800 text-white') + arrow +
                org(ar ? 'رئيس قسم الحركة والمواصلات' : 'Head of Transport & Mobility', 'أ. يوسف محمد خيري', 'bg-sky-700 text-white') + arrow +
                org(ar ? 'نائب رئيس القسم' : 'Deputy Head', 'أ. عائض عوض القرني', 'bg-sky-100 text-sky-900 border border-sky-300') + arrow +
                `<div class="grid grid-cols-3 gap-2">${shiftBox('morning')}${shiftBox('evening')}${shiftBox('night')}</div>
                <div class="mt-3 text-[11px] font-bold text-slate-600 text-center">${ar ? 'جهات التنسيق: إدارة الجودة وسلامة المرضى • الإدارة الهندسية (ورشة الصيانة) • دائرة الخدمات • الموارد البشرية • قسم التوعية الدينية' : 'Coordination: Quality & Patient Safety • Engineering (workshop) • Services • HR • Religious Awareness'}</div>`;
            document.getElementById('policyBody').innerHTML = `
                <div class="flex gap-2 mb-3"><button type="button" onclick="policyTab('doc')" id="polTab-doc" class="flex-1 px-3 py-2 rounded-xl text-xs font-black bg-sky-700 text-white cursor-pointer">${ar ? '📘 السياسات العامة' : '📘 General policy'}</button><button type="button" onclick="policyTab('org')" id="polTab-org" class="flex-1 px-3 py-2 rounded-xl text-xs font-black bg-slate-100 text-slate-700 cursor-pointer">${ar ? '🏛️ الهيكل التنظيمي' : '🏛️ Org structure'}</button><button type="button" onclick="policyTab('app')" id="polTab-app" class="flex-1 px-3 py-2 rounded-xl text-xs font-black bg-slate-100 text-slate-700 cursor-pointer">${ar ? '⚙️ التطبيق في المنصة' : '⚙️ In the platform'}</button></div>
                <div id="polPane-doc" class="space-y-2"><div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">${meta}</div>${secs.map(sec).join('')}
                    <div class="rounded-2xl border border-slate-200 overflow-hidden"><div class="px-3.5 py-2.5 font-black text-sm text-sky-900 bg-sky-50/60">10.0 ${ar ? 'الاعتماد والتصديق' : 'Approval sign-off'}</div><div class="p-2 space-y-1.5">${POLICY_DOC.signoff.map(s => `<div class="flex justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[12px]"><span class="font-black">${escHtml(s[1])}<div class="text-[10.5px] text-slate-500 font-bold">${escHtml(ar ? s[2] : s[4])}</div></span><span class="px-2 py-0.5 h-fit rounded-lg bg-sky-100 text-sky-900 font-black text-[10.5px]">${ar ? s[0] : s[3]}</span></div>`).join('')}</div></div>
                    <div class="text-[10.5px] text-slate-500 font-bold text-center">${ar ? 'المصدر: وثيقة السياسات العامة لقسم الحركة والمواصلات (AD/Transportation/001) — للاطلاع. النسخة الموقّعة هي المرجع الرسمي.' : 'Source: Transport & Mobility General Policy (AD/Transportation/001) — for reference; the signed copy is the official document.'}</div></div>
                <div id="polPane-org" class="hidden">${orgHtml}</div>
                <div id="polPane-app" class="hidden space-y-2">${POLICY_DOC.platform.map(p => `<div class="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3"><div class="font-black text-emerald-900 text-[12px]">${escHtml(p[0])}</div><div class="text-[12px] font-semibold text-slate-700 leading-6">${escHtml(ar ? p[1] : p[2])}</div></div>`).join('')}</div>`;
            setDisplay('policyModal', true, 'flex');
        }
        function policyTab(t) {
            ['doc', 'org', 'app'].forEach(k => { const p = document.getElementById('polPane-' + k); const b = document.getElementById('polTab-' + k); if (p) p.classList.toggle('hidden', k !== t); if (b) b.className = 'flex-1 px-3 py-2 rounded-xl text-xs font-black cursor-pointer ' + (k === t ? 'bg-sky-700 text-white' : 'bg-slate-100 text-slate-700'); });
        }
        function openPlatformGovernanceModal() {
            if (isErReq()) return;
            try { secAct('open', 'فتح السياسة العامة والهيكل التنظيمي المقترح لمنصة ودّيها'); } catch (e) {}
            setDisplay('platformGovernanceModal', true, 'flex');
        }

        // ===== جداول المناوبات الديناميكية + الإجازات (تتجدد تلقائياً) =====
        const LEAVE_TYPES = [
            ['annual', 'اعتيادية', 'Annual'], ['emergency', 'اضطرارية', 'Emergency'], ['sick', 'مرضية', 'Sick'],
            ['comp', 'تعويضية', 'Compensatory'], ['unpaid', 'بدون راتب', 'Unpaid'], ['exceptional', 'استثنائية', 'Exceptional'],
            ['maternity', 'أمومة', 'Maternity'], ['newborn', 'مولود', 'Newborn'], ['marriage', 'زواج', 'Marriage'],
            ['bereavement', 'وفاة قريب', 'Bereavement'], ['hajj', 'حج', 'Hajj'], ['escort', 'مرافقة مريض', 'Patient escort'],
            ['study', 'دراسية', 'Study'], ['mission', 'انتداب / مهمة رسمية', 'Official assignment'], ['other', 'أخرى', 'Other']
        ];
        const SHIFT_META = {
            morning: { ar: 'الوردية الأولى (الصباح)', en: '1st Shift (Morning)', time: '07:30 - 15:30' },
            evening: { ar: 'الوردية الثانية (المساء)', en: '2nd Shift (Evening)', time: '15:30 - 23:30' },
            night: { ar: 'الوردية الثالثة (الليلية)', en: '3rd Shift (Night)', time: '23:30 - 07:30' }
        };
        const DEFAULT_SCHEDULE = (() => {
            const K = 'خالد الزهراني', M = 'محمد المشعلي', Z = 'عبد العزيز المالكي', A = 'علي القرشي';
            const S = 'سعد الغامدي', Am = 'عبد العزيز العامري', Ay = 'عايض القرني';
            const F = 'فهد القرشي', Y = 'ياسين البارقي', H = 'حسن حداد';
            return { epoch: '2026-11-08', shifts: {
                morning: { weeks: 3, staff: [{ n: K, p: '' }, { n: M, p: '' }, { n: Z, p: '' }, { n: A, p: '' }],
                    pattern: [K, K, K, K, K, A, A, M, M, M, M, M, A, A, Z, Z, Z, Z, Z, A, A] },
                evening: { weeks: 3, staff: [{ n: S, p: '' }, { n: Am, p: '' }, { n: Ay, p: '' }],
                    pattern: [S, S, S, S, S, Am, Am, Am, Ay, Ay, S, S, Am, Am, Ay, Ay, Ay, Ay, Ay, Am, Am] },
                night: { weeks: 3, staff: [{ n: F, p: '' }, { n: Y, p: '' }, { n: H, p: '' }],
                    pattern: [F, F, F, F, F, Y, Y, Y, H, H, F, F, Y, Y, H, H, H, H, H, Y, Y] }
            } };
        })();
        let scheduleConfig = JSON.parse(JSON.stringify(DEFAULT_SCHEDULE));
        let scheduleLeaves = [];
        function dayNum(iso) { const p = String(iso).split('-').map(Number); return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 864e5); }
        function todayNum() { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
        function numToIso(n) { const d = new Date(n * 864e5); return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate()); }
        function numToDm(n) { const d = new Date(n * 864e5); return pad2(d.getUTCDate()) + '/' + pad2(d.getUTCMonth() + 1); }
        function leaveLabel(t) { const x = LEAVE_TYPES.find(l => l[0] === t); return x ? (currentLang === 'ar' ? x[1] : x[2]) : t; }
        function allScheduleStaff() {
            const m = {};
            Object.values(scheduleConfig.shifts || {}).forEach(sh => (sh.staff || []).forEach(s => { if (s && s.n && !m[s.n]) m[s.n] = s.p || ''; }));
            // الأرقام لا تُكتب في كود المنصة المنشور — تُستكمل من بيانات السائقين المحمية في قاعدة البيانات (لمنسوبي الإدارة فقط)
            Object.keys(m).forEach(k => { if (!m[k]) { try { const d = driversRoster.find(x => samePerson(x.name, k)); if (d && driverPhones[d.id]) m[k] = driverPhones[d.id]; } catch (e) {} } });
            const seen = new Set(Object.keys(m).map(normName));
            try { Object.values(getRoster().shifts || {}).forEach(list => (list || []).forEach(p => { if (p && p.n && !Object.keys(m).some(k => samePerson(k, p.n))) m[p.n] = ''; })); } catch (e) {}
            return m;
        }
        function leaveFor(name, n) { return scheduleLeaves.find(l => dayNum(l.from) <= n && n <= dayNum(l.to) && samePerson(l.name, name)); }
        function nextLeaveFor(name, from, horizon) { return scheduleLeaves.filter(l => dayNum(l.from) > from && dayNum(l.from) <= from + horizon && samePerson(l.name, name)).sort((a, b) => dayNum(a.from) - dayNum(b.from))[0]; }
        function assigneeFor(shiftKey, n) {
            const sh = (scheduleConfig.shifts || {})[shiftKey]; if (!sh || !sh.pattern || !sh.pattern.length) return '';
            const len = sh.pattern.length; const idx = (((n - dayNum(scheduleConfig.epoch || '2026-11-08')) % len) + len) % len;
            return sh.pattern[idx] || '';
        }
        function renderSchedulesView() {
            const container = document.getElementById('scheduleShiftContainer');
            if (!container) return;
            if (activeSchedView === 'roster') { renderRosterView(container); return; }
            if (activeSchedView === 'assign') { renderAssignView(container); return; }
            const ar = currentLang === 'ar';
            const key = activeScheduleShift in SHIFT_META ? activeScheduleShift : 'morning';
            const meta = SHIFT_META[key];
            const sh = scheduleConfig.shifts[key] || { staff: [], pattern: [] };
            const phones = allScheduleStaff();
            const t0 = todayNum(); const wd = new Date(t0 * 864e5).getUTCDay(); const start = t0 - wd;
            const dir = isDirectorSession();
            const weeks = [];
            for (let w = 0; w < 4; w++) {
                const days = [];
                for (let i = 0; i < 7; i++) {
                    const n = start + w * 7 + i; const base = assigneeFor(key, n); const lv = base ? leaveFor(base, n) : null;
                    const shown = lv ? (lv.sub || '') : base;
                    days.push({ d: numToDm(n), n: shown || (lv ? (ar ? 'يتوزع على البقية' : 'Shared by the rest') : '—'), p: (phones[shown] && phoneAllowed(shown, n === shiftDutyDay(key) && key === currentShiftKey())) ? phones[shown] : '', masked: !!phones[shown], today: n === t0, leave: lv ? { orig: base, type: lv.type, sub: lv.sub || '' } : null });
                }
                weeks.push({ label: (ar ? 'الأسبوع ' : 'Week ') + (w + 1) + ' (' + numToDm(start + w * 7) + ' - ' + numToDm(start + w * 7 + 6) + ')' + (w === 0 ? (ar ? ' — الحالي' : ' — current') : ''), days });
            }
            const staffSummary = (sh.staff || []).map(s => {
                const lv = leaveFor(s.n, t0);
                const okP = s.p && phoneAllowed(s.n);
                return { n: s.n + (lv ? (ar ? ' — في إجازة' : ' — on leave') + (dir ? ' (' + leaveLabel(lv.type) + ')' : '') : ''), p: okP ? s.p : '', masked: !!s.p && !okP };
            });
            container.innerHTML = `<div class="mb-4">${leavePanelHtml()}</div>` + buildFullPdfScheduleHtml(
                (ar ? meta.ar : meta.en) + ' • ' + meta.time,
                ar ? 'جدول المناوبين المكلفين بإيصال العينات الطبية ومستلزمات المستشفى — يتجدد تلقائياً بنفس دورة التوزيع' : 'On-duty staff for medical samples & hospital supplies — renews automatically on the same rotation',
                weeks, staffSummary,
                ar ? 'الموظف المدوّن في كل تاريخ هو المناوب الرسمي في هذه الوردية. عند وجود إجازة يظهر البديل إن حُدِّد، ويُحدِّث المدير ومساعده الجداول والإجازات من زر «إدارة الجداول والإجازات».' : 'The employee shown on each date is the official on-duty staff for this shift. During a leave the substitute (if set) is shown. The Director and Assistant manage schedules and leaves from “Manage schedules & leaves”.'
            );
        }
        let dutyPubJson = '', extDutyDoc = null;
        function startScheduleListeners() {
            if (!firestoreDb) return;
            const rkS = String(activePermissionKey || '');
            if (rkS === '3040' || rkS === '9010') { // طالب الخدمة الخارجي: لا يقرأ الجدول ولا الإجازات — فقط «جهة التواصل الآن» (المناوب وقت نوبته + مشرف وحدة السائقين)
                try {
                    cloudUnsubs.push(firestoreDb.collection('kah_schedule').doc('duty').onSnapshot(snap => {
                        extDutyDoc = snap && snap.exists ? (snap.data() || null) : null;
                        if (isAuthenticated) { try { renderErControlCard(); } catch (e) {} }
                    }, () => {}));
                } catch (e) {}
                return;
            }
            try {
                cloudUnsubs.push(firestoreDb.collection('kah_schedule').doc('config').onSnapshot(snap => {
                    const d = snap && snap.exists ? snap.data() : null;
                    if (d && d.shifts && d.shifts.morning && d.shifts.evening && d.shifts.night) scheduleConfig = { epoch: d.epoch || DEFAULT_SCHEDULE.epoch, shifts: d.shifts, roster: d.roster || null };
                    else scheduleConfig = JSON.parse(JSON.stringify(DEFAULT_SCHEDULE));
                    if (isAuthenticated) { renderSchedulesView(); if (schedAdminOpen()) renderSchedAdmin(); }
                    try { publishDutyDoc(); } catch (e) {}
                }, () => {}));
                cloudUnsubs.push(firestoreDb.collection('kah_leaves').onSnapshot(snap => {
                    const arr = []; snap.forEach(x => arr.push(x.data())); scheduleLeaves = arr.filter(l => l && l.name && l.from && l.to);
                    if (isAuthenticated) { renderSchedulesView(); if (schedAdminOpen()) renderSchedAdmin(); }
                    try { publishDutyDoc(); } catch (e) {}
                }, () => {}));
            } catch (e) {}
        }
        // ----- شاشة الإدارة (المدير ومساعده) -----
        let schedDraft = null; let schedAdminTab = 'roster'; let schedAdminShift = 'morning';
        function schedAdminOpen() { const m = document.getElementById('scheduleAdminModal'); return m && m.style.display !== 'none'; }
        function openScheduleAdmin() {
            if (!isDirectorSession()) return;
            schedDraft = JSON.parse(JSON.stringify(scheduleConfig));
            if (!schedDraft.roster || !schedDraft.roster.shifts) schedDraft.roster = JSON.parse(JSON.stringify(DEFAULT_ROSTER));
            setDisplay('scheduleAdminModal', true, 'flex'); renderSchedAdmin();
        }
        function closeScheduleAdmin() { setDisplay('scheduleAdminModal', false); }
        function schedTab(t) { if (schedAdminTab === 'roster') rosterSyncInputs(); schedAdminTab = t; renderSchedAdmin(); }
        function schedShift(k) { if (schedAdminTab === 'roster') rosterSyncInputs(); schedAdminShift = k; renderSchedAdmin(); }
        function renderSchedAdmin() {
            const box = document.getElementById('schedAdminBody'); if (!box || !schedDraft) return;
            const ar = currentLang === 'ar';
            const tabBtn = (k, label) => `<button type="button" onclick="schedTab('${k}')" class="px-3 py-2 rounded-xl text-xs font-black cursor-pointer ${schedAdminTab === k ? 'bg-indigo-700 text-white' : 'bg-slate-100 text-slate-700'}">${label}</button>`;
            let html = `<div class="flex flex-wrap gap-2 mb-3">${tabBtn('roster', ar ? '📋 جدول الموظفين' : '📋 Staff roster')}${tabBtn('staff', ar ? '👥 جدول المهمات' : '👥 Task assignment')}${tabBtn('leaves', ar ? '🌴 الإجازات' : '🌴 Leaves')}</div>`;
            if (schedAdminTab === 'roster') {
                const R = schedDraft.roster; const list = R.shifts[schedAdminShift] || (R.shifts[schedAdminShift] = []);
                const daysAr = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'], daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                const shiftBtn = k => `<button type="button" onclick="schedShift('${k}')" class="px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer ${schedAdminShift === k ? 'bg-cyan-600 text-white' : 'bg-slate-100 text-slate-700'}">${ar ? SHIFT_META[k].ar : SHIFT_META[k].en}</button>`;
                html += `<div class="mb-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11.5px] font-black text-emerald-900">🔄 ${ar ? 'عنوان الجدول وفترته يتحدّثان تلقائياً مع بداية كل شهر:' : 'Title and period update automatically every month:'}<div class="font-bold text-emerald-800 mt-0.5">${escHtml(rosterAutoHeader().title)} • ${escHtml(rosterAutoHeader().period)}</div></div>
                    <div class="flex flex-wrap gap-1.5 mb-2">${['morning', 'evening', 'night'].map(shiftBtn).join('')}</div>
                    <div class="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 font-black mb-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"><span>${ar ? 'اضغط على اليوم للتبديل:' : 'Tap a day to switch:'}</span><span>💼 ${ar ? 'عمل' : 'Work'}</span><span>🌴 ${ar ? 'راحة' : 'Off'}</span><span>🏖️ ${ar ? 'إجازة' : 'Leave'}</span></div>`;
                html += list.map((p, idx) => `<div class="rounded-xl border border-slate-200 bg-slate-50 p-2 mb-1.5"><div class="flex items-center justify-between gap-2 mb-1.5"><span class="font-black text-[12.5px]">${idx + 1}. ${escHtml(p.n)}</span><button type="button" onclick="rosterRemove(${idx})" class="px-2 py-1 rounded-lg bg-rose-600 text-white font-black text-[10.5px] cursor-pointer"><i class="fa-solid fa-user-minus"></i> ${ar ? 'إخراج' : 'Remove'}</button></div><div class="grid grid-cols-7 gap-1">${[0, 1, 2, 3, 4, 5, 6].map(i => rosterDayBtnHtml(idx, i, (p.off || []).includes(i), ar ? daysAr[i] : daysEn[i], leaveFor(p.n, weekDayNum(i)))).join('')}</div></div>`).join('');
                html += `<div class="rounded-xl border border-indigo-200 bg-indigo-50/60 p-2.5 my-2 flex gap-2"><input id="rosterNewName" maxlength="40" placeholder="${ar ? 'اسم الموظف الجديد' : 'New employee name'}" class="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-bold"><button type="button" onclick="rosterAdd()" class="px-3 py-2 rounded-lg bg-indigo-700 text-white font-black cursor-pointer">${ar ? 'إدخال' : 'Add'}</button></div>
                    <button type="button" id="schedSaveBtn" onclick="saveScheduleConfig()" class="w-full mt-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black cursor-pointer"><i class="fa-solid fa-floppy-disk"></i> ${ar ? 'حفظ الجداول للجميع' : 'Save schedules for everyone'}</button>`;
            } else if (schedAdminTab === 'staff') {
                const sh = schedDraft.shifts[schedAdminShift];
                const shiftBtn = k => `<button type="button" onclick="schedShift('${k}')" class="px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer ${schedAdminShift === k ? 'bg-cyan-600 text-white' : 'bg-slate-100 text-slate-700'}">${ar ? SHIFT_META[k].ar : SHIFT_META[k].en}</button>`;
                html += `<div class="flex flex-wrap gap-1.5 mb-3">${['morning', 'evening', 'night'].map(shiftBtn).join('')}</div>`;
                html += `<div class="font-black text-slate-800 mb-1.5">${ar ? 'موظفو هذه الوردية' : 'Staff in this shift'}</div>`;
                html += (sh.staff || []).map((s, i) => {
                    const cnt = sh.pattern.filter(x => x === s.n).length;
                    return `<div class="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 mb-1.5"><div><div class="font-black text-[12.5px]">${escHtml(s.n)}</div><div class="text-[10.5px] text-slate-500 font-mono" dir="ltr">${escHtml(s.p || '')}</div><div class="text-[10.5px] text-indigo-700 font-black">${ar ? 'عدد نوباته في الدورة: ' : 'Shifts per cycle: '}${cnt}</div></div><button type="button" onclick="schedRemoveStaff(${i})" class="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-black text-[11px] cursor-pointer"><i class="fa-solid fa-user-minus"></i> ${ar ? 'إخراج' : 'Remove'}</button></div>`;
                }).join('');
                html += `<div class="rounded-xl border border-indigo-200 bg-indigo-50/60 p-2.5 my-2 space-y-2"><div class="font-black text-indigo-900 text-[12px]">${ar ? '➕ إدخال موظف لهذه الوردية' : '➕ Add an employee to this shift'}</div><input id="schedNewName" maxlength="40" placeholder="${ar ? 'اسم الموظف' : 'Employee name'}" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-bold"><input id="schedNewPhone" inputmode="numeric" maxlength="10" dir="ltr" placeholder="05xxxxxxxx" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"><button type="button" onclick="schedAddStaff()" class="w-full py-2 rounded-lg bg-indigo-700 text-white font-black cursor-pointer">${ar ? 'إدخال' : 'Add'}</button></div>`;
                html += `<div class="flex items-center gap-2 my-2"><span class="font-black text-slate-800">${ar ? 'مدة دورة التوزيع:' : 'Rotation length:'}</span><select onchange="schedSetWeeks(this.value)" class="rounded-lg border border-slate-300 px-2 py-1.5 font-bold">${[1, 2, 3, 4, 5, 6].map(w => `<option value="${w}" ${sh.weeks === w ? 'selected' : ''}>${w} ${ar ? 'أسابيع' : 'weeks'}</option>`).join('')}</select></div>`;
                const daysAr = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                html += `<div class="text-[11px] text-slate-500 font-bold mb-1">${ar ? 'اختر المناوب لكل يوم في الدورة، وتتكرر الدورة تلقائياً بعد نهايتها.' : 'Pick the on-duty employee for each day; the rotation repeats automatically.'}</div><div class="overflow-x-auto"><table class="w-full text-[11px] border-collapse"><tbody>`;
                for (let w = 0; w < sh.weeks; w++) {
                    html += `<tr><td class="font-black bg-slate-100 border border-slate-200 px-1.5 py-1 whitespace-nowrap">${ar ? 'أسبوع ' : 'Week '}${w + 1}</td>`;
                    for (let i = 0; i < 7; i++) {
                        const idx = w * 7 + i; const v = sh.pattern[idx] || '';
                        html += `<td class="border border-slate-200 p-1"><div class="text-[9.5px] text-slate-500 font-black">${ar ? daysAr[i] : daysEn[i]}</div><select onchange="schedSetDay(${idx}, this.value)" class="w-full min-w-[86px] rounded border border-slate-300 px-1 py-1 font-bold text-[11px]"><option value="">—</option>${(sh.staff || []).map(s => `<option value="${escHtml(s.n)}" ${v === s.n ? 'selected' : ''}>${escHtml(s.n)}</option>`).join('')}</select></td>`;
                    }
                    html += '</tr>';
                }
                html += `</tbody></table></div><button type="button" id="schedSaveBtn" onclick="saveScheduleConfig()" class="w-full mt-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black cursor-pointer"><i class="fa-solid fa-floppy-disk"></i> ${ar ? 'حفظ الجداول للجميع' : 'Save schedules for everyone'}</button>`;
            } else {
                const names = Object.keys(allScheduleStaff());
                const opts = names.map(n => `<option value="${escHtml(n)}">${escHtml(n)}</option>`).join('');
                const t = numToIso(todayNum());
                html += `<div class="rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5 space-y-2"><div class="font-black text-emerald-900 text-[12px]">${ar ? '➕ تسجيل إجازة' : '➕ Record a leave'}</div>
                    <select id="lvName" class="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 font-bold">${opts}</select>
                    <select id="lvType" class="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 font-bold">${LEAVE_TYPES.map(l => `<option value="${l[0]}">${ar ? l[1] : l[2]}</option>`).join('')}</select>
                    <div class="text-[11px] font-black text-slate-600">${ar ? 'من (يوم / شهر / سنة)' : 'From (day / month / year)'}</div>${gregSelectsHtml('lvF', t)}
                    <div class="text-[11px] font-black text-slate-600">${ar ? 'إلى (يوم / شهر / سنة)' : 'To (day / month / year)'}</div>${gregSelectsHtml('lvT', t)}
                    <div id="lvPreview" class="text-[11.5px] font-black text-emerald-800"></div>
                    <label class="block text-[11px] font-black text-slate-600">${ar ? 'البديل خلال الإجازة (اختياري)' : 'Substitute during the leave (optional)'}<select id="lvSub" class="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 font-bold"><option value="">${ar ? 'بدون بديل — يتوزع العمل على البقية' : 'No substitute — shared by the rest'}</option>${opts}</select></label>
                    <button type="button" onclick="saveLeave()" class="w-full py-2 rounded-lg bg-emerald-600 text-white font-black cursor-pointer">${ar ? 'حفظ الإجازة' : 'Save leave'}</button></div>`;
                const cur = scheduleLeaves.filter(l => dayNum(l.to) >= todayNum()).sort((a, b) => dayNum(a.from) - dayNum(b.from));
                html += `<div class="font-black text-slate-800 mt-3 mb-1.5">${ar ? 'الإجازات الحالية والقادمة' : 'Current & upcoming leaves'} (${cur.length})</div>`;
                html += cur.map(l => `<div class="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 mb-1.5"><div><div class="font-black text-[12.5px]">${escHtml(l.name)} <span class="text-[10.5px] bg-amber-100 text-amber-900 px-1.5 rounded">${escHtml(leaveLabel(l.type))}</span></div><div class="text-[11px] text-slate-600 font-bold" dir="ltr">${dmy(dayNum(l.from))} → ${dmy(dayNum(l.to))}</div>${l.sub ? `<div class="text-[11px] text-indigo-700 font-black">${ar ? 'البديل: ' : 'Substitute: '}${escHtml(l.sub)}</div>` : `<div class="text-[11px] text-amber-700 font-black">${ar ? 'بدون بديل — يتوزع العمل على البقية' : 'No substitute — shared by the rest'}</div>`}</div><button type="button" onclick="deleteLeave('${escHtml(l.id)}')" class="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-black text-[11px] cursor-pointer"><i class="fa-solid fa-trash"></i></button></div>`).join('') || `<div class="text-[11.5px] text-slate-400 font-bold">${ar ? 'لا توجد إجازات مسجلة.' : 'No leaves recorded.'}</div>`;
            }
            box.innerHTML = html;
            if (schedAdminTab === 'leaves') leaveDatesChanged(); else if (schedAdminTab === 'roster') periodChanged();
        }
        function rosterSyncInputs() { try { const t = document.getElementById('rosterTitleIn'); if (t) schedDraft.roster.title = t.value.slice(0, 120); const r = readPeriod(); if (r && r.ok) schedDraft.roster.period = r.text.slice(0, 80); } catch (e) {} }
        function rosterToggle(idx, d) {
            const p = schedDraft.roster.shifts[schedAdminShift][idx]; if (!p) return; p.off = p.off || [];
            const k = p.off.indexOf(d); if (k >= 0) p.off.splice(k, 1); else p.off.push(d); p.off.sort();
            const b = document.getElementById('rdb-' + idx + '-' + d);
            if (b) { const ar = currentLang === 'ar'; const names = ar ? ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']; b.outerHTML = rosterDayBtnHtml(idx, d, k < 0, names[d], leaveFor(p.n, weekDayNum(d))); }
            else { rosterSyncInputs(); renderSchedAdmin(); }
        }
        // تاريخ اليوم المقابل لكل يوم من أيام الأسبوع الحالي
        function weekDayNum(i) { const t0 = todayNum(); return t0 - new Date(t0 * 864e5).getUTCDay() + i; }
        function rosterDayBtnHtml(idx, i, off, label, lv) {
            const ar = currentLang === 'ar';
            const st = lv ? ['🏖️', ar ? 'إجازة' : 'Leave', 'bg-rose-50 text-rose-800 border-rose-300'] : off ? ['🌴', ar ? 'راحة' : 'Off', 'bg-amber-50 text-amber-900 border-amber-300'] : ['💼', ar ? 'عمل' : 'Work', 'bg-emerald-50 text-emerald-800 border-emerald-300'];
            return `<button type="button" id="rdb-${idx}-${i}" onclick="rosterToggle(${idx},${i})" title="${lv ? escHtml(leaveLabel(lv.type)) : ''}" class="py-1.5 rounded-lg border text-[10px] font-black cursor-pointer leading-tight transition active:scale-95 ${st[2]}">${label}<div class="text-[17px] leading-6">${st[0]}</div><div class="text-[9.5px]">${st[1]}</div></button>`;
        }
        // ----- منتقي الفترة بالميلادي (يوم / شهر / سنة) بدل الكتابة اليدوية -----
        const HIJRI_FMT = (() => { try { return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' }); } catch (e) { return null; } })();
        function hijriToNum(y, m, d) { // تحويل أي تاريخ هجري قديم محفوظ إلى ميلادي
            if (!HIJRI_FMT) return null; const est = Math.round(dayNum('2026-06-16') + (y - 1448) * 354.367 + (m - 1) * 29.53 + d - 1);
            for (let k = 0; k <= 8; k++) for (const s2 of [k, -k]) { const pp = HIJRI_FMT.formatToParts(new Date((est + s2) * 864e5)); const g = t => Number((pp.find(x => x.type === t) || {}).value); if (g('year') === y && g('month') === m && g('day') === d) return est + s2; }
            return null;
        }
        function dmy(n) { const d = new Date(n * 864e5); return pad2(d.getUTCDate()) + '/' + pad2(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); }
        // يحوّل أي نص فيه تواريخ هجرية (1448/5/21هـ) إلى ميلادي للعرض
        function toGregText(str) {
            return String(str || '').replace(/(\d{4})\/(\d{1,2})\/(\d{1,2})\s*هـ/g, (all, y, m, d) => { const n = hijriToNum(+y, +m, +d); return n == null ? all : dmy(n) + 'م'; })
                .replace(/—\s*[^—(]*\d{4}\s*هـ\s*\(([^)]*)\)/, '— $1');
        }
        function parsePeriodNums(str) {
            const t = normDigits(toGregText(str)); const m = [...t.matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g)].map(x => dayNum(x[3] + '-' + pad2(+x[2]) + '-' + pad2(+x[1])));
            const t0 = todayNum(); return [m[0] != null ? m[0] : t0, m[1] != null ? m[1] : (m[0] != null ? m[0] : t0 + 34)];
        }
        function periodPickerHtml(str) {
            const ar = currentLang === 'ar'; const [a, b] = parsePeriodNums(str);
            return `<div class="rounded-xl border border-slate-200 bg-slate-50 p-2 mt-1 space-y-1.5"><div class="text-[10.5px] text-slate-500">${ar ? 'من (يوم / شهر / سنة)' : 'From (day / month / year)'}</div>${gregSelectsHtml('ppF', numToIso(a), 'periodChanged()')}<div class="text-[10.5px] text-slate-500">${ar ? 'إلى (يوم / شهر / سنة)' : 'To (day / month / year)'}</div>${gregSelectsHtml('ppT', numToIso(b), 'periodChanged()')}<div id="ppPreview" class="text-[11.5px] font-black text-indigo-800"></div></div>`;
        }
        function readPeriod() {
            if (!document.getElementById('ppFD')) return null;
            const a = readGreg('ppF'), b = readGreg('ppT'); if (!a || !b) return null;
            return { text: 'من ' + dmy(dayNum(a)) + 'م إلى ' + dmy(dayNum(b)) + 'م', ok: dayNum(b) >= dayNum(a) };
        }
        function periodChanged() {
            const r = readPeriod(); const pv = document.getElementById('ppPreview'); if (!r || !pv) return;
            pv.textContent = r.ok ? r.text : (currentLang === 'ar' ? '⚠️ تاريخ النهاية قبل البداية' : '⚠️ End date is before start');
            pv.className = 'text-[11.5px] font-black ' + (r.ok ? 'text-indigo-800' : 'text-rose-700');
        }
        // ----- منتقي التاريخ الميلادي للإجازات (يوم / شهر / سنة) -----
        const GREG_MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
        const GREG_MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        function gregSelectsHtml(pfx, iso, onch) {
            onch = onch || 'leaveDatesChanged()';
            const ar = currentLang === 'ar'; const [y, m, d] = String(iso).split('-').map(Number);
            const sel = 'rounded-lg border border-slate-300 bg-white px-1.5 py-2 font-bold text-[12px]';
            const ys = []; for (let k = y - 1; k <= y + 2; k++) ys.push(k);
            return `<div class="grid grid-cols-[1fr_1.7fr_1.3fr] gap-1.5">
                <select id="${pfx}D" onchange="${onch}" class="${sel}">${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${d === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>
                <select id="${pfx}M" onchange="${onch}" class="${sel}">${(ar ? GREG_MONTHS_AR : GREG_MONTHS_EN).map((n, i) => `<option value="${i + 1}" ${m === i + 1 ? 'selected' : ''}>${i + 1} — ${n}</option>`).join('')}</select>
                <select id="${pfx}Y" onchange="${onch}" class="${sel}">${ys.map(k => `<option value="${k}" ${y === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>`;
        }
        function readGreg(pfx) {
            const g = id => Number((document.getElementById(id) || {}).value || 0);
            let y = g(pfx + 'Y'), m = g(pfx + 'M'), d = g(pfx + 'D'); if (!y || !m || !d) return '';
            const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); if (d > last) { d = last; const e = document.getElementById(pfx + 'D'); if (e) e.value = String(d); }
            return y + '-' + pad2(m) + '-' + pad2(d);
        }
        function gregLong(iso) { const [y, m, d] = String(iso).split('-').map(Number); return d + ' ' + (currentLang === 'ar' ? GREG_MONTHS_AR : GREG_MONTHS_EN)[m - 1] + ' ' + y; }
        function leaveDatesChanged() {
            const a = readGreg('lvF'), b = readGreg('lvT'); const pv = document.getElementById('lvPreview'); if (!pv || !a || !b) return;
            const ar = currentLang === 'ar'; const days = dayNum(b) - dayNum(a) + 1;
            if (days < 1) { pv.className = 'text-[11.5px] font-black text-rose-700'; pv.textContent = ar ? '⚠️ تاريخ النهاية قبل البداية' : '⚠️ End date is before start'; return; }
            pv.className = 'text-[11.5px] font-black text-emerald-800';
            const dl = days === 1 ? 'يوم واحد' : days === 2 ? 'يومان' : days <= 10 ? days + ' أيام' : days + ' يوماً';
            pv.textContent = (ar ? 'المدة: ' + dl + ' — من ' + gregLong(a) + ' إلى ' + gregLong(b) : 'Duration: ' + days + ' day(s) — ' + gregLong(a) + ' → ' + gregLong(b));
        }
        function rosterRemove(idx) { rosterSyncInputs(); const list = schedDraft.roster.shifts[schedAdminShift]; const p = list[idx]; if (!p) return; if (!confirm((currentLang === 'ar' ? 'إخراج «' : 'Remove “') + p.n + (currentLang === 'ar' ? '» من جدول الموظفين؟' : '” from the roster?'))) return; list.splice(idx, 1); renderSchedAdmin(); }
        function rosterAdd() { rosterSyncInputs(); const n = (document.getElementById('rosterNewName').value || '').trim().replace(/\s+/g, ' ').slice(0, 40); if (n.length < 3) return; const list = schedDraft.roster.shifts[schedAdminShift]; if (list.some(p => normName(p.n) === normName(n))) return; list.push({ n, off: [5, 6] }); renderSchedAdmin(); }
        function schedAddStaff() {
            const sh = schedDraft.shifts[schedAdminShift];
            const n = (document.getElementById('schedNewName').value || '').trim().replace(/\s+/g, ' ').slice(0, 40);
            const p = normDigits(document.getElementById('schedNewPhone').value || '').replace(/\D/g, '');
            if (n.length < 3) { showToast(currentLang === 'ar' ? 'اكتب اسم الموظف' : 'Enter the employee name', '', 'fa-triangle-exclamation', 'amber'); return; }
            if (p && !/^05\d{8}$/.test(p)) { showToast(currentLang === 'ar' ? 'رقم الجوال يجب أن يبدأ بـ 05 ويتكون من 10 أرقام' : 'Phone must be 10 digits starting with 05', '', 'fa-triangle-exclamation', 'amber'); return; }
            if ((sh.staff || []).some(s => s.n === n)) { showToast(currentLang === 'ar' ? 'الموظف موجود في هذه الوردية' : 'Already in this shift', '', 'fa-circle-info', 'amber'); return; }
            sh.staff.push({ n, p }); renderSchedAdmin();
        }
        function schedRemoveStaff(i) {
            const sh = schedDraft.shifts[schedAdminShift]; const s = sh.staff[i]; if (!s) return;
            if (!confirm((currentLang === 'ar' ? 'إخراج «' : 'Remove “') + s.n + (currentLang === 'ar' ? '» من هذه الوردية؟ ستصبح أيامه فارغة لتوزيعها على غيره.' : '” from this shift? Their days become empty.'))) return;
            sh.staff.splice(i, 1); sh.pattern = sh.pattern.map(x => x === s.n ? '' : x); renderSchedAdmin();
        }
        function schedSetWeeks(w) {
            w = Math.max(1, Math.min(6, Number(w) || 3)); const sh = schedDraft.shifts[schedAdminShift];
            const pat = sh.pattern.slice(0, w * 7); while (pat.length < w * 7) pat.push(sh.pattern[pat.length % Math.max(1, sh.pattern.length)] || '');
            sh.weeks = w; sh.pattern = pat; renderSchedAdmin();
        }
        function schedSetDay(idx, v) { schedDraft.shifts[schedAdminShift].pattern[idx] = v; renderSchedAdmin(); }
        async function saveScheduleConfig() {
            if (!isDirectorSession() || !firestoreDb) return;
            const btn = document.getElementById('schedSaveBtn'); if (btn) btn.disabled = true;
            try {
                const clean = {};
                ['morning', 'evening', 'night'].forEach(k => { const sh = schedDraft.shifts[k]; clean[k] = { weeks: sh.weeks, staff: sh.staff.map(s => ({ n: String(s.n).slice(0, 40), p: String(s.p || '').slice(0, 10) })), pattern: sh.pattern.map(x => String(x || '').slice(0, 40)) }; });
                if (schedAdminTab === 'roster') rosterSyncInputs();
                const R = schedDraft.roster || DEFAULT_ROSTER;
                const roster = { title: String(R.title || '').slice(0, 120), period: String(R.period || '').slice(0, 80), notes: (R.notes || []).map(x => String(x).slice(0, 200)).slice(0, 6), signedBy: String(R.signedBy || '').slice(0, 80), shifts: {} };
                ['morning', 'evening', 'night'].forEach(k => { roster.shifts[k] = (R.shifts[k] || []).map(p => ({ n: String(p.n).slice(0, 40), off: (p.off || []).filter(d => d >= 0 && d <= 6) })); });
                await firestoreDb.collection('kah_schedule').doc('config').set({ epoch: schedDraft.epoch || DEFAULT_SCHEDULE.epoch, shifts: clean, roster, updatedBy: activeStaffMember ? activeStaffMember.arName : '', updatedAtMs: Date.now() });
                scheduleConfig = { epoch: schedDraft.epoch || DEFAULT_SCHEDULE.epoch, shifts: clean, roster };
                logCyberEvent('تحديث جداول المناوبات');
                showToast(currentLang === 'ar' ? 'تم حفظ الجداول وتظهر للجميع ✓' : 'Schedules saved for everyone ✓', '', 'fa-calendar-check', 'teal');
                renderSchedulesView();
            } catch (e) { showToast(currentLang === 'ar' ? 'تعذّر الحفظ — تأكد من نشر القواعد الجديدة' : 'Save failed — publish the new rules', (e && e.code) || '', 'fa-triangle-exclamation', 'rose'); }
            if (btn) btn.disabled = false;
        }
        async function saveLeave() {
            if (!isDirectorSession() || !firestoreDb) return;
            const g = id => (document.getElementById(id) || {}).value || '';
            const name = g('lvName'), type = g('lvType'), from = readGreg('lvF'), to = readGreg('lvT'), sub = g('lvSub');
            if (!name || !from || !to || dayNum(to) < dayNum(from)) { showToast(currentLang === 'ar' ? 'تحقق من الاسم والتواريخ' : 'Check the name and dates', '', 'fa-triangle-exclamation', 'amber'); return; }
            if (sub && sub === name) { showToast(currentLang === 'ar' ? 'البديل لا يكون نفس الموظف' : 'Substitute must differ', '', 'fa-triangle-exclamation', 'amber'); return; }
            const id = 'lv' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
            try {
                await firestoreDb.collection('kah_leaves').doc(id).set({ id, name, type, from, to, sub, by: activeStaffMember ? activeStaffMember.arName : '', atMs: Date.now() });
                logCyberEvent('تسجيل إجازة ' + leaveLabel(type) + ' للموظف: ' + name);
                showToast(currentLang === 'ar' ? 'تم تسجيل الإجازة ✓' : 'Leave recorded ✓', name, 'fa-umbrella-beach', 'teal');
            } catch (e) { showToast(currentLang === 'ar' ? 'تعذّر الحفظ — تأكد من نشر القواعد الجديدة' : 'Save failed — publish the new rules', (e && e.code) || '', 'fa-triangle-exclamation', 'rose'); }
        }
        async function deleteLeave(id) {
            if (!isDirectorSession() || !firestoreDb) return;
            if (!confirm(currentLang === 'ar' ? 'حذف هذه الإجازة؟' : 'Delete this leave?')) return;
            try { await firestoreDb.collection('kah_leaves').doc(id).delete(); } catch (e) {}
        }

        function buildFullPdfScheduleHtml(badgeTitle, subTitle, weeks, staffSummary, officialNotice) {
            const isVisitor = isVisitorReadOnly();
            return `
            <div class="premium-card rounded-3xl overflow-hidden space-y-4">
                <div class="luxury-Command-card text-white p-5">
                    <span class="bg-amber-400 text-slate-950 text-[11px] font-black px-3 py-0.5 rounded-full">${badgeTitle}</span>
                    <h3 class="text-sm sm:text-base font-black mt-2">${subTitle}</h3>
                </div>

                <!-- Quick Direct Contact Cards (Fix #6: Masked for Visitor 8090) -->
                <div class="px-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    ${staffSummary.map(s => {
                        const displayPhone = isVisitor ? '05•••••••• (محمي للزائر)' : (s.p || (s.masked ? '05•••••••• — ' + (currentLang === 'ar' ? 'يظهر وقت نوبته' : 'shown during shift') : '—'));
                        return `
                        <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                            <div>
                                <div class="font-black text-slate-900 text-xs sm:text-sm">${escHtml(s.n)}</div>
                                <div class="font-mono font-bold text-cyan-700 text-xs mt-0.5" dir="ltr">${displayPhone}</div>
                            </div>
                            ${(!isVisitor && s.p) ? `
                            <div class="flex items-center gap-1.5">
                                <a href="tel:${s.p}" class="w-8 h-8 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white flex items-center justify-center shadow" title="اتصال مباشر"><i class="fa-solid fa-phone text-xs"></i></a>
                                <a href="https://wa.me/966${s.p.substring(1)}" target="_blank" rel="noopener noreferrer" class="w-8 h-8 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center shadow" title="واتساب مباشر"><i class="fa-brands fa-whatsapp text-sm"></i></a>
                            </div>` : `<span class="text-[10px] bg-slate-200 text-slate-600 px-2 py-1 rounded-lg font-bold"><i class="fa-solid fa-lock"></i></span>`}
                        </div>
                    `}).join('')}
                </div>

                <!-- Full 4-Week Daily Table -->
                <div class="overflow-x-auto px-5">
                    <table class="w-full text-xs text-center border-collapse rounded-2xl overflow-hidden">
                        <thead class="bg-slate-900 text-white font-black">
                            <tr>
                                <th class="py-3 px-2 border border-slate-700">الأسبوع / Week</th>
                                <th class="py-3 px-2 border border-slate-700">الأحد Sun</th>
                                <th class="py-3 px-2 border border-slate-700">الاثنين Mon</th>
                                <th class="py-3 px-2 border border-slate-700">الثلاثاء Tue</th>
                                <th class="py-3 px-2 border border-slate-700">الأربعاء Wed</th>
                                <th class="py-3 px-2 border border-slate-700">الخميس Thu</th>
                                <th class="py-3 px-2 border border-slate-700">الجمعة Fri</th>
                                <th class="py-3 px-2 border border-slate-700">السبت Sat</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${weeks.map(w => `
                                <tr class="hover:bg-cyan-50/40">
                                    <td class="py-3 px-2 border border-slate-200 font-black bg-slate-100 text-slate-900">${w.label}</td>
                                    ${w.days.map(day => `
                                        <td class="py-2.5 px-1.5 border border-slate-200 ${day.today ? 'bg-amber-50 ring-2 ring-amber-400 ring-inset' : ''}">
                                            <div class="font-mono text-[11px] font-black ${day.today ? 'text-amber-900 bg-amber-200' : 'text-cyan-800 bg-cyan-50'} inline-block px-1.5 rounded">${day.d}${day.today ? (currentLang === 'ar' ? ' • اليوم' : ' • today') : ''}</div>
                                            ${day.leave ? `<div class="text-[10px] text-rose-700 font-black mt-1"><s>${escHtml(day.leave.orig)}</s> — ${currentLang === 'ar' ? 'إجازة' : 'leave'}${isDirectorSession() ? ' ' + escHtml(leaveLabel(day.leave.type)) : ''}</div>${day.leave.sub ? `<div class="text-[10px] text-indigo-700 font-black">${currentLang === 'ar' ? 'البديل:' : 'Substitute:'}</div>` : `<div class="text-[10px] text-amber-700 font-black">${currentLang === 'ar' ? 'بدون بديل' : 'No substitute'}</div>`}` : ''}
                                            <div class="font-black text-slate-900 my-1">${escHtml(day.n)}</div>
                                            ${(!isVisitor && day.p) ? `
                                            <div class="flex items-center justify-center gap-1 mt-1">
                                                <a href="tel:${day.p}" class="bg-slate-100 hover:bg-cyan-100 text-slate-800 border border-slate-300 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold" dir="ltr">${day.p}</a>
                                                <a href="https://wa.me/966${day.p.substring(1)}" target="_blank" rel="noopener noreferrer" class="text-emerald-600 hover:text-emerald-700 text-sm"><i class="fa-brands fa-whatsapp"></i></a>
                                            </div>` : (day.masked ? `<div class="text-[10px] mt-1">${PHONE_MASK_HTML}</div>` : '')}
                                        </td>
                                    `).join('')}
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>

                <!-- Official Executive Footnote -->
                <div class="mx-5 mb-5 p-4 rounded-2xl bg-amber-50/90 border border-amber-300 text-xs font-bold text-amber-950 leading-relaxed">
                    <i class="fa-solid fa-circle-check text-amber-600 ml-1"></i>
                    <span>${officialNotice}</span>
                </div>
            </div>
            `;
        }

        // =================================================================
        // 12. RENDER ALL VIEWS (HEADER, CONTROL, ER, ADMIN)
        // =================================================================
        // ===== التنقل السفلي: يغلق أي نافذة أو قائمة مفتوحة وينتقل مباشرة =====
        function closeAllOverlays() {
            try { toggleMoreMenu(false); } catch (e) {}
            try { const iv = document.getElementById('introVideoPlayer'); if (iv) iv.pause(); } catch (e) {}
            document.querySelectorAll('.fixed.inset-0[id$="Modal"]').forEach(m => {
                if (m.id === 'incomingOrderCenterModal') return;
                if (m.style.display && m.style.display !== 'none') m.style.display = 'none';
                if (!m.classList.contains('hidden') && !m.style.display) { m.classList.add('hidden'); m.classList.remove('flex'); }
            });
            try { document.body.classList.remove('overflow-hidden'); } catch (e) {}
        }
        function navGo(role) { closeAllOverlays(); switchRole(role); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); } }
        // على الجوال: نقل الشريط السفلي خارج الترويسة ليبقى فوق كل النوافذ
        function placeRoleNav() {
            try {
                const nav = document.getElementById('roleNavBar'); if (!nav) return;
                if (!placeRoleNav.home) placeRoleNav.home = { parent: nav.parentElement, next: nav.nextElementSibling };
                const mobile = window.matchMedia('(max-width: 639px)').matches;
                if (mobile && nav.parentElement !== document.body) document.body.appendChild(nav);
                else if (!mobile && nav.parentElement === document.body) placeRoleNav.home.parent.insertBefore(nav, placeRoleNav.home.next);
            } catch (e) {}
        }
        placeRoleNav(); window.addEventListener('resize', placeRoleNav);
        function switchRole(role) {
            try { const mp = document.getElementById('moreMenuPanel'); if (mp && !mp.classList.contains('hidden')) toggleMoreMenu(false); } catch (e) {}
            if (isErReq() && role !== 'requester') role = 'requester'; // الجداول والأسطول من شؤون الإدارة الداخلية
            currentRole = role;
            ['driver', 'requester', 'schedules', 'admin'].forEach(r => {
                const v = document.getElementById(`view-${r}`);
                const t = document.getElementById(`tab-${r}`);
                if (!v || !t) return;
                if (r === role) {
                    v.classList.remove('hidden');
                    t.className = 'role-tab px-3 py-1.5 rounded-lg text-xs font-extrabold bg-cyan-600 text-white shadow cursor-pointer whitespace-nowrap flex items-center gap-1.5';
                } else {
                    v.classList.add('hidden');
                    t.className = 'role-tab px-3 py-1.5 rounded-lg text-xs font-extrabold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap flex items-center gap-1.5';
                }
            });
            renderAll();
            setTimeout(() => {
                if (driverMapInstance) driverMapInstance.invalidateSize();
                if (requesterMapInstance) requesterMapInstance.invalidateSize();
            }, 150);
        }

        function toggleMoreMenu(force) {
            const el = document.getElementById('moreMenuPanel');
            if (!el) return;
            const show = (typeof force === 'boolean') ? force : el.classList.contains('hidden');
            el.classList.toggle('hidden', !show);
            document.body.classList.toggle('mm-open', show);
            if (show) { updateMenuSections(); menuBack(); }
        }
        function openMenuSec(id) {
            const el = document.getElementById('moreMenuPanel'); if (!el) return;
            document.querySelectorAll('#menuSections .menu-sec').forEach(sec => sec.classList.toggle('open', sec.id === 'menuSec-' + id));
            el.classList.add('mm-in-sec');
            const sec = document.getElementById('menuSec-' + id); const t = document.getElementById('mmTitle');
            if (t && sec) t.textContent = sec.getAttribute(currentLang === 'ar' ? 'data-title-ar' : 'data-title-en');
            const b = document.getElementById('mmBackBtn'); if (b) b.style.visibility = 'visible';
            const body = el.querySelector('.mm-body'); if (body) body.scrollTop = 0;
        }
        function menuBack() {
            const el = document.getElementById('moreMenuPanel'); if (!el) return;
            el.classList.remove('mm-in-sec');
            document.querySelectorAll('#menuSections .menu-sec').forEach(sec => sec.classList.remove('open'));
            const t = document.getElementById('mmTitle'); if (t) t.textContent = currentLang === 'ar' ? 'القائمة' : 'Menu';
            const b = document.getElementById('mmBackBtn'); if (b) b.style.visibility = 'hidden';
        }
        function updateMenuSections() {
            document.querySelectorAll('#menuSections .menu-sec').forEach(sec => {
                const vis = [...sec.querySelectorAll('.menu-item')].filter(b => b.style.display !== 'none' && !b.classList.contains('hidden')).length;
                const tile = document.querySelector('#mmHome .mm-tile[data-sec="' + sec.id.replace('menuSec-', '') + '"]');
                if (tile) tile.style.display = vis ? '' : 'none';
            });
        }
        // نقل القائمة خارج الترويسة لتظهر كنافذة مستقلة فوق كل المحتوى
        (function () { try { const mp = document.getElementById('moreMenuPanel'); if (mp && mp.parentElement !== document.body) document.body.appendChild(mp); } catch (e) {} })();
        document.addEventListener('keydown', e => { if (e.key === 'Escape') { const el = document.getElementById('moreMenuPanel'); if (el && !el.classList.contains('hidden')) toggleMoreMenu(false); } });

        function renderHeaderState() {
            const perm = permissionMatrix[activePermissionKey];
            if (!perm) return;
            const isVisitor = isVisitorReadOnly();

            const photoBtnLabel = currentLang === 'ar' ? '📷 صورة المستخدم' : '📷 User Photo';
            document.getElementById('activeRoleText').innerHTML = `
                <div class="flex items-center gap-2">
                    ${isVisitor
                        ? `<div class="w-8 h-8 rounded-xl bg-slate-800 text-amber-300 flex items-center justify-center text-xs font-black border border-amber-400/40 shrink-0"><i class="fa-solid fa-eye"></i></div>`
                        : getUserProfileAvatarHtml(activePermissionKey, 'w-8 h-8')
                    }
                    ${(() => { if (ELITE_TITLE_AR[String(activePermissionKey)]) { const who = cleanPersonName(activeStaffMember ? (currentLang === 'ar' ? activeStaffMember.arName : activeStaffMember.enName) : '') || ''; return `<span class="flex flex-col leading-tight gap-1">${who ? `<span>${escHtml(who)}</span>` : ''}${eliteBoxHtml(activePermissionKey, 'sm')}</span>`; } const nm = currentLang === 'ar' ? perm.arName : perm.enName; const m = String(nm || '').match(/^(.*?)\s*\((.+)\)\s*$/); return m ? `<span class="flex flex-col leading-tight"><span>${m[1]}</span><span class="text-[9.5px] font-bold opacity-70">${m[2]}</span></span>` : `<span>${nm}</span>`; })()}
                    ${isVisitor ? `<span class="text-[10px] bg-slate-800 text-amber-300 border border-amber-400/40 px-2 py-0.5 rounded-lg font-black">${currentLang === 'ar' ? 'اطلاع فقط' : 'View Only'}</span>` : ''}
                </div>
            `;

            // Hide action/create/photo buttons when in Visitor mode
            const driverCreateBtn = document.getElementById('driverViewCreateReqBtn');
            const erCreateBtn = document.getElementById('erCreateOrderBtn');
            const footerPhotoBtn = document.getElementById('footerUploadDevicePhotoBtn');
            const supportBtn = document.getElementById('headerSupportBtn');
            const menuPhotoBtn = document.getElementById('menuPhotoBtn');
            if (menuPhotoBtn) menuPhotoBtn.classList.toggle('hidden', isVisitor);
            refreshMenuByRole();

            if (driverCreateBtn) driverCreateBtn.classList.add('hidden'); // إنشاء الطلب مكانه خانة «الطلبات» فقط
            if (erCreateBtn) erCreateBtn.classList.toggle('hidden', isVisitor);
            if (footerPhotoBtn) footerPhotoBtn.classList.toggle('hidden', isVisitor);
            if (supportBtn) supportBtn.classList.toggle('hidden', isVisitor);


            const inboxBtn = document.getElementById('headerInboxBtn');
            if (perm.canViewInbox) {
                inboxBtn.classList.remove('hidden');
                inboxBtn.classList.add('flex');
                document.getElementById('headerInboxCount').textContent = supportTickets.filter(t => !t.resolved).length;
            } else {
                inboxBtn.classList.add('hidden');
            }

            const badgeCount = document.getElementById('badgeDriverCount');
            if (badgeCount) { const bc = requests.filter(r => r.status !== 'delivered').length; badgeCount.textContent = String(bc); badgeCount.style.display = bc > 0 ? '' : 'none'; }
        }


        function supervisorBoxesHtml() {
            if (!['5060', '1020', '2030', '1010'].includes(String(activePermissionKey))) return '';
            const ar = currentLang === 'ar';
            const acc = requests.filter(r => r.acceptedByActor).slice().sort((x, y) => (y.acceptedAtMs || 0) - (x.acceptedAtMs || 0)).slice(0, 6);
            const dec = [];
            requests.forEach(r => (r.declines || []).forEach(d => dec.push(Object.assign({ rid: r.id, title: r.title }, d))));
            dec.sort((x, y) => (y.atMs || 0) - (x.atMs || 0));
            const accHtml = acc.length ? acc.map(r => `<div class="rounded-xl bg-white border border-emerald-200 p-2.5 text-[11.5px]"><div class="font-black text-emerald-900">#${escHtml(r.id)} — ${escHtml(r.driver || '')}</div><div class="text-slate-500 font-bold">${escHtml(r.title || '')} · ${fmtClock(r.acceptedAtMs)}</div></div>`).join('') : `<div class="text-[11.5px] text-slate-400 font-bold">${ar ? 'لا توجد طلبات مقبولة بعد.' : 'No accepted orders yet.'}</div>`;
            const decHtml = dec.length ? dec.slice(0, 8).map(d => `<div class="rounded-xl bg-white border border-rose-200 p-2.5 text-[11.5px]"><div class="font-black text-rose-900">#${escHtml(d.rid)} — ${escHtml(d.by || '')}</div><div class="text-slate-700 font-bold">${ar ? 'السبب:' : 'Reason:'} ${escHtml(d.reason || '')}</div><div class="flex items-center justify-between gap-2 mt-1"><span class="text-slate-400 font-bold">${fmtClock(d.atMs)}</span>${isVisitorReadOnly() ? '' : `<button type="button" onclick="openAttModal('issue', {kind:'rejected', name:'${escHtml(hrPlainName(d.by)).replace(/'/g, '')}', rid:'${escHtml(d.rid)}'})" class="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10.5px] font-black cursor-pointer"><i class="fa-solid fa-file-pen ml-1"></i>${ar ? 'إصدار إفادة' : 'Issue statement'}</button>`}</div></div>`).join('') : `<div class="text-[11.5px] text-slate-400 font-bold">${ar ? 'لا توجد طلبات مرفوضة.' : 'No declined orders.'}</div>`;
            return `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><div class="rounded-3xl bg-emerald-50 border-2 border-emerald-300 p-3 space-y-2"><div class="font-black text-emerald-900 text-sm"><i class="fa-solid fa-circle-check ml-1"></i>${ar ? 'صندوق القبول' : 'Accepted box'} (${acc.length})</div>${accHtml}</div><div class="rounded-3xl bg-rose-50 border-2 border-rose-300 p-3 space-y-2"><div class="font-black text-rose-900 text-sm"><i class="fa-solid fa-circle-xmark ml-1"></i>${ar ? 'صندوق الرفض بالشرح' : 'Declined box (with reasons)'} (${dec.length})</div>${decHtml}</div></div>`;
        }

        function renderDriverControlView() {
            const countEl = document.getElementById('activeQueueCount');
            if (countEl) countEl.textContent = currentLang === 'ar' ? `${requests.length} طلبات` : `${requests.length} Orders`;

            const listEl = document.getElementById('driverRequestsList');
            if (!listEl) return;

            if (viewRequestsForDriverList().length === 0) {
                listEl.innerHTML = `
                <div class="premium-card rounded-3xl p-8 text-center space-y-2">
                    <div class="w-14 h-14 rounded-2xl bg-cyan-50 text-cyan-600 flex items-center justify-center text-2xl mx-auto shadow-inner">
                        <i class="fa-solid fa-shield-check"></i>
                    </div>
                    <h4 class="font-black text-base">${currentLang === 'ar' ? 'النظام جاهز تماماً — 0 طلبات حالياً' : 'System Ready — 0 Active Orders'}</h4>
                    <p class="text-xs text-slate-500 max-w-md mx-auto">${currentLang === 'ar' ? 'لا توجد طلبات حالياً. سيظهر أي طلب جديد فوراً بملء شاشة الجوال.' : 'No trial or fake orders. Any new order will appear immediately in full-screen view.'}</p>
                </div>`;
                return;
            }

            listEl.innerHTML = supervisorBoxesHtml() + viewRequestsForDriverList().map(req => {
                const statusBadge = `<span class="px-3 py-1 rounded-xl text-xs font-black ${statusColor(req.status)}">${statusLabel(req.status)}</span>`;

                return `
                <div class="premium-card rounded-3xl p-5 border-2 ${req.status === 'pending' ? 'border-amber-400' : 'border-slate-200'} space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                        <div>
                            <div class="flex items-center gap-2">
                                <span class="font-mono font-black text-xs text-cyan-700">#${req.id}</span>
                                <span class="text-[11px] text-slate-400 font-mono">${req.requestedAt24}</span>
                                ${req.ratingStars > 0 ? `<span class="bg-amber-100 text-amber-800 text-[11px] font-black px-2 py-0.5 rounded-lg">${'★'.repeat(req.ratingStars)} (${req.ratingStars}/5)</span>` : ''}
                            </div>
                            <h4 class="font-black text-sm sm:text-base mt-1">${req.title}</h4>
                        </div>
                        ${statusBadge}
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-2xl border border-slate-100">
                        <div><span class="text-slate-400 block text-[10px]">${currentLang === 'ar' ? 'من (المرسل):' : 'From:'}</span><strong>${req.pickup}</strong></div>
                        <div><span class="text-slate-400 block text-[10px]">${currentLang === 'ar' ? 'إلى (المستلم):' : 'To:'}</span><strong class="text-cyan-900">${req.destination}</strong></div>
                    </div>
                    ${req.missionOrderNo ? `<div class="text-xs bg-sky-50 text-sky-900 p-2 rounded-xl border border-sky-200 font-black"><i class="fa-solid fa-file-signature ml-1"></i>${currentLang === 'ar' ? 'أمر المهمة رقم: ' : 'Mission order No.: '}${escHtml(req.missionOrderNo)}</div>` : ''}
                    ${req.optionalNote ? `<div class="text-xs bg-amber-50 text-amber-900 p-2.5 rounded-xl border border-amber-200 font-bold"><i class="fa-solid fa-comment-dots ml-1"></i>${req.optionalNote}</div>` : ''}
                    ${podLineHtml(req)}
                    ${requestControlHtml(req)}
                    <div class="flex flex-wrap items-center justify-between gap-2 pt-2">
                        <div class="flex items-center gap-2.5 text-xs font-extrabold">
                            ${getDriverAvatarHtml(req.driver, 'w-11 h-11')}
                            <div>
                                <span class="text-[10px] text-slate-400 block">${currentLang === 'ar' ? 'السائق والمركبة:' : 'Driver & Vehicle:'}</span>
                                <strong class="text-cyan-800 block">${req.driver}</strong>
                                <span class="text-[11px] text-slate-500">${req.vehicleLine || ''}</span>
                            </div>
                        </div>
                        <div class="flex items-center gap-2">
                            ${isVisitorReadOnly()
                                ? `<span class="text-[11px] text-slate-400 font-bold bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200"><i class="fa-solid fa-eye ml-1"></i>${currentLang === 'ar' ? 'وضع الاطلاع فقط' : 'View Only'}</span>`
                                : (req.status === 'pending' || req.status === 'declined_needs_supervisor')
                                ? `<span class="text-[11px] text-amber-800 font-black bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200"><i class="fa-solid fa-bell ml-1"></i>${currentLang === 'ar' ? 'يرنّ على أجهزة السائقين بملء الشاشة' : 'Ringing on drivers\' devices'}</span>`
                                : (req.status !== 'delivered' && !canActOnDriverRequest(req))
                                ? `<span class="text-[11px] text-slate-500 font-black bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200">${statusLabel(req.status)}</span>`
                                : req.status === 'accepted'
                                ? `<button type="button" onclick="driverGoToPickup('${req.id}')" class="bg-sky-600 hover:bg-sky-500 text-white text-xs font-black px-4 py-2 rounded-xl shadow cursor-pointer"><i class="fa-solid fa-play ml-1"></i>${currentLang === 'ar' ? 'بدء التوجه للاستلام' : 'Start heading to pickup'}</button>`
                                : req.status === 'en_route_er'
                                ? `<div class="flex flex-wrap gap-2"><button type="button" onclick="driverGoToPickup('${req.id}')" class="bg-sky-600 hover:bg-sky-500 text-white text-xs font-black px-4 py-2 rounded-xl shadow cursor-pointer"><i class="fa-solid fa-diamond-turn-right ml-1"></i>${currentLang === 'ar' ? 'الذهاب إلى جهة الاستلام' : 'Go to pickup'}</button><button type="button" onclick="driverArrivedPickup('${req.id}')" class="bg-violet-600 hover:bg-violet-500 text-white text-xs font-black px-4 py-2 rounded-xl shadow cursor-pointer"><i class="fa-solid fa-location-dot ml-1"></i>${currentLang === 'ar' ? 'تسجيل وصول' : 'I have arrived'}</button></div>`
                                : req.status === 'arrived_pickup'
                                ? `<div class="flex flex-wrap items-center gap-2"><span class="text-[11px] font-black text-violet-800 bg-violet-50 border border-violet-200 px-3 py-1.5 rounded-xl"><i class="fa-solid fa-hourglass-half ml-1"></i>${currentLang === 'ar' ? 'عدّاد الانتظار' : 'Waiting'} <b class="kah-wait font-mono" data-since="${req.arrivedPickupAtMs || 0}">00:00</b></span><button type="button" onclick="driverGoToDestination('${req.id}')" class="bg-sky-600 hover:bg-sky-500 text-white text-xs font-black px-4 py-2 rounded-xl shadow cursor-pointer"><i class="fa-solid fa-diamond-turn-right ml-1"></i>${currentLang === 'ar' ? 'الذهاب إلى جهة التسليم' : 'Go to destination'}</button></div>`
                                : req.status === 'en_route_dest'
                                ? `<div class="flex flex-wrap gap-2"><button type="button" onclick="driverGoToDestination('${req.id}')" class="bg-sky-600 hover:bg-sky-500 text-white text-xs font-black px-4 py-2 rounded-xl shadow cursor-pointer"><i class="fa-solid fa-map-location-dot ml-1"></i>${currentLang === 'ar' ? 'فتح خريطة التسليم' : 'Open destination map'}</button><button type="button" onclick="driverArrivedDestination('${req.id}')" class="bg-violet-600 hover:bg-violet-500 text-white text-xs font-black px-4 py-2 rounded-xl shadow cursor-pointer"><i class="fa-solid fa-location-dot ml-1"></i>${currentLang === 'ar' ? 'تسجيل الوصول للتسليم' : 'Confirm arrival at destination'}</button></div>`
                                : req.status === 'arrived_destination'
                                ? `<button type="button" onclick="markOrderDelivered('${req.id}')" class="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black px-4 py-2 rounded-xl shadow cursor-pointer"><i class="fa-solid fa-file-signature ml-1"></i>${currentLang === 'ar' ? 'إثبات استلام المستلم وإغلاق الطلب' : 'Capture proof and close order'}</button>`
                                : (String(activePermissionKey) === '4050'
                                    ? `<div class="flex flex-col items-end gap-1"><span class="text-[10.5px] font-black text-slate-500">${currentLang === 'ar' ? 'قيّم طالب الخدمة:' : 'Rate the requester:'}</span><div class="flex gap-1" dir="ltr">${[1, 2, 3, 4, 5].map(st => `<button type="button" ${req.requesterRatingStars > 0 ? 'disabled' : ''} onclick="rateRequester('${req.id}', ${st})" class="w-8 h-8 rounded-lg font-black ${req.requesterRatingStars >= st ? 'bg-amber-400 text-slate-950' : 'bg-slate-200 text-slate-500 hover:bg-amber-200'} ${req.requesterRatingStars > 0 ? 'cursor-not-allowed' : 'cursor-pointer'}">★</button>`).join('')}</div></div>`
                                    : (req.requesterRatingStars > 0 ? `<span class="bg-amber-100 text-amber-800 text-[11px] font-black px-2 py-0.5 rounded-lg">${currentLang === 'ar' ? 'تقييم السائق للطالب' : 'Driver→Requester'}: ${'★'.repeat(req.requesterRatingStars)}</span>` : ''))
                            }
                        </div>
                    </div>
                </div>`;
            }).join('');
        }

        function renderErRequesterView() {
            const card = document.getElementById('erActiveOrderCard');
            if (!card) return;
            const ownReqs = viewRequestsForRequester();
            if (ownReqs.length === 0) {
                card.innerHTML = `
                <div class="text-center py-8 space-y-2">
                    <div class="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center text-2xl mx-auto">
                        <i class="fa-solid fa-paper-plane"></i>
                    </div>
                    <h3 class="font-black text-base">${currentLang === 'ar' ? 'لا توجد طلبات نشطة حالياً (0 طلبات)' : 'No Active Orders (0 Orders)'}</h3>
                    <p class="text-xs text-slate-500">${isVisitorReadOnly() ? (currentLang === 'ar' ? 'أنت تتصفح البوابة بوضع الزائر (للاطلاع فقط).' : 'Browsing in Visitor Mode (View Only).') : (currentLang === 'ar' ? 'اضغط على «إنشاء طلب نقل جديد الآن» لرفع طلبك ومتابعته.' : 'Click "Submit New Transport Order Now" to create a request.')}</p>
                </div>`;
                return;
            }
            const req = ownReqs.find(r => r.id === selectedRequestId) || ownReqs[0];
            const isVisitor = isVisitorReadOnly();
            card.innerHTML = `
                <div class="space-y-4">
                    <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                        <div>
                            <span class="text-[11px] text-slate-400 font-bold">${currentLang === 'ar' ? 'متابعة طلب القسم الحالي' : 'Current Department Order'} (#${req.id})</span>
                            <h3 class="text-base sm:text-lg font-black mt-0.5">${req.title}</h3>
                            <p class="text-xs text-cyan-700 font-extrabold mt-0.5">${req.pickup} ← ${req.destination}</p>
                        </div>
                        <span class="bg-cyan-600 text-white text-xs font-black px-3.5 py-1.5 rounded-xl">
                            ${statusLabel(req.status)}
                        </span>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div class="p-4 rounded-2xl bg-cyan-50/70 border-2 border-cyan-500 flex items-center justify-between gap-3">
                            <div class="flex items-center gap-3">
                                ${getDriverAvatarHtml(req.driver, 'w-12 h-12')}
                                <div>
                                    <div class="text-[11px] text-cyan-800 font-extrabold">${currentLang === 'ar' ? 'السائق المتجه لاستلام طلبك:' : 'Assigned Driver:'}</div>
                                    <div class="text-sm font-black text-slate-950">${req.driver}</div>
                                    <div class="text-[10.5px] text-slate-600 font-bold">${req.vehicleLine || ''}</div>
                                </div>
                            </div>
                        </div>

                        <div class="p-4 rounded-2xl bg-amber-50/80 border border-amber-300 flex items-center justify-between">
                            <div>
                                <div class="text-[11px] text-amber-900 font-extrabold">${currentLang === 'ar' ? 'المدة المتوقعة للوصول:' : 'Expected Arrival Time:'}</div>
                                <div class="text-xl font-black ${req.etaUrgent ? 'text-rose-600' : 'text-amber-700'} mt-0.5">${fmtEta(req)}</div>
                            </div>
                        </div>
                    </div>

                    ${req.status === 'arrived_pickup' ? `<div class="p-3.5 rounded-2xl bg-violet-50 border-2 border-violet-400 flex items-center justify-between gap-3"><div class="text-sm font-black text-violet-900"><i class="fa-solid fa-location-dot ml-1"></i>${currentLang === 'ar' ? 'وصل السائق إليكم — يرجى تجهيز العينة/المريض' : 'The driver has arrived — please get ready'}</div><div class="text-xs font-black text-violet-800">${currentLang === 'ar' ? 'مدة الانتظار' : 'Waiting'} <b class="kah-wait font-mono text-base" data-since="${req.arrivedPickupAtMs || 0}">00:00</b></div></div>` : ''}
                    ${renderEscalationBox(req)}
                    ${podLineHtml(req)}
                    ${requestControlHtml(req)}
                    <!-- Service Rating Box (1 to 5 Stars) by Service Requester -->
                    ${(req.status === 'delivered' && String(activePermissionKey) !== '4050') ? `<div class="p-4 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-3">
                        <div>
                            <span class="bg-amber-400 text-slate-950 text-[10px] font-black px-2 py-0.5 rounded-md">⭐ ${currentLang === 'ar' ? 'تقييم الخدمة من قِبل طالب الخدمة' : 'Service Rating by Requester'}</span>
                            <h4 class="text-xs sm:text-sm font-black mt-1">${currentLang === 'ar' ? 'كيف تقيّم سرعة وجودة استجابة إدارة الحركة والمواصلات؟' : 'How do you rate the transport service speed & quality?'}</h4>
                        </div>
                        <div class="flex items-center gap-1.5" dir="ltr">
                            ${[1, 2, 3, 4, 5].map(st => `
                                <button type="button" ${(isVisitor || req.ratingStars > 0) ? 'disabled' : ''} onclick="rateRequestService('${req.id}', ${st})" class="w-9 h-9 rounded-xl font-black text-base transition ${(isVisitor || req.ratingStars > 0) ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'} ${req.ratingStars >= st ? 'bg-amber-400 text-slate-950 shadow-lg scale-105' : 'bg-slate-800 text-slate-400 hover:text-amber-300'}">★</button>
                            `).join('')}
                        </div>
                    </div>` : ''}
                </div>
            `;
        }

        function canManageDriverRosterSession() {
            const perm = permissionMatrix[String(activePermissionKey)] || {};
            return isAuthenticated && !isVisitorReadOnly() && Boolean(perm.canManageDrivers);
        }

        async function saveDriverRosterEntry(driver, changes, successTitle, successDetail) {
            if (!canManageDriverRosterSession() || !driver || !driver.id) {
                showToast('لا تملك صلاحية إدارة السائقين', '', 'fa-lock', 'rose');
                renderAll();
                return false;
            }
            if (!isFirebaseCloudActive || !firestoreDb) {
                showToast('تعذّر الاتصال بقاعدة البيانات', 'لم يتم حفظ التعديل. تحقق من الاتصال ثم أعد المحاولة.', 'fa-triangle-exclamation', 'amber');
                renderAll();
                return false;
            }
            const next = Object.assign({}, driver, changes || {});
            const payload = {
                id: String(driver.id),
                name: String(next.name || '').slice(0, 80),
                enName: String(next.enName || '').slice(0, 100),
                shift: String(next.shift || '').slice(0, 80),
                available: Boolean(next.available),
                vehicleLine: String(next.vehicleLine || '').slice(0, 160),
                updatedAtMs: Date.now(),
                updatedBy: String(activeStaffMember ? activeStaffMember.arName : '').slice(0, 100)
            };
            try {
                await firestoreDb.collection('kah_driver_roster').doc(payload.id).set(payload);
                Object.assign(driver, changes || {});
                renderAll();
                showToast(successTitle || 'تم حفظ بيانات السائق ✓', successDetail || driver.name, 'fa-user-check', 'teal');
                return true;
            } catch (e) {
                reportCloudError('حفظ بيانات السائق', e);
                renderAll();
                return false;
            }
        }

        function assignManualVehicleToDriver(driverId, val) {
            if (!canManageDriverRosterSession()) {
                if (isVisitorReadOnly()) showVisitorReadOnlyAlert();
                else showToast('لا تملك صلاحية إدارة السائقين', '', 'fa-lock', 'rose');
                renderAll();
                return;
            }
            const d = driversRoster.find(x => x.id === driverId);
            if (!d || typeof val !== 'string' || val.length > 160) return;
            saveDriverRosterEntry(d, { vehicleLine: val },
                'تم حفظ تخصيص المركبة ✓', `${d.name} ← ${val}`);
        }

        function toggleDriverDutyStatus(driverId) {
            if (!canManageDriverRosterSession()) {
                if (isVisitorReadOnly()) showVisitorReadOnlyAlert();
                else showToast('لا تملك صلاحية إدارة السائقين', '', 'fa-lock', 'rose');
                renderAll();
                return;
            }
            const d = driversRoster.find(x => x.id === driverId);
            if (!d) return;
            saveDriverRosterEntry(d, { available: !d.available },
                'تم تحديث حالة السائق ✓', d.name);
        }

        function toggleFleetVehicleStatus(lineNum) {
            if (isVisitorReadOnly()) { showVisitorReadOnlyAlert(); return; }
            const next = fleetAvailabilityStatus(lineNum) === 'available' ? 'unavailable' : 'available';
            setFleetAvailabilityStatus(lineNum, next);
        }

        function renderAdminView() {
            const isVisitor = isVisitorReadOnly();
            const perm = permissionMatrix[activePermissionKey] || {};
            const canEditDrivers = canManageDriverRosterSession();
            const canEditFleet = Boolean(perm.canManageFleet) && isAuthenticated && !isVisitor;

            document.getElementById('kpiTotalVehicles').textContent = `${fleetVehicles.filter(v => fleetAvailabilityStatus(v.line) === 'available').length} / 16`;
            document.getElementById('kpiTotalDrivers').textContent = `${driversRoster.filter(d => d.available).length} / 10`;
            document.getElementById('kpiTotalRequests').textContent = String(requests.length);

            const ratedReqs = requests.filter(r => r.ratingStars > 0);
            const avg = ratedReqs.length > 0
                ? (ratedReqs.reduce((acc, r) => acc + r.ratingStars, 0) / ratedReqs.length).toFixed(1)
                : '5.0';
            const avgEl = document.getElementById('kpiAvgRating');
            if (avgEl) avgEl.textContent = `${avg} ★`;

            // Fix #15: Populate Permanent Archive Table
            const archBadge = document.getElementById('archiveTotalBadge');
            if (archBadge) archBadge.textContent = `${requests.length} طلب`;
            const archBody = document.getElementById('permanentArchiveTableBody');
            if (archBody) {
                if (requests.length === 0) {
                    archBody.innerHTML = `<tr><td colspan="7" class="py-6 text-center text-slate-400 font-bold">لا توجد طلبات مسجلة في السجل الدائم حالياً (0 طلبات).</td></tr>`;
                } else {
                    archBody.innerHTML = requests.map(r => `
                        <tr class="hover:bg-slate-50/80">
                            <td class="py-2.5 px-3 font-mono font-black text-cyan-800">#${sanitizeHtmlInput(r.id)}</td>
                            <td class="py-2.5 px-3 font-mono text-[11px] text-slate-500">${sanitizeHtmlInput(r.requestedAt24)}</td>
                            <td class="py-2.5 px-3 font-black">${sanitizeHtmlInput(r.title)}</td>
                            <td class="py-2.5 px-3 text-[11px] font-bold">${sanitizeHtmlInput(r.pickup)} ← ${sanitizeHtmlInput(r.destination)}</td>
                            <td class="py-2.5 px-3 text-[11px] font-bold text-cyan-900">${sanitizeHtmlInput(r.driver)}<br><span class="text-slate-500">${sanitizeHtmlInput(r.vehicleLine || '')}</span></td>
                            <td class="py-2.5 px-3 text-[11px] font-extrabold text-indigo-700">${sanitizeHtmlInput(r.acceptedByActor || r.createdByActor || 'النظام')}</td>
                            <td class="py-2.5 px-3 font-black">
                                <span class="px-2 py-0.5 rounded-lg text-[10.5px] ${r.status === 'delivered' ? 'bg-emerald-100 text-emerald-800' : r.status === 'pending' ? 'bg-amber-100 text-amber-800' : 'bg-cyan-100 text-cyan-800'}">
                                    ${statusLabel(r.status)}
                                </span>
                                ${r.ratingStars > 0 ? `<span class="text-amber-500 mr-1">${'★'.repeat(r.ratingStars)}</span>` : ''}
                            </td>
                        </tr>
                    `).join('');
                }
            }

            const availVehicles = fleetVehicles.filter(v => fleetAvailabilityStatus(v.line) === 'available');

            document.getElementById('driversTableBody').innerHTML = driversRoster.map((d, i) => {
                const vOpts = availVehicles.map(v => {
                    const lbl = `سطر ${v.line}: ${v.name} ${v.type} (${v.plate})`;
                    return `<option value="${lbl}" ${d.vehicleLine === lbl ? 'selected' : ''}>${lbl}</option>`;
                }).join('');
                const decodedPhone = getAuthorizedDriverPhone(d);
                const canThisUserUploadDriverPhoto = (activePermissionKey === '1020' || activePermissionKey === '2030' || activePermissionKey === '1010' || (activePermissionKey === '4050' && activeStaffMember && activeStaffMember.driverId === d.id));

                return `
                <tr class="hover:bg-slate-50/80">
                    <td class="py-3 px-4 font-mono font-bold text-slate-400">${i + 1}</td>
                    <td class="py-3 px-4">
                        <div class="flex items-center gap-2.5">
                            ${d.photo ? `<img src="${d.photo}" class="w-11 h-11 rounded-xl object-cover border-2 border-cyan-500 shadow shrink-0">` : `<div class="w-11 h-11 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center font-black border border-cyan-200"><i class="fa-solid fa-car-side"></i></div>`}
                            <div>
                                <div class="font-black">${currentLang === 'ar' ? d.name : d.enName}</div>
                                ${canThisUserUploadDriverPhoto ? `
                                <button type="button" onclick="openDriverPhotoPicker('${d.id}')" class="text-[10px] text-cyan-700 hover:underline font-extrabold flex items-center gap-1 mt-0.5 cursor-pointer">
                                    <i class="fa-solid fa-camera"></i>
                                    <span>${currentLang === 'ar' ? 'رفع صورتي الشخصية' : 'Upload My Photo'}</span>
                                </button>` : ''}
                            </div>
                        </div>
                    </td>
                    <td class="py-3 px-4 font-bold text-slate-600">${d.shift}</td>
                    <td class="py-3 px-4">
                        ${(!isVisitor && decodedPhone.indexOf('•') < 0) ? `
                        <div class="flex items-center gap-1.5 font-mono font-bold">
                            <a href="tel:${decodedPhone}" class="text-cyan-700 hover:underline" dir="ltr">${decodedPhone}</a>
                            <a href="https://wa.me/966${decodedPhone.substring(1)}" target="_blank" rel="noopener noreferrer" class="text-emerald-600 text-sm"><i class="fa-brands fa-whatsapp"></i></a>
                        </div>` : `<span class="text-slate-400 font-mono text-xs" dir="ltr"><i class="fa-solid fa-lock text-[9px]"></i> 05•••••••• (${currentLang === 'ar' ? 'يظهر وقت نوبته' : 'shown during shift'})</span>`}
                    </td>
                    <td class="py-3 px-4">
                        <select ${(!canEditDrivers || isVisitor) ? 'disabled' : ''} onchange="assignManualVehicleToDriver('${d.id}', this.value)" class="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-extrabold text-slate-900 ${(!canEditDrivers || isVisitor) ? 'opacity-70 cursor-not-allowed' : ''}">
                            ${vOpts}
                        </select>
                    </td>
                    <td class="py-3 px-4">
                        <button type="button" ${(!canEditDrivers || isVisitor) ? 'disabled' : ''} onclick="toggleDriverDutyStatus('${d.id}')" class="px-3 py-1.5 rounded-xl text-xs font-black ${(!canEditDrivers || isVisitor) ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'} ${d.available ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}">
                            ${d.available ? (currentLang === 'ar' ? 'متاح في النوبة ✓' : 'Available ✓') : (currentLang === 'ar' ? 'خارج النوبة' : 'Off Duty')}
                        </button>
                    </td>
                </tr>`;
            }).join('');

            try { const fs = document.getElementById('fleetSummaryBox'); if (fs) fs.innerHTML = fleetSummaryHtml(); } catch (e) {}
            document.getElementById('fleetTableBody').innerHTML = fleetVehicles.map(v => `
                <tr class="hover:bg-slate-50/80">
                    <td class="py-3 px-4 font-mono font-black text-cyan-800">${currentLang === 'ar' ? `سطر ${v.line}` : `Line ${v.line}`}</td>
                    <td class="py-3 px-4 font-black">${v.name}</td>
                    <td class="py-3 px-4">${fleetHealthCell(v)}</td>
                    <td class="py-3 px-4 font-bold text-slate-600">${v.type}</td>
                    <td class="py-3 px-4 font-mono font-bold text-slate-600">${v.model}</td>
                    <td class="py-3 px-4">
                        <div class="saudi-plate">
                            <div class="saudi-plate-ksa"><span>🇸🇦</span><span>KSA</span></div>
                            <span class="font-mono font-black text-sm text-slate-950 tracking-wider">${v.plate}</span>
                        </div>
                    </td>
                    <td class="py-3 px-4 min-w-[210px]">${vehicleInfoCell(v)}</td>
                    <td class="py-3 px-4">${fleetAvailabilityControl(v, canEditFleet && !isVisitor)}</td>
                </tr>
            `).join('');
        }

        // =================================================================
        // 13. WADDIHA MAP EXPERIENCE — OSM STREET + ESRI IMAGERY / TOPO
        // The existing GPS and Firestore tracking pipeline remains unchanged.
        // =================================================================
        let driverMapInstance = null;
        let requesterMapInstance = null;
        let driverTileLayer = null;
        let requesterTileLayer = null;
        let activeMapStyle = 'street';

        // Basemap sources and visible attribution. Keep provider credits visible.
        const LICENSED_MAP_TILES = {
            street: {
                url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
                maxZoom: 19,
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'
            },
            satellite: {
                url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
                maxZoom: 19,
                attribution: 'Sources: <a href="https://www.esri.com/" target="_blank" rel="noopener">Esri</a>, DigitalGlobe, GeoEye, i-cubed, USDA FSA, USGS, AEX, Getmapping, Aerogrid, IGN, IGP, swisstopo, and the GIS User Community'
            },
            topo: {
                url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
                maxZoom: 19,
                attribution: 'Sources: <a href="https://www.esri.com/" target="_blank" rel="noopener">Esri</a>, DeLorme, HERE, TomTom, Intermap, increment P Corp., GEBCO, USGS, FAO, NPS, NRCAN, GeoBase, IGN, Kadaster NL, Ordnance Survey, Esri Japan, METI, swisstopo, MapmyIndia, and the GIS User Community'
            }
        };

        // Cycle order is chosen so the first tap from the default street map opens satellite imagery.
        const WADDIHA_MAP_STYLE_ORDER = ['street', 'satellite', 'topo'];
        const WADDIHA_MAP_STYLE_LABELS = {
            street: { ar: 'خريطة الشوارع', en: 'Street map' },
            satellite: { ar: 'قمر صناعي', en: 'Satellite' },
            topo: { ar: 'خريطة تضاريس', en: 'Topographic' }
        };

        function createWaddihaTileLayer(styleKey) {
            const cfg = LICENSED_MAP_TILES[styleKey] || LICENSED_MAP_TILES.street;
            return L.tileLayer(cfg.url, {
                maxZoom: cfg.maxZoom,
                attribution: cfg.attribution,
                updateWhenIdle: true,
                keepBuffer: 3,
                className: 'waddiha-map-tiles'
            });
        }

        function createWaddihaMap(containerId, center, zoom) {
            const map = L.map(containerId, {
                zoomControl: false,
                preferCanvas: true,
                zoomSnap: 0.5,
                wheelDebounceTime: 45,
                tap: true,
                worldCopyJump: true
            }).setView(center, zoom);
            L.control.zoom({ position: 'bottomright' }).addTo(map);
            L.control.scale({ position: 'bottomleft', metric: true, imperial: false, maxWidth: 110 }).addTo(map);
            return map;
        }

        function addWaddihaRoute(map, points) {
            // Soft underlay + animated cyan route dash for better contrast on both map styles.
            L.polyline(points, {
                color: '#082f49', weight: 10, opacity: 0.16,
                lineCap: 'round', lineJoin: 'round', interactive: false
            }).addTo(map);
            L.polyline(points, {
                color: '#0ea5e9', weight: 4.5, opacity: 0.98,
                dashArray: '9 11', lineCap: 'round', lineJoin: 'round',
                className: 'waddiha-map-route'
            }).addTo(map);
        }

        function updateMapLayerButtonLabels() {
            const currentIndex = WADDIHA_MAP_STYLE_ORDER.indexOf(activeMapStyle);
            const nextStyle = WADDIHA_MAP_STYLE_ORDER[(currentIndex + 1) % WADDIHA_MAP_STYLE_ORDER.length];
            const label = WADDIHA_MAP_STYLE_LABELS[nextStyle][currentLang === 'ar' ? 'ar' : 'en'];
            ['mapLayerBtnLabel', 'erMapLayerBtnLabel', 'liveMapLayerBtnLabel'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.textContent = label;
            });
        }

        function replaceMapBaseLayer(map, oldLayer) {
            if (!map) return null;
            try { if (oldLayer) map.removeLayer(oldLayer); } catch (e) {}
            return createWaddihaTileLayer(activeMapStyle).addTo(map);
        }

        function initRealMaps() {
            if (typeof L === 'undefined') return;
            const pinIcon = (bg, emoji) => L.divIcon({
                className: 'waddiha-leaflet-marker',
                html: `<div class="custom-map-pin waddiha-place-pin" style="width:42px;height:42px;background:${bg};color:#fff;font-size:19px;">${emoji}</div>`,
                iconSize: [42, 42],
                iconAnchor: [21, 21],
                popupAnchor: [0, -18]
            });

            const hospitalPos = [21.4422, 39.2114];
            const driverCarPos = [21.4408, 39.2130];
            const poisonPos = [21.4385, 39.2152];

            if (document.getElementById('driverLeafletMap') && !driverMapInstance) {
                driverMapInstance = createWaddihaMap('driverLeafletMap', driverCarPos, 15);
                driverTileLayer = createWaddihaTileLayer(activeMapStyle).addTo(driverMapInstance);
                L.marker(hospitalPos, { icon: pinIcon('#0f172a', '🏥'), title: 'مستشفى الملك عبدالعزيز بجدة' })
                    .addTo(driverMapInstance).bindPopup('<b>مستشفى الملك عبدالعزيز بجدة</b>', { className: 'waddiha-map-popup' });
                if (myGpsPos) placeMyMarker();
                L.marker(poisonPos, { icon: pinIcon('#7c3aed', '☣️'), title: 'مركز السموم والكيمياء الطبية' })
                    .addTo(driverMapInstance).bindPopup('<b>مركز السموم والكيمياء الطبية</b>', { className: 'waddiha-map-popup' });
                addWaddihaRoute(driverMapInstance, [hospitalPos, poisonPos]);
                if (myGpsPos) driverMapInstance.setView(myGpsPos, 16);
            }

            if (document.getElementById('requesterLeafletMap') && !requesterMapInstance) {
                requesterMapInstance = createWaddihaMap('requesterLeafletMap', driverCarPos, 15);
                requesterTileLayer = createWaddihaTileLayer(activeMapStyle).addTo(requesterMapInstance);
                L.marker(hospitalPos, { icon: pinIcon('#dc2626', '🏥'), title: 'قسم الطوارئ - مستشفى الملك عبدالعزيز' })
                    .addTo(requesterMapInstance).bindPopup('<b>قسم الطوارئ - مستشفى الملك عبدالعزيز</b>', { className: 'waddiha-map-popup' });
                window.requesterDemoCar = L.marker(driverCarPos, { icon: pinIcon('#0284c7', '🚗'), title: 'سيارة السائق المناوب' })
                    .addTo(requesterMapInstance).bindPopup('<b>🚗 سيارة السائق المناوب</b>', { className: 'waddiha-map-popup' });
                L.marker(poisonPos, { icon: pinIcon('#7c3aed', '☣️'), title: 'مركز السموم والكيمياء الطبية' })
                    .addTo(requesterMapInstance).bindPopup('<b>مركز السموم والكيمياء الطبية</b>', { className: 'waddiha-map-popup' });
                addWaddihaRoute(requesterMapInstance, [hospitalPos, driverCarPos, poisonPos]);
            }
            updateMapLayerButtonLabels();
        }

        function switchMapTileLayer() {
            initRealMaps();
            const currentIndex = WADDIHA_MAP_STYLE_ORDER.indexOf(activeMapStyle);
            activeMapStyle = WADDIHA_MAP_STYLE_ORDER[(currentIndex + 1) % WADDIHA_MAP_STYLE_ORDER.length];
            driverTileLayer = replaceMapBaseLayer(driverMapInstance, driverTileLayer);
            requesterTileLayer = replaceMapBaseLayer(requesterMapInstance, requesterTileLayer);
            liveTileLayer = replaceMapBaseLayer(liveMap, liveTileLayer);
            updateMapLayerButtonLabels();
        }

        // ===== موقع السائق التلقائي: بعد الدخول مباشرة يصبح «متصل الآن» ويُحدَّد موقعه على الخريطة =====
        let driverCarMarker = null, myGpsPos = null, geoWatchId = null, geoLoginTag = -1, geoFirstFix = false, geoDeniedShown = false;
        // أيقونة «موقعي» حسب الدور: السائق = سيارة، منسوبو الإدارة = شخص بزي رسمي
        let myMarkerRole = '';
        function meIsDriver() { return String(activePermissionKey) === '4050'; }
        function meIcon() {
            const drv = meIsDriver();
            const ico = drv ? 'fa-car-side' : 'fa-user-tie';
            const bg = drv ? 'linear-gradient(145deg,#0ea5e9,#0369a1)' : 'linear-gradient(145deg,#0f766e,#0f172a)';
            return L.divIcon({ className: '', html: `<div class="me-car-pin"><span class="me-ring"></span><div class="custom-map-pin" style="width:44px;height:44px;background:${bg};color:#fff;font-size:19px;border:3px solid #fff;box-shadow:0 4px 12px rgba(2,6,23,.35)"><i class="fa-solid ${ico}"></i></div></div>`, iconSize: [44, 44], iconAnchor: [22, 22] });
        }
        function mePopupHtml(acc) {
            const ar = currentLang === 'ar'; const drv = meIsDriver();
            const ttl = drv ? (ar ? 'موقع سيارتك الآن' : 'Your car now') : (ar ? 'موقعك الآن' : 'You are here');
            return '<b>' + ttl + '</b><br>' + (activeStaffMember ? escHtml(hrPlainName ? hrPlainName(activeStaffMember.arName) : activeStaffMember.arName) : '') + (acc != null ? '<br><span style="font-size:11px">' + (ar ? 'الدقة ±' : 'Accuracy ±') + Math.round(acc || 0) + (ar ? ' م' : ' m') + '</span>' : '');
        }
        function placeMyMarker(acc) {
            if (typeof L === 'undefined' || !driverMapInstance || !myGpsPos) return;
            const rk = String(activePermissionKey);
            if (!driverCarMarker) { driverCarMarker = L.marker(myGpsPos, { icon: meIcon(), zIndexOffset: 1000 }).addTo(driverMapInstance).bindPopup(mePopupHtml(acc)); myMarkerRole = rk; return; }
            driverCarMarker.setLatLng(myGpsPos);
            if (myMarkerRole !== rk) { driverCarMarker.setIcon(meIcon()); myMarkerRole = rk; }
            try { driverCarMarker.setPopupContent(mePopupHtml(acc)); } catch (e) {}
        }
        function startDriverAutoLocation() {
            const tag = window.__kahLoginAt || 1; if (geoLoginTag === tag) return; geoLoginTag = tag;
            if (receivesOrders()) { try { renderAcceptSwitch(); updateNetworkStatusBanner(navigator.onLine !== false); } catch (e) {} }
            if (!navigator.geolocation) return;
            geoFirstFix = false; geoDeniedShown = false;
            try { if (geoWatchId !== null) navigator.geolocation.clearWatch(geoWatchId); } catch (e) {}
            try { geoWatchId = navigator.geolocation.watchPosition(onDriverGps, onDriverGpsErr, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 }); } catch (e) {}
        }
        function onDriverGps(pos) {
            if (!pos || !pos.coords) return;
            myGpsPos = [pos.coords.latitude, pos.coords.longitude];
            try { waddihaGeoAccuracy = Number(pos.coords.accuracy); } catch (e) { waddihaGeoAccuracy = null; }
            try { pushMyLocation(myGpsPos[0], myGpsPos[1], pos.coords.accuracy); } catch (e) {}
            try { initRealMaps(); } catch (e) {}
            const ar = currentLang === 'ar';
            placeMyMarker(pos.coords.accuracy);
            if (!geoFirstFix) {
                geoFirstFix = true;
                if (driverMapInstance) { try { driverMapInstance.invalidateSize(); driverMapInstance.setView(myGpsPos, 16); } catch (e) {} }
                showToast(ar ? '📍 تم تحديد موقعك على الخريطة' : '📍 Your location is on the map', ar ? (meIsDriver() ? 'يتحدّث موقع سيارتك تلقائياً أثناء فتح المنصة.' : 'يتحدّث موقعك تلقائياً أثناء فتح المنصة.') : 'Updates automatically while the platform is open.', 'fa-location-dot', 'teal');
            }
        }
        function onDriverGpsErr(e) {
            if (geoDeniedShown) return;
            geoDeniedShown = true;
            waddihaGeoAccuracy = null;
            const code = e && Number(e.code || 0);
            const ar = currentLang === 'ar';
            const title = code === 1 ? (ar ? 'صلاحية الموقع مقفلة' : 'Location permission is blocked')
                : code === 2 ? (ar ? 'تعذّر تحديد موقع الجهاز' : 'Device location unavailable')
                : code === 3 ? (ar ? 'انتهت مهلة تحديد الموقع' : 'Location request timed out')
                : (ar ? 'تعذّر تحديد الموقع' : 'Could not determine location');
            const body = code === 1
                ? (ar ? 'فعّل الموقع الدقيق لهذا الموقع من إعدادات الآيفون: الخصوصية والأمان ← خدمات الموقع، ثم إعدادات Safari/الموقع.' : 'Enable Precise Location for this site in iPhone Location Services and Safari website settings.')
                : code === 2
                    ? (ar ? 'تأكد من تشغيل خدمات الموقع وGPS، ثم أعد المحاولة.' : 'Turn on Location Services and GPS, then retry.')
                    : (ar ? 'تأكد من وجود اتصال ورؤية مفتوحة للسماء، ثم اضغط تحديث موقعي.' : 'Check connectivity and GPS reception, then tap Update My Location.');
            try { showToast(title, body, 'fa-location-crosshairs', 'amber'); } catch (err) {}
        }
        function stopDriverAutoLocation() {
            try { if (geoWatchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(geoWatchId); } catch (e) {}
            geoWatchId = null; geoLoginTag = -1; geoFirstFix = false;
            myGpsPos = null; try { if (driverCarMarker) driverCarMarker.remove(); } catch (e) {} driverCarMarker = null; myMarkerRole = '';
        }


        // ===== المتابعة الحية للمواقع: السائقون وطالبو الخدمة ← الإدارة (المدير ومساعده) =====
        // السائق: يُنشر موقعه لطالبي الخدمة والإدارة — طالب الخدمة (المدير المناوب): يُنشر موقعه للإدارة فقط
        const LOC_FRESH_MS = 15 * 60000;
        let locLastPush = { t: 0, lat: 0, lng: 0 }, lastIdleLocationDeleteAt = 0, reqGeoWatch = null, reqGpsPos = null, reqMeMarker = null, reqLocTag = -1;
        let locReqUnsub = null, reqDrvMarkers = {}, liveMap = null, liveMarkers = {}, liveUnsub = null, liveRows = [], liveTileLayer = null;
        function locRole() { return String(activePermissionKey); }
        function locShares() { const rk = locRole(); return isAuthenticated && !isVisitorReadOnly() && (rk === '4050' || rk === '3040'); }
        function locDist(a, b, c, d) { const R = 6371000, r = x => x * Math.PI / 180; const s = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(s)); }
        function pushMyLocation(lat, lng, acc, force) {
            if (!locShares() || !firestoreDb || typeof lat !== 'number' || typeof lng !== 'number') return;
            const uid = hrUid(); if (!uid) return;
            const rk = locRole();
            const hasActiveMission = rk === '4050' && (requests || []).some(r => r && r.driverUid === uid && isActiveTransportStatus(r.status));
            if (rk === '4050' && !acceptingOrders && !hasActiveMission) {
                if (Date.now() - lastIdleLocationDeleteAt > 60000) {
                    lastIdleLocationDeleteAt = Date.now();
                    try { firestoreDb.collection('kah_locations').doc(uid).delete().catch(() => {}); } catch (e) {}
                }
                return;
            }
            const now = Date.now(); const moved = locLastPush.t ? locDist(locLastPush.lat, locLastPush.lng, lat, lng) : 1e9;
            if (!force && ((now - locLastPush.t < 20000 && moved < 40) || now - locLastPush.t < 5000)) return;
            locLastPush = { t: now, lat, lng };
            const doc = { uid, accId: (kahMyProf && kahMyProf.accId) || (activeStaffMember && activeStaffMember.id) || '', name: hrPlainName(activeStaffMember && activeStaffMember.arName) || '', roleKey: rk,
                lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, acc: Math.round(acc || 0), atMs: now, online: rk === '4050' ? (!!acceptingOrders || hasActiveMission) : true };
            firestoreDb.collection('kah_locations').doc(uid).set(doc).catch(() => {});
            if (rk === '4050') { // يظهر موقع السائق لطالب الخدمة على طلبه النشط فقط
                try {
                    const myDriverId = activeStaffMember && activeStaffMember.driverId;
                    (requests || []).filter(r => r && myDriverId && r.driverId === myDriverId && r.driverUid === uid && ['en_route_er', 'arrived_pickup', 'en_route_dest', 'arrived_destination', 'in_transit'].includes(r.status))
                        .forEach(r => { firestoreDb.collection('kah_requests').doc(r.id).update({ drvLoc: { lat: doc.lat, lng: doc.lng, atMs: now } }).catch(() => {}); });
                } catch (e) {}
            }
        }
        function locStatusChanged() { if (locRole() === '4050' && myGpsPos) pushMyLocation(myGpsPos[0], myGpsPos[1], 0, true); }
        function markLocationOffline() {
            try {
                const uid = hrUid();
                if (uid && firestoreDb) {
                    const hasMission = String(activePermissionKey) === '4050' && (requests || []).some(r => r && r.driverUid === uid && isActiveTransportStatus(r.status));
                    if (String(activePermissionKey) === '4050' && !hasMission) firestoreDb.collection('kah_locations').doc(uid).delete().catch(() => {});
                    else firestoreDb.collection('kah_locations').doc(uid).update({ online: false, atMs: Date.now() }).catch(() => {});
                }
            } catch (e) {}
            locLastPush = { t: 0, lat: 0, lng: 0 };
        }
        // ---- طالب الخدمة: تحديد موقعه تلقائياً + رؤية سيارات السائقين على خريطته ----
        function startRequesterLocation() {
            const tag = window.__kahLoginAt || 1; if (reqLocTag === tag) return; reqLocTag = tag;
            if (navigator.geolocation) {
                try { if (reqGeoWatch !== null) navigator.geolocation.clearWatch(reqGeoWatch); } catch (e) {}
                try { reqGeoWatch = navigator.geolocation.watchPosition(onRequesterGps, onRequesterGpsErr, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 }); } catch (e) {}
            }
            try { if (locReqUnsub) locReqUnsub(); } catch (e) {}
            locReqUnsub = null;
            try { renderRequesterDrivers(extDriverRows()); } catch (e) {} // موقع السائق المكلّف بطلبات القسم فقط — يُقرأ من الطلب نفسه
        }
        function stopRequesterLocation() {
            try { if (reqGeoWatch !== null && navigator.geolocation) navigator.geolocation.clearWatch(reqGeoWatch); } catch (e) {}
            try { if (locReqUnsub) locReqUnsub(); } catch (e) {}
            reqGeoWatch = null; locReqUnsub = null; reqLocTag = -1;
            try { Object.values(reqDrvMarkers).forEach(m => m.remove()); } catch (e) {} reqDrvMarkers = {};
            try { if (reqMeMarker) reqMeMarker.remove(); } catch (e) {} reqMeMarker = null;
        }
        function onRequesterGps(pos) {
            if (!pos || !pos.coords) return; reqGpsPos = [pos.coords.latitude, pos.coords.longitude];
            pushMyLocation(reqGpsPos[0], reqGpsPos[1], pos.coords.accuracy);
            try { initRealMaps(); } catch (e) {}
            if (typeof L === 'undefined' || !requesterMapInstance) return;
            const ar = currentLang === 'ar';
            if (!reqMeMarker) {
                reqMeMarker = L.marker(reqGpsPos, { icon: L.divIcon({ className: '', html: '<div class="custom-map-pin" style="width:38px;height:38px;background:#dc2626;color:#fff;font-size:17px;">🧑‍⚕️</div>', iconSize: [38, 38], iconAnchor: [19, 19] }) })
                    .addTo(requesterMapInstance).bindPopup('<b>' + (ar ? 'موقعك الآن' : 'You are here') + '</b>');
            } else reqMeMarker.setLatLng(reqGpsPos);
        }
        let reqGeoDeniedShown = false;
        function onRequesterGpsErr(e) {
            if (reqGeoDeniedShown) return;
            reqGeoDeniedShown = true;
            const code = e && Number(e.code || 0), ar = currentLang === 'ar';
            const title = code === 1 ? (ar ? 'صلاحية الموقع مقفلة' : 'Location permission is blocked') : (ar ? 'تعذّر تحديد موقعك' : 'Could not determine your location');
            const body = code === 1
                ? (ar ? 'اسمح للمنصة بالموقع الدقيق من إعدادات الآيفون ثم أعد المحاولة.' : 'Allow Precise Location for this site in iPhone settings, then retry.')
                : (ar ? 'شغّل خدمات الموقع واضغط تحديث موقعي مرة أخرى.' : 'Enable Location Services and tap Update My Location again.');
            try { showToast(title, body, 'fa-location-crosshairs', 'amber'); } catch (err) {}
        }
        function liveCarIcon(on, big) { const s = big ? 44 : 40; return L.divIcon({ className: '', html: `<div class="me-car-pin" style="width:${s}px;height:${s}px">${on ? '<span class="me-ring"></span>' : ''}<div class="custom-map-pin" style="width:${s}px;height:${s}px;background:${on ? '#0284c7' : '#64748b'};color:#fff;font-size:${big ? 20 : 18}px;">🚗</div></div>`, iconSize: [s, s], iconAnchor: [s / 2, s / 2] }); }
        function liveAgo(ms) { const m = Math.max(0, Math.round((Date.now() - (ms || 0)) / 60000)); const ar = currentLang === 'ar'; return m < 1 ? (ar ? 'الآن' : 'now') : (ar ? `منذ ${m} د` : `${m} min ago`); }
        const EXT_ACTIVE = ['accepted', 'en_route_er', 'arrived_pickup', 'en_route_dest', 'arrived_destination', 'in_transit'];
        function extDriverRows() {
            const now = Date.now();
            return (requests || []).filter(r => r && EXT_ACTIVE.includes(r.status) && r.drvLoc && typeof r.drvLoc.lat === 'number' && now - (r.drvLoc.atMs || 0) < LOC_FRESH_MS)
                .map(r => ({ uid: 'req_' + r.id, name: hrPlainName(r.driver || ''), lat: r.drvLoc.lat, lng: r.drvLoc.lng, atMs: r.drvLoc.atMs, online: true, mine: true, reqId: r.id }));
        }
        function renderRequesterDrivers(rows) {
            try { initRealMaps(); } catch (e) {}
            if (typeof L === 'undefined' || !requesterMapInstance) return;
            const ar = currentLang === 'ar'; const now = Date.now(); const keep = {};
            const myOrder = (requests || []).find(r => activeStaffMember && r.createdByActor === activeStaffMember.arName && ['accepted', 'en_route_er', 'arrived_pickup', 'en_route_dest', 'arrived_destination', 'in_transit'].includes(r.status) && r.driver);
            rows.filter(d => d && d.online && now - (d.atMs || 0) < LOC_FRESH_MS && typeof d.lat === 'number').forEach(d => {
                keep[d.uid] = 1; const mine = d.mine || (myOrder && samePerson(hrPlainName(myOrder.driver), d.name));
                const html = `<b>🚗 ${escHtml(d.name)}</b>${mine ? `<br><span style="color:#0369a1;font-weight:800">${ar ? 'السائق المتجه لطلبك' : 'Your driver'}${d.reqId ? ' #' + escHtml(d.reqId) : ''}</span>` : ''}<br><span style="font-size:11px">${ar ? 'آخر تحديث' : 'Updated'}: ${liveAgo(d.atMs)}</span>`;
                if (reqDrvMarkers[d.uid]) { reqDrvMarkers[d.uid].setLatLng([d.lat, d.lng]); reqDrvMarkers[d.uid].setIcon(liveCarIcon(true, mine)); reqDrvMarkers[d.uid].setPopupContent(html); }
                else reqDrvMarkers[d.uid] = L.marker([d.lat, d.lng], { icon: liveCarIcon(true, mine) }).addTo(requesterMapInstance).bindPopup(html);
            });
            Object.keys(reqDrvMarkers).forEach(k => { if (!keep[k]) { try { reqDrvMarkers[k].remove(); } catch (e) {} delete reqDrvMarkers[k]; } });
            if (Object.keys(keep).length && window.requesterDemoCar) { try { window.requesterDemoCar.remove(); } catch (e) {} window.requesterDemoCar = null; }
        }
        // ---- الإدارة: الخريطة الحية لكل السائقين وطالبي الخدمة ----
        function openLiveMapModal() {
            if (!isDirectorSession()) return;
            setDisplay('liveMapModal', true, 'flex');
            setTimeout(() => {
                if (typeof L === 'undefined') { document.getElementById('liveMapList').innerHTML = `<div class="hr-empty"><i class="fa-solid fa-map"></i>${currentLang === 'ar' ? 'تعذّر تحميل الخريطة — تأكد من الاتصال بالإنترنت.' : 'Map failed to load.'}</div>`; return; }
                if (!liveMap) {
                    liveMap = createWaddihaMap('liveMapBox', [21.4422, 39.2114], 13);
                    liveTileLayer = createWaddihaTileLayer(activeMapStyle).addTo(liveMap);
                    L.marker([21.4422, 39.2114], {
                        title: 'مستشفى الملك عبدالعزيز بجدة',
                        icon: L.divIcon({ className: 'waddiha-leaflet-marker', html: '<div class="custom-map-pin waddiha-place-pin" style="width:40px;height:40px;background:#0f172a;color:#fff;font-size:17px;">🏥</div>', iconSize: [40, 40], iconAnchor: [20, 20], popupAnchor: [0, -18] })
                    }).addTo(liveMap).bindPopup('<b>مستشفى الملك عبدالعزيز بجدة</b>', { className: 'waddiha-map-popup' });
                }
                liveMap.invalidateSize();
                try { if (liveUnsub) liveUnsub(); } catch (e) {}
                liveUnsub = firestoreDb ? firestoreDb.collection('kah_locations').onSnapshot(s => { const rows = []; s.forEach(d => rows.push(d.data())); liveRows = rows; renderLiveMap(); }, () => { document.getElementById('liveMapList').innerHTML = `<div class="hr-empty"><i class="fa-solid fa-plug-circle-xmark"></i>${currentLang === 'ar' ? 'تعذّر تحميل المواقع — تأكد من نشر القواعد الجديدة.' : 'Could not load locations.'}</div>`; }) : null;
            }, 80);
        }
        function closeLiveMapModal() { setDisplay('liveMapModal', false); try { if (liveUnsub) liveUnsub(); } catch (e) {} liveUnsub = null; }
        function renderLiveMap(focusUid) {
            if (typeof L === 'undefined' || !liveMap) return;
            const ar = currentLang === 'ar'; const now = Date.now(); const keep = {};
            const rows = liveRows.filter(d => d && typeof d.lat === 'number' && now - (d.atMs || 0) < 12 * 3600000)
                .sort((a, b) => (a.roleKey === b.roleKey ? 0 : a.roleKey === '4050' ? -1 : 1) || (b.atMs || 0) - (a.atMs || 0));
            rows.forEach(d => {
                keep[d.uid] = 1; const fresh = d.online && now - (d.atMs || 0) < LOC_FRESH_MS; const drv = d.roleKey === '4050';
                const icon = drv ? liveCarIcon(fresh) : L.divIcon({ className: '', html: `<div class="custom-map-pin" style="width:38px;height:38px;background:${fresh ? '#dc2626' : '#94a3b8'};color:#fff;font-size:17px;">🧑‍⚕️</div>`, iconSize: [38, 38], iconAnchor: [19, 19] });
                const html = `<b>${drv ? '🚗' : '🧑‍⚕️'} ${escHtml(d.name)}</b><br>${drv ? (ar ? 'سائق' : 'Driver') : (ar ? 'طالب خدمة' : 'Requester')} — ${fresh ? (ar ? 'متصل' : 'online') : (ar ? 'غير متصل' : 'offline')}<br><span style="font-size:11px">${ar ? 'آخر تحديث' : 'Updated'}: ${liveAgo(d.atMs)}</span>`;
                if (liveMarkers[d.uid]) { liveMarkers[d.uid].setLatLng([d.lat, d.lng]); liveMarkers[d.uid].setIcon(icon); liveMarkers[d.uid].setPopupContent(html); }
                else liveMarkers[d.uid] = L.marker([d.lat, d.lng], { icon }).addTo(liveMap).bindPopup(html);
            });
            Object.keys(liveMarkers).forEach(k => { if (!keep[k]) { try { liveMarkers[k].remove(); } catch (e) {} delete liveMarkers[k]; } });
            const nD = rows.filter(d => d.roleKey === '4050' && d.online && now - d.atMs < LOC_FRESH_MS).length, nR = rows.filter(d => d.roleKey !== '4050' && d.online && now - d.atMs < LOC_FRESH_MS).length;
            const st = document.getElementById('liveMapStats'); if (st) st.innerHTML = `<span class="hr-tag bg-sky-100 text-sky-800">🚗 ${ar ? 'سائقون متصلون' : 'Drivers online'}: ${nD}</span><span class="hr-tag bg-rose-100 text-rose-800">🧑‍⚕️ ${ar ? 'طالبو خدمة' : 'Requesters'}: ${nR}</span>`;
            const list = document.getElementById('liveMapList');
            if (list) list.innerHTML = rows.length ? rows.map(d => { const fresh = d.online && now - (d.atMs || 0) < LOC_FRESH_MS; const drv = d.roleKey === '4050';
                return `<button type="button" onclick="liveFocus('${escHtml(d.uid)}')" class="w-full text-right flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"><span class="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center text-[17px]" style="background:${fresh ? (drv ? '#e0f2fe' : '#ffe4e6') : '#f1f5f9'}">${drv ? '🚗' : '🧑‍⚕️'}</span><span class="flex-1 min-w-0"><span class="block font-black text-slate-900 text-[12.5px] truncate">${escHtml(d.name)}</span><span class="block text-[10.5px] font-bold text-slate-500">${drv ? (ar ? 'سائق' : 'Driver') : (ar ? 'طالب خدمة' : 'Requester')} • ${liveAgo(d.atMs)}</span></span><span class="w-2.5 h-2.5 rounded-full ${fresh ? 'bg-emerald-500' : 'bg-slate-300'}"></span></button>`; }).join('')
                : `<div class="hr-empty"><i class="fa-solid fa-location-crosshairs"></i>${ar ? 'لا توجد مواقع بعد — تظهر عند دخول السائقين وطالبي الخدمة وسماحهم بالموقع.' : 'No locations yet.'}</div>`;
            if (focusUid) liveFocus(focusUid);
        }
        function liveFocus(uid) { const m = liveMarkers[uid]; if (!m || !liveMap) return; liveMap.setView(m.getLatLng(), 16); try { m.openPopup(); } catch (e) {} }

        function syncCurrentMobileGps(targetType) {
            initRealMaps();
            if (!navigator.geolocation) return;
            navigator.geolocation.getCurrentPosition((pos) => {
                const coords = [pos.coords.latitude, pos.coords.longitude];
                if (targetType === 'driver') { onDriverGps(pos); if (driverMapInstance) driverMapInstance.setView(coords, 16); }
                else if (targetType === 'er' && requesterMapInstance) requesterMapInstance.setView(coords, 15);
                showToast(currentLang === 'ar' ? 'تم تحديث إحداثيات GPS بنجاح ✓' : 'GPS Coordinates Updated ✓', '', 'fa-location-dot', 'teal');
            }, () => {
                showToast(currentLang === 'ar' ? 'تم التمركز على مستشفى الملك عبدالعزيز بجدة' : 'Centered on King Abdulaziz Hospital', '', 'fa-map-pin', 'teal');
            }, { enableHighAccuracy: true });
        }

        function openGoogleMapsNavigation() {
            window.open('https://www.google.com/maps/dir/?api=1&destination=21.4385,39.2152&travelmode=driving', '_blank', 'noopener,noreferrer');
        }

        // =================================================================
        // 14. MODALS, CLOCK, PERSISTENCE & UTILITIES
        // =================================================================
        function updateLiveHeaderClock() {
            const now = new Date();
            const daysAr = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
            const daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            const dayName = currentLang === 'ar' ? daysAr[now.getDay()] : daysEn[now.getDay()];
            const dateStr = `${dayName} - ${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
            const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
            const dEl = document.getElementById('liveDayAndDate');
            const cEl = document.getElementById('liveClock24');
            if (dEl) dEl.textContent = dateStr;
            if (cEl) cEl.textContent = timeStr;
        }
        setInterval(updateLiveHeaderClock, 1000);

        function getFormatted24hTimestamp() {
            const now = new Date();
            return `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')} ${now.toTimeString().split(' ')[0]}`;
        }

        function openSupportModal() { document.getElementById('supportModal').classList.remove('hidden'); document.getElementById('supportModal').classList.add('flex'); }
        function closeSupportModal() { document.getElementById('supportModal').classList.add('hidden'); document.getElementById('supportModal').classList.remove('flex'); }

        function submitSupportTicket(e) {
            e.preventDefault();
            const sender = sanitizeHtmlInput(document.getElementById('supportSenderName').value.trim()) || 'مستخدم النظام';
            const category = sanitizeHtmlInput(document.getElementById('supportCategory').value);
            const message = sanitizeHtmlInput(document.getElementById('supportMessage').value.trim());
            if (!message) return;
            // Fix #9: Collision-Free Ticket ID
            const newTk = {
                id: generateCollisionFreeId('TK'),
                sender,
                category,
                message,
                createdAt: getFormatted24hTimestamp(),
                createdAtMs: Date.now(),
                resolved: false
            };
            supportTickets.unshift(newTk);
            document.getElementById('supportMessage').value = '';
            closeSupportModal();
            if (isFirebaseCloudActive && firestoreDb) {
                firestoreDb.collection('kah_tickets').doc(newTk.id).set(newTk)
                    .catch(err => reportCloudError(currentLang === 'ar' ? 'إرسال البلاغ' : 'Support ticket', err));
            }
            logCyberEvent(`إرسال بلاغ دعم فني جديد (${newTk.id}) بواسطة ${sender}.`);
            playQuickSendConfirmationBeep();
            renderAll();
            showToast(currentLang === 'ar' ? `تم إرسال البلاغ (${newTk.id}) للبريد الإداري ✓` : `Support Ticket (${newTk.id}) Sent ✓`, '', 'fa-headset', 'teal');
        }

        function openInboxModal() {
            const box = document.getElementById('inboxMessagesContainer');
            if (supportTickets.length === 0) {
                box.innerHTML = `<div class="text-center py-8 text-slate-400 font-bold text-xs">${currentLang === 'ar' ? 'صندوق البريد نظيف تماماً (0 رسائل).' : 'Inbox is empty (0 messages).'}</div>`;
            } else {
                box.innerHTML = supportTickets.map(t => `
                    <div class="p-4 rounded-2xl border bg-amber-50/40 border-amber-300 space-y-2 text-xs">
                        <div class="flex items-center justify-between font-black"><span class="text-indigo-700">${t.id} — ${t.category}</span><span class="text-slate-500 font-mono">${t.createdAt}</span></div>
                        <p class="font-bold text-slate-800 bg-white p-3 rounded-xl border">${t.message}</p>
                        <div class="flex items-center justify-between"><span>المرسل: ${t.sender}</span><button type="button" onclick="supportTickets = supportTickets.filter(x => x.id !== '${t.id}'); saveStateToLocal(); openInboxModal(); renderAll();" class="text-rose-600 font-black cursor-pointer">حذف الرسالة</button></div>
                    </div>
                `).join('');
            }
            document.getElementById('inboxModal').classList.remove('hidden');
            document.getElementById('inboxModal').classList.add('flex');
        }
        function closeInboxModal() { document.getElementById('inboxModal').classList.add('hidden'); document.getElementById('inboxModal').classList.remove('flex'); }

        function openIntroModal() { try { document.getElementById('introLeadershipAr').classList.toggle('hidden', currentLang !== 'ar'); document.getElementById('introLeadershipEn').classList.toggle('hidden', currentLang === 'ar'); } catch (e) {} document.getElementById('introModal').classList.remove('hidden'); document.getElementById('introModal').classList.add('flex'); }
        function closeIntroModal() { document.getElementById('introModal').classList.add('hidden'); document.getElementById('introModal').classList.remove('flex'); }
        function toggleMoreInfoFooter() { document.getElementById('moreInfoContentBox').classList.toggle('hidden'); document.getElementById('moreInfoChevron').classList.toggle('rotate-180'); }


        function shareSystemLink() {
            const shareUrl = (typeof secShareUrl === 'function') ? secShareUrl() : window.location.href;
            const shareData = {
                title: 'ودّيها — منصة إدارة الحركة والمواصلات',
                text: 'ودّيها — منصة إدارة الحركة والمواصلات — تجمع جدة الصحي الأول (مستشفى الملك عبدالعزيز بجدة · إدارة الحركة والمواصلات) · نقل آمن .. خدمة متميزة .. صحة أفضل',
                url: shareUrl
            };
            if (navigator.share) {
                navigator.share(shareData).catch(() => {});
            } else {
                try {
                    const temp = document.createElement('textarea');
                    temp.value = shareUrl;
                    document.body.appendChild(temp);
                    temp.select();
                    document.execCommand('copy');
                    document.body.removeChild(temp);
                } catch (e) {}
                showToast(currentLang === 'ar' ? 'تم نسخ رابط النظام للمشاركة ✓' : 'System Link Copied ✓', '', 'fa-share-nodes', 'teal');
            }
        }

        function showToast(title, subtitle, icon = 'fa-circle-check', tone = 'teal') {
            const container = document.getElementById('toastContainer');
            if (!container) return;
            const toast = document.createElement('div');
            const borderCol = tone === 'amber' ? 'border-amber-400' : 'border-cyan-400';
            toast.className = `pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl shadow-2xl bg-slate-950/95 text-white border-r-4 ${borderCol}`;
            toast.innerHTML = `<div class="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-cyan-300 shrink-0"><i class="fa-solid ${icon}"></i></div><div class="flex-1 text-xs"><div class="font-black">${title}</div>${subtitle ? `<div class="text-slate-300 mt-0.5">${subtitle}</div>` : ''}</div>`;
            container.appendChild(toast);
            setTimeout(() => toast.remove(), 4000);
        }

        // =================================================================
        // 15. EXCEL (CSV UTF-8) & OFFICIAL PDF REPORT EXPORTERS (FIX #15)
        // =================================================================
        function exportRequestsToExcelCsv() {
            if (isVisitorReadOnly()) {
                showVisitorReadOnlyAlert();
                return;
            }
            if (requests.length === 0) {
                showToast(currentLang === 'ar' ? 'السجل فارغ حالياً (0 طلبات)' : 'No orders to export', '', 'fa-file-excel', 'amber');
                return;
            }
            const headers = ['رقم الطلب', 'التاريخ والوقت', 'المهمة / العينة', 'جهة الطلب (من)', 'الوجهة المستلمة (إلى)', 'السائق المناوب', 'سطر المركبة', 'منفّذ الإجراء', 'الحالة', 'التقييم'];
            const rows = requests.map(r => [
                r.id,
                r.requestedAt24,
                r.title,
                r.pickup,
                r.destination,
                r.driver,
                r.vehicleLine || '',
                r.acceptedByActor || r.createdByActor || '',
                statusLabel(r.status).replace(/^[^\p{L}]+/u, ''),
                r.ratingStars > 0 ? `${r.ratingStars}/5` : 'غير مقيم'
            ]);
            const csvLines = [headers, ...rows].map(row =>
                row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(',')
            ).join('\r\n');

            // Prepend UTF-8 BOM (\uFEFF) so Microsoft Excel opens Arabic characters cleanly
            const blob = new Blob(['\uFEFF' + csvLines], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `KAH-Transport-Report-${new Date().toISOString().slice(0, 10)}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            logCyberEvent('تصدير تقرير العمليات والإحصائيات بصيغة Excel (CSV).');
            showToast(currentLang === 'ar' ? 'تم تصدير ملف Excel (CSV) بنجاح ✓' : 'Excel (CSV) Report Exported ✓', '', 'fa-file-excel', 'teal');
        }

        function exportOfficialPdfReport() {
            if (isVisitorReadOnly()) {
                showVisitorReadOnlyAlert();
                return;
            }
            logCyberEvent('طباعة / تصدير التقرير الرسمي بصيغة PDF.');
            window.print();
        }

        // =================================================================
        // 16. TRUE PWA (MANIFEST + SERVICE WORKER) & PUSH NOTIFICATIONS (FIX #13, #14, #17)
        // =================================================================
        function initPwaManifestAndServiceWorker(iconUrl) {
            try {
                const manifestObj = {
                    name: 'ودّيها — منصة إدارة الحركة والمواصلات',
                    short_name: 'ودّيها',
                    description: 'منظومة النقل الطبي واللوجستي الذكي — تجمع جدة الصحي الأول',
                    start_url: (() => { try { const u = new URL(window.location.href); u.searchParams.delete('r'); u.hash = ''; return u.href; } catch (e) { return window.location.href; } })(),
                    display: 'standalone',
                    background_color: '#020813',
                    theme_color: '#031b2e',
                    lang: 'ar',
                    dir: 'rtl',
                    icons: [{ src: OFFICIAL_APP_ICON_SMALL_URL, sizes: '512x512', type: 'image/jpeg', purpose: 'any' }]
                };
                const manifestBlob = new Blob([JSON.stringify(manifestObj)], { type: 'application/manifest+json' });
                const manifestUrl = URL.createObjectURL(manifestBlob);
                const mLink = document.getElementById('dynamicPwaManifest');
                if (mLink) mLink.href = manifestUrl;
            } catch (e) {}
        }

        async function enablePushNotificationsAndWakeLock() {
            try {
                if ('Notification' in window) {
                    const perm = await Notification.requestPermission();
                    if (perm === 'granted') {
                        const pushResult = await setupWaddihaMessaging();
                        if (pushResult === 'ready') {
                            showToast(currentLang === 'ar' ? 'تم تجهيز إشعارات الخلفية ✓' : 'Background notifications are configured ✓', currentLang === 'ar' ? 'تم تسجيل الجهاز لاستقبال رسائل ودّيها.' : 'This device is registered for Waddiha push messages.', 'fa-bell', 'teal');
                        } else if (pushResult === 'needs-vapid') {
                            showToast(currentLang === 'ar' ? 'تم تسجيل عامل الإشعارات' : 'Notification worker registered', currentLang === 'ar' ? 'يلزم إضافة مفتاح Web Push (VAPID) من إعدادات Firebase لإكمال استقبال الإشعارات.' : 'Add the Firebase Web Push VAPID key to finish push delivery.', 'fa-bell', 'amber');
                        } else {
                            showToast(currentLang === 'ar' ? 'تعذّر تجهيز إشعارات الخلفية' : 'Background notifications unavailable', currentLang === 'ar' ? 'تأكد من دعم المتصفح وخدمة العامل والاتصال.' : 'Check browser support, service worker, and connectivity.', 'fa-bell', 'amber');
                        }
                    }
                }
                if ('wakeLock' in navigator && !screenWakeLockSentinel) {
                    screenWakeLockSentinel = await navigator.wakeLock.request('screen').catch(() => null);
                }
            } catch (e) {
                try { showToast('تعذّر تفعيل إشعارات الخلفية', String(e && e.message || e), 'fa-bell', 'amber'); } catch (err) {}
            }
        }

        function triggerNativeBackgroundNotification(title, body) {
            try {
                if ('Notification' in window && Notification.permission === 'granted') {
                    new Notification(title, {
                        body,
                        tag: 'kah-order-dispatch',
                        renotify: true
                    });
                }
            } catch (e) {}
        }

        // ===== متصل / غير متصل: التحكم في استقبال طلبات النقل الجديدة (للسائقين فقط) =====
        function receivesOrders() { return String(activePermissionKey) === '4050'; } // مفتاح متصل/غير متصل للسائقين فقط — طلبات تأمين المركبات لا تتأثر به
        function renderAcceptSwitch() {
            const c = document.getElementById('acceptSwitchCard'); if (!c) return; const ar = currentLang === 'ar';
            const show = isAuthenticated && receivesOrders() && !isVisitorReadOnly();
            c.style.display = show ? 'flex' : 'none'; if (!show) return;
            c.classList.toggle('is-on', acceptingOrders); c.setAttribute('aria-pressed', acceptingOrders ? 'true' : 'false');
            const t = document.getElementById('acceptSwitchTitle'), sub = document.getElementById('acceptSwitchSub');
            if (t) t.textContent = acceptingOrders ? (ar ? 'متصل الآن' : 'Online now') : (ar ? 'غير متصل' : 'Offline');
            if (sub) sub.textContent = acceptingOrders ? (ar ? 'تصلك الطلبات فوراً' : 'Receiving orders') : (ar ? 'لا تصلك الطلبات' : 'Not receiving orders — tap to go online');
            const hn = document.getElementById('acceptSwitchHint'); if (hn) hn.textContent = acceptingOrders ? (ar ? 'اضغط للإيقاف' : 'Tap to stop') : (ar ? 'اضغط للتشغيل' : 'Tap to start');
        }
        function isActiveTransportStatusForMe() { const uid=hrUid(); return !!uid && (requests||[]).some(r => r && r.driverUid===uid && ['accepted','en_route_er','arrived_pickup','en_route_dest','arrived_destination','in_transit'].includes(r.status)); }
        function setAcceptingOrders(on) {
            if (!receivesOrders()) return; const ar = currentLang === 'ar';
            acceptingOrders = !!on;
            if (acceptingOrders) { unlockAudioOnce(); keepScreenAwake(); }
            try { localStorage.setItem('kah_accepting_orders', acceptingOrders ? '1' : '0'); } catch (e) {}
            if (!acceptingOrders && radarActiveReqId) { try { closeRadarModal(); } catch (e) {} }
            updateNetworkStatusBanner(navigator.onLine !== false);
            try { locStatusChanged(); } catch (e) {}
            if (!acceptingOrders && !isActiveTransportStatusForMe() && firestoreDb && hrUid()) {
                try { firestoreDb.collection('kah_locations').doc(hrUid()).delete().catch(() => {}); } catch (e) {}
            }
            try { logCyberEvent((activeStaffMember ? activeStaffMember.arName : '') + (acceptingOrders ? ' — متصل: يستقبل الطلبات.' : ' — غير متصل: أوقف استقبال الطلبات.')); } catch (e) {}
            showToast(acceptingOrders ? (ar ? '🟢 متصل الآن' : '🟢 Online now') : (ar ? '🔴 غير متصل' : '🔴 Offline'),
                acceptingOrders ? (ar ? 'ستصلك الطلبات الجديدة مع نغمة التنبيه.' : 'New orders will reach you with the alert tone.') : (ar ? 'أوقفت استقبال الطلبات الجديدة على هذا الجهاز.' : 'You stopped receiving new orders on this device.'),
                acceptingOrders ? 'fa-signal' : 'fa-circle-stop', acceptingOrders ? 'teal' : 'rose');
            if (acceptingOrders) {
                try { const me = activeStaffMember ? activeStaffMember.arName : ''; const p = requests.find(r => (r.status === 'pending' || r.status === 'declined_needs_supervisor') && r.createdByActor !== me && !dismissedRadarIds[r.id]); if (p) openRadarModalForOrder(p.id); } catch (e) {}
            }
        }
        // ===== وضع المناوبة المجاني: تجهيز الجوال لاستقبال الطلبات مثل تطبيقات الكباتن =====
        let audioUnlocked = false;
        function isStandaloneApp() { try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; } catch (e) { return false; } }
        function unlockAudioOnce() {
            try { const ctx = getSharedAudioContext(); if (!ctx) return; const b = ctx.createBuffer(1, 1, 22050); const src = ctx.createBufferSource(); src.buffer = b; src.connect(ctx.destination); src.start(0); audioUnlocked = ctx.state === 'running' || audioUnlocked; if (ctx.state !== 'running') ctx.resume().then(() => { audioUnlocked = true; renderDutyCard(); }).catch(() => {}); } catch (e) {}
        }
        ['touchstart', 'pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (!audioUnlocked) { unlockAudioOnce(); setTimeout(renderDutyCard, 300); } }, { passive: true }));
        async function keepScreenAwake() {
            try { if ('wakeLock' in navigator && (!screenWakeLockSentinel || screenWakeLockSentinel.released)) { screenWakeLockSentinel = await navigator.wakeLock.request('screen'); screenWakeLockSentinel.addEventListener && screenWakeLockSentinel.addEventListener('release', () => { try { renderDutyCard(); } catch (e) {} }); } } catch (e) {}
            try { renderDutyCard(); } catch (e) {}
        }
        function dutyStatus() {
            return {
                notif: ('Notification' in window) ? Notification.permission === 'granted' : null,
                awake: !!(screenWakeLockSentinel && !screenWakeLockSentinel.released),
                sound: audioUnlocked || (sharedWebAudioCtx && sharedWebAudioCtx.state === 'running'),
                app: isStandaloneApp()
            };
        }
        function renderDutyCard() {
            const c = document.getElementById('dutyReadyCard'); if (!c) return; const ar = currentLang === 'ar';
            const show = isAuthenticated && receivesOrders() && !isVisitorReadOnly() && acceptingOrders;
            c.style.display = show ? 'flex' : 'none'; if (!show) return;
            const st = dutyStatus();
            const items = [[st.sound, '🔊', ar ? 'الصوت جاهز' : 'Sound ready', ar ? 'الصوت غير مفعّل' : 'Sound off'], [st.awake, '☀️', ar ? 'الشاشة لا تنطفئ' : 'Screen stays on', ar ? 'الشاشة قد تنطفئ' : 'Screen may sleep'], [st.notif, '🔔', ar ? 'الإشعارات مفعّلة' : 'Alerts on', ar ? 'الإشعارات غير مفعّلة' : 'Alerts off'], [st.app, '📱', ar ? 'مثبّتة كتطبيق' : 'Installed as app', ar ? 'غير مثبّتة كتطبيق' : 'Not installed']];
            const ok = items.filter(i => i[0] === true || i[0] === null).length; const all = ok === items.length;
            c.innerHTML = `<div class="dc-head"><span class="dc-title">🚦 ${ar ? 'وضع المناوبة — جاهزية جوالك لاستقبال الطلبات' : 'Duty mode — is your phone ready?'}</span><span class="dc-score" style="${all ? 'background:#10b981;color:#022c22' : 'background:#f59e0b;color:#1c1917'}">${ok}/${items.length}</span></div>
                <div class="dc-grid">${items.map(i => `<div class="dc-chip ${i[0] === false ? 'no' : 'ok'}"><span>${i[0] === false ? '⚠️' : '✅'}</span><span>${i[1]} ${i[0] === false ? i[3] : i[2]}</span></div>`).join('')}</div>
                ${all ? `<div class="dc-tip">✅ ${ar ? 'جوالك جاهز. أبقِ المنصة مفتوحة أمامك وعلى الشاحن طوال المناوبة — يصلك الطلب بملء الشاشة وترن النغمة حتى تتخذ الإجراء.' : 'Ready. Keep Waddiha open on screen and charging during your shift.'}</div>`
                : `<button type="button" class="dc-btn" onclick="prepareDutyMode()">⚡ ${ar ? 'جهّز وضع المناوبة بضغطة واحدة' : 'Prepare duty mode in one tap'}</button>${!st.app ? `<div class="dc-tip">📱 ${ar ? 'للتثبيت كتطبيق: من المتصفح اضغط «مشاركة» ثم «إضافة إلى الشاشة الرئيسية»، وافتح ودّيها من أيقونتها.' : 'To install: Share → Add to Home Screen, then open Waddiha from its icon.'}</div>` : ''}`}
                <div class="dc-tip" style="opacity:.85">ℹ️ ${ar ? 'إذا أغلقت المنصة لا تصلك الطلبات — حوّل إلى «غير متصل» قبل الإغلاق ليعرف الجميع.' : 'If you close Waddiha, orders will not reach you — switch to Offline before closing.'}</div>`;
        }
        async function prepareDutyMode() {
            const ar = currentLang === 'ar';
            unlockAudioOnce();
            try { if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission(); } catch (e) {}
            await keepScreenAwake();
            try { playQuickSendConfirmationBeep(); } catch (e) {}
            renderDutyCard();
            const st = dutyStatus();
            showToast(ar ? '🚦 وضع المناوبة' : '🚦 Duty mode', st.sound && st.awake ? (ar ? 'تم التجهيز — سمعت نغمة التأكيد؟ إذا لا، ارفع صوت الجوال وأوقف الوضع الصامت.' : 'Ready — did you hear the beep? If not, raise the volume and turn off silent mode.') : (ar ? 'تم تجهيز ما يسمح به جوالك.' : 'Prepared what your phone allows.'), 'fa-signal', 'teal');
        }
        // عند العودة للمنصة: إعادة منع انطفاء الشاشة + عرض أي طلب معلّق فوراً
        document.addEventListener('visibilitychange', () => {
            if (document.hidden || !isAuthenticated) return;
            if (receivesOrders() && acceptingOrders) keepScreenAwake();
            try {
                // Only an online driver receives the new-order radar. Supervisors do not
                // get a blocking modal for every request when returning to the app.
                if (!receivesOrders() || !acceptingOrders) return;
                const rm = document.getElementById('incomingOrderCenterModal');
                if (rm && !rm.classList.contains('hidden')) return;
                const me = activeStaffMember ? activeStaffMember.arName : '';
                const p = requests.find(r => (r.status === 'pending' || r.status === 'declined_needs_supervisor') && r.createdByActor !== me && !dismissedRadarIds[r.id] && (!r.driverUid || r.driverUid === hrUid()));
                if (p) openRadarModalForOrder(p.id);
            } catch (e) {}
        });
        // عدّاد الطلبات المنتظرة على أيقونة التطبيق في الشاشة الرئيسية
        function updateAppBadge() {
            try {
                if (!('setAppBadge' in navigator)) return;
                const n = isAuthenticated ? requests.filter(r => r.status === 'pending' || r.status === 'declined_needs_supervisor').length : 0;
                if (n) navigator.setAppBadge(n).catch(() => {}); else navigator.clearAppBadge().catch(() => {});
            } catch (e) {}
        }
        // وميض عنوان الصفحة أثناء رنين الطلب
        let titleFlashTimer = null, titleBase = document.title;
        function startTitleFlash() { stopTitleFlash(); titleBase = document.title; let on = false; titleFlashTimer = setInterval(() => { on = !on; document.title = on ? (currentLang === 'ar' ? '🔔 طلب جديد — ودّيها' : '🔔 New order — Waddiha') : titleBase; }, 1000); }
        function stopTitleFlash() { if (titleFlashTimer) { clearInterval(titleFlashTimer); titleFlashTimer = null; document.title = titleBase; } }
        // تنبيه قبل إغلاق الصفحة والسائق متصل (في الكمبيوتر)
        window.addEventListener('beforeunload', e => { try { if (isAuthenticated && receivesOrders() && acceptingOrders) { e.preventDefault(); e.returnValue = ''; } } catch (x) {} });
        function toggleAcceptingOrders() { if (!isAuthenticated || !receivesOrders() || isVisitorReadOnly()) return; setAcceptingOrders(!acceptingOrders); }
        function updateNetworkStatusBanner(isOnline) {
            const badge = document.getElementById('liveNetStatusBadge');
            const dot = document.getElementById('liveNetStatusDot');
            const txt = document.getElementById('liveNetStatusText');
            if (!badge || !dot || !txt) return;
            badge.style.visibility = (!isAuthenticated && isOnline) ? 'hidden' : ''; // في شاشة الدخول: لا تظهر إلا عند انقطاع الإنترنت

            const rcv = isAuthenticated && receivesOrders();
            badge.disabled = !rcv; badge.style.cursor = rcv ? 'pointer' : 'default';
            try { renderAcceptSwitch(); } catch (e) {} try { renderDutyCard(); } catch (e) {}
            if (isOnline && rcv && !acceptingOrders) {
                badge.className = 'bg-rose-600/25 text-rose-200 border border-rose-400/60 px-2.5 py-0.5 rounded-full text-[10px] font-black flex items-center gap-1.5';
                dot.className = 'w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,.9)]';
                txt.textContent = currentLang === 'ar' ? 'غير متصل — لا تستقبل الطلبات' : 'Offline — not receiving orders';
                return;
            }
            if (isOnline) {
                badge.className = 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 px-2.5 py-0.5 rounded-full text-[10px] font-black flex items-center gap-1.5';
                dot.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-ping';
                txt.textContent = isFirebaseCloudActive
                    ? (currentLang === 'ar' ? 'متصل الآن' : 'Online now')
                    : (currentLang === 'ar' ? 'متصل • غير مرتبط بالخادم' : 'Online • Local & Tab Sync Active');
            } else {
                badge.className = 'bg-rose-600 text-white border border-rose-300 px-2.5 py-0.5 rounded-full text-[10px] font-black flex items-center gap-1.5 offline-banner-pulse';
                dot.className = 'w-2 h-2 rounded-full bg-amber-300';
                txt.textContent = currentLang === 'ar' ? '⚠️ انقطع الاتصال — يعمل بوضع عدم الاتصال المؤقت' : '⚠️ Offline Mode — Queuing Actions';
            }
        }
        window.addEventListener('online', () => {
            updateNetworkStatusBanner(true);
            showToast(currentLang === 'ar' ? '🌐 عاد الاتصال بالشبكة ومزامنة البيانات ✓' : '🌐 Connection Restored ✓', '', 'fa-wifi', 'teal');
        });
        window.addEventListener('offline', () => {
            updateNetworkStatusBanner(false);
            showToast(currentLang === 'ar' ? '⚠️ تنبيه: انقطع الاتصال بالإنترنت' : '⚠️ Internet Connection Lost', currentLang === 'ar' ? 'سيتم حفظ العمليات محلياً ومزامنتها فور عودة الاتصال.' : 'Actions will sync when back online.', 'fa-triangle-exclamation', 'amber');
        });

        // لا تُحفظ الطلبات في المتصفح (حماية بيانات المرضى على الأجهزة المشتركة). الحفظ الوحيد في Firestore.
        const requestWriteQueues = Object.create(null);
        function saveStateToLocal(newPendingId = null) {
            if (!(isFirebaseCloudActive && firestoreDb && firebaseAuth && firebaseAuth.currentUser)) return;
            requests.slice(0, 100).forEach(r => {
                if (!r || !r.id) return;
                const id = String(r.id), nextJson = stableJson(r), prevJson = cloudSyncedJson[id];
                if (prevJson === nextJson) return;
                let write;
                try {
                    if (!prevJson) {
                        write = () => firestoreDb.collection('kah_requests').doc(id).set(r);
                    } else {
                        const before = JSON.parse(prevJson), patch = {};
                        const keys = new Set([...Object.keys(before || {}), ...Object.keys(r || {})]);
                        keys.forEach(k => {
                            const a = Object.prototype.hasOwnProperty.call(before || {}, k) ? before[k] : undefined;
                            const b = Object.prototype.hasOwnProperty.call(r || {}, k) ? r[k] : undefined;
                            if (stableJson(a) !== stableJson(b) && b !== undefined) patch[k] = b;
                        });
                        if (!Object.keys(patch).length) return;
                        write = () => firestoreDb.collection('kah_requests').doc(id).update(patch);
                    }
                } catch (e) {
                    write = () => firestoreDb.collection('kah_requests').doc(id).set(r, { merge: true });
                }
                cloudSyncedJson[id] = nextJson;
                const prior = requestWriteQueues[id] || Promise.resolve();
                requestWriteQueues[id] = prior.then(write).catch(err => {
                    delete cloudSyncedJson[id];
                    reportCloudError(currentLang === 'ar' ? `الطلب #${id}` : `Order #${id}`, err);
                });
            });
        }

        // ===== مركز طلبات المدير المناوب (الطوارئ) في خانة التحكم =====
        function renderErControlCard() {
            const el = document.getElementById('erControlCard'); if (!el) return;
            if (!isErReq()) { el.innerHTML = ''; return; }
            const ar = currentLang === 'ar'; const vis = isVisitorReadOnly();
            let duty = '', ph = '', meta = null;
            try { const x = extDutyNow(); meta = SHIFT_META[x ? x.k : currentShiftKey()]; duty = x ? (x.name || '') : ''; ph = x ? (x.phone || '') : ''; } catch (e) {}
            const supOn = (() => { try { return escSupOnDuty(); } catch (e) { return false; } })();
            const supAcc = staffAccountsDirectory[ESC_SUP_ID];
            const sup = supAcc ? escPlainName(ar ? supAcc.arName : supAcc.enName) : '';
            const supPh = (extDutyDoc && extDutyDoc.sup && extDutyDoc.sup.phone) || '';
            const call = n => n && !vis ? `<a href="tel:${escHtml(n)}" class="inline-flex items-center gap-1.5 bg-emerald-600 text-white font-mono font-black text-[12px] px-3 py-1.5 rounded-xl shrink-0" dir="ltr"><i class="fa-solid fa-phone"></i>${escHtml(n)}</a>` : '';
            el.innerHTML = `<div class="premium-card rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0"><div class="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-lg shrink-0"><i class="fa-solid fa-id-badge"></i></div>
                <div class="min-w-0"><div class="text-[11px] font-black text-slate-500">${ar ? 'السائق المناوب الآن' : 'On-duty driver now'}${meta ? ` • ${ar ? meta.ar : meta.en}` : ''}</div>
                <div class="text-[15px] font-black text-slate-900">${duty ? escHtml(duty) : (ar ? 'يُوجَّه الطلب لكل السائقين المتصلين' : 'Sent to all online drivers')}</div>
                </div></div>
                ${call(ph)}
                ${sup ? `<div class="w-full flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5"><div class="text-[11.5px] font-bold text-slate-600"><i class="fa-solid fa-user-shield text-sky-600 ml-1"></i>${ar ? 'مشرف وحدة السائقين' : 'Drivers supervisor'}: <b class="text-slate-900">${escHtml(sup)}</b>${supOn ? '' : ` <span class="text-[10px] text-slate-400">(${ar ? 'خارج الدوام الرسمي الآن' : 'off duty now'})</span>`}<div class="text-[10px] text-slate-400 font-semibold">${ar ? 'للتواصل عند حدوث أي إشكالية في الطلب' : 'Contact for any issue with your order'}</div></div>${supPh && !vis ? `<a href="tel:${escHtml(supPh)}" class="inline-flex items-center gap-1.5 bg-sky-700 text-white font-mono font-black text-[12px] px-3 py-1.5 rounded-xl shrink-0" dir="ltr"><i class="fa-solid fa-phone"></i>${escHtml(supPh)}</a>` : ''}</div>` : ''}</div>`;
        }
        function renderReqHero() {
            const ar = currentLang === 'ar'; const rk = String(activePermissionKey || '');
            const nm = activeStaffMember ? escPlainName(ar ? activeStaffMember.arName : (activeStaffMember.enName || activeStaffMember.arName)) : '';
            const role = (ar ? ROLE_SHORT_AR : ROLE_SHORT_EN)[rk] || '';
            const b = document.getElementById('reqHeroBadgeTxt'); if (b) b.textContent = [nm, role].filter(Boolean).join(' • ') || (ar ? 'لجميع المستخدمين' : 'For all users');
            const t = document.getElementById('uiErTitle'); if (t) t.textContent = ar ? 'بوابة إنشاء الطلبات' : 'Orders Portal';
            const p = document.getElementById('reqHeroSub'); if (p) p.textContent = ar ? 'أنشئ طلبك ليصل فوراً إلى السائق المناوب بملء الشاشة، ثم تابعه خطوة بخطوة وقيّم الخدمة.' : 'Your order reaches the on-duty driver full-screen instantly — then track it step by step and rate the service.';
        }
        // =================================================================
        // التقارير الرسمية: التقرير الشهري والسنوي لأعمال الإدارة — تُرفع لمساعد المشرف العام للشؤون الإدارية والتشغيلية
        // =================================================================
        const MR_ROLES = ['1020', '2030', '1010', '7080'];
        const MR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
        const MR_TO = 'سعادة مساعد المشرف العام للشؤون الإدارية والتشغيلية';
        const MR_DIR_NAME = 'أ. يوسف محمد خيري';
        function mrAllowed() { return isAuthenticated && !isVisitorReadOnly() && MR_ROLES.includes(String(activePermissionKey)); }
        let mrYearSel = new Date().getFullYear(); let mrCur = null;
        function mrKey(k, y, m) { return k + '_' + y + (k === 'm' ? '_' + m : ''); }
        function mrSeen() { try { return JSON.parse(localStorage.getItem('kah_mr_seen') || '{}') || {}; } catch (e) { return {}; } }
        function mrMarkSeen(key) { try { const o = mrSeen(); o[key] = 1; localStorage.setItem('kah_mr_seen', JSON.stringify(o)); } catch (e) {} mrBadge(); }
        // التقارير الجاهزة الجديدة: تقرير الشهر المنصرم، والتقرير السنوي للسنة الماضية (في يناير)
        function mrNewKeys() { const n = new Date(); const pv = new Date(n.getFullYear(), n.getMonth() - 1, 1); const ks = []; if (pv.getFullYear() >= ARCHIVE_FIRST_YEAR && pv.getTime() >= new Date(ARCHIVE_FIRST_YEAR, 10, 1).getTime()) ks.push(mrKey('m', pv.getFullYear(), pv.getMonth())); if (n.getMonth() === 0 && n.getFullYear() - 1 >= ARCHIVE_FIRST_YEAR) ks.push(mrKey('y', n.getFullYear() - 1)); const sn = mrSeen(); return ks.filter(k => !sn[k]); }
        function mrBadge() { try { const n = mrAllowed() ? mrNewKeys().length : 0; const b = document.getElementById('mmReportsNew'); if (b) b.style.display = n ? '' : 'none'; const c = document.getElementById('admMrNew'); if (c) c.style.display = n ? '' : 'none'; } catch (e) {} }
        function mrNotesKeyFor(k, y, m) { return 'kah_mr_notes_' + mrKey(k, y, m); }
        // الإعدادات والاعتماد والملاحظات تُحفظ في قاعدة البيانات (kah_mr) لتكون مشتركة بين الأجهزة
        const PLATFORM_TRIAL = true; // عند الاعتماد الرسمي للمنصة تُجعل false فتختفي عبارة «نسخة تجريبية» من التقارير
        let mrStartMs = 0; let mrDocs = {}; let mrNotesTimer = null; let mrApvArmed = false;
        function mrIsDir() { return isAuthenticated && !isVisitorReadOnly() && String(activePermissionKey) === '1020'; }
        async function mrLoadMeta() {
            if (!(isFirebaseCloudActive && firestoreDb)) return;
            try { const s = await firestoreDb.collection('kah_mr').get(); const o = {}; s.forEach(d => { o[d.id] = d.data() || {}; }); mrDocs = o; mrStartMs = Number((o.config || {}).startMs) || 0; } catch (e) {}
        }
        function mrDoc(key) { return mrDocs[key] || {}; }
        async function mrWrite(key, patch) {
            const cur = Object.assign({ key, notes: '', notesBy: '', notesAtMs: 0, approvedAtMs: 0, approvedBy: '', approvedByUid: '' }, mrDoc(key), patch);
            Object.keys(cur).forEach(k => { if (!['key', 'notes', 'notesBy', 'notesAtMs', 'approvedAtMs', 'approvedBy', 'approvedByUid'].includes(k)) delete cur[k]; });
            mrDocs[key] = cur;
            if (isFirebaseCloudActive && firestoreDb) await firestoreDb.collection('kah_mr').doc(key).set(cur);
            return cur;
        }
        function mrStartRowHtml() {
            if (!isDirectorSession()) return '';
            const v = mrStartMs ? dayKeyOf(new Date(mrStartMs)) : '';
            return `<div class="mr-start"><i class="fa-solid fa-flag-checkered"></i><span>بداية احتساب التقارير:</span><input type="date" id="mrStartIn" value="${v}"><button type="button" onclick="mrSaveStart()">حفظ</button>
                <small>الطلبات المسجلة قبل هذا التاريخ (طلبات التجربة والاختبار) لا تُحتسب في أي تقرير. ${v ? '' : 'لم يُحدَّد بعد — تُحتسب كل الطلبات.'}</small></div>`;
        }
        async function mrSaveStart() {
            if (!isDirectorSession()) return;
            const v = (document.getElementById('mrStartIn') || {}).value || '';
            const ms = v ? new Date(v + 'T00:00:00').getTime() : 0;
            try {
                if (isFirebaseCloudActive && firestoreDb) await firestoreDb.collection('kah_mr').doc('config').set({ startMs: ms, by: activeStaffMember ? activeStaffMember.arName : '', atMs: Date.now() });
                mrStartMs = ms; mrDocs.config = { startMs: ms };
                showToast('تم الحفظ ✓', ms ? 'تبدأ التقارير بالاحتساب من ' + v : 'تُحتسب كل الطلبات في التقارير.', 'fa-flag-checkered', 'teal');
                logCyberEvent('تحديد بداية احتساب التقارير: ' + (v || 'بدون'));
                renderMrBoxes();
            } catch (e) { reportCloudError('بداية احتساب التقارير', e); }
        }
        function mrSaveNotes(el) {
            if (!mrCur) return; const txt = el.innerText.trim().slice(0, 4000); const key = mrKey(mrCur.k, mrCur.y, mrCur.m);
            try { localStorage.setItem(mrNotesKeyFor(mrCur.k, mrCur.y, mrCur.m), txt); } catch (e) {}
            clearTimeout(mrNotesTimer);
            mrNotesTimer = setTimeout(async () => { try { await mrWrite(key, { notes: txt, notesBy: activeStaffMember ? activeStaffMember.arName : '', notesAtMs: Date.now() }); } catch (e) { reportCloudError('ملاحظات التقرير', e); } }, 900);
        }
        function mrApvBarHtml() {
            if (!mrCur) return '';
            const d = mrDoc(mrKey(mrCur.k, mrCur.y, mrCur.m));
            if (d.approvedAtMs) return `<span class="mr-apv-st ok"><i class="fa-solid fa-circle-check"></i> معتمد</span>`;
            if (mrCur.partial) return `<span class="mr-apv-st wait"><i class="fa-solid fa-hourglass-half"></i> يُعتمد بعد اكتمال المدة</span>`;
            if (mrIsDir()) return `<button type="button" id="mrApvBtn" onclick="mrApprove(this)" class="hr-btn sec sm mr-approve"><i class="fa-solid fa-signature"></i> <span>اعتماد التقرير وإضافة التوقيع</span></button>`;
            return `<span class="mr-apv-st wait"><i class="fa-solid fa-clock"></i> بانتظار اعتماد مدير الإدارة</span>`;
        }
        async function mrApprove(btn) {
            if (!mrIsDir() || !mrCur || mrCur.partial) return;
            if (!mrApvArmed) { mrApvArmed = true; btn.classList.add('armed'); btn.querySelector('span').textContent = 'اضغط مرة أخرى لتأكيد الاعتماد'; setTimeout(() => { mrApvArmed = false; try { btn.classList.remove('armed'); btn.querySelector('span').textContent = 'اعتماد التقرير وإضافة التوقيع'; } catch (e) {} }, 5000); return; }
            mrApvArmed = false; btn.disabled = true;
            try {
                const nt = document.querySelector('#mrSheet .nt'); const notes = nt ? nt.innerText.trim().slice(0, 4000) : '';
                const key = mrKey(mrCur.k, mrCur.y, mrCur.m);
                await mrWrite(key, { notes, approvedAtMs: Date.now(), approvedBy: activeStaffMember ? activeStaffMember.arName : '', approvedByUid: (firebaseAuth && firebaseAuth.currentUser) ? firebaseAuth.currentUser.uid : '' });
                logCyberEvent('اعتماد ' + (mrCur.k === 'y' ? 'التقرير السنوي ' + mrCur.y : 'التقرير الشهري ' + (mrCur.m + 1) + '/' + mrCur.y) + ' من مدير الإدارة.');
                showToast('تم اعتماد التقرير ✓', 'أُضيف توقيع مدير الإدارة، وصار التقرير جاهزاً للرفع.', 'fa-signature', 'teal');
                await buildMgmtReport(mrCur.k, mrCur.y, mrCur.m, null);
            } catch (e) { btn.disabled = false; reportCloudError('اعتماد التقرير', e); }
        }
        function openMgmtReport() {
            if (!mrAllowed()) { if (isVisitorReadOnly()) showVisitorReadOnlyAlert(); return; }
            try { toggleMoreMenu(false); } catch (e) {}
            const n = new Date(); mrYearSel = n.getMonth() === 0 ? n.getFullYear() - 1 : n.getFullYear();
            if (mrYearSel < ARCHIVE_FIRST_YEAR) mrYearSel = ARCHIVE_FIRST_YEAR;
            renderMrBoxes(); setDisplay('mrModal', true, 'flex');
            mrLoadMeta().then(() => { try { renderMrBoxes(); } catch (e) {} });
        }
        function mrSetYear(y) { mrYearSel = y; renderMrBoxes(); }
        function renderMrBoxes() {
            const n = new Date(), cy = n.getFullYear(), cm = n.getMonth(); const sn = mrSeen(); const nk = mrNewKeys();
            let yh = ''; for (let y = cy; y >= ARCHIVE_FIRST_YEAR; y--) yh += `<button type="button" class="${y === mrYearSel ? 'on' : ''}" onclick="mrSetYear(${y})">${y}م</button>`;
            document.getElementById('mrYears').innerHTML = yh;
            const startM = mrYearSel === ARCHIVE_FIRST_YEAR ? 10 : 0; // بداية تشغيل المنصة: نوفمبر 2026
            document.getElementById('mrMonthsGrid').innerHTML = MR_MONTHS.map((nm, i) => {
                if (i < startM) return '';
                const fut = mrYearSel > cy || (mrYearSel === cy && i > cm); const pre = i < startM; const live = mrYearSel === cy && i === cm;
                const k = mrKey('m', mrYearSel, i); const isNew = nk.includes(k);
                const st = pre ? 'قبل التشغيل' : fut ? 'لم يحن' : live ? 'حتى اليوم' : (sn[k] ? 'تم فتحه' : 'جاهز');
                const dis = pre || fut;
                const apv = !!mrDoc(k).approvedAtMs;
                return `<button type="button" class="mr-box ${dis ? 'off' : live ? 'live' : 'ready'} ${isNew ? 'new' : ''}" ${dis ? 'disabled' : `onclick="buildMgmtReport('m',${mrYearSel},${i},this)"`}>
                    ${isNew ? '<span class="nb">جديد</span>' : ''}${apv ? '<span class="ok">معتمد ✓</span>' : ''}<span class="ic"><i class="fa-solid ${dis ? 'fa-lock' : live ? 'fa-hourglass-half' : 'fa-file-lines'}"></i></span>
                    <b>${nm}</b><small>${st}</small></button>`;
            }).join('');
            const yLive = mrYearSel === cy, yk = mrKey('y', mrYearSel);
            document.getElementById('mrYearBox').innerHTML = `<button type="button" class="mr-year ${yLive ? 'live' : ''} ${nk.includes(yk) ? 'new' : ''}" onclick="buildMgmtReport('y',${mrYearSel},0,this)">
                <span class="ic"><i class="fa-solid fa-book-bookmark"></i></span>
                <span class="tx"><b>التقرير السنوي لعام ${mrYearSel}م</b><small>${yLive ? 'حتى تاريخه — يكتمل في 31 ديسمبر' : (mrDoc(yk).approvedAtMs ? 'معتمد ✓ — جاهز للرفع' : 'بانتظار الاعتماد')} • أعمال ومنجزات الإدارة خلال العام</small></span>
                <span class="go"><i class="fa-solid fa-file-arrow-down"></i></span></button>`;
            const sr = document.getElementById('mrStartRow'); if (sr) sr.innerHTML = mrStartRowHtml();
        }
        async function mrFetch(fromMs, toMs) {
            const yrs = []; for (let y = new Date(fromMs).getFullYear(); y <= new Date(toMs - 1).getFullYear(); y++) yrs.push(y);
            const map = {}; const add = r => { if (r && r.id && r.createdAtMs >= fromMs && r.createdAtMs < toMs) map[r.id] = r; };
            let vreq = [], att = null, cloud = false;
            if (isFirebaseCloudActive && firestoreDb) {
                try {
                    const s = await firestoreDb.collection('kah_requests').where('createdAtMs', '>=', fromMs).where('createdAtMs', '<', toMs).orderBy('createdAtMs', 'desc').limit(5000).get();
                    s.forEach(d => add(Object.assign({ id: d.id }, d.data()))); cloud = true;
                } catch (e) { reportCloudError('التقرير', e); }
                for (const y of yrs) { try { const s = await firestoreDb.collection('kah_archive').where('archivedYear', '==', y).limit(5000).get(); s.forEach(d => add(Object.assign({ id: d.id }, d.data()))); } catch (e) {} }
                try { const s = await firestoreDb.collection('kah_vehicle_requests').where('createdAtMs', '>=', fromMs).where('createdAtMs', '<', toMs).limit(3000).get(); s.forEach(d => vreq.push(d.data())); } catch (e) { vreq = null; }
                if (['1020', '2030', '1010'].includes(String(activePermissionKey))) {
                    try { const s = await firestoreDb.collection('kah_att_reports').where('issuedAtMs', '>=', fromMs).where('issuedAtMs', '<', toMs).limit(3000).get(); att = []; s.forEach(d => att.push(d.data())); } catch (e) { att = null; }
                }
            }
            let checks = null;
            if (isFirebaseCloudActive && firestoreDb) {
                try { const fk = dayKeyOf(new Date(fromMs)), tk = dayKeyOf(new Date(toMs)); const s = await firestoreDb.collection('kah_vehicle_checks').where('day', '>=', fk).where('day', '<', tk).limit(5000).get(); checks = []; s.forEach(d => checks.push(d.data())); } catch (e) { checks = null; }
                try { await loadFleetDocs(true); } catch (e) {}
            }
            (requests || []).forEach(add);
            if (!cloud && vreq && !vreq.length) vreq = (vehicleRequests || []).filter(r => r.createdAtMs >= fromMs && r.createdAtMs < toMs);
            return { reqs: Object.values(map), vreq, att, checks };
        }
        function mrCat(t) {
            t = String(t || '');
            if (/عين|دم|بلازما/.test(t)) return 'العينات ووحدات الدم';
            if (/أدوية|ادوية|دواء/.test(t)) return 'الأدوية';
            if (/مستلزم|طرد/.test(t)) return 'المستلزمات الطبية';
            if (/نقل أفراد|نقل فنيي|مواصلات|رحلة|موظف/.test(t)) return 'نقل الموظفين والمهام الرسمية';
            if (/مراسل/.test(t)) return 'المراسلات الرسمية';
            return 'مهام أخرى';
        }
        function mrShift(ms) { const d = new Date(ms); const m = d.getHours() * 60 + d.getMinutes(); return m >= 450 && m < 930 ? 0 : m >= 930 && m < 1410 ? 1 : 2; }
        function mrAvg(a) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; }
        function mrStats(reqs) {
            const done = reqs.filter(r => r.status === 'delivered');
            const acc = reqs.filter(r => r.acceptedAtMs && r.createdAtMs).map(r => (r.acceptedAtMs - r.createdAtMs) / 60000).filter(v => v >= 0 && v < 1440);
            const fin = done.filter(r => r.deliveredAtMs && r.createdAtMs).map(r => (r.deliveredAtMs - r.createdAtMs) / 60000).filter(v => v >= 0 && v < 2880);
            const arr = reqs.filter(r => r.arrivedPickupAtMs && r.createdAtMs);
            const onTime = arr.filter(r => (r.arrivedPickupAtMs - r.createdAtMs) / 60000 <= (r.etaUrgent ? 30 : Math.max(30, Number(r.etaMinutes) || 30))).length;
            const rated = reqs.filter(r => Number(r.ratingStars) > 0).map(r => Number(r.ratingStars));
            const esc = []; reqs.forEach(r => (r.escalations || []).forEach(e => esc.push(e)));
            return { total: reqs.length, done: done.length, open: reqs.length - done.length, urgent: reqs.filter(r => r.etaUrgent).length,
                acc: mrAvg(acc), fin: mrAvg(fin), onTime: arr.length ? onTime / arr.length * 100 : null, rate: mrAvg(rated), rated: rated.length,
                wait: mrAvg(reqs.filter(r => r.waitSeconds > 0).map(r => r.waitSeconds / 60)), esc };
        }
        function mrGroup(reqs, fn) { const m = {}; reqs.forEach(r => { const k = fn(r) || '—'; m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); }
        const mrN = v => Number(v || 0).toLocaleString('en-US');
        const mrMin = v => v == null ? '—' : (v < 1 ? 'أقل من دقيقة' : Math.round(v) + ' دقيقة');
        const mrPct = (a, b) => b ? Math.round(a / b * 100) : 0;
        function mrDelta(cur, prev) {
            if (prev == null) return '';
            if (!prev) return cur ? '<i class="up">▲ جديد</i>' : '<i class="eq">—</i>';
            const d = Math.round((cur - prev) / prev * 100);
            return d > 0 ? `<i class="up">▲ ${d}% عن الفترة السابقة</i>` : d < 0 ? `<i class="dn">▼ ${Math.abs(d)}% عن الفترة السابقة</i>` : '<i class="eq">= دون تغيير</i>';
        }
        function mrBarRows(rows, total, max) {
            const e = escHtml; max = max || (rows[0] ? rows[0][1] : 1);
            return rows.map(([k, v]) => `<tr><td class="l">${e(k)}</td><td>${mrN(v)}</td><td>${mrPct(v, total)}%</td><td style="width:38%"><div class="bar"><span style="width:${Math.max(2, Math.round(v / (max || 1) * 100))}%"></span></div></td></tr>`).join('') || `<tr><td colspan="4">لا توجد بيانات في هذه الفترة</td></tr>`;
        }
        async function buildMgmtReport(kind, y, m, btn) {
            if (!mrAllowed()) return;
            if (btn) { btn.disabled = true; btn.classList.add('busy'); }
            try {
                const yearly = kind === 'y'; y = Number(y); m = Number(m) || 0;
                const from = yearly ? new Date(y, 0, 1).getTime() : new Date(y, m, 1).getTime();
                const to = Math.min(Date.now() + 1, yearly ? new Date(y + 1, 0, 1).getTime() : new Date(y, m + 1, 1).getTime());
                const partial = to < (yearly ? new Date(y + 1, 0, 1).getTime() : new Date(y, m + 1, 1).getTime());
                const pFrom = yearly ? new Date(y - 1, 0, 1).getTime() : new Date(y, m - 1, 1).getTime();
                await mrLoadMeta();
                const all = await mrFetch(pFrom, to);
                all.reqs = all.reqs.filter(r => !mrStartMs || Number(r.createdAtMs) >= mrStartMs); // استبعاد طلبات التجربة قبل بداية الاحتساب
                const cur = all.reqs.filter(r => r.createdAtMs >= from), prv = all.reqs.filter(r => r.createdAtMs < from);
                const vreq = all.vreq ? all.vreq.filter(r => r.createdAtMs >= from) : null;
                const att = all.att ? all.att.filter(r => r.issuedAtMs >= from) : null;
                const checks = all.checks ? all.checks.filter(c => c.day >= dayKeyOf(new Date(from))) : null;
                mrCur = { k: yearly ? 'y' : 'm', y, m, partial };
                const dk = mrDoc(mrKey(mrCur.k, y, m));
                let notes = dk.notes || ''; if (!notes && !(isFirebaseCloudActive && firestoreDb)) { try { notes = localStorage.getItem(mrNotesKeyFor(mrCur.k, y, m)) || ''; } catch (e) {} }
                const apv = dk.approvedAtMs ? { at: dk.approvedAtMs, by: dk.approvedBy } : null;
                const canEdit = !apv || mrIsDir();
                const startNote = mrStartMs && mrStartMs > from ? new Date(mrStartMs).toLocaleDateString('en-GB') : '';
                document.getElementById('mrSheet').innerHTML = mrSheetHtml({ yearly, y, m, from, to, partial, cur, prv, vreq, att, checks, notes, apv, canEdit, startNote, hasPrev: pFrom >= new Date(ARCHIVE_FIRST_YEAR, 0, 1).getTime() && (!mrStartMs || mrStartMs <= from) });
                mrApvArmed = false; const slot = document.getElementById('mrApvSlot'); if (slot) slot.innerHTML = mrApvBarHtml();
                document.getElementById('mrBarTitle').textContent = yearly ? `التقرير السنوي ${y}م` : `التقرير الشهري — ${MR_MONTHS[m]} ${y}م`;
                setDisplay('mrModal', false);
                document.getElementById('mrPrintView').style.display = 'block'; document.getElementById('mrPrintView').scrollTop = 0;
                mrMarkSeen(mrKey(mrCur.k, y, m));
                logCyberEvent(`فتح ${yearly ? 'التقرير السنوي ' + y : 'التقرير الشهري ' + (m + 1) + '/' + y} المرفوع لمساعد المشرف العام للشؤون الإدارية والتشغيلية.`);
            } catch (e) { showToast('تعذّر إنشاء التقرير', String(e && e.message || e).slice(0, 120), 'fa-triangle-exclamation', 'rose'); }
            finally { if (btn) { btn.disabled = false; btn.classList.remove('busy'); } }
        }
        function mrSheetHtml(o) {
            const e = escHtml; const S = mrStats(o.cur), P = o.hasPrev ? mrStats(o.prv) : null;
            const period = o.yearly ? `لعام ${o.y}م` : `لشهر ${MR_MONTHS[o.m]} ${o.y}م`;
            const now = new Date();
            let hij = ''; try { hij = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(now); } catch (x) {}
            const greg = `${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}م`;
            const repNo = (o.yearly ? 'AR-' + o.y : 'MR-' + o.y + '-' + String(o.m + 1).padStart(2, '0'));
            const dirName = MR_DIR_NAME;
            const cats = mrGroup(o.cur, r => mrCat(r.title));
            const sh = [0, 0, 0]; o.cur.forEach(r => sh[mrShift(r.createdAtMs)]++);
            const shRows = [['الوردية الأولى (الصباحية)', sh[0]], ['الوردية الثانية (المسائية)', sh[1]], ['الوردية الثالثة (الليلية)', sh[2]]];
            const dest = mrGroup(o.cur, r => r.destination).slice(0, 6);
            const pick = mrGroup(o.cur, r => r.pickup).slice(0, 5);
            const drv = {}; o.cur.filter(r => r.status === 'delivered').forEach(r => { const k = r.driver || '—'; const d = drv[k] = drv[k] || { n: 0, rt: [], fin: [] }; d.n++; if (Number(r.ratingStars) > 0) d.rt.push(Number(r.ratingStars)); if (r.deliveredAtMs && r.createdAtMs) d.fin.push((r.deliveredAtMs - r.createdAtMs) / 60000); });
            const drvRows = Object.entries(drv).sort((a, b) => b[1].n - a[1].n).map(([k, d], i) => `<tr><td>${i + 1}</td><td class="l">${e(k)}</td><td>${mrN(d.n)}</td><td>${mrPct(d.n, S.done)}%</td><td>${d.rt.length ? mrAvg(d.rt).toFixed(1) + ' من 5' : '—'}</td><td>${mrMin(mrAvg(d.fin.filter(v => v >= 0 && v < 2880)))}</td></tr>`).join('') || '<tr><td colspan="6">لا توجد طلبات منجزة في هذه الفترة</td></tr>';
            const escNA = S.esc.filter(x => x.type === 'no_accept').length, escNS = S.esc.filter(x => x.type === 'no_show').length, escOk = S.esc.filter(x => x.resolved).length;
            const vq = o.vreq; const vc = k => vq ? vq.filter(r => r.status === k).length : 0;
            const fl = { good: 0, fair: 0, broken: 0 }; try { Object.keys(VEHICLE_INFO).forEach(l => { const st = (fleetHealth[String(l)] || {}).status || (VEHICLE_INFO[l] || {}).base || 'good'; fl[st] = (fl[st] || 0) + 1; }); } catch (x) {}
            const flT = fl.good + fl.fair + fl.broken;
            let monthly = '';
            if (o.yearly) {
                const ms = MR_MONTHS.map((n, i) => { const a = o.cur.filter(r => new Date(r.createdAtMs).getMonth() === i); const s = mrStats(a); return { n, s }; });
                const mx = Math.max(1, ...ms.map(x => x.s.total));
                monthly = `<div class="sec"><h3>الأداء الشهري خلال العام</h3>
                  <div class="ch">${ms.map(x => `<div><b>${x.s.total || ''}</b><span style="height:${Math.round(x.s.total / mx * 100)}%"></span></div>`).join('')}</div>
                  <div class="chl">${ms.map(x => `<span>${x.n}</span>`).join('')}</div>
                  <table class="t" style="margin-top:8px"><thead><tr><th>الشهر</th><th>الطلبات</th><th>المنجزة</th><th>نسبة الإنجاز</th><th>العاجلة</th><th>متوسط زمن الإنجاز</th><th>متوسط التقييم</th></tr></thead>
                  <tbody>${ms.map(x => `<tr><td class="l">${x.n}</td><td>${mrN(x.s.total)}</td><td>${mrN(x.s.done)}</td><td>${mrPct(x.s.done, x.s.total)}%</td><td>${mrN(x.s.urgent)}</td><td>${mrMin(x.s.fin)}</td><td>${x.s.rate ? x.s.rate.toFixed(1) : '—'}</td></tr>`).join('')}</tbody>
                  <tfoot><tr><td class="l">الإجمالي</td><td>${mrN(S.total)}</td><td>${mrN(S.done)}</td><td>${mrPct(S.done, S.total)}%</td><td>${mrN(S.urgent)}</td><td>${mrMin(S.fin)}</td><td>${S.rate ? S.rate.toFixed(1) : '—'}</td></tr></tfoot></table></div>`;
            }
            const logo = (typeof OFFICIAL_APP_ICON_SMALL_URL !== 'undefined' && OFFICIAL_APP_ICON_SMALL_URL) ? `<img src="${OFFICIAL_APP_ICON_SMALL_URL}" alt="">` : '';
            return `
            <div class="mh">
              <div class="org">المملكة العربية السعودية<br>وزارة الصحة — تجمع جدة الصحي الأول<br>مستشفى الملك عبدالعزيز بجدة<br>إدارة الحركة والمواصلات</div>
              <div class="mid">${logo}<div>منصة ودّيها</div></div>
              <table><tr><td>رقم التقرير: <b dir="ltr">${repNo}</b></td></tr><tr><td>التاريخ: ${hij ? e(hij) + ' — ' : ''}${greg}</td></tr><tr><td>المرفقات: —</td></tr></table>
            </div>
            <div class="mt"><h1>${o.yearly ? 'التقرير السنوي' : 'التقرير الشهري'} لأعمال إدارة الحركة والمواصلات</h1><p>${period} — الفترة من ${new Date(o.from).toLocaleDateString('en-GB')} إلى ${new Date(o.to - 1).toLocaleDateString('en-GB')}${o.partial ? ' (حتى تاريخه)' : ''}${o.startNote ? ' — يبدأ الاحتساب من ' + o.startNote : ''}</p>${PLATFORM_TRIAL ? '<span class="trial">الإصدار التجريبي المعتمد — التشغيل الأولي للمنصة</span>' : ''}</div>
            <div class="to"><b>${MR_TO}</b> &nbsp;&nbsp;&nbsp; المحترم<br>السلام عليكم ورحمة الله وبركاته، وبعد:<br>
              نرفع لسعادتكم ${o.yearly ? 'التقرير السنوي' : 'التقرير الشهري'} لأعمال إدارة الحركة والمواصلات بالمستشفى ${period}، متضمناً مؤشرات الأداء وحجم المهام المنفذة وأداء السائقين وحالة الأسطول، للاطلاع والتوجيه.</div>
            <div class="sec"><h3>أولاً: الملخص التنفيذي ومؤشرات الأداء</h3>
            <div class="kp">
              <div class="g"><small>إجمالي الطلبات</small><b>${mrN(S.total)}</b>${P ? mrDelta(S.total, P.total) : ''}</div>
              <div><small>الطلبات المنجزة</small><b>${mrN(S.done)}</b>${P ? mrDelta(S.done, P.done) : ''}</div>
              <div class="g"><small>نسبة الإنجاز</small><b>${mrPct(S.done, S.total)}%</b></div>
              <div><small>الطلبات العاجلة</small><b>${mrN(S.urgent)}</b></div>
              <div><small>متوسط زمن قبول الطلب</small><b>${mrMin(S.acc)}</b></div>
              <div><small>متوسط زمن الإنجاز</small><b>${mrMin(S.fin)}</b></div>
              <div class="g"><small>الوصول ضمن المدة المحددة</small><b>${S.onTime == null ? '—' : Math.round(S.onTime) + '%'}</b></div>
              <div class="g"><small>متوسط تقييم الخدمة</small><b>${S.rate ? S.rate.toFixed(1) + ' من 5' : '—'}</b><i class="eq">${S.rated ? 'من ' + mrN(S.rated) + ' تقييم' : ''}</i></div>
            </div></div>
            <div class="sec"><h3>ثانياً: توزيع الطلبات حسب نوع المهمة</h3>
              <table class="t"><thead><tr><th>نوع المهمة</th><th>العدد</th><th>النسبة</th><th>التوزيع</th></tr></thead><tbody>${mrBarRows(cats, S.total)}</tbody></table></div>
            <div class="two">
              <div class="sec"><h3>ثالثاً: التوزيع حسب الورديات</h3><table class="t"><thead><tr><th>الوردية</th><th>العدد</th><th>النسبة</th><th></th></tr></thead><tbody>${mrBarRows(shRows, S.total, Math.max(...sh, 1))}</tbody></table></div>
              <div class="sec"><h3>رابعاً: أكثر الجهات طلباً للخدمة</h3><table class="t"><thead><tr><th>الجهة الطالبة</th><th>العدد</th><th>النسبة</th><th></th></tr></thead><tbody>${mrBarRows(pick, S.total)}</tbody></table></div>
            </div>
            <div class="sec"><h3>خامساً: أكثر الجهات المستلمة (وجهات التسليم)</h3>
              <table class="t"><thead><tr><th>الجهة المستلمة</th><th>العدد</th><th>النسبة</th><th>التوزيع</th></tr></thead><tbody>${mrBarRows(dest, S.total)}</tbody></table></div>
            <div class="sec"><h3>سادساً: أداء السائقين</h3>
              <table class="t"><thead><tr><th>#</th><th>السائق</th><th>المهام المنجزة</th><th>النسبة</th><th>متوسط التقييم</th><th>متوسط زمن الإنجاز</th></tr></thead><tbody>${drvRows}</tbody></table></div>
            ${monthly}
            <div class="two">
              <div class="sec"><h3>سابعاً: إفادات الطلبات (التصعيد)</h3>
                <table class="t"><tbody>
                  <tr><td class="l">إجمالي الإفادات</td><td>${mrN(S.esc.length)}</td></tr>
                  <tr><td class="l">عدم قبول الطلب خلال 30 دقيقة</td><td>${mrN(escNA)}</td></tr>
                  <tr><td class="l">عدم وصول السائق في الموعد</td><td>${mrN(escNS)}</td></tr>
                  <tr><td class="l">تمت معالجتها</td><td>${mrN(escOk)} (${mrPct(escOk, S.esc.length)}%)</td></tr>
                  <tr><td class="l">طلبات لم تُستكمل حتى نهاية الفترة</td><td>${mrN(S.open)}</td></tr>
                  <tr><td class="l">متوسط انتظار السائق لدى الجهة</td><td>${mrMin(S.wait)}</td></tr>
                  <tr><td class="l">طلبات موثّق استلامها بتوقيع المستلم</td><td>${mrN(o.cur.filter(r => r.status === 'delivered' && r.pod).length)} (${mrPct(o.cur.filter(r => r.status === 'delivered' && r.pod).length, S.done)}%)</td></tr>
                </tbody></table></div>
              <div class="sec"><h3>ثامناً: الأسطول وطلبات تأمين المركبات</h3>
                <table class="t"><tbody>
                  <tr><td class="l">السيارات بحالة جيدة</td><td>${mrN(fl.good)} من ${mrN(flT)}</td></tr>
                  <tr><td class="l">السيارات بحالة غير جيدة</td><td>${mrN(fl.fair)}</td></tr>
                  <tr><td class="l">السيارات المعطّلة</td><td>${mrN(fl.broken)}</td></tr>
                  ${(() => { const fk = dayKeyOf(new Date(o.from)), tk = dayKeyOf(new Date(o.to)); let mt = 0, ex = 0, sn = 0; Object.values(fleetDocs || {}).forEach(d => { (d.log || []).forEach(x => { if (x.d >= fk && x.d < tk) mt++; }); DOC_FIELDS.forEach(([k]) => { const st = docState(d[k]); if (st === 'ex') ex++; else if (st === 'soon') sn++; }); }); return `<tr><td class="l">أعمال الصيانة المسجلة</td><td>${mrN(mt)}</td></tr><tr><td class="l">وثائق منتهية / قريبة الانتهاء</td><td>${mrN(ex)} / ${mrN(sn)}</td></tr>`; })()}
                  ${o.checks ? `<tr><td class="l">الفحوصات اليومية للمركبات</td><td>${mrN(o.checks.length)}${o.checks.filter(c => c.issues).length ? ' (' + mrN(o.checks.filter(c => c.issues).length) + ' بملاحظات)' : ''}</td></tr>` : ''}
                  ${vq ? `<tr><td class="l">طلبات تأمين المركبات</td><td>${mrN(vq.length)}</td></tr>
                  <tr><td class="l">المعتمدة / المنفذة</td><td>${mrN(vc('approved') + vc('done'))}</td></tr>
                  <tr><td class="l">المرفوضة / الملغاة</td><td>${mrN(vc('rejected') + vc('cancelled'))}</td></tr>` : ''}
                </tbody></table></div>
            </div>
            ${o.att ? `<div class="sec"><h3>تاسعاً: الإفادات الصادرة لمنسوبي الإدارة</h3>
              <table class="t"><thead><tr><th>المجموعة</th><th>نوع الإفادة</th><th>العدد</th></tr></thead><tbody>${[['الدوام', ATT_DUTY_KINDS], ['مهام الإسناد والتسليم', ATT_TASK_KINDS], ['الانضباط والالتزام', ATT_CONDUCT_KINDS.concat(['other'])]].map(([g, ks]) => { const rows = ks.map(k => [k, o.att.filter(r => r.kind === k).length]).filter(x => x[1] > 0); const tot = o.att.filter(r => ks.includes(r.kind)).length; return rows.length ? rows.map(([k, n], i) => `<tr>${i === 0 ? `<td class="l" rowspan="${rows.length}"><b>${g}</b><br><small>${mrN(tot)}</small></td>` : ''}<td class="l">${ATT_TYPES[k].ar}</td><td>${mrN(n)}</td></tr>`).join('') : `<tr><td class="l"><b>${g}</b></td><td class="l">—</td><td>0</td></tr>`; }).join('')}</tbody><tfoot><tr><td class="l" colspan="2">الإجمالي</td><td><b>${mrN(o.att.length)}</b></td></tr></tfoot></table></div>` : ''}
            <div class="sec mr-notes-sec"><h3>${o.att ? 'عاشراً' : 'تاسعاً'}: الإنجازات والملاحظات والتوصيات</h3>
              <div class="nt ${o.notes.trim() ? '' : 'empty'}" contenteditable="${o.canEdit ? 'true' : 'false'}" data-ph="${o.canEdit ? 'اضغط هنا لكتابة الإنجازات والملاحظات والتوصيات (اختياري) — تُحفظ تلقائياً وتظهر لكل المخوّلين' : 'لا توجد ملاحظات'}" oninput="this.classList.toggle('empty', !this.innerText.trim()); mrSaveNotes(this)">${e(o.notes.trim())}</div></div>
            <div class="to" style="margin-top:10px;background:#f8fafc;border-right-color:#0b2545">وتفضلوا بقبول خالص التحية والتقدير،،،</div>
            <div class="sg">
              <div class="dsg"><span>مدير إدارة الحركة والمواصلات</span><b>${e(dirName)}</b>${o.apv ? `<img class="sigimg" src="${DIRECTOR_SIGNATURE_URL}" alt="التوقيع"><em>التوقيع</em><span class="sig-ok">اعتُمد إلكترونياً بتاريخ ${new Date(o.apv.at).toLocaleDateString('en-GB')}</span>` : `<span class="sig-wait">${o.partial ? 'يُعتمد ويُوقَّع بعد اكتمال المدة' : 'بانتظار اعتماد مدير الإدارة'}</span><em>التوقيع</em>`}</div>
              <div>اعتماد / توجيه سعادة مساعد المشرف العام<br>للشؤون الإدارية والتشغيلية<br>..............................................<br>التوقيع:</div>
            </div>
            <div class="ft"><span>أُعدّ هذا التقرير آلياً من منصة ودّيها بتاريخ ${greg} — الأرقام مستخرجة من سجل الطلبات والأرشيف${PLATFORM_TRIAL ? ' — الإصدار التجريبي المعتمد' : ''}</span><span dir="ltr">${repNo}</span></div>`;
        }
        function printMgmtReport() { try { document.querySelectorAll('#mrSheet .mr-notes-sec').forEach(x => { const nt = x.querySelector('.nt'); x.classList.toggle('nt-empty', !(nt && nt.innerText.trim())); }); } catch (e) {} const t0 = document.title; try { document.title = 'ودّيها - ' + (document.getElementById('mrBarTitle').textContent || 'تقرير'); } catch (e) {} document.body.classList.add('mr-printing'); setTimeout(() => { try { window.print(); } finally { setTimeout(() => { document.body.classList.remove('mr-printing'); document.title = t0; }, 800); } }, 60); }
        function closeMrPrint() { document.getElementById('mrPrintView').style.display = 'none'; document.body.classList.remove('mr-printing'); }

        // =================================================================
        // العمليات: تأكيد الاستلام • وثائق المركبات والصيانة • الفحص اليومي • الرحلات المجدولة المتكررة
        // =================================================================
        const OPS_FLEET_VIEW = ['1020', '2030', '1010', '5060', '6070', '7080'];
        const OPS_FLEET_EDIT = ['1020', '2030', '1010', '5060', '6070'];
        const OPS_REC_EDIT = ['1020', '2030', '1010', '5060'];
        const OPS_REC_RUN = ['1020', '2030', '1010', '5060', '4050'];
        function opsRk() { return String(activePermissionKey || ''); }
        function opsUid() { try { return (firebaseAuth && firebaseAuth.currentUser) ? firebaseAuth.currentUser.uid : ''; } catch (e) { return ''; } }
        function opsMe() { return activeStaffMember ? escPlainName(activeStaffMember.arName) : ''; }
        function opsCloud() { return !!(isFirebaseCloudActive && firestoreDb); }
        function opsToday() { return dayKeyOf(new Date()); }
        function opsVehLabel(line) { const v = (fleetVehicles || []).find(x => Number(x.line) === Number(line)); return v ? `سطر ${v.line}: ${v.name} ${v.type || ''} (${v.plate || '—'})` : 'سطر ' + line; }
        function opsDateAr(k) { if (!k) return '—'; const p = String(k).split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : k; }
        function openOpsModal(ico, title, sub, html) {
            document.getElementById('opsIco').innerHTML = `<i class="fa-solid ${ico}"></i>`;
            document.getElementById('opsTitle').textContent = title; document.getElementById('opsSub').textContent = sub || '';
            document.getElementById('opsBody').innerHTML = html; setDisplay('opsModal', true, 'flex');
            try { toggleMoreMenu(false); } catch (e) {}
        }
        function closeOpsModal() { setDisplay('opsModal', false); }
        function confirmLogout() {
            const ar = currentLang !== 'en';
            openOpsModal('fa-power-off', ar ? 'تسجيل الخروج' : 'Sign out', ar ? 'هل تريد الخروج من المنصة؟' : 'Do you want to sign out?',
                `<div class="grid grid-cols-2 gap-2 mt-1"><button type="button" onclick="closeOpsModal(); logoutAllUsers();" class="bg-rose-600 hover:bg-rose-500 text-white font-black text-sm py-2.5 rounded-xl cursor-pointer"><i class="fa-solid fa-power-off ml-1"></i>${ar ? 'نعم، خروج' : 'Yes, sign out'}</button><button type="button" onclick="closeOpsModal()" class="bg-slate-200 hover:bg-slate-300 text-slate-800 font-black text-sm py-2.5 rounded-xl cursor-pointer">${ar ? 'إلغاء' : 'Cancel'}</button></div>`);
        }

        // ---------- 1) تأكيد الاستلام عند التسليم ----------
        let podReqId = null, podDrawn = false, podCtx = null;
        function markOrderDelivered(reqId) {
            if (isVisitorReadOnly()) { showVisitorReadOnlyAlert(); return; }
            const req = requests.find(r => r.id === reqId); if (!req) return;
            podReqId = reqId; podDrawn = false;
            document.getElementById('podSub').textContent = `الطلب #${req.id} — ${String(req.destination || '').slice(0, 50)}`;
            document.getElementById('podName').value = ''; document.getElementById('podEmp').value = '';
            document.getElementById('podErr').classList.add('hidden');
            setDisplay('podModal', true, 'flex'); podInitCanvas();
            setTimeout(() => { try { document.getElementById('podName').focus(); } catch (e) {} }, 80);
        }
        function closePod() { setDisplay('podModal', false); podReqId = null; }
        function podInitCanvas() {
            const c = document.getElementById('podCanvas'); if (!c) return;
            podCtx = c.getContext('2d'); podCtx.fillStyle = '#fff'; podCtx.fillRect(0, 0, c.width, c.height);
            podCtx.strokeStyle = '#1e3a8a'; podCtx.lineWidth = 4; podCtx.lineCap = 'round'; podCtx.lineJoin = 'round';
            if (c.__bound) return; c.__bound = true; let drawing = false;
            const pt = e => { const r = c.getBoundingClientRect(); const t = e.touches ? e.touches[0] : e; return [(t.clientX - r.left) * c.width / r.width, (t.clientY - r.top) * c.height / r.height]; };
            const down = e => { e.preventDefault(); drawing = true; const [x, y] = pt(e); podCtx.beginPath(); podCtx.moveTo(x, y); };
            const move = e => { if (!drawing) return; e.preventDefault(); const [x, y] = pt(e); podCtx.lineTo(x, y); podCtx.stroke(); podDrawn = true; };
            const up = () => { drawing = false; };
            c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
            c.addEventListener('touchstart', down, { passive: false }); c.addEventListener('touchmove', move, { passive: false }); c.addEventListener('touchend', up);
        }
        function podClear() { podDrawn = false; podInitCanvas(); }
        function podSigData() {
            try { const c = document.getElementById('podCanvas'); const o = document.createElement('canvas'); o.width = 320; o.height = 120; const x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 320, 120); x.drawImage(c, 0, 0, 320, 120); return o.toDataURL('image/png'); } catch (e) { return ''; }
        }
        function podSubmit() {
            const err = document.getElementById('podErr');
            const name = sanitizeHtmlInput((document.getElementById('podName').value || '').trim().replace(/\s+/g, ' ')).slice(0, 60);
            const emp = sanitizeHtmlInput((document.getElementById('podEmp').value || '').trim()).slice(0, 20);
            if (name.length < 3) { err.textContent = 'اكتب اسم المستلم (3 أحرف على الأقل).'; err.classList.remove('hidden'); return; }
            if (!podDrawn) { err.textContent = 'يلزم توقيع المستلم داخل المربع.'; err.classList.remove('hidden'); return; }
            const req = requests.find(r => r.id === podReqId); if (!req) { closePod(); return; }
            req.pod = { name, empNo: emp, sig: podSigData(), atMs: Date.now(), by: opsMe() };
            closePod(); finalizeDelivered(req);
        }
        function finalizeDelivered(req) {
            if (req.status === 'arrived_pickup') req.waitSeconds = Math.round((Date.now() - (req.arrivedPickupAtMs || Date.now())) / 1000);
            req.status = 'delivered'; req.deliveredAtMs = Date.now(); req.etaMinutes = 0;
            saveStateToLocal(); playQuickSendConfirmationBeep();
            logCyberEvent(`تسليم الطلب (#${req.id}) واستلامه من: ${req.pod ? req.pod.name : '—'}.`);
            showToast(currentLang === 'ar' ? `تم تسليم الطلب #${req.id} وتوثيق الاستلام ✓` : `Order #${req.id} delivered ✓`, req.pod ? 'المستلم: ' + req.pod.name : '', 'fa-check-double', 'teal');
            renderAll();
        }
        function podLineHtml(req) {
            if (!req || req.status !== 'delivered' || !req.pod) return '';
            const t = new Date(req.pod.atMs || req.deliveredAtMs || Date.now()); const hh = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
            return `<div class="pod-line"><i class="fa-solid fa-file-signature"></i><span>${currentLang === 'ar' ? 'استلمه' : 'Received by'}: ${escHtml(req.pod.name)}${req.pod.empNo ? ' (' + escHtml(req.pod.empNo) + ')' : ''} — ${hh}</span>${req.pod.sig ? `<button type="button" onclick="podShow('${escHtml(req.id)}')">${currentLang === 'ar' ? 'عرض التوقيع' : 'View signature'}</button>` : ''}</div>`;
        }
        function podShow(id) {
            const r = requests.find(x => x.id === id); if (!r || !r.pod) return;
            openOpsModal('fa-file-signature', 'توقيع المستلم', `الطلب #${r.id}`, `<div class="ops-sec text-center"><img src="${r.pod.sig}" alt="التوقيع" style="max-width:100%;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px"><div class="mt-2 font-black text-[12.5px]">${escHtml(r.pod.name)}${r.pod.empNo ? ' — ' + escHtml(r.pod.empNo) : ''}</div><div class="text-[11px] text-slate-500 font-bold">${new Date(r.pod.atMs).toLocaleString('en-GB')} • السائق: ${escHtml(r.pod.by || r.driver || '')}</div></div>`);
        }

        // ---------- 2) وثائق المركبات والصيانة ----------
        let fleetDocs = {}; let fleetDocsLoaded = false;
        const DOC_FIELDS = [['regExp', 'الاستمارة'], ['insExp', 'التأمين'], ['inspExp', 'الفحص الدوري'], ['nextMaint', 'الصيانة القادمة']];
        const MAINT_TYPES = ['صيانة دورية', 'تغيير زيت', 'إطارات', 'بطارية', 'إصلاح عطل', 'تكييف', 'أخرى'];
        function docState(k) { if (!k) return 'na'; const d = Math.floor((new Date(k + 'T00:00:00').getTime() - new Date(opsToday() + 'T00:00:00').getTime()) / 864e5); return d < 0 ? 'ex' : d <= 30 ? 'soon' : 'ok'; }
        function docChip(k) { const st = docState(k); const lbl = { ex: 'منتهية', soon: 'خلال 30 يوماً', ok: 'سارية', na: 'غير مدخلة' }[st]; return `<span class="ops-chip ${st}">${lbl}</span>`; }
        async function loadFleetDocs(force) {
            if (!opsCloud() || !OPS_FLEET_VIEW.includes(opsRk())) return;
            if (fleetDocsLoaded && !force) return;
            try { const s = await firestoreDb.collection('kah_fleet_docs').get(); const m = {}; s.forEach(d => { const x = d.data() || {}; if (x.line != null) m[String(x.line)] = x; }); fleetDocs = m; fleetDocsLoaded = true; } catch (e) { reportCloudError('وثائق المركبات', e); }
            renderOpsTiles();
        }
        function fleetDocAlerts() { let n = 0; Object.values(fleetDocs).forEach(d => DOC_FIELDS.forEach(([k]) => { const st = docState(d[k]); if (st === 'ex' || st === 'soon') n++; })); return n; }
        function openFleetDocs() {
            if (!OPS_FLEET_VIEW.includes(opsRk())) return;
            openOpsModal('fa-file-shield', 'وثائق المركبات والصيانة', 'الاستمارة • التأمين • الفحص الدوري • الصيانة — مع تنبيه قبل الانتهاء بشهر', '<div class="text-center p-6 font-black text-slate-500">جارٍ التحميل…</div>');
            loadFleetDocs(true).then(renderFleetDocs);
        }
        function renderFleetDocs(openLine) {
            const can = OPS_FLEET_EDIT.includes(opsRk()); const alerts = fleetDocAlerts();
            const head = `<div class="ops-sec ops-row"><span class="ops-h"><i class="fa-solid fa-bell"></i>${alerts ? `يوجد ${alerts} تنبيه (منتهية أو قريبة الانتهاء)` : 'لا توجد وثائق منتهية أو قريبة الانتهاء'}</span></div>`;
            const order = (fleetVehicles || []).map(v => v.line).sort((a, b) => { const w = l => { const d = fleetDocs[String(l)] || {}; return DOC_FIELDS.some(([k]) => docState(d[k]) === 'ex') ? 0 : DOC_FIELDS.some(([k]) => docState(d[k]) === 'soon') ? 1 : 2; }; return w(a) - w(b) || a - b; });
            const cards = order.map(l => {
                const d = fleetDocs[String(l)] || {}; const ed = can && String(openLine) === String(l);
                const grid = DOC_FIELDS.map(([k, lb]) => `<div><small>${lb}</small>${ed ? `<input type="date" class="ops-in" id="fd_${k}" value="${escHtml(d[k] || '')}">` : `<b class="text-[12px]">${opsDateAr(d[k])}</b>${docChip(d[k])}`}</div>`).join('');
                const log = (d.log || []).slice(-5).reverse().map(x => `<div><b>${opsDateAr(x.d)}</b><span>${escHtml(x.type)}${x.note ? ' — ' + escHtml(x.note) : ''}</span></div>`).join('');
                const addLog = ed ? `<div class="ops-grid4" style="grid-template-columns:1fr 1fr 2fr"><div><small>تاريخ الصيانة</small><input type="date" class="ops-in" id="fd_ld" value="${opsToday()}"></div><div><small>النوع</small><select class="ops-in" id="fd_lt">${MAINT_TYPES.map(t => `<option>${t}</option>`).join('')}</select></div><div><small>ملاحظة (اختياري)</small><input class="ops-in" id="fd_ln" maxlength="120" placeholder="مثال: تغيير فحمات"></div></div>` : '';
                return `<div class="ops-sec"><div class="ops-row"><span class="ops-h"><i class="fa-solid fa-car-side"></i>${escHtml(opsVehLabel(l))}</span>
                    ${can ? (ed ? `<span class="flex gap-2"><button type="button" class="ops-btn pri" onclick="saveFleetDoc(${l}, this)"><i class="fa-solid fa-floppy-disk"></i> حفظ</button><button type="button" class="ops-btn gh" onclick="renderFleetDocs()">إلغاء</button></span>` : `<button type="button" class="ops-btn dk" onclick="renderFleetDocs(${l})"><i class="fa-solid fa-pen"></i> تحديث</button>`) : ''}</div>
                    <div class="ops-grid4">${grid}</div>${addLog}
                    ${log ? `<div class="ops-log"><div style="border:0"><b><i class="fa-solid fa-screwdriver-wrench text-amber-600"></i> آخر أعمال الصيانة</b></div>${log}</div>` : ''}</div>`;
            }).join('');
            document.getElementById('opsBody').innerHTML = head + cards;
        }
        async function saveFleetDoc(line, btn) {
            if (!OPS_FLEET_EDIT.includes(opsRk())) return; btn.disabled = true;
            const cur = Object.assign({ line: Number(line), regExp: '', insExp: '', inspExp: '', nextMaint: '', log: [] }, fleetDocs[String(line)] || {});
            DOC_FIELDS.forEach(([k]) => { const el = document.getElementById('fd_' + k); if (el) cur[k] = el.value || ''; });
            const ln = (document.getElementById('fd_ln') || {}).value || ''; const lt = (document.getElementById('fd_lt') || {}).value || ''; const ld = (document.getElementById('fd_ld') || {}).value || '';
            const addLog = !!ln.trim() || (lt && lt !== MAINT_TYPES[0]) ? true : false;
            const log = (cur.log || []).slice();
            if (addLog && ld) log.push({ d: ld, type: lt, note: sanitizeHtmlInput(ln.trim()).slice(0, 120), by: opsMe() });
            const rec = { line: Number(line), regExp: cur.regExp, insExp: cur.insExp, inspExp: cur.inspExp, nextMaint: cur.nextMaint, log: log.slice(-40), byName: opsMe(), atMs: Date.now() };
            try {
                if (opsCloud()) await firestoreDb.collection('kah_fleet_docs').doc('v' + line).set(rec);
                fleetDocs[String(line)] = rec; logCyberEvent(`تحديث وثائق/صيانة السيارة (سطر ${line}).`);
                showToast('تم الحفظ ✓', opsVehLabel(line), 'fa-file-shield', 'teal'); renderFleetDocs(); renderOpsTiles();
            } catch (e) { btn.disabled = false; reportCloudError('وثائق المركبات', e); }
        }
        function fleetLogAdd(line, type, note) { /* محجوز للتوسعة */ }

        // ---------- 3) الفحص اليومي للمركبة قبل الوردية ----------
        const CHECK_ITEMS = [['tires', 'الإطارات', 'fa-circle-dot'], ['fuel', 'الوقود', 'fa-gas-pump'], ['oil', 'الزيت والسوائل', 'fa-oil-can'], ['lights', 'الأنوار والإشارات', 'fa-lightbulb'], ['ac', 'التكييف', 'fa-snowflake'], ['clean', 'النظافة', 'fa-broom'], ['safety', 'أدوات السلامة والطفاية', 'fa-fire-extinguisher']];
        let myCheckToday = null; let myCheckLoadedDay = ''; let checksToday = []; let checksLoadedDay = '';
        function checkId(day, uid) { return day + '_' + uid; }
        async function loadMyCheck(force) {
            const uid = opsUid(); const day = opsToday(); if (!opsCloud() || !uid || opsRk() !== '4050') return;
            if (myCheckLoadedDay === day && !force) return;
            try { const d = await firestoreDb.collection('kah_vehicle_checks').doc(checkId(day, uid)).get(); myCheckToday = d && d.exists ? d.data() : null; myCheckLoadedDay = day; } catch (e) { myCheckToday = null; }
            renderDriverCheckCard();
        }
        function renderDriverCheckCard() {
            const el = document.getElementById('drvCheckCard'); if (!el) return;
            if (!isAuthenticated || opsRk() !== '4050') { el.innerHTML = ''; el.style.display = 'none'; return; }
            el.style.display = '';
            const c = myCheckToday && myCheckToday.day === opsToday() ? myCheckToday : null;
            el.innerHTML = c ? `<div class="drv-check-card done"><div class="flex items-center gap-3"><div class="ops-hico" style="background:linear-gradient(145deg,#6ee7b7,#059669)"><i class="fa-solid fa-clipboard-check"></i></div><div><b>تم الفحص اليومي ✓</b><small>${escHtml(opsVehLabel(c.line))} — ${c.issues ? `<span style="color:#fda4af">${c.issues} ملاحظة أُبلغ بها مشرف الأسطول</span>` : 'كل البنود سليمة'}</small></div></div><button type="button" class="ops-btn gh" onclick="openDailyCheck()">تعديل</button></div>`
                : `<div class="drv-check-card"><div class="flex items-center gap-3"><div class="ops-hico"><i class="fa-solid fa-clipboard-list"></i></div><div><b>الفحص اليومي للمركبة</b><small>قبل بدء الوردية — يستغرق دقيقة واحدة</small></div></div><button type="button" class="ops-btn pri" onclick="openDailyCheck()"><i class="fa-solid fa-play"></i> ابدأ الفحص</button></div>`;
        }
        function openDailyCheck() {
            const c = myCheckToday && myCheckToday.day === opsToday() ? myCheckToday : null;
            const myLine = (() => { try { const d = driversRoster.find(x => x.id === (activeStaffMember || {}).driverId); const m = d && String(d.vehicleLine || '').match(/\d+/); return m ? Number(m[0]) : 1; } catch (e) { return 1; } })();
            const line = c ? c.line : myLine; const items = c ? c.items || {} : {};
            const html = `<div class="ops-sec"><small class="font-black text-slate-500">المركبة</small><select id="ckLine" class="ops-in mt-1">${(fleetVehicles || []).map(v => `<option value="${v.line}" ${Number(v.line) === Number(line) ? 'selected' : ''}>${escHtml(opsVehLabel(v.line))}</option>`).join('')}</select></div>
                <div class="ops-chk">${CHECK_ITEMS.map(([k, lb, ic]) => { const bad = items[k] === false; return `<label class="${bad ? 'bad' : ''}" onclick="ckToggle(this)" data-k="${k}" data-ok="${bad ? '0' : '1'}"><span><i class="fa-solid ${ic}"></i>${lb}</span><span class="tg">${bad ? 'يوجد ملاحظة' : 'سليم'}</span></label>`; }).join('')}</div>
                <div class="ops-grid4" style="grid-template-columns:1fr 2fr"><div><small>قراءة العداد (كم)</small><input id="ckOdo" inputmode="numeric" class="ops-in" value="${c && c.odo ? c.odo : ''}" placeholder="اختياري"></div><div><small>ملاحظات</small><input id="ckNotes" maxlength="300" class="ops-in" value="${c ? escHtml(c.notes || '') : ''}" placeholder="اكتب الملاحظة إن وجدت"></div></div>
                <div class="ops-sec mt-2">
                    <label class="flex items-center gap-2 font-black text-slate-700"><input id="ckFuelRefilled" type="checkbox" ${c && c.fuelRefilled ? 'checked' : ''} onchange="toggleFuelCheckFields()"> هل تمت تعبئة الوقود؟</label>
                    <div id="ckFuelFields" class="ops-grid4 mt-2 ${c && c.fuelRefilled ? '' : 'hidden'}" style="grid-template-columns:1fr 1fr 1fr">
                        <div><small>مرحلة التعبئة</small><select id="ckFuelStage" class="ops-in"><option value="">اختر المرحلة</option><option value="during" ${c && c.fuelStage === 'during' ? 'selected' : ''}>أثناء المناوبة</option><option value="after" ${c && c.fuelStage === 'after' ? 'selected' : ''}>بعد المناوبة</option></select></div>
                        <div><small>كمية الوقود (لتر)</small><input id="ckFuelAmount" type="number" min="0.1" max="10000" step="0.1" class="ops-in" value="${c && c.fuelAmount != null ? c.fuelAmount : ''}" placeholder="مثال: 35"></div>
                        <div><small>نوع الوقود</small><select id="ckFuelType" class="ops-in"><option value="">اختر النوع</option><option value="91" ${c && c.fuelType === '91' ? 'selected' : ''}>بنزين 91</option><option value="95" ${c && c.fuelType === '95' ? 'selected' : ''}>بنزين 95</option></select></div>
                    </div>
                </div>
                <p class="text-[10.5px] font-bold text-slate-500 mt-2">اضغط على البند لتغييره إلى «يوجد ملاحظة». تُبلَّغ الملاحظات لمشرف الأسطول تلقائياً.</p>
                <button type="button" class="ops-btn pri w-full mt-3" style="padding:13px" onclick="submitDailyCheck(this)"><i class="fa-solid fa-clipboard-check"></i> حفظ الفحص اليومي</button>`;
            openOpsModal('fa-clipboard-list', 'الفحص اليومي للمركبة', 'قبل بدء الوردية — ' + opsDateAr(opsToday()), html);
        }
        function ckToggle(el) { const ok = el.getAttribute('data-ok') === '1'; el.setAttribute('data-ok', ok ? '0' : '1'); el.classList.toggle('bad', ok); el.querySelector('.tg').textContent = ok ? 'يوجد ملاحظة' : 'سليم'; }
        function toggleFuelCheckFields() {
            const check = document.getElementById('ckFuelRefilled');
            const fields = document.getElementById('ckFuelFields');
            if (fields) fields.classList.toggle('hidden', !(check && check.checked));
        }
        async function submitDailyCheck(btn) {
            const uid = opsUid(); if (!uid) return; btn.disabled = true;
            const items = {}; document.querySelectorAll('#opsBody .ops-chk label').forEach(l => { items[l.getAttribute('data-k')] = l.getAttribute('data-ok') === '1'; });
            const fuelRefilled = !!(document.getElementById('ckFuelRefilled') && document.getElementById('ckFuelRefilled').checked);
            const fuelStage = fuelRefilled ? (document.getElementById('ckFuelStage').value || '') : '';
            const fuelAmount = fuelRefilled ? Number(document.getElementById('ckFuelAmount').value) : null;
            const fuelType = fuelRefilled ? (document.getElementById('ckFuelType').value || '') : '';
            if (fuelRefilled && (!['during','after'].includes(fuelStage) || !Number.isFinite(fuelAmount) || fuelAmount <= 0 || fuelAmount > 10000 || !['91','95'].includes(fuelType))) {
                btn.disabled = false;
                showToast('أكمل بيانات تعبئة الوقود', 'حدد مرحلة التعبئة والكمية باللتر ونوع البنزين 91 أو 95.', 'fa-gas-pump', 'amber');
                return;
            }
            const issues = Object.values(items).filter(v => !v).length; const day = opsToday();
            const rec = { id: checkId(day, uid), line: Number(document.getElementById('ckLine').value) || 1, day, driverUid: uid, driverName: opsMe(), items, odo: Math.max(0, parseInt((document.getElementById('ckOdo').value || '').replace(/\D/g, ''), 10) || 0), fuelRefilled, fuelStage, fuelAmount, fuelType, notes: sanitizeHtmlInput((document.getElementById('ckNotes').value || '').trim()).slice(0, 300), issues, atMs: Date.now() };
            try {
                if (opsCloud()) await firestoreDb.collection('kah_vehicle_checks').doc(rec.id).set(rec);
                myCheckToday = rec; myCheckLoadedDay = day; closeOpsModal(); renderDriverCheckCard();
                logCyberEvent(`الفحص اليومي للسيارة (سطر ${rec.line}) — ${issues ? issues + ' ملاحظة' : 'سليمة'}.`);
                showToast('تم حفظ الفحص اليومي ✓', issues ? 'أُبلغ مشرف الأسطول بالملاحظات.' : 'كل البنود سليمة — وردية موفقة.', 'fa-clipboard-check', issues ? 'amber' : 'teal');
            } catch (e) { btn.disabled = false; reportCloudError('الفحص اليومي', e); }
        }
        async function loadChecksDay(day) {
            if (!opsCloud() || !OPS_FLEET_VIEW.includes(opsRk())) return [];
            try { const s = await firestoreDb.collection('kah_vehicle_checks').where('day', '==', day).limit(200).get(); const a = []; s.forEach(d => a.push(d.data())); return a; } catch (e) { reportCloudError('الفحوصات اليومية', e); return []; }
        }
        async function refreshChecksToday() { if (!OPS_FLEET_VIEW.includes(opsRk())) return; checksToday = await loadChecksDay(opsToday()); checksLoadedDay = opsToday(); renderOpsTiles(); }
        function openChecksBoard(day) {
            if (!OPS_FLEET_VIEW.includes(opsRk())) return; day = day || opsToday();
            openOpsModal('fa-clipboard-check', 'الفحص اليومي للمركبات', 'نتائج فحص السائقين قبل الوردية', '<div class="text-center p-6 font-black text-slate-500">جارٍ التحميل…</div>');
            loadChecksDay(day).then(list => {
                if (day === opsToday()) { checksToday = list; checksLoadedDay = day; renderOpsTiles(); }
                list.sort((a, b) => (b.issues || 0) - (a.issues || 0) || (b.atMs || 0) - (a.atMs || 0));
                const done = new Set(list.map(x => Number(x.line))); const notDone = (fleetVehicles || []).filter(v => fleetAvailabilityStatus(v.line) === 'available' && !done.has(Number(v.line)));
                const rows = list.map(c => `<div class="ops-sec"><div class="ops-row"><span class="ops-h"><i class="fa-solid fa-car-side"></i>${escHtml(opsVehLabel(c.line))}</span><span class="ops-chip ${c.issues ? 'ex' : 'ok'}">${c.issues ? c.issues + ' ملاحظة' : 'سليمة'}</span></div>
                    <div class="text-[11px] font-bold text-slate-600 mt-1">السائق: ${escHtml(c.driverName || '—')} • ${new Date(c.atMs).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}${c.odo ? ' • العداد: ' + Number(c.odo).toLocaleString('en-US') + ' كم' : ''}</div>
                    ${c.issues ? `<div class="flex flex-wrap gap-1.5 mt-2">${CHECK_ITEMS.filter(([k]) => c.items && c.items[k] === false).map(([, lb]) => `<span class="ops-chip ex">${lb}</span>`).join('')}</div>` : ''}
                    ${c.notes ? `<div class="text-[11.5px] font-bold text-slate-800 mt-2 bg-amber-50 border border-amber-200 rounded-xl p-2">${escHtml(c.notes)}</div>` : ''}</div>`).join('');
                document.getElementById('opsBody').innerHTML = `<div class="ops-sec ops-row"><span class="ops-h"><i class="fa-solid fa-calendar-day"></i>اليوم</span><input type="date" class="ops-in" style="width:auto" value="${day}" onchange="openChecksBoard(this.value)"></div>
                    <div class="ops-sec ops-row"><span class="ops-h"><i class="fa-solid fa-list-check"></i>تم فحص ${list.length} مركبة${list.filter(x => x.issues).length ? ` — منها ${list.filter(x => x.issues).length} بملاحظات` : ''}</span></div>
                    ${rows || '<div class="ops-sec text-center font-black text-slate-500">لا توجد فحوصات مسجلة في هذا اليوم.</div>'}
                    ${notDone.length && day === opsToday() ? `<div class="ops-sec"><div class="ops-h"><i class="fa-solid fa-hourglass-half"></i>لم تُفحص بعد</div><div class="flex flex-wrap gap-1.5 mt-2">${notDone.map(v => `<span class="ops-chip na">سطر ${v.line}</span>`).join('')}</div></div>` : ''}`;
            });
        }

        // ---------- 4) الرحلات المجدولة المتكررة ----------
        let recTrips = []; let recLoadedAt = 0; let recTimer = null;
        const REC_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        const REC_KINDS = ['نقل موظفين', 'نقل موظفات', 'مهمة رسمية', 'مراسلات رسمية', 'أخرى'];
        async function loadRecTrips(force) {
            if (!opsCloud() || !isAuthenticated) return;
            if (!force && Date.now() - recLoadedAt < 10 * 60000) return;
            try { const s = await firestoreDb.collection('kah_recurring').get(); const a = []; s.forEach(d => a.push(d.data())); recTrips = a; recLoadedAt = Date.now(); } catch (e) {}
            renderOpsTiles();
        }
        function startRecurringEngine() {
            stopRecurringEngine(); if (!OPS_REC_RUN.includes(opsRk())) return;
            const tick = async () => { try { await loadRecTrips(false); await runRecurring(); } catch (e) {} };
            setTimeout(tick, 4000); recTimer = setInterval(tick, 60000);
        }
        function stopRecurringEngine() { if (recTimer) { clearInterval(recTimer); recTimer = null; } }
        async function runRecurring() {
            if (!opsCloud() || !isAuthenticated || !OPS_REC_RUN.includes(opsRk())) return;
            const now = new Date();
            for (const t of recTrips) {
                if (!t || !t.active || !/^\d{2}:\d{2}$/.test(t.time || '')) continue;
                const [h, m] = t.time.split(':').map(Number);
                // يُنشأ قبل الموعد بربع ساعة — ويشمل الرحلات بعد منتصف الليل مباشرة (موعد الغد)
                let occ = null;
                for (const off of [0, 1, -1]) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + off, h, m, 0, 0); const diff = (d.getTime() - now.getTime()) / 60000; if (diff <= 15 && diff >= -60 && (t.days || []).includes(d.getDay())) { occ = d; break; } }
                if (!occ) continue;
                const ymd = dayKeyOf(occ).replace(/-/g, '');
                const id = 'RC-' + ymd + '-' + String(t.id).replace(/[^A-Za-z0-9]/g, '').slice(-8);
                if (requests.some(r => r.id === id)) continue;
                try { const ex = await firestoreDb.collection('kah_requests').doc(id).get(); if (ex && ex.exists) continue; } catch (e) { continue; }
                const avail = driversRoster.find(d => d.available) || driversRoster[0];
                const req = { id, title: sanitizeHtmlInput('🔁 ' + (t.title || 'رحلة مجدولة') + ' — ' + t.time), pickup: t.pickup || 'إدارة الحركة والمواصلات', dutyManagerName: '', optionalNote: t.note || '', missionOrderNo: '', assignKind: 'رحلة مجدولة', destination: t.destination || '—', status: 'pending', etaMinutes: 15, etaUrgent: false,
                    driver: avail ? avail.name : '', driverId: '', driverUid: '', vehicleLine: avail ? avail.vehicleLine : '', requestedAt24: getFormatted24hTimestamp(), createdAtMs: Date.now(), createdByActor: 'رحلة مجدولة — ' + (t.by || ''), createdByUid: opsUid(), extGrp: 'INT', acceptedByActor: '', acceptedByUid: '', lockVersion: 1, ratingStars: 0, recurringId: t.id };
                requests.unshift(req); saveStateToLocal(id);
                logCyberEvent(`إنشاء رحلة مجدولة تلقائياً (#${id}) — ${t.title} ${t.time}.`);
                renderAll();
            }
        }
        function openRecurring(editId) {
            const can = OPS_REC_EDIT.includes(opsRk());
            openOpsModal('fa-repeat', 'الرحلات المجدولة المتكررة', 'تُنشأ تلقائياً قبل موعدها بربع ساعة وتصل للسائقين كطلب عادي', '<div class="text-center p-6 font-black text-slate-500">جارٍ التحميل…</div>');
            loadRecTrips(true).then(() => renderRecurring(editId));
        }
        function renderRecurring(editId) {
            const can = OPS_REC_EDIT.includes(opsRk()); const e = escHtml;
            const t = editId ? recTrips.find(x => x.id === editId) || {} : {};
            const form = can ? `<div class="ops-sec"><div class="ops-h mb-2"><i class="fa-solid fa-plus"></i>${editId ? 'تعديل رحلة' : 'إضافة رحلة مجدولة'}</div>
                <div class="ops-grid4" style="grid-template-columns:1fr 1fr">
                  <div><small>نوع الرحلة</small><select id="rcKind" class="ops-in">${REC_KINDS.map(k => `<option ${t.title === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
                  <div><small>الموعد</small><input id="rcTime" type="time" class="ops-in" value="${e(t.time || '07:00')}"></div>
                  <div><small>من (نقطة الانطلاق)</small><input id="rcFrom" maxlength="60" class="ops-in" value="${e(t.pickup || '')}" placeholder="مثال: سكن الموظفات"></div>
                  <div><small>إلى (الوجهة)</small><input id="rcTo" maxlength="60" class="ops-in" value="${e(t.destination || '')}" placeholder="مثال: البوابة الرئيسية للمستشفى"></div>
                </div>
                <div class="mt-2"><small class="font-black text-slate-500">أيام التكرار</small><div class="ops-days mt-1">${REC_DAYS.map((d, i) => `<label><input type="checkbox" class="rcDay" value="${i}" ${(t.days || [0, 1, 2, 3, 4]).includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div></div>
                <div class="mt-2"><small class="font-black text-slate-500">ملاحظة للسائق (اختياري)</small><input id="rcNote" maxlength="150" class="ops-in mt-1" value="${e(t.note || '')}"></div>
                <div class="flex gap-2 mt-3"><button type="button" class="ops-btn pri" onclick="saveRecTrip('${e(editId || '')}', this)"><i class="fa-solid fa-floppy-disk"></i> حفظ</button>${editId ? `<button type="button" class="ops-btn gh" onclick="renderRecurring()">إلغاء</button>` : ''}</div></div>` : '';
            const list = recTrips.slice().sort((a, b) => String(a.time).localeCompare(String(b.time))).map(x => `<div class="ops-sec"><div class="ops-row"><span class="ops-h"><i class="fa-solid fa-van-shuttle"></i>${e(x.title)} — <span dir="ltr">${e(x.time)}</span></span><span class="ops-chip ${x.active ? 'ok' : 'na'}">${x.active ? 'مفعّلة' : 'موقوفة'}</span></div>
                <div class="text-[11.5px] font-bold text-slate-600 mt-1">${e(x.pickup || '—')} ← ${e(x.destination || '—')}</div>
                <div class="text-[11px] font-bold text-slate-500 mt-1">${(x.days || []).map(i => REC_DAYS[i]).join('، ')}${x.note ? ' • ' + e(x.note) : ''}</div>
                ${can ? `<div class="flex flex-wrap gap-2 mt-2"><button type="button" class="ops-btn gh" onclick="renderRecurring('${e(x.id)}')"><i class="fa-solid fa-pen"></i> تعديل</button><button type="button" class="ops-btn ${x.active ? 'gh' : 'dk'}" onclick="toggleRecTrip('${e(x.id)}')">${x.active ? 'إيقاف' : 'تفعيل'}</button><button type="button" class="ops-btn rd" onclick="deleteRecTrip('${e(x.id)}', this)"><i class="fa-solid fa-trash"></i> حذف</button></div>` : ''}</div>`).join('');
            document.getElementById('opsBody').innerHTML = form + (list || '<div class="ops-sec text-center font-black text-slate-500">لا توجد رحلات مجدولة بعد.</div>');
        }
        async function saveRecTrip(editId, btn) {
            if (!OPS_REC_EDIT.includes(opsRk())) return;
            const days = [...document.querySelectorAll('#opsBody .rcDay:checked')].map(x => Number(x.value));
            const from = sanitizeHtmlInput((document.getElementById('rcFrom').value || '').trim()).slice(0, 60), to = sanitizeHtmlInput((document.getElementById('rcTo').value || '').trim()).slice(0, 60);
            const time = document.getElementById('rcTime').value || '';
            if (!from || !to || !/^\d{2}:\d{2}$/.test(time) || !days.length) { showToast('أكمل البيانات', 'حدّد الموعد ونقطة الانطلاق والوجهة ويوماً واحداً على الأقل.', 'fa-pen', 'amber'); return; }
            btn.disabled = true;
            const prev = editId ? recTrips.find(x => x.id === editId) || {} : {};
            const rec = { id: editId || ('rec' + Date.now().toString(36)), title: document.getElementById('rcKind').value, pickup: from, destination: to, time, days, note: sanitizeHtmlInput((document.getElementById('rcNote').value || '').trim()).slice(0, 150), active: editId ? prev.active !== false : true, by: opsMe(), atMs: Date.now() };
            try { if (opsCloud()) await firestoreDb.collection('kah_recurring').doc(rec.id).set(rec); recTrips = recTrips.filter(x => x.id !== rec.id).concat([rec]); logCyberEvent(`حفظ رحلة مجدولة: ${rec.title} ${rec.time}.`); showToast('تم الحفظ ✓', `${rec.title} — ${rec.time}`, 'fa-repeat', 'teal'); renderRecurring(); renderOpsTiles(); }
            catch (e) { btn.disabled = false; reportCloudError('الرحلات المجدولة', e); }
        }
        async function toggleRecTrip(id) {
            if (!OPS_REC_EDIT.includes(opsRk())) return; const x = recTrips.find(r => r.id === id); if (!x) return;
            const rec = Object.assign({}, x, { active: !x.active, by: opsMe(), atMs: Date.now() });
            try { if (opsCloud()) await firestoreDb.collection('kah_recurring').doc(id).set(rec); Object.assign(x, rec); renderRecurring(); renderOpsTiles(); } catch (e) { reportCloudError('الرحلات المجدولة', e); }
        }
        let recDelArm = '';
        async function deleteRecTrip(id, btn) {
            if (!OPS_REC_EDIT.includes(opsRk())) return;
            if (recDelArm !== id) { recDelArm = id; btn.innerHTML = 'اضغط للتأكيد'; setTimeout(() => { if (recDelArm === id) { recDelArm = ''; try { btn.innerHTML = '<i class="fa-solid fa-trash"></i> حذف'; } catch (e) {} } }, 4000); return; }
            recDelArm = '';
            try { if (opsCloud()) await firestoreDb.collection('kah_recurring').doc(id).delete(); recTrips = recTrips.filter(x => x.id !== id); logCyberEvent('حذف رحلة مجدولة.'); renderRecurring(); renderOpsTiles(); } catch (e) { reportCloudError('الرحلات المجدولة', e); }
        }

        // ---------- البطاقات في خانة الأسطول + التنبيهات ----------
        function renderOpsTiles() {
            const el = document.getElementById('opsTiles'); if (!el) return;
            const rk = opsRk(); const show = isAuthenticated && OPS_FLEET_VIEW.includes(rk);
            el.style.display = show ? '' : 'none'; if (!show) return;
            const al = fleetDocAlerts(); const ckIss = checksToday.filter(x => x.issues).length; const act = recTrips.filter(x => x.active).length;
            el.innerHTML = `<button type="button" class="ops-tile" onclick="openFleetDocs()"><span class="ic"><i class="fa-solid fa-file-shield"></i></span><span><b>وثائق المركبات والصيانة</b><small>الاستمارة • التأمين • الفحص الدوري • سجل الصيانة</small></span>${al ? `<span class="cnt">${al} تنبيه</span>` : ''}</button>
                <button type="button" class="ops-tile" onclick="openChecksBoard()"><span class="ic"><i class="fa-solid fa-clipboard-check"></i></span><span><b>الفحص اليومي للمركبات</b><small>نتائج فحص السائقين قبل الوردية</small></span>${checksLoadedDay === opsToday() ? `<span class="cnt ${ckIss ? '' : 'ok'}">${ckIss ? ckIss + ' بملاحظات' : checksToday.length + ' فحص'}</span>` : ''}</button>
                <button type="button" class="ops-tile" onclick="openRecurring()"><span class="ic"><i class="fa-solid fa-repeat"></i></span><span><b>الرحلات المجدولة</b><small>نقل الموظفين والموظفات بمواعيد ثابتة</small></span>${act ? `<span class="cnt ok">${act} مفعّلة</span>` : ''}</button>`;
        }
        let opsAlertShown = '';
        async function opsOnLogin() {
            renderDriverCheckCard(); renderOpsTiles();
            if (!isAuthenticated) { stopRecurringEngine(); fleetDocs = {}; fleetDocsLoaded = false; myCheckToday = null; myCheckLoadedDay = ''; checksToday = []; checksLoadedDay = ''; recTrips = []; recLoadedAt = 0; opsAlertShown = ''; return; }
            startRecurringEngine();
            try { await loadMyCheck(true); } catch (e) {}
            if (OPS_FLEET_VIEW.includes(opsRk())) {
                try { await loadFleetDocs(true); await refreshChecksToday(); await loadRecTrips(true); } catch (e) {}
                const key = opsRk() + '_' + opsToday();
                if (['1020', '2030', '1010', '6070'].includes(opsRk()) && opsAlertShown !== key) {
                    opsAlertShown = key; const al = fleetDocAlerts(); const ck = checksToday.filter(x => x.issues).length;
                    if (al || ck) showToast('🚗 تنبيهات الأسطول', [al ? al + ' وثيقة منتهية أو قريبة الانتهاء' : '', ck ? ck + ' مركبة بملاحظات في فحص اليوم' : ''].filter(Boolean).join(' • '), 'fa-triangle-exclamation', 'amber');
                }
            }
        }
        // =================================================================
        // الحضور البديل لنظام «حيّاك»: إثبات العطل + تسجيل الحضور والانصراف البديل + اعتماد المدير ومساعده + كشف للطباعة
        // =================================================================
        let hyOpen = null; let hyPending = []; let hyMine = []; let hyHist = []; let hyTab = 'now'; let hyBusy = false;
        function hyStaff() { return hrStaffOk(); }
        function hyMgr() { return isAuthenticated && !isVisitorReadOnly() && ['1020', '2030', '1010'].includes(String(activePermissionKey)); }
        function hyCanClose() { return hyMgr() || (isAuthenticated && String(activePermissionKey) === '5060'); }
        function hyCloud() { return !!(isFirebaseCloudActive && firestoreDb); }
        function hyT(ms) { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
        function hyD(ms) { const d = new Date(ms); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; }
        function hyDT(ms) { return hyD(ms) + ' — ' + hyT(ms); }
        function hyDur(a, b) { const m = Math.max(0, Math.round(((b || Date.now()) - a) / 60000)); return m < 60 ? m + ' دقيقة' : Math.floor(m / 60) + ' ساعة' + (m % 60 ? ' و' + (m % 60) + ' دقيقة' : ''); }
        const HY_ST = { pending: ['بانتظار الاعتماد', 'soon', 'fa-hourglass-half'], approved: ['معتمد', 'ok', 'fa-circle-check'], rejected: ['مرفوض', 'ex', 'fa-circle-xmark'] };
        function hyChip(st) { const s = HY_ST[st] || HY_ST.pending; return `<span class="ops-chip ${s[1]}"><i class="fa-solid ${s[2]}"></i>${s[0]}</span>`; }
        function startHayakListeners(roleKey) {
            if (!hyCloud() || ['3040', '9010', '8090'].includes(String(roleKey))) return;
            try {
                cloudUnsubs.push(firestoreDb.collection('kah_hayak_outages').where('status', '==', 'open').onSnapshot(snap => {
                    let o = null; snap.forEach(d => { const x = d.data(); if (!o || x.startMs > o.startMs) o = x; }); hyOpen = o; renderHyBanner(); hyRefreshOpen();
                }, err => reportCloudError('حالة نظام حيّاك', err)));
                if (['1020', '2030', '1010'].includes(String(roleKey))) cloudUnsubs.push(firestoreDb.collection('kah_hayak_logs').where('status', '==', 'pending').onSnapshot(snap => {
                    const a = []; snap.forEach(d => a.push(d.data())); hyPending = a.sort((x, y) => x.atMs - y.atMs); renderHyBanner(); hyBadge(); hyRefreshOpen();
                }, err => reportCloudError('تسجيلات حيّاك', err)));
            } catch (e) {}
        }
        function hyBadge() { const n = hyMgr() ? hyPending.length : 0; const el = document.getElementById('menuHayakCount'); if (el) { el.textContent = n; el.style.display = n ? '' : 'none'; } }
        function hyMineFor(o, type) { return o ? hyMine.find(x => x.outageId === o.id && x.type === type) : null; }
        function renderHyBanner() {
            const el = document.getElementById('hyBanner'); if (!el) return;
            if (!isAuthenticated || !hyStaff()) { el.style.display = 'none'; el.innerHTML = ''; return; }
            let h = '';
            if (hyOpen) h += `<button type="button" class="hy-banner warn" onclick="openHayak('now')"><span class="hy-pulse"></span><span class="tx"><b>خدمة «حيّاك» غير متاحة الآن</b><small>منذ ${hyT(hyOpen.startMs)} — سجّل حضورك أو انصرافك من هنا ليُعتمد رسمياً</small></span><span class="go">تسجيل <i class="fa-solid fa-chevron-left"></i></span></button>`;
            if (hyMgr() && hyPending.length) h += `<button type="button" class="hy-banner info" onclick="openHayak('approve')"><i class="fa-solid fa-user-check"></i><span class="tx"><b>${hyPending.length} تسجيل بانتظار اعتمادك</b><small>حضور وانصراف أثناء عدم توفر خدمة حيّاك</small></span><span class="go">مراجعة <i class="fa-solid fa-chevron-left"></i></span></button>`;
            el.innerHTML = h; el.style.display = h ? '' : 'none';
        }
        async function hyLoadMine() {
            const uid = hrUid(); if (!hyCloud() || !uid) return;
            try { const s = await firestoreDb.collection('kah_hayak_logs').where('uid', '==', uid).limit(60).get(); const a = []; s.forEach(d => a.push(d.data())); hyMine = a.sort((x, y) => y.atMs - x.atMs); } catch (e) {}
        }
        async function hyLoadHist() {
            if (!hyCloud()) return;
            try { const s = await firestoreDb.collection('kah_hayak_outages').orderBy('startMs', 'desc').limit(40).get(); const a = []; s.forEach(d => a.push(d.data())); hyHist = a.sort((x, y) => y.startMs - x.startMs); } catch (e) {}
        }
        async function openHayak(tab) {
            if (!hyStaff()) return;
            hyTab = tab || (hyOpen ? 'now' : 'now');
            openOpsModal('fa-fingerprint', 'الحضور البديل لنظام «حيّاك»', 'إثبات الحضور والانصراف عند عدم توفر النظام — يُعتمد من المدير ومساعده', '<div class="text-center p-6 font-black text-slate-500">جارٍ التحميل…</div>');
            await Promise.all([hyLoadMine(), hyLoadHist()]); renderHayak();
        }
        function hyRefreshOpen() { try { const m = document.getElementById('opsModal'); if (m && m.style.display !== 'none' && document.getElementById('hyRoot')) renderHayak(); } catch (e) {} }
        function hyTabs() {
            const t = [['now', 'fa-fingerprint', 'الحالة والتسجيل'], ['mine', 'fa-list-check', 'سجلّي']];
            if (hyMgr()) t.push(['approve', 'fa-user-check', 'الاعتماد' + (hyPending.length ? ` (${hyPending.length})` : '')]);
            if (hyMgr() || hyCanClose()) t.push(['hist', 'fa-clock-rotate-left', 'سجل الأعطال']);
            return `<div class="hy-tabs">${t.map(([k, ic, lb]) => `<button type="button" class="${hyTab === k ? 'on' : ''}" onclick="hyTab='${k}';renderHayak()"><i class="fa-solid ${ic}"></i>${lb}</button>`).join('')}</div>`;
        }
        function renderHayak() {
            const root = document.getElementById('opsBody'); if (!root) return;
            let body = '';
            if (hyTab === 'mine') body = hyMineHtml(); else if (hyTab === 'approve' && hyMgr()) body = hyApproveHtml(); else if (hyTab === 'hist') body = hyHistHtml(); else body = hyNowHtml();
            root.innerHTML = `<div id="hyRoot">${hyTabs()}${body}</div>`;
        }
        function hyNowHtml() {
            const e = escHtml; const now = Date.now();
            const steps = `<div class="hy-steps"><div><b>1</b><span>إثبات العطل في المنصة (اليوم والوقت)</span></div><div><b>2</b><span>كل موظف يسجّل حضوره أو انصرافه — الاسم والوقت تلقائياً</span></div><div><b>3</b><span>يعتمدها المدير أو المساعد ويُطبع كشف رسمي لمراقبة الدوام</span></div></div>`;
            if (!hyOpen) return `<div class="hy-state ok"><div class="ic"><i class="fa-solid fa-circle-check"></i></div><div><b>نظام «حيّاك» يعمل</b><small>لا يوجد عطل مسجّل حالياً. سجّل حضورك وانصرافك في حيّاك كالمعتاد.</small></div></div>
                <div class="ops-sec"><div class="ops-h mb-2"><i class="fa-solid fa-triangle-exclamation"></i>هل نظام حيّاك لا يعمل الآن؟</div>
                <p class="text-[11.5px] font-bold text-slate-600 leading-6 mb-2">أبلِغ عن العطل ليُسجَّل بتاريخه ووقته، فيتمكن جميع منسوبي الإدارة من إثبات حضورهم وانصرافهم من المنصة.</p>
                <select id="hyCause" class="ops-in mb-2"><option>النظام خارج الخدمة</option><option>النظام تحت الصيانة</option><option>جهاز البصمة لا يعمل</option><option>انقطاع الشبكة في موقع الجهاز</option><option>أخرى</option></select>
                <input id="hyNote" maxlength="150" class="ops-in mb-2" placeholder="ملاحظة (اختياري) — مثال: رسالة الخطأ الظاهرة">
                <div class="text-[11px] font-black text-slate-600 mb-1">الدليل: صورة أو تسجيل فيديو من شاشة نظام حيّاك <span class="text-rose-600">*</span></div>
                <label class="hy-drop mb-2"><input type="file" accept="image/*,video/*" onchange="hyEvPick(this)" style="display:none"><i class="fa-solid fa-camera"></i><span id="hyEvName">اضغط لالتقاط صورة أو اختيار فيديو (حتى 9 ميغابايت)</span></label>
                <div id="hyEvPrev" class="mb-3"></div>
                <button type="button" class="ops-btn pri w-full" style="padding:13px" onclick="hyReport(this)"><i class="fa-solid fa-bullhorn"></i> إثبات عدم توفر «حيّاك» الآن</button></div>${steps}`;
            const inR = hyMineFor(hyOpen, 'in'), outR = hyMineFor(hyOpen, 'out');
            const btn = (type, r, lb, ic) => r ? `<div class="hy-done"><i class="fa-solid fa-circle-check"></i><div><b>تم تسجيل ${lb}</b><small>${hyT(r.atMs)} • ${HY_ST[r.status] ? HY_ST[r.status][0] : ''}</small></div></div>` : `<button type="button" class="hy-reg ${type}" onclick="hyRegister('${type}', this)"><i class="fa-solid ${ic}"></i><b>تسجيل ${lb}</b><small>${hyT(now)} — يُسجَّل الوقت تلقائياً</small></button>`;
            return `<div class="hy-state warn"><div class="ic"><i class="fa-solid fa-triangle-exclamation"></i></div><div><b>خدمة «حيّاك» غير متاحة منذ ${hyT(hyOpen.startMs)}</b><small>${e(hyOpen.cause || '')}${hyOpen.note ? ' — ' + e(hyOpen.note) : ''} • أُثبت بواسطة: ${e(hyOpen.reportedBy || '—')} • ${hyD(hyOpen.startMs)}${hyOpen.evidence ? ` • <button type="button" class="hy-evlink" onclick="hyEvShow('${e(hyOpen.id)}')"><i class="fa-solid fa-image"></i> عرض الدليل</button>` : ''}</small></div></div>
                <div class="hy-me"><span><i class="fa-solid fa-user"></i>${e(hrMyName())}</span>${hrMyJob() ? `<span>${e(hrMyJob())}</span>` : ''}</div>
                <div class="hy-regs">${btn('in', inR, 'الحضور', 'fa-right-to-bracket')}${btn('out', outR, 'الانصراف', 'fa-right-from-bracket')}</div>
                <p class="text-[10.5px] font-bold text-slate-500 leading-6 mt-2"><i class="fa-solid fa-lock text-amber-600"></i> الوقت يُسجَّل تلقائياً ولا يمكن تعديله، ويُرفع للمدير ومساعده للاعتماد.</p>
                ${hyCanClose() ? `<button type="button" class="ops-btn dk w-full mt-3" onclick="hyClose(this)"><i class="fa-solid fa-plug-circle-check"></i> عاد نظام حيّاك للعمل — إنهاء العطل</button>` : ''}${steps}`;
        }
        function hyMineHtml() {
            const e = escHtml;
            if (!hyMine.length) return '<div class="ops-sec text-center font-black text-slate-500">لا توجد تسجيلات لك أثناء عدم توفر خدمة حيّاك.</div>';
            return hyMine.map(r => `<div class="ops-sec ops-row"><div><div class="ops-h"><i class="fa-solid ${r.type === 'in' ? 'fa-right-to-bracket' : 'fa-right-from-bracket'}"></i>${r.type === 'in' ? 'حضور' : 'انصراف'} — <span dir="ltr">${hyT(r.atMs)}</span></div><div class="text-[11px] font-bold text-slate-500 mt-1">${hyD(r.atMs)}${r.decidedBy ? ' • ' + (r.status === 'approved' ? 'اعتمده' : 'رفضه') + ': ' + e(r.decidedBy) : ''}${r.reason ? ' • السبب: ' + e(r.reason) : ''}</div></div>${hyChip(r.status)}</div>`).join('');
        }
        function hyApproveHtml() {
            const e = escHtml;
            if (!hyPending.length) return '<div class="hy-state ok"><div class="ic"><i class="fa-solid fa-circle-check"></i></div><div><b>لا توجد تسجيلات بانتظار الاعتماد</b><small>تظهر هنا تسجيلات الحضور والانصراف أثناء الأعطال.</small></div></div>';
            const groups = {}; hyPending.forEach(r => { (groups[r.outageId] = groups[r.outageId] || []).push(r); });
            return Object.entries(groups).map(([oid, rows]) => { const o = hyHist.find(x => x.id === oid) || (hyOpen && hyOpen.id === oid ? hyOpen : null);
                return `<div class="ops-sec"><div class="ops-row"><span class="ops-h"><i class="fa-solid fa-triangle-exclamation"></i>عطل ${o ? hyDT(o.startMs) : ''}</span><button type="button" class="ops-btn pri" onclick="hyDecideAll('${e(oid)}', this)"><i class="fa-solid fa-check-double"></i> اعتماد الكل (${rows.length})</button></div>
                ${rows.map(r => `<div class="hy-row"><div><b>${e(r.name)}</b><small>${e(r.job || '')} • ${r.type === 'in' ? 'حضور' : 'انصراف'} <span dir="ltr">${hyT(r.atMs)}</span></small></div><div class="flex gap-1.5"><button type="button" class="ops-btn gh" onclick="hyDecide('${e(r.id)}','approved',this)"><i class="fa-solid fa-check text-emerald-600"></i> اعتماد</button><button type="button" class="ops-btn rd" onclick="hyReject('${e(r.id)}',this)"><i class="fa-solid fa-xmark"></i> رفض</button></div></div>`).join('')}</div>`; }).join('');
        }
        function hyHistHtml() {
            const e = escHtml;
            if (!hyHist.length) return '<div class="ops-sec text-center font-black text-slate-500">لا توجد أعطال مسجّلة.</div>';
            return hyHist.map(o => `<div class="ops-sec"><div class="ops-row"><span class="ops-h"><i class="fa-solid fa-calendar-day"></i>${hyD(o.startMs)} — <span dir="ltr">${hyT(o.startMs)}${o.endMs ? ' → ' + hyT(o.endMs) : ''}</span></span><span class="ops-chip ${o.status === 'open' ? 'ex' : 'ok'}">${o.status === 'open' ? 'العطل قائم' : 'انتهى — ' + hyDur(o.startMs, o.endMs)}</span></div>
                <div class="text-[11px] font-bold text-slate-600 mt-1">${e(o.cause || '')}${o.note ? ' — ' + e(o.note) : ''} • أُثبت بواسطة: ${e(o.reportedBy || '—')}${o.evidence ? ` • <button type="button" class="hy-evlink" onclick="hyEvShow('${e(o.id)}')"><i class="fa-solid fa-image"></i> عرض الدليل</button>` : ''}</div>
                <div class="flex flex-wrap gap-2 mt-2">${hyMgr() ? `<button type="button" class="ops-btn dk" onclick="hyPrint('${e(o.id)}', this)"><i class="fa-solid fa-file-arrow-down"></i> كشف الحضور والانصراف (PDF)</button>` : ''}${o.status === 'open' && hyCanClose() ? `<button type="button" class="ops-btn gh" onclick="hyClose(this,'${e(o.id)}')">إنهاء العطل</button>` : ''}</div></div>`).join('');
        }
        let hyEv = null; const HY_EV_MAX = 9 * 1024 * 1024, HY_EV_CHUNK = 900000;
        async function hyEvPick(inp) {
            const f = inp.files && inp.files[0]; if (!f) return; const pv = document.getElementById('hyEvPrev'); const nm = document.getElementById('hyEvName');
            try {
                if (/^image\//.test(f.type)) {
                    const url = URL.createObjectURL(f); const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
                    const sc = Math.min(1, 1600 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
                    const d = c.toDataURL('image/jpeg', 0.82); hyEv = { mime: 'image/jpeg', b64: d.split(',')[1], size: Math.round(d.length * 0.75) };
                    if (pv) pv.innerHTML = `<img src="${d}" style="max-height:200px;border-radius:12px;border:1px solid #e2e8f0;margin:0 auto">`;
                } else if (/^video\//.test(f.type)) {
                    if (f.size > HY_EV_MAX) { showToast('الفيديو أكبر من 9 ميغابايت', 'قصّر التسجيل إلى ثوانٍ قليلة تُظهر العطل.', 'fa-film', 'amber'); inp.value = ''; return; }
                    hyEv = { mime: f.type || 'video/mp4', b64: await readAsB64(f), size: f.size };
                    if (pv) pv.innerHTML = `<video src="${URL.createObjectURL(f)}" controls playsinline style="max-height:200px;border-radius:12px;margin:0 auto"></video>`;
                } else { showToast('نوع الملف غير مدعوم', 'اختر صورة أو فيديو.', 'fa-file', 'amber'); return; }
                if (nm) nm.textContent = f.name + ' — ' + fmtSize(hyEv.size);
            } catch (e) { showToast('تعذّر قراءة الملف', '', 'fa-triangle-exclamation', 'amber'); }
        }
        async function hyEvUpload(id, btn) {
            const n = Math.max(1, Math.ceil(hyEv.b64.length / HY_EV_CHUNK)); const done = [];
            try {
                for (let i = 0; i < n; i++) { const cid = id + '_' + i; await firestoreDb.collection('kah_hayak_files').doc(cid).set({ fileId: id, i, ownerUid: hrUid(), data: hyEv.b64.slice(i * HY_EV_CHUNK, (i + 1) * HY_EV_CHUNK) }); done.push(cid); if (btn) btn.innerHTML = 'جارٍ رفع الدليل… ' + Math.round((i + 1) / n * 100) + '%'; }
            } catch (e) { for (const c of done) { try { await firestoreDb.collection('kah_hayak_files').doc(c).delete(); } catch (x) {} } throw e; }
            const ev = { mime: hyEv.mime, size: hyEv.size, chunks: n }; hyEv = null; return ev;
        }
        async function hyEvShow(id) {
            const o = (hyOpen && hyOpen.id === id) ? hyOpen : hyHist.find(x => x.id === id); if (!o || !o.evidence || !hyCloud()) return;
            const box = document.createElement('div'); box.className = 'hy-ev'; box.innerHTML = '<div class="hy-ev-in"><button type="button" class="hy-ev-x" onclick="this.closest(\'.hy-ev\').remove()"><i class="fa-solid fa-xmark"></i></button><div class="text-center text-white font-black p-6">جارٍ تحميل الدليل…</div></div>'; document.body.appendChild(box);
            try {
                let b64 = ''; for (let i = 0; i < (Number(o.evidence.chunks) || 1); i++) { const d = await firestoreDb.collection('kah_hayak_files').doc(o.id + '_' + i).get(); if (!d.exists) throw new Error('missing'); b64 += (d.data() || {}).data || ''; }
                const src = 'data:' + o.evidence.mime + ';base64,' + b64;
                box.querySelector('.hy-ev-in').innerHTML = `<button type="button" class="hy-ev-x" onclick="this.closest('.hy-ev').remove()"><i class="fa-solid fa-xmark"></i></button>` + (/^video/.test(o.evidence.mime) ? `<video src="${src}" controls playsinline autoplay style="max-width:100%;max-height:75vh;border-radius:14px;margin:0 auto"></video>` : `<img src="${src}" style="max-width:100%;max-height:75vh;border-radius:14px;margin:0 auto">`) + `<div class="text-center text-slate-200 font-bold text-[11.5px] mt-2">دليل عطل حيّاك — أُثبت بواسطة ${escHtml(o.reportedBy || '')} • ${hyDT(o.startMs)}</div>`;
            } catch (e) { box.remove(); showToast('تعذّر تحميل الدليل', '', 'fa-triangle-exclamation', 'amber'); }
        }
        async function hyReport(btn) {
            if (!hyStaff() || !hyCloud()) { hrNoDb(); return; }
            if (hyOpen) { renderHayak(); return; }
            if (!hyEv) { showToast('أرفق الدليل', 'صورة أو فيديو من شاشة نظام حيّاك إلزامي لإثبات العطل.', 'fa-camera', 'amber'); return; }
            btn.disabled = true;
            const now = Date.now(); const id = 'HY-' + dayKeyOf(new Date(now)).replace(/-/g, '') + '-' + hyT(now).replace(':', '') + '-' + Math.random().toString(36).slice(2, 6);
            const rec = { id, startMs: now, endMs: 0, day: dayKeyOf(new Date(now)), cause: (document.getElementById('hyCause') || {}).value || 'النظام خارج الخدمة', note: hrClean((document.getElementById('hyNote') || {}).value, 150), reportedBy: hrMyName(), reportedByUid: hrUid(), status: 'open', closedBy: '', closedAtMs: 0, certified: false, certifiedBy: '', certifiedRole: '', certifiedAtMs: 0 };
            try { rec.evidence = await hyEvUpload(id, btn); } catch (e) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-bullhorn"></i> إثبات عدم توفر «حيّاك» الآن'; reportCloudError('رفع الدليل', e); return; }
            try { await firestoreDb.collection('kah_hayak_outages').doc(id).set(rec); hyOpen = rec; hyHist.unshift(rec); logCyberEvent(`إثبات عدم توفر حيّاك (${rec.cause}) بواسطة ${rec.reportedBy}.`); showToast('تم إثبات عدم توفر «حيّاك» ✓', 'يمكن الآن لمنسوبي الإدارة تسجيل الحضور والانصراف من المنصة.', 'fa-bullhorn', 'amber'); renderHyBanner(); renderHayak(); }
            catch (e) { btn.disabled = false; reportCloudError('إثبات العطل', e); }
        }
        async function hyRegister(type, btn) {
            if (!hyStaff() || !hyOpen || hyBusy) return; if (!hyCloud()) { hrNoDb(); return; }
            if (hyMineFor(hyOpen, type)) { renderHayak(); return; }
            hyBusy = true; btn.disabled = true;
            const now = Date.now(); const uid = hrUid();
            const rec = { id: hyOpen.id + '_' + uid + '_' + type, outageId: hyOpen.id, uid, name: hrMyName(), job: hrMyJob(), type, atMs: now, day: dayKeyOf(new Date(now)), status: 'pending', decidedBy: '', decidedAtMs: 0, reason: '' };
            try { await firestoreDb.collection('kah_hayak_logs').doc(rec.id).set(rec); hyMine.unshift(rec); logCyberEvent(`تسجيل ${type === 'in' ? 'حضور' : 'انصراف'} أثناء عدم توفر حيّاك: ${rec.name} ${hyT(now)}.`); showToast(`تم تسجيل ${type === 'in' ? 'حضورك' : 'انصرافك'} ✓`, `الساعة ${hyT(now)} — بانتظار اعتماد المدير أو المساعد`, 'fa-fingerprint', 'teal'); renderHayak(); }
            catch (e) { btn.disabled = false; reportCloudError('تسجيل الحضور/الانصراف', e); }
            finally { hyBusy = false; }
        }
        async function hyClose(btn, oid) {
            if (!hyCanClose()) return; const o = oid ? hyHist.find(x => x.id === oid) : hyOpen; if (!o) return;
            if (!btn.dataset.arm) { btn.dataset.arm = '1'; const t = btn.innerHTML; btn.innerHTML = 'اضغط مرة أخرى للتأكيد'; setTimeout(() => { if (btn.dataset.arm) { delete btn.dataset.arm; try { btn.innerHTML = t; } catch (e) {} } }, 4000); return; }
            btn.disabled = true;
            const upd = Object.assign({}, o, { status: 'closed', endMs: Date.now(), closedBy: hrMyName(), closedAtMs: Date.now() });
            try { await firestoreDb.collection('kah_hayak_outages').doc(o.id).set(upd); Object.assign(o, upd); if (hyOpen && hyOpen.id === o.id) hyOpen = null; logCyberEvent(`إنهاء عطل نظام حيّاك (مدته ${hyDur(upd.startMs, upd.endMs)}).`); showToast('تم إنهاء العطل ✓', 'عاد التسجيل عبر نظام حيّاك.', 'fa-plug-circle-check', 'teal'); renderHyBanner(); renderHayak(); }
            catch (e) { btn.disabled = false; reportCloudError('إنهاء العطل', e); }
        }
        async function hyDecide(id, status, btn, reason) {
            if (!hyMgr()) return; const r = hyPending.find(x => x.id === id); if (!r) return; if (btn) btn.disabled = true;
            const upd = Object.assign({}, r, { status, decidedBy: hrMyName(), decidedAtMs: Date.now(), reason: reason || '' });
            try { await firestoreDb.collection('kah_hayak_logs').doc(id).set(upd); hyPending = hyPending.filter(x => x.id !== id); hyBadge(); renderHyBanner(); renderHayak(); }
            catch (e) { if (btn) btn.disabled = false; reportCloudError('اعتماد التسجيل', e); }
        }
        function hyReject(id, btn) {
            const row = btn.closest('.hy-row'); if (!row) return;
            if (row.querySelector('.hy-rej')) return;
            row.insertAdjacentHTML('beforeend', `<div class="hy-rej"><input class="ops-in" maxlength="120" placeholder="سبب الرفض (مطلوب)"><button type="button" class="ops-btn rd" onclick="const v=this.previousElementSibling.value.trim(); if(v.length<3){this.previousElementSibling.focus();return;} hyDecide('${escHtml(id)}','rejected',this,hrClean(v,120))">تأكيد الرفض</button></div>`);
        }
        async function hyDecideAll(oid, btn) {
            if (!hyMgr()) return; btn.disabled = true;
            const rows = hyPending.filter(x => x.outageId === oid);
            for (const r of rows) { try { await firestoreDb.collection('kah_hayak_logs').doc(r.id).set(Object.assign({}, r, { status: 'approved', decidedBy: hrMyName(), decidedAtMs: Date.now(), reason: '' })); hyPending = hyPending.filter(x => x.id !== r.id); } catch (e) { reportCloudError('اعتماد التسجيلات', e); break; } }
            logCyberEvent(`اعتماد ${rows.length} تسجيل حضور/انصراف أثناء عدم توفر حيّاك.`);
            showToast('تم الاعتماد ✓', `${rows.length} تسجيل`, 'fa-check-double', 'teal'); hyBadge(); renderHyBanner(); renderHayak();
        }
        async function hyPrint(oid, btn) {
            if (!hyMgr() || !hyCloud()) return; const o = hyHist.find(x => x.id === oid); if (!o) return; btn.disabled = true;
            let rows = [];
            try { const s = await firestoreDb.collection('kah_hayak_logs').where('outageId', '==', oid).limit(300).get(); s.forEach(d => rows.push(d.data())); } catch (e) { reportCloudError('كشف الحضور', e); btn.disabled = false; return; }
            // اعتماد الكشف: يُثبَّت عند طباعته من المدير أو المساعد — ويظهر التوقيع فقط إن اعتمده مدير الإدارة
            if (!o.certified && rows.length && rows.every(r => r.status !== 'pending')) {
                const upd = Object.assign({}, o, { certified: true, certifiedBy: hrMyName(), certifiedRole: String(activePermissionKey), certifiedAtMs: Date.now() });
                try { await firestoreDb.collection('kah_hayak_outages').doc(o.id).set(upd); Object.assign(o, upd); } catch (e) {}
            }
            btn.disabled = false;
            const e = escHtml; const byName = (a, b) => String(a.name).localeCompare(String(b.name), 'ar');
            const people = {}; rows.forEach(r => { const p = people[r.uid] = people[r.uid] || { name: r.name, job: r.job, in: null, out: null }; p[r.type] = r; });
            const list = Object.values(people).sort(byName);
            const cell = r => !r ? '—' : `<span dir="ltr">${hyT(r.atMs)}</span>${r.status === 'approved' ? '' : `<br><small style="color:${r.status === 'rejected' ? '#be123c' : '#b45309'}">${HY_ST[r.status][0]}</small>`}`;
            const pending = rows.some(r => r.status === 'pending');
            const signed = o.certified && o.certifiedRole === '1020' && !pending;
            const now = new Date(); let hij = ''; try { hij = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(now); } catch (x) {}
            document.getElementById('mrSheet').innerHTML = `
            <div class="mh"><div class="org">المملكة العربية السعودية<br>وزارة الصحة — تجمع جدة الصحي الأول<br>مستشفى الملك عبدالعزيز بجدة<br>إدارة الحركة والمواصلات</div>
              <div class="mid">${(typeof OFFICIAL_APP_ICON_SMALL_URL !== 'undefined') ? `<img src="${OFFICIAL_APP_ICON_SMALL_URL}" alt="">` : ''}<div>منصة ودّيها</div></div>
              <table><tr><td>رقم الكشف: <b dir="ltr">${e(o.id)}</b></td></tr><tr><td>التاريخ: ${hij ? e(hij) + ' — ' : ''}${hyD(now.getTime())}م</td></tr><tr><td>عدد الموظفين: ${list.length}</td></tr></table></div>
            <div class="mt"><h1>كشف إثبات الحضور والانصراف أثناء عدم توفر خدمة «حيّاك»</h1><p>يوم ${hyD(o.startMs)}م — العطل من <span dir="ltr">${hyT(o.startMs)}</span> إلى <span dir="ltr">${o.endMs ? hyT(o.endMs) : 'حتى تاريخه'}</span>${o.endMs ? ' (' + hyDur(o.startMs, o.endMs) + ')' : ''}</p>${typeof PLATFORM_TRIAL !== 'undefined' && PLATFORM_TRIAL ? '<span class="trial">الإصدار التجريبي المعتمد — التشغيل الأولي للمنصة</span>' : ''}</div>
            <div class="to"><b>سعادة مدير إدارة مراقبة الدوام</b> &nbsp;&nbsp;&nbsp; المحترم<br>السلام عليكم ورحمة الله وبركاته، وبعد:<br>
              نفيدكم بأن نظام «حيّاك» لإثبات الحضور والانصراف تعذّر العمل عليه يوم ${hyD(o.startMs)}م من الساعة <span dir="ltr">${hyT(o.startMs)}</span>${o.endMs ? ` حتى الساعة <span dir="ltr">${hyT(o.endMs)}</span>` : ''} (${e(o.cause || 'عطل فني')}${o.note ? ' — ' + e(o.note) : ''})، وقد أثبت منسوبو الإدارة الموضحة أسماؤهم أدناه حضورهم وانصرافهم عبر منصة ودّيها في الأوقات المسجّلة آلياً، وتم التحقق منها واعتمادها. نأمل التكرم بالاطلاع واعتماد ذلك.</div>
            <div class="sec"><h3>بيان الحضور والانصراف</h3>
              <table class="t"><thead><tr><th>#</th><th>اسم الموظف</th><th>المسمى الوظيفي</th><th>وقت الحضور</th><th>وقت الانصراف</th></tr></thead>
              <tbody>${list.map((p, i) => `<tr><td>${i + 1}</td><td class="l">${e(p.name)}</td><td class="l">${e(p.job || '—')}</td><td>${cell(p.in)}</td><td>${cell(p.out)}</td></tr>`).join('') || '<tr><td colspan="5">لا توجد تسجيلات</td></tr>'}</tbody></table></div>
            <div class="sec"><h3>بيانات العطل</h3><table class="t"><tbody>
              <tr><td class="l">نوع العطل</td><td>${e(o.cause || '—')}</td></tr>
              <tr><td class="l">أُثبت العطل بواسطة</td><td>${e(o.reportedBy || '—')} — ${hyDT(o.startMs)}</td></tr>
              <tr><td class="l">دليل العطل</td><td>${o.evidence ? (/^video/.test(o.evidence.mime || '') ? 'تسجيل فيديو' : 'صورة') + ' من شاشة نظام حيّاك — محفوظ في المنصة برقم ' + e(o.id) : '—'}</td></tr>
              <tr><td class="l">إنهاء العطل</td><td>${o.endMs ? e(o.closedBy || '—') + ' — ' + hyDT(o.endMs) : 'لم يُنهَ بعد'}</td></tr>
              <tr><td class="l">آلية التسجيل</td><td>يسجّل الموظف بنفسه، ويُثبَّت الوقت آلياً من المنصة دون إمكانية تعديله</td></tr></tbody></table></div>
            ${pending ? '<div class="to" style="background:#fff7ed;border-right-color:#f59e0b">تنبيه: يوجد تسجيلات لم تُعتمد بعد — يُعتمد الكشف بعد اكتمال الاعتماد.</div>' : ''}
            <div class="to" style="margin-top:10px;background:#f8fafc;border-right-color:#0b2545">وتفضلوا بقبول خالص التحية والتقدير،،،</div>
            <div class="sg">
              <div class="dsg"><span>مدير إدارة الحركة والمواصلات</span><b>${e(typeof MR_DIR_NAME !== 'undefined' ? MR_DIR_NAME : '')}</b>${signed ? `<img class="sigimg" src="${DIRECTOR_SIGNATURE_URL}" alt="التوقيع"><em>التوقيع</em><span class="sig-ok">اعتُمد إلكترونياً بتاريخ ${hyD(o.certifiedAtMs)}</span>` : `<span class="sig-wait">${pending ? 'بانتظار اكتمال الاعتماد' : (o.certified ? 'اعتمده: ' + e(o.certifiedBy) : 'بانتظار اعتماد مدير الإدارة')}</span><em>التوقيع</em>`}</div>
              <div>اعتماد إدارة مراقبة الدوام<br><br>..............................................<br>التوقيع:</div>
            </div>
            <div class="ft"><span>أُعدّ هذا الكشف آلياً من منصة ودّيها — الأوقات مسجّلة آلياً ولا تقبل التعديل</span><span dir="ltr">${e(o.id)}</span></div>`;
            document.getElementById('mrBarTitle').textContent = 'كشف الحضور والانصراف — ' + hyD(o.startMs);
            const slot = document.getElementById('mrApvSlot'); if (slot) slot.innerHTML = '';
            mrCur = null; closeOpsModal();
            document.getElementById('mrPrintView').style.display = 'block'; document.getElementById('mrPrintView').scrollTop = 0;
            logCyberEvent(`فتح كشف الحضور والانصراف لعطل حيّاك (${o.id}).`);
        }
        function renderAll() {
            try { renderVehicleRequestBoxes(); } catch (e) {}
            if (!isAuthenticated) return;
            renderHeaderState();
            renderDriverControlView();
            try { renderErControlCard(); } catch (e) {}
            try { renderReqHero(); } catch (e) {}
            try { renderDriverCheckCard(); renderOpsTiles(); } catch (e) {}
            renderErRequesterView();
            try { renderEscalationAlerts(); } catch (e) {}
            try { checkEscalationResolvedNotices(); } catch (e) {}
            renderSchedulesView();
            renderAdminView();
            setTimeout(initRealMaps, 120);
        }

        window.onload = function () {
            try { applyGateMode(); } catch (e) {}
            try { applyInfoHints(); } catch (e) {}
            try { applyFullLanguage(); } catch (e) {}
            // 1. Initialize Official App Icon & PWA Manifest
            try { localStorage.removeItem('kah_custom_app_icon_v1'); } catch (e) {}
            const iconUrl = generateOfficialAppIconDataUrl();
            applyAppIconEverywhere(iconUrl);
            initPwaManifestAndServiceWorker(iconUrl);

            restoreSavedColorTheme();

            // 2. Restore Persistent Brute-Force Lockout & Audit Log (Fix #4 & #7)
            restoreBruteForceStateOnLoad();

            // 3. Initialize Firebase (Auth + Firestore). المزامنة تبدأ بعد تسجيل الدخول فقط
            initFirebaseBackend();
            updateNetworkStatusBanner(navigator.onLine);
            try { secInit(); } catch (e) {}

            try {
                const savedProfile = localStorage.getItem('kah_selected_tone_profile');
                if (['tone_1','tone_2','tone_3','tone_4'].includes(savedProfile)) selectedRingtoneProfile = savedProfile;
                else if (savedProfile === 'custom') selectedRingtoneProfile = 'tone_1';
                const savedVol = localStorage.getItem('kah_selected_volume_level');
                if (['high', 'medium', 'low'].includes(savedVol)) selectedVolumeLevel = savedVol;
            } catch (e) {}
            updateAudioControlsUI();
            restoreCustomRingtone();

            driversRoster.forEach(d => {
                try {
                    const sp = localStorage.getItem('kah_driver_photo_' + d.id);
                    if (sp) d.photo = sp;
                } catch (e) {}
            });
            ['1020', '2030', '1010', '3040', '4050', '5060', '6070', '7080', '8090', '9010'].forEach(rk => {
                try {
                    const rp = localStorage.getItem('kah_role_photo_' + rk);
                    if (rp) roleProfilePhotos[rk] = rp;
                } catch (e) {}
            });

            updateLiveHeaderClock();
            logCyberEvent('بدء تشغيل المنظومة وفحص درع الحماية والمزامنة.');
            logoutAllUsers();
        };
    


/* Waddiha operational hardening: visual rank, identity-bound actions, request privacy and geofence workflow. */
var newRequestGeoTargets = { pickup: null, destination: null };
var waddihaGeoPickStage = null, waddihaGeoPickPending = null, waddihaGeoPickMap = null, waddihaGeoPickMarker = null;
var waddihaGeoAccuracy = null;

function roleRankInfo(rk) {
  var k = String(rk || '');
  var data = {
    '2030': { ar: 'المؤسس', en: 'Founder', tierAr: 'الرتبة الماسية', tierEn: 'Diamond rank', cls: 'elite-diamond', card: 'elite-card-diamond', icon: 'fa-gem' },
    '1010': { ar: 'مساعد المشرف العام', en: 'Assistant General Supervisor', tierAr: 'الرتبة الذهبية', tierEn: 'Gold rank', cls: 'elite-gold', card: 'elite-card-gold', icon: 'fa-crown' },
    '1020': { ar: 'مدير الإدارة', en: 'Department Director', tierAr: 'الرتبة الفضية', tierEn: 'Silver rank', cls: 'elite-silver', card: 'elite-card-silver', icon: 'fa-medal' },
    '5060': { ar: 'مشرف وحدة السائقين', en: 'Drivers Unit Supervisor', tierAr: 'الرتبة البرونزية', tierEn: 'Bronze rank', cls: 'elite-bronze', card: 'elite-card-bronze', icon: 'fa-shield-halved' },
    '6070': { ar: 'مشرف أسطول السيارات', en: 'Fleet Supervisor', tierAr: 'الرتبة البرونزية', tierEn: 'Bronze rank', cls: 'elite-bronze', card: 'elite-card-bronze', icon: 'fa-car-side' }
  };
  return data[k] || null;
}
function roleRankCardClass(rk) { var x = roleRankInfo(rk); return x ? x.card : 'border-slate-200 bg-slate-50'; }
function eliteBoxHtml(rk, size) {
  var x = roleRankInfo(rk); if (!x) return '';
  var ar = currentLang !== 'en';
  return '<span class="elite-box ' + x.cls + (size === 'sm' ? ' elite-sm' : '') + '"><i class="fa-solid ' + x.icon + '"></i><span><b>' + escHtml(ar ? x.ar : x.en) + '</b> — ' + escHtml(ar ? x.tierAr : x.tierEn) + '</span></span>';
}
function renderManagedUsers() {
  var box = document.getElementById('usersList'); if (!box) return;
  var order = { '2030': 0, '1010': 1, '1020': 2, '5060': 3, '6070': 4 };
  var rows = (managedUsers || []).slice().sort(function(a,b){
    var ar = String(a.roleKey), br = String(b.roleKey);
    return (order[ar] === undefined ? 50 : order[ar]) - (order[br] === undefined ? 50 : order[br]) || String(a.name || a.accId || '').localeCompare(String(b.name || b.accId || ''), 'ar');
  });
  var en = currentLang === 'en';
  box.innerHTML = rows.map(function(u){
    var rk=String(u.roleKey), dir=staffAccountsDirectory[u.accId]||{}, rank=roleRankInfo(rk), nm=u.name||(en?dir.enName:dir.arName)||dir.arName||u.accId;
    if(rank) nm=cleanPersonName(nm)||nm;
    var st=userStatusOf(u), meta=[u.dept,u.jobTitle].filter(Boolean).join(' · ');
    var role=((permissionMatrix[u.roleKey]||{})[en?'enName':'arName'])||u.roleKey;
    var sub=rank?'':'<div class="text-[11px] text-slate-500 font-bold">'+escHtml(role)+(meta?' — '+escHtml(meta):'')+'</div>';
    var acts='';
    if(rk==='2030') acts='<div class="w-full">'+eliteBoxHtml('2030')+'</div>';
    else if(rank) acts='<div class="w-full">'+eliteBoxHtml(rk)+'</div>'+(canManageAcc(u)?mgmtButtonsHtml(u,st):'');
    else if(!MANAGED_ROLES.includes(rk)) acts='<span class="text-[10.5px] text-slate-400 font-bold">حساب إدارة — محمي</span>';
    else acts=canManageAcc(u)?mgmtButtonsHtml(u,st):'';
    return '<div class="rounded-2xl border '+(rank?roleRankCardClass(rankKey):'border-slate-200 bg-slate-50')+' p-3 space-y-1.5" data-rk="'+escHtml(rk)+'"><div class="flex items-start justify-between gap-2"><div class="min-w-0"><div class="font-black text-slate-900 text-[13px]">'+escHtml(nm)+'</div>'+sub+'<div class="text-[10.5px] text-slate-500 font-mono" dir="ltr">رقم الدخول: '+escHtml(loginCodeOf(u.accId))+'</div></div><span class="px-2 py-0.5 rounded-full text-[10.5px] font-black '+st.c+' whitespace-nowrap">'+escHtml(st.t)+'</span></div><div class="flex flex-wrap gap-1.5" id="ua_'+escHtml(u.uid)+'">'+acts+'</div></div>';
  }).join('') || '<div class="text-center text-slate-500 font-bold py-4">لا يوجد مستخدمون.</div>';
}
function applyUserRoleOptions() {
  var sel=document.getElementById('nuRole'); if(!sel) return;
  Array.prototype.forEach.call(sel.options,function(o){ if(o.value==='1010'){ o.hidden=!isFounderSession(); o.disabled=!isFounderSession(); }});
  if(!isFounderSession() && sel.value==='1010') sel.value='4050';
}
var waddihaOpenUsersModalOriginal = window.openUsersModal;
window.openUsersModal = function(){ if(typeof waddihaOpenUsersModalOriginal==='function') waddihaOpenUsersModalOriginal.apply(this,arguments); applyUserRoleOptions(); };
var waddihaToggleNewUserFormOriginal = window.toggleNewUserForm;
window.toggleNewUserForm = function(){ if(typeof waddihaToggleNewUserFormOriginal==='function') waddihaToggleNewUserFormOriginal.apply(this,arguments); applyUserRoleOptions(); };
var waddihaCreateNewUserOriginal = window.createNewUser;
window.createNewUser = async function(){
  var sel=document.getElementById('nuRole');
  if(sel && sel.value==='1010' && !isFounderSession()){ showToast('هذه الرتبة لا ينشئها إلا حساب المؤسس','','fa-lock','rose'); return; }
  if(typeof waddihaCreateNewUserOriginal==='function') return await waddihaCreateNewUserOriginal.apply(this,arguments);
};

function isActiveTransportStatus(st){ return ['accepted','en_route_er','arrived_pickup','en_route_dest','arrived_destination','in_transit'].includes(String(st)); }
function viewRequestsForDriverList(){
  var rk=String(activePermissionKey||''), uid=hrUid(), driverId=activeStaffMember&&activeStaffMember.driverId;
  if(rk==='4050'){
    if(!uid||!driverId) return [];
    return (requests||[]).filter(function(r){
      if(!r) return false;
      var mine = r.driverUid===uid && String(r.driverId)===String(driverId);
      var available = acceptingOrders && (r.status==='pending' || r.status==='declined_needs_supervisor') && (!r.driverUid || r.driverUid==='');
      var preassignedToMe = (r.status==='pending' || r.status==='declined_needs_supervisor') && mine;
      return available || preassignedToMe || mine;
    });
  }
  if(['1020','2030','1010','5060','6070','7080','3040','9010'].includes(rk)) return (requests||[]).slice();
  return [];
}
function viewRequestsForRequester(){
  var uid=hrUid(), actor=activeStaffMember&&activeStaffMember.arName;
  if(!uid) return [];
  return (requests||[]).filter(function(r){
    if(!r) return false;
    if(r.createdByUid) return r.createdByUid===uid;
    return !!(actor && r.createdByActor===actor && !r.createdByUid);
  });
}
function isAssignedDriverForRequest(req){
  return !!(req && String(activePermissionKey)==='4050' && hrUid() && activeStaffMember && activeStaffMember.driverId && req.driverUid===hrUid() && String(req.driverId)===String(activeStaffMember.driverId));
}
function canActOnDriverRequest(req){
  /* Operational journey steps and POD must be performed by the authenticated assigned driver.
     Supervisors manage, reassign and approve documented exceptions through separate controls. */
  return !!(req && !isVisitorReadOnly() && isAssignedDriverForRequest(req));
}
function statusLabel(st){
  var ar=currentLang==='ar', m={
    pending:ar?'🔔 بانتظار القبول':'🔔 Awaiting acceptance',
    accepted:ar?'✓ قبل السائق المهمة — جاهز للتوجه':'✓ Accepted — ready to head to pickup',
    declined_needs_supervisor:ar?'⚠️ متاح لسائق آخر':'⚠️ Available to another driver',
    en_route_er:ar?'🚗 في الطريق للاستلام':'🚗 Heading to pickup',
    arrived_pickup:ar?'📍 وصل موقع الاستلام — انتظار':'📍 Arrived at pickup — waiting',
    en_route_dest:ar?'🚚 في الطريق للتسليم':'🚚 Heading to destination',
    arrived_destination:ar?'📍 وصل موقع التسليم — بانتظار إثبات الاستلام':'📍 Arrived at destination — proof pending',
    delivered:ar?'✓ تم إثبات التسليم وإغلاق الطلب':'✓ Delivered and closed',
    cancelled:ar?'✕ أُلغي الطلب':'✕ Cancelled'
  }; return m[st]||m.en_route_er;
}
function statusColor(st){
  if(st==='delivered') return 'bg-emerald-100 text-emerald-900';
  if(st==='cancelled') return 'bg-slate-200 text-slate-700';
  if(st==='pending'||st==='declined_needs_supervisor') return 'bg-amber-100 text-amber-900 animate-pulse';
  if(st==='accepted') return 'bg-emerald-100 text-emerald-900';
  if(st==='arrived_pickup'||st==='arrived_destination') return 'bg-violet-100 text-violet-900';
  return 'bg-cyan-100 text-cyan-900';
}

/* Keep one active transport assignment per driver (client preflight + existing Firestore transaction).
   Firestore rules/server validation are still required to make this race-proof across devices. */
window.acceptOrderFromRadar = async function(){
  var req=(requests||[]).find(function(r){return r.id===radarActiveReqId;}); if(!req) return;
  var chosen=(document.getElementById('radarDriverSelect')||{}).value||'';
  var dr=(driversRoster||[]).find(function(d){return d.name===chosen||d.enName===chosen;});
  if(!dr||!dr.id){showToast('تعذر التحقق من السائق','','fa-triangle-exclamation','rose');return;}
  var rk=String(activePermissionKey||''), uid=hrUid(), isDriver=rk==='4050';
  var canAssign=['1020','2030','1010','5060'].includes(rk);
  if(!uid||(!isDriver&&!canAssign)){showToast('لا تملك صلاحية تنفيذ الإجراء','','fa-lock','rose');return;}
  if(isDriver && (!receivesOrders() || !acceptingOrders)){showToast('أوقف استقبال الطلبات لديك. فعّل حالة «متصل» أولًا.','','fa-circle-stop','amber');return;}
  if(!firestoreDb||!isFirebaseCloudActive){showToast('يلزم الاتصال بقاعدة البيانات لتنفيذ الإسناد بأمان','','fa-shield-halved','rose');return;}
  if(isDriver&&(!activeStaffMember||String(activeStaffMember.driverId)!==String(dr.id))){showToast('السائق لا يستطيع قبول مهمة باسم سائق آخر','','fa-lock','rose');return;}
  if(!['pending','declined_needs_supervisor'].includes(req.status)){showToast('حالة الطلب لا تسمح بالإسناد أو القبول','','fa-lock','amber');return;}
  var targetUid='';
  try{
    if(isDriver) targetUid=uid;
    else {
      var users=await firestoreDb.collection('users').where('roleKey','==','4050').where('driverId','==',dr.id).where('status','==','active').limit(2).get();
      if(users.size!==1) throw new Error('DRIVER_ACCOUNT_NOT_UNIQUE');
      targetUid=users.docs[0].id;
    }
    if(req.driverUid && req.driverUid!==targetUid && isDriver) throw new Error('ASSIGNED_TO_OTHER');
    var conflictQuery=firestoreDb.collection('kah_requests').where('driverUid','==',targetUid);
    if(isDriver) conflictQuery=conflictQuery.where('driverId','==',String(activeStaffMember.driverId));
    var conflictSnap=await conflictQuery.get();
    var conflict=conflictSnap.docs.some(function(d){var x=d.data()||{};return d.id!==req.id&&(isActiveTransportStatus(x.status)||(x.status==='pending'&&x.driverUid===targetUid));});
    if(conflict) throw new Error('DRIVER_HAS_ACTIVE_TASK');
    var docRef=firestoreDb.collection('kah_requests').doc(req.id), lockRef=firestoreDb.collection('kah_driver_active').doc(targetUid), now=Date.now(), updates={};
    await firestoreDb.runTransaction(async function(tx){
      var snap=await tx.get(docRef); if(!snap.exists) throw new Error('ORDER_NOT_FOUND');
      var lockSnap=await tx.get(lockRef);
      var current=snap.data()||{};
      if(!['pending','declined_needs_supervisor'].includes(current.status)) throw new Error('ORDER_ALREADY_TAKEN');
      if(current.driverUid && current.driverUid!==targetUid && isDriver) throw new Error('ASSIGNED_TO_OTHER');
      if(lockSnap && lockSnap.exists && lockSnap.data().active===true) throw new Error('DRIVER_HAS_ACTIVE_TASK');
      var version=(Number(current.lockVersion)||1)+1;
      if(isDriver){
        updates={status:'accepted',driver:dr.name,driverId:dr.id,driverUid:targetUid,vehicleLine:dr.vehicleLine||'',acceptedByActor:activeStaffMember?activeStaffMember.arName:'',acceptedByUid:uid,acceptedAtMs:now,lockVersion:version};
        tx.update(docRef,updates);
        tx.set(lockRef,{uid:targetUid,requestId:req.id,active:true,lockedAtMs:now});
      }else{
        updates={driver:dr.name,driverId:dr.id,driverUid:targetUid,vehicleLine:dr.vehicleLine||'',acceptedByActor:'',acceptedByUid:'',acceptedAtMs:0,lockVersion:version};
        tx.update(docRef,updates);
      }
    });
    Object.assign(req,updates); cloudSyncedJson[req.id]=stableJson(req);
    try{stopContinuousRingtone();}catch(e){}
    var modal=document.getElementById('incomingOrderCenterModal');if(modal){modal.classList.add('hidden');modal.classList.remove('flex');}
    closeRadarModal();
    logCyberEvent((isDriver?'قبول السائق':'إسناد المشرف')+' للطلب (#'+req.id+') — '+dr.name);
    showToast(isDriver?'تم قبول المهمة بنجاح':'تم إسناد المهمة بانتظار قبول السائق',isDriver?(dr.name+' • '+(dr.vehicleLine||'')):'سيظهر الطلب للسائق المحدد ليقبله بنفسه.','fa-circle-check','teal');
    renderAll();
  }catch(e){
    var code=e&&e.message||e&&e.code||'';
    var msg=code==='DRIVER_ACCOUNT_NOT_UNIQUE'?'حساب السائق غير مرتبط بشكل فريد. راجع ملف المستخدمين.':code==='DRIVER_HAS_ACTIVE_TASK'?'السائق لديه مهمة نشطة بالفعل.':code==='ASSIGNED_TO_OTHER'?'هذا الطلب مسند إلى سائق آخر.':code==='ORDER_ALREADY_TAKEN'?'سبق معالجة الطلب أو قبوله.':code==='FIREBASE_REQUIRED'?'يلزم الاتصال بقاعدة البيانات لتنفيذ الإسناد بأمان.':'تعذر حفظ الإسناد أو القبول في قاعدة البيانات.';
    showToast(msg,code,'fa-triangle-exclamation','rose');
  }
};

function requestTargetGeo(req,stage){ var g=stage==='pickup'?req&&req.pickupGeo:req&&req.destinationGeo; return g&&Number.isFinite(Number(g.lat))&&Number.isFinite(Number(g.lng))?{lat:Number(g.lat),lng:Number(g.lng)}:null; }
function checkArrivalGeofence(req,stage){
  var target=requestTargetGeo(req,stage), acc=Number(waddihaGeoAccuracy);
  if(!target) return {ok:false,reason:'لم يحدد طالب الخدمة نقطة '+(stage==='pickup'?'الاستلام':'التسليم')+' على الخريطة.'};
  if(!Array.isArray(myGpsPos)||myGpsPos.length!==2||!Number.isFinite(Number(myGpsPos[0]))||!Number.isFinite(Number(myGpsPos[1]))) return {ok:false,reason:'لم يصل موقع GPS حالي للجهاز.'};
  if(!Number.isFinite(acc)||acc>100) return {ok:false,reason:'دقة GPS غير كافية (يجب ألا تتجاوز 100 متر).'};
  var distance=locDist(Number(myGpsPos[0]),Number(myGpsPos[1]),target.lat,target.lng), radius=Math.min(150,Math.max(75,acc+30));
  return {ok:distance<=radius,distance:Math.round(distance),radius:Math.round(radius),reason:distance<=radius?'':('أنت خارج نطاق الوصول المحدد ('+Math.round(distance)+' متر).')};
}
function requestGeoArrivalException(reqId,stage,reason){
  var req=(requests||[]).find(function(r){return r.id===reqId;}); if(!req||!canActOnDriverRequest(req)) return;
  reason=String(reason||'').trim(); if(reason.length<5){ showToast('يلزم توضيح سبب الاستثناء','','fa-pen','amber'); return; }
  req.geoException={stage:stage,status:'pending',reason:sanitizeHtmlInput(reason).slice(0,300),requestedByUid:hrUid(),requestedBy:opsMe(),requestedAtMs:Date.now(),gpsAccuracy:Number(waddihaGeoAccuracy)||null};
  saveStateToLocal(); logCyberEvent('طلب استثناء تحقق موقع للطلب #'+req.id+' — '+stage); renderAll();
  showToast('تم رفع استثناء الوصول','بانتظار اعتماد المشرف. لم يتم تسجيل الوصول بعد.','fa-clock','amber');
}
function requestGeoExceptionPrompt(req,stage,reason){ var v=window.prompt((reason||'تعذر التحقق الجغرافي.')+'\nاكتب سببًا مختصرًا لرفعه للمشرف:',''); if(v!==null) requestGeoArrivalException(req.id,stage,v); }
function approveGeoArrivalException(reqId){
  if(!['1020','2030','1010','5060'].includes(String(activePermissionKey))){showToast('غير مصرح','','fa-lock','rose');return;}
  var req=(requests||[]).find(function(r){return r.id===reqId;}); if(!req||!req.geoException||req.geoException.status!=='pending')return;
  var stage=req.geoException.stage, now=Date.now();
  req.geoException.status='approved'; req.geoException.approvedBy=opsMe(); req.geoException.approvedByUid=hrUid(); req.geoException.approvedAtMs=now;
  if(stage==='pickup' && req.status==='en_route_er'){req.status='arrived_pickup';req.arrivedPickupAtMs=now;}
  else if(stage==='destination' && req.status==='en_route_dest'){req.status='arrived_destination';req.arrivedDestinationAtMs=now;}
  else {req.geoException.status='rejected'; showToast('تعذر الاعتماد','تغيرت حالة الطلب قبل اعتماد الاستثناء.','fa-triangle-exclamation','amber');}
  req.geoVerified=false; req.geoVerificationMethod='supervisor_exception'; saveStateToLocal(); logCyberEvent('اعتماد/رفض استثناء الوصول للطلب #'+req.id+' بواسطة '+opsMe()); renderAll();
}
function driverGoToPickup(reqId){ var req=(requests||[]).find(function(r){return r.id===reqId;}); if(!req||!['accepted','en_route_er'].includes(req.status)||!canActOnDriverRequest(req))return; if(req.status==='accepted'){req.status='en_route_er';req.navPickupAtMs=Date.now();saveStateToLocal();renderAll();} else if(!req.navPickupAtMs){req.navPickupAtMs=Date.now();saveStateToLocal();} openMapsTo(req.pickup,'pickup'); }
function driverArrivedPickup(reqId){
  var req=(requests||[]).find(function(r){return r.id===reqId;}); if(!req||req.status!=='en_route_er'||!canActOnDriverRequest(req))return;
  var v=checkArrivalGeofence(req,'pickup'); if(!v.ok){requestGeoExceptionPrompt(req,'pickup',v.reason);return;}
  req.status='arrived_pickup'; req.arrivedPickupAtMs=Date.now(); req.geoVerified=true; req.geoVerificationMethod='gps_geofence'; req.pickupGeoCheck={distanceM:v.distance,radiusM:v.radius,accuracyM:Number(waddihaGeoAccuracy),atMs:Date.now()};
  saveStateToLocal(); playQuickSendConfirmationBeep(); logCyberEvent('تحقق جغرافي من الوصول للاستلام للطلب #'+req.id); showToast('تم التحقق من الوصول','بدأ عداد الانتظار بعد التحقق الجغرافي.','fa-location-dot','teal'); renderAll();
}
function driverGoToDestination(reqId){
  var req=(requests||[]).find(function(r){return r.id===reqId;}); if(!req||!canActOnDriverRequest(req))return;
  if(req.status==='arrived_pickup'){req.waitSeconds=Math.round((Date.now()-(req.arrivedPickupAtMs||Date.now()))/1000);req.status='en_route_dest';req.departedAtMs=Date.now();saveStateToLocal();renderAll();}
  if(req.status==='en_route_dest') openMapsTo(req.destination,'dest');
}
function driverArrivedDestination(reqId){
  var req=(requests||[]).find(function(r){return r.id===reqId;}); if(!req||req.status!=='en_route_dest'||!canActOnDriverRequest(req))return;
  var v=checkArrivalGeofence(req,'destination'); if(!v.ok){requestGeoExceptionPrompt(req,'destination',v.reason);return;}
  req.status='arrived_destination'; req.arrivedDestinationAtMs=Date.now(); req.destinationGeoCheck={distanceM:v.distance,radiusM:v.radius,accuracyM:Number(waddihaGeoAccuracy),atMs:Date.now()};
  req.geoVerified=true; req.geoVerificationMethod='gps_geofence';
  saveStateToLocal(); logCyberEvent('تحقق جغرافي من الوصول للتسليم للطلب #'+req.id); showToast('تم الوصول إلى جهة التسليم','أكمل إثبات استلام المستلم لإغلاق الطلب.','fa-location-dot','teal'); renderAll();
}
function markOrderDelivered(reqId){
  if(isVisitorReadOnly()){showVisitorReadOnlyAlert();return;}
  var req=(requests||[]).find(function(r){return r.id===reqId;}); if(!req||req.status!=='arrived_destination'||!canActOnDriverRequest(req)){showToast('لا يمكن إغلاق الطلب','يجب تسجيل الوصول للتسليم أولًا والتحقق من هوية السائق المسند.','fa-lock','amber');return;}
  podReqId=reqId; podDrawn=false;
  document.getElementById('podSub').textContent='الطلب #'+req.id+' — '+String(req.destination||'').slice(0,50);
  document.getElementById('podName').value=''; document.getElementById('podEmp').value=''; document.getElementById('podErr').classList.add('hidden');
  setDisplay('podModal',true,'flex'); podInitCanvas(); setTimeout(function(){try{document.getElementById('podName').focus();}catch(e){}},80);
}
function podSubmit(){
  var err=document.getElementById('podErr'), name=sanitizeHtmlInput((document.getElementById('podName').value||'').trim().replace(/\s+/g,' ')).slice(0,60), emp=sanitizeHtmlInput((document.getElementById('podEmp').value||'').trim()).slice(0,20);
  if(name.length<3){err.textContent='اكتب اسم المستلم (3 أحرف على الأقل).';err.classList.remove('hidden');return;}
  if(!podDrawn){err.textContent='يلزم توقيع المستلم داخل المربع.';err.classList.remove('hidden');return;}
  var req=(requests||[]).find(function(r){return r.id===podReqId;});
  if(!req||req.status!=='arrived_destination'||!canActOnDriverRequest(req)){err.textContent='تغيرت حالة الطلب أو أن الحساب ليس السائق المسند إليه.';err.classList.remove('hidden');return;}
  req.pod={name:name,empNo:emp,sig:podSigData(),atMs:Date.now(),by:opsMe(),byUid:hrUid()}; finalizeDelivered(req);
}
async function finalizeDelivered(req){
  if(!req||req.status!=='arrived_destination'||!req.pod||!canActOnDriverRequest(req))return;
  if(!firestoreDb||!isFirebaseCloudActive){showToast('يلزم الاتصال بقاعدة البيانات لإغلاق الطلب بأمان','','fa-wifi','rose');return;}
  var uid=hrUid(), now=Date.now(), docRef=firestoreDb.collection('kah_requests').doc(req.id), lockRef=firestoreDb.collection('kah_driver_active').doc(uid);
  var updates={status:'delivered',deliveredAtMs:now,etaMinutes:0,pod:req.pod,drvLoc:null,locationSharingStoppedAtMs:now,closedByUid:uid,closedBy:opsMe()};
  try{
    await firestoreDb.runTransaction(async function(tx){
      var snap=await tx.get(docRef), lockSnap=await tx.get(lockRef);
      if(!snap.exists)throw new Error('ORDER_NOT_FOUND');
      var current=snap.data()||{};
      if(current.status!=='arrived_destination'||current.driverUid!==uid||current.driverId!==req.driverId)throw new Error('ASSIGNMENT_CHANGED');
      tx.update(docRef,updates);
      if(lockSnap.exists && lockSnap.data().active===true && lockSnap.data().requestId===req.id){
        tx.update(lockRef,{requestId:'',active:false,releasedAtMs:now});
      }
      if(!acceptingOrders) tx.delete(firestoreDb.collection('kah_locations').doc(uid));
    });
    Object.assign(req,updates); cloudSyncedJson[req.id]=stableJson(req); closePod();
    playQuickSendConfirmationBeep(); logCyberEvent('إثبات التسليم وإغلاق الطلب (#'+req.id+') — المستلم: '+req.pod.name);
    showToast('تم إثبات التسليم وإغلاق الطلب','المستلم: '+req.pod.name,'fa-check-double','teal'); renderAll();
  }catch(e){
    delete req.pod;
    var podErr=document.getElementById('podErr'); if(podErr){podErr.textContent='تعذر حفظ إثبات التسليم. تحقق من الاتصال والصلاحيات ثم أعد المحاولة.';podErr.classList.remove('hidden');}
    showToast('تعذر إغلاق الطلب',e&&e.message==='ASSIGNMENT_CHANGED'?'تغير إسناد المهمة أو حالتها. حدّث الشاشة.':'تحقق من الاتصال والصلاحيات ثم أعد المحاولة.','fa-triangle-exclamation','rose');
  }
}

function canManageOperationalRequest(req){return !!(req&&['1020','2030','1010','5060'].includes(String(activePermissionKey))&&req.status!=='delivered'&&req.status!=='cancelled');}
function canCancelOwnRequest(req){return !!(req&&req.createdByUid&&req.createdByUid===hrUid()&&['pending','declined_needs_supervisor'].includes(req.status));}
function cancelOperationalRequest(reqId){
  var req=(requests||[]).find(function(r){return r.id===reqId;}); if(!req||(!canManageOperationalRequest(req)&&!canCancelOwnRequest(req))||!['pending','declined_needs_supervisor'].includes(req.status))return;
  var why=window.prompt('سبب إلغاء الطلب:',''); if(why===null||String(why).trim().length<3){showToast('اكتب سبب الإلغاء','','fa-pen','amber');return;}
  req.status='cancelled'; req.cancelledAtMs=Date.now(); req.cancelledBy=opsMe(); req.cancelledByUid=hrUid(); req.cancelReason=sanitizeHtmlInput(why).slice(0,300);
  req.drvLoc=null; req.locationSharingStoppedAtMs=Date.now(); saveStateToLocal(); logCyberEvent('إلغاء الطلب #'+req.id+' — '+req.cancelReason); renderAll();
}
function editOperationalRequest(reqId){
  var req=(requests||[]).find(function(r){return r.id===reqId;}); if(!canManageOperationalRequest(req)||!['pending','declined_needs_supervisor'].includes(req.status))return;
  var title=window.prompt('عنوان الطلب:',req.title||''); if(title===null)return;
  var pickup=window.prompt('جهة الاستلام:',req.pickup||''); if(pickup===null)return;
  var destination=window.prompt('جهة التسليم:',req.destination||''); if(destination===null)return;
  if(title.trim().length<2||pickup.trim().length<2||destination.trim().length<2){showToast('تحقق من الحقول','لا يمكن حفظ بيانات قصيرة أو فارغة.','fa-pen','amber');return;}
  var before={title:req.title,pickup:req.pickup,destination:req.destination}; req.title=sanitizeHtmlInput(title).slice(0,120);req.pickup=sanitizeHtmlInput(pickup).slice(0,160);req.destination=sanitizeHtmlInput(destination).slice(0,160);
  req.lastEditedAtMs=Date.now();req.lastEditedBy=opsMe();req.lastEditedByUid=hrUid();req.lastEditBefore=before;
  saveStateToLocal();logCyberEvent('تعديل بيانات الطلب #'+req.id);renderAll();
}
async function reassignOperationalRequest(reqId){
  var req=(requests||[]).find(function(r){return r.id===reqId;}); if(!canManageOperationalRequest(req)||!['accepted','en_route_er','declined_needs_supervisor'].includes(req.status))return;
  if(!window.confirm('إعادة الطلب إلى قائمة الطلبات المتاحة وإلغاء الإسناد الحالي؟'))return;
  if(!firestoreDb||!isFirebaseCloudActive){showToast('يلزم الاتصال لإعادة الإسناد بأمان','','fa-wifi','rose');return;}
  var oldUid=req.driverUid||'', now=Date.now(), byUid=hrUid(), by=opsMe(), docRef=firestoreDb.collection('kah_requests').doc(req.id), oldLockRef=oldUid?firestoreDb.collection('kah_driver_active').doc(oldUid):null;
  var updates={status:'pending',driver:'',driverId:'',driverUid:'',vehicleLine:'',acceptedByUid:'',acceptedByActor:'',acceptedAtMs:0,reassignedAtMs:now,reassignedByUid:byUid,reassignedBy:by,drvLoc:null,lockVersion:(Number(req.lockVersion)||1)+1};
  try{
    await firestoreDb.runTransaction(async function(tx){
      var snap=await tx.get(docRef), lockSnap=oldLockRef?await tx.get(oldLockRef):null;
      if(!snap.exists)throw new Error('ORDER_NOT_FOUND');
      var current=snap.data()||{};
      if(!['accepted','en_route_er','declined_needs_supervisor'].includes(current.status))throw new Error('ORDER_STATE_CHANGED');
      if(current.driverUid!==oldUid)throw new Error('ASSIGNMENT_CHANGED');
      tx.update(docRef,updates);
      if(lockSnap&&lockSnap.exists&&lockSnap.data().active===true&&lockSnap.data().requestId===req.id){
        tx.update(oldLockRef,{requestId:'',active:false,releasedAtMs:now});
      }
    });
    Object.assign(req,updates); cloudSyncedJson[req.id]=stableJson(req);
    logCyberEvent('إعادة إسناد الطلب #'+req.id);renderAll();showToast('أعيد الطلب إلى قائمة السائقين المتاحين','','fa-rotate','teal');
  }catch(e){showToast('تعذرت إعادة الإسناد','تغيرت حالة الطلب أو تعذر تحرير حجز السائق. حدّث القائمة وحاول مجددًا.','fa-triangle-exclamation','rose');}
}
function requestControlHtml(req){
  if(!req)return '';
  var parts=[];
  if(canManageOperationalRequest(req)){
    parts.push('<button type="button" onclick="editOperationalRequest(\''+escHtml(req.id)+'\')" class="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-[10px] font-black">تعديل</button>');
    parts.push('<button type="button" onclick="cancelOperationalRequest(\''+escHtml(req.id)+'\')" class="px-2.5 py-1.5 rounded-lg bg-rose-100 text-rose-800 text-[10px] font-black">إلغاء</button>');
    if(['accepted','en_route_er','declined_needs_supervisor'].includes(req.status))parts.push('<button type="button" onclick="reassignOperationalRequest(\''+escHtml(req.id)+'\')" class="px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-900 text-[10px] font-black">إعادة إسناد</button>');
  } else if(canCancelOwnRequest(req)) parts.push('<button type="button" onclick="cancelOperationalRequest(\''+escHtml(req.id)+'\')" class="px-2.5 py-1.5 rounded-lg bg-rose-100 text-rose-800 text-[10px] font-black">إلغاء طلبي</button>');
  if(req.geoException&&req.geoException.status==='pending'&&['1020','2030','1010','5060'].includes(String(activePermissionKey))) parts.push('<button type="button" onclick="approveGeoArrivalException(\''+escHtml(req.id)+'\')" class="px-2.5 py-1.5 rounded-lg bg-violet-100 text-violet-900 text-[10px] font-black">اعتماد استثناء الوصول ('+(req.geoException.stage==='pickup'?'استلام':'تسليم')+')</button>');
  if(!parts.length&&!req.geoException)return '';
  var exception=req.geoException&&req.geoException.status==='pending'?'<div class="text-[10px] text-amber-800 font-bold bg-amber-50 rounded-lg p-2 mt-1">استثناء موقع بانتظار المشرف: '+escHtml(req.geoException.reason||'')+'</div>':'';
  return '<div class="mt-2 pt-2 border-t border-slate-200 flex flex-wrap gap-1.5">'+parts.join('')+'</div>'+exception;
}

function openRequestGeoPicker(stage){
  if(!['pickup','destination'].includes(stage))return;
  waddihaGeoPickStage=stage;waddihaGeoPickPending=null;
  var title=document.getElementById('waddihaGeoPickerTitle'); if(title)title.textContent=stage==='pickup'?'حدد نقطة الاستلام':'حدد نقطة التسليم';
  var c=document.getElementById('waddihaGeoPickerCoords');if(c)c.textContent='اضغط على الخريطة لاختيار الموقع';
  setDisplay('waddihaGeoPickerModal',true,'flex');
  setTimeout(function(){
    try{
      if(typeof L==='undefined'){showToast('الخريطة غير متاحة','تحقق من الاتصال وحاول مجددًا.','fa-map','rose');return;}
      var center=(myGpsPos&&myGpsPos.length===2)?myGpsPos:[21.4422,39.2114];
      if(!waddihaGeoPickMap){waddihaGeoPickMap=createWaddihaMap('waddihaGeoPickerMap',center,16);createWaddihaTileLayer(activeMapStyle).addTo(waddihaGeoPickMap);waddihaGeoPickMap.on('click',function(e){waddihaGeoPickPending={lat:e.latlng.lat,lng:e.latlng.lng,selectedAtMs:Date.now()};if(waddihaGeoPickMarker)waddihaGeoPickMap.removeLayer(waddihaGeoPickMarker);waddihaGeoPickMarker=L.marker(e.latlng).addTo(waddihaGeoPickMap);var el=document.getElementById('waddihaGeoPickerCoords');if(el)el.textContent=waddihaGeoPickPending.lat.toFixed(6)+', '+waddihaGeoPickPending.lng.toFixed(6);});}
      waddihaGeoPickMap.invalidateSize();waddihaGeoPickMap.setView(center,16);
    }catch(e){showToast('تعذر فتح خريطة تحديد الموقع',String(e.message||e),'fa-map','rose');}
  },180);
}
function closeRequestGeoPicker(){setDisplay('waddihaGeoPickerModal',false);}
function saveRequestGeoPick(){
  if(!waddihaGeoPickPending||!waddihaGeoPickStage){showToast('حدد نقطة على الخريطة أولًا','','fa-map-pin','amber');return;}
  newRequestGeoTargets[waddihaGeoPickStage]={lat:Number(waddihaGeoPickPending.lat),lng:Number(waddihaGeoPickPending.lng),selectedAtMs:Date.now()};
  var el=document.getElementById('waddihaGeoTargetsStatus');if(el)el.textContent='تم تحديد '+(waddihaGeoPickStage==='pickup'?'نقطة الاستلام':'نقطة التسليم')+' ✓ — '+newRequestGeoTargets[waddihaGeoPickStage].lat.toFixed(5)+', '+newRequestGeoTargets[waddihaGeoPickStage].lng.toFixed(5);
  closeRequestGeoPicker();
}
var waddihaOpenNewReqOriginal=window.openNewRequestModal;
window.openNewRequestModal=function(){newRequestGeoTargets={pickup:null,destination:null};var el=document.getElementById('waddihaGeoTargetsStatus');if(el)el.textContent='اختياري: تحديد الموقع يساعد في التحقق الجغرافي من الوصول.';if(typeof waddihaOpenNewReqOriginal==='function')return waddihaOpenNewReqOriginal.apply(this,arguments);};
var waddihaOriginalOnDriverGps=window.onDriverGps;
window.onDriverGps=function(pos){try{waddihaGeoAccuracy=pos&&pos.coords?Number(pos.coords.accuracy):null;}catch(e){}return typeof waddihaOriginalOnDriverGps==='function'?waddihaOriginalOnDriverGps.apply(this,arguments):undefined;};
function extDriverRows(){
  var uid=hrUid(),now=Date.now();if(!uid)return [];
  return (requests||[]).filter(function(r){return r&&r.createdByUid===uid&&isActiveTransportStatus(r.status)&&r.driverUid&&r.drvLoc&&typeof r.drvLoc.lat==='number'&&typeof r.drvLoc.lng==='number'&&now-(r.drvLoc.atMs||0)<LOC_FRESH_MS;})
    .map(function(r){return {uid:'req_'+r.id,name:hrPlainName(r.driver||''),lat:r.drvLoc.lat,lng:r.drvLoc.lng,atMs:r.drvLoc.atMs,online:true,mine:true,reqId:r.id};});
}
function locShares(){return isAuthenticated&&!isVisitorReadOnly()&&String(locRole())==='4050';}

/* Refresh user-option visibility after load. */
function installWaddihaFinalUI(){
  applyUserRoleOptions();
  var box=document.getElementById('usersList');
  if(box&&!document.getElementById('waddihaRankLegend')){
    var legend=document.createElement('div');legend.id='waddihaRankLegend';legend.className='mb-3 rounded-2xl border border-slate-200 bg-white p-3 flex flex-wrap gap-2';
    legend.innerHTML=eliteBoxHtml('2030','sm')+eliteBoxHtml('1010','sm')+eliteBoxHtml('1020','sm')+eliteBoxHtml('5060','sm');
    box.parentNode.insertBefore(legend,box);
  }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installWaddihaFinalUI);else installWaddihaFinalUI();


setTimeout(function(){if(typeof firebase==="undefined"||typeof tailwind==="undefined"){var m=document.getElementById("loadFailMsg");if(m)m.style.display="block";}},6000);

/* -------------------------------------------------------------------------
   Firebase Cloud Messaging. The VAPID public key is issued in Firebase
   Console > Project Settings > Cloud Messaging > Web Push certificates.
   Leave blank until the project's real public key is entered; never guess it.
   ------------------------------------------------------------------------- */
const WADDIHA_FCM_VAPID_KEY = '';
let waddihaMessagingInstance = null;
let waddihaForegroundMessageBound = false;
async function setupWaddihaMessaging() {
  try {
    if (!('serviceWorker' in navigator) || !firebase || !firebase.messaging) return 'unsupported';
    const supported = await firebase.messaging.isSupported();
    if (!supported) return 'unsupported';
    const workerUrl = new URL('firebase-messaging-sw.js', document.baseURI).href;
    const workerRegistration = await navigator.serviceWorker.register(workerUrl);
    waddihaMessagingInstance = waddihaMessagingInstance || firebase.messaging();
    if (!WADDIHA_FCM_VAPID_KEY) return 'needs-vapid';
    const token = await waddihaMessagingInstance.getToken({
      vapidKey: WADDIHA_FCM_VAPID_KEY,
      serviceWorkerRegistration: workerRegistration
    });
    const user = firebaseAuth && firebaseAuth.currentUser;
    if (!token || !user || !firestoreDb) return 'unsupported';
    await firestoreDb.collection('kah_push_tokens').doc(user.uid).set({
      uid: user.uid,
      token: token,
      platform: 'web',
      updatedAtMs: Date.now()
    }, { merge: true });
    if (!waddihaForegroundMessageBound) {
      waddihaMessagingInstance.onMessage(function(payload) {
        const note = payload && payload.notification ? payload.notification : {};
        try { showToast(note.title || 'ودّيها', note.body || 'تحديث جديد في الطلبات', 'fa-bell', 'teal'); } catch (e) {}
      });
      waddihaForegroundMessageBound = true;
    }
    return 'ready';
  } catch (e) {
    try { console.warn('[Waddiha FCM]', e); } catch (ignored) {}
    return 'unsupported';
  }
}

/* Explicit login-gate gesture required by iOS Safari to unlock Web Audio. */
window.activateWaddihaAudio = async function() {
  const label = document.getElementById('gateAudioStatus');
  try {
    const ctx = (typeof getSharedAudioContext === 'function') ? getSharedAudioContext() : null;
    if (!ctx) throw new Error('AudioContext unavailable');
    if (ctx.state !== 'running') await ctx.resume();
    if (ctx.state !== 'running') throw new Error('Audio is not running');
    try { unlockAudioOnce(); } catch (e) {}
    audioUnlocked = true;
    if (label) label.textContent = currentLang === 'ar' ? 'تم تفعيل صوت التنبيهات ✓' : 'Alert sound enabled ✓';
    try { showToast(currentLang === 'ar' ? 'تم تفعيل صوت التنبيهات' : 'Alert sound enabled', currentLang === 'ar' ? 'ستعمل نغمة الطلبات بعد تسجيل الدخول ما دام المتصفح يسمح بالصوت.' : 'Incoming alert tones are unlocked for this browser session.', 'fa-volume-high', 'teal'); } catch (e) {}
  } catch (e) {
    if (label) label.textContent = currentLang === 'ar' ? 'تعذّر تفعيل الصوت — أعد الضغط' : 'Could not unlock sound — tap again';
  }
};