"""اختبار التحقق الجغرافي للوصول (checkArrivalGeofence) في المنصة.
التشغيل: python3 tests/geo_flow_test.py   (يتطلب playwright وchromium)"""
import asyncio, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAT, LNG = 21.4385, 39.1950
M_PER_DEG_LAT = 111_195.0

def north(m): return LAT + m / M_PER_DEG_LAT  # نقطة تبعد m متراً شمالاً

CASES = [
    # الاسم, الطلب, موقع الجهاز (None = لا يوجد), الدقة, النتيجة المتوقعة
    ('قريب جداً ودقة جيدة', {'pickupGeo': {'lat': LAT, 'lng': LNG}}, north(40), 20, True),
    ('بعيد 400 متر', {'pickupGeo': {'lat': LAT, 'lng': LNG}}, north(400), 20, False),
    ('بعيد 3 كيلومترات (قبول من مكان بعيد)', {'pickupGeo': {'lat': LAT, 'lng': LNG}}, north(3000), 10, False),
    ('دقة GPS ضعيفة 150 متراً', {'pickupGeo': {'lat': LAT, 'lng': LNG}}, north(30), 150, False),
    ('لا يوجد موقع للجهاز', {'pickupGeo': {'lat': LAT, 'lng': LNG}}, None, 20, False),
    ('لم يحدد الطالب نقطة', {}, north(10), 20, False),
    ('مكان واسع نصف قطره 500 م والسائق على 450 م', {'pickupGeo': {'lat': LAT, 'lng': LNG, 'radiusM': 500}}, north(450), 30, True),
    ('مكان واسع والسائق على 700 م', {'pickupGeo': {'lat': LAT, 'lng': LNG, 'radiusM': 500}}, north(700), 30, False),
]

async def main():
    fails = 0
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file://' + os.path.join(ROOT, 'index.html'))
        await pg.wait_for_timeout(2000)
        for name, req, pos, acc, expect in CASES:
            got = await pg.evaluate(
                "([req,pos,acc])=>{myGpsPos=pos?[pos,%r]:null;waddihaGeoAccuracy=acc;return checkArrivalGeofence(req,'pickup').ok}" % LNG,
                [req, pos, acc])
            ok = (got == expect)
            fails += 0 if ok else 1
            print(('نجح  ' if ok else 'فشل  ') + name + ' ← ' + str(got))
        # تسليم: نقطة التسليم تُفحص بمعزل عن نقطة الاستلام
        got = await pg.evaluate(
            "()=>{myGpsPos=[%r,%r];waddihaGeoAccuracy=15;return checkArrivalGeofence({pickupGeo:{lat:%r,lng:%r},destinationGeo:{lat:%r,lng:%r}},'destination').ok}"
            % (north(5000), LNG, LAT, LNG, north(5000), LNG))
        ok = got is True; fails += 0 if ok else 1
        print(('نجح  ' if ok else 'فشل  ') + 'التسليم يُفحص على نقطة التسليم لا الاستلام ← ' + str(got))
        # تحذيرات إنشاء الطلب
        G = {'lat': LAT, 'lng': LNG}; G2 = {'lat': north(5000), 'lng': LNG}
        for name, req, n in [('طلب كامل النقاط بلا تحذير', {'pickupGeo': G, 'destinationGeo': G2}, 0),
                             ('نقطة الاستلام ناقصة', {'pickupGeo': None, 'destinationGeo': G2, 'pickup': 'قسم'}, 1),
                             ('النقطتان ناقصتان', {'pickup': 'أ', 'destination': 'ب'}, 2),
                             ('الاستلام والتسليم متطابقان', {'pickupGeo': G, 'destinationGeo': G}, 1)]:
            got = await pg.evaluate('(r)=>newRequestGeoWarnings(r).length', req)
            ok = got == n; fails += 0 if ok else 1
            print(('نجح  ' if ok else 'فشل  ') + name + ' ← ' + str(got))
        # القفزات غير المنطقية في الموقع
        for name, prev, cur, expect in [('حركة طبيعية 300 م خلال 30 ث', (LAT, 0), (north(300), 30000), False),
                                        ('قفزة 5 كم خلال 10 ث', (LAT, 0), (north(5000), 10000), True),
                                        ('انتقال 5 كم بعد غياب 10 دقائق', (LAT, 0), (north(5000), 600000), False),
                                        ('أول قراءة بلا سابقة', None, (LAT, 1000), False)]:
            got = await pg.evaluate("([p,c])=>gpsJumpSuspicious(p?{lat:p[0],lng:%r,ms:p[1]}:null,c[0],%r,c[1])" % (LNG, LNG), [list(prev) if prev else None, list(cur)])
            ok = got == expect; fails += 0 if ok else 1
            print(('نجح  ' if ok else 'فشل  ') + name + ' ← ' + str(got))
        # تسلسل التنبيه: الأول فوراً، الثاني بعد 45 ثانية، الثالث بعد 90، والبقية بعد 135
        order = ['d1', 'd2', 'd3', 'd4']
        for name, me, el, expect in [('المكلّف يصله الطلب فوراً', 'd1', 0, True),
                                     ('الثاني لا يصله قبل 45 ثانية', 'd2', 30000, False),
                                     ('الثاني يصله بعد 45 ثانية', 'd2', 45000, True),
                                     ('الثالث لا يصله عند 60 ثانية', 'd3', 60000, False),
                                     ('الثالث يصله بعد 90 ثانية', 'd3', 90000, True),
                                     ('الرابع يصله بعد 135 ثانية', 'd4', 135000, True),
                                     ('الرابع لا يصله عند 100 ثانية', 'd4', 100000, False),
                                     ('سائق خارج القائمة بعد الجميع', 'd9', 100000, False)]:
            got = await pg.evaluate("([o,m,e])=>dispatchAllowed(o,m,1000,1000+e,45000)", [order, me, el])
            ok = got == expect; fails += 0 if ok else 1
            print(('نجح  ' if ok else 'فشل  ') + name + ' ← ' + str(got))
        got = await pg.evaluate("()=>dispatchAllowed([],'d2',1000,1000,45000)")
        ok = got is True; fails += 0 if ok else 1
        print(('نجح  ' if ok else 'فشل  ') + 'لا مكلّف معروف: يصل للجميع فوراً ← ' + str(got))
        # مساعد التقييم الوظيفي: الأوزان ونسب الإنجاز واقتراح الأهداف
        for name, expr, exp in [('نسبة الهدف: خطوتان من أربع', "perfGoalPct({m:3})", 50),
                                ('الإنجاز الكلي مرجّح بالأوزان', "perfTotalPct([{w:75,m:15},{w:25,m:0}])", 75),
                                ('بلا أهداف: صفر', "perfTotalPct([])", 0),
                                ('تصنيف سطر الدورات', "perfCatGuess('إتمام دورة تدريبية')", 'skills'),
                                ('تصنيف سطر الحضور', "perfCatGuess('خفض نسبة التأخير والغياب')", 'discipline'),
                                ('اقتراح الأهداف يستبعد الأسطر العامة', "perfSuggest(['صفحة 1 من 2','هدف: رفع الالتزام بالحضور إلى 95%']).length", 1)]:
            got = await pg.evaluate("()=>" + expr)
            ok = got == exp; fails += 0 if ok else 1
            print(('نجح  ' if ok else 'فشل  ') + name + ' ← ' + str(got))
        # صلاحية الجدول: تنبيه قبل الانتهاء بثلاثة أيام، والتجديد التلقائي يلغي التنبيه
        for name, args, exp in [('الإضافة مفعّلة: لا تنبيه', [100, 99, True], 'auto'),
                                ('قبل الانتهاء بأربعة أيام: سارٍ', [104, 100, False], 'ok'),
                                ('قبل الانتهاء بثلاثة أيام: تنبيه', [103, 100, False], 'warn'),
                                ('يوم الانتهاء نفسه: تنبيه', [100, 100, False], 'warn'),
                                ('بعد الانتهاء بيوم: منتهٍ', [99, 100, False], 'expired')]:
            got = await pg.evaluate("([v,t,a])=>schedRenewInfo(v,t,a).state", args)
            ok = got == exp; fails += 0 if ok else 1
            print(('نجح  ' if ok else 'فشل  ') + name + ' ← ' + str(got))
        for name, args, exp in [('تجديد سارٍ: دورة كاملة', [103, 100, 0, 21], 124),
                                ('تجديد منتهٍ: نهاية الدورة الحالية', [90, 100, 0, 21], 104)]:
            got = await pg.evaluate("([v,t,e,L])=>schedRenewTarget(v,t,e,L)", args)
            ok = got == exp; fails += 0 if ok else 1
            print(('نجح  ' if ok else 'فشل  ') + name + ' ← ' + str(got))
        # مدير النظام التقني: لا اطلاع على شؤون الموظفين إلا بمفتاح طوارئ ساري
        T = "(()=>{isAuthenticated=true;hrUid=()=>'u1';techHandover=true;"
        for name, js, exp in [
            ('المدير التقني بلا مفتاح: محجوب', T + "techHandover=true;activePermissionKey='2030';techGrant=null;return [hrStaffOk(),hrStaffOkBase(),techHrOk()].join()})()", 'false,true,false'),
            ('مفتاح ساري باسمه: متاح', T + "activePermissionKey='2030';techGrant={uid:'u1',untilMs:Date.now()+60000};return hrStaffOk()})()", True),
            ('مفتاح منتهٍ: محجوب', T + "activePermissionKey='2030';techGrant={uid:'u1',untilMs:Date.now()-1};return hrStaffOk()})()", False),
            ('مفتاح لمستخدم آخر: محجوب', T + "activePermissionKey='2030';techGrant={uid:'u2',untilMs:Date.now()+60000};return hrStaffOk()})()", False),
            ('قبل التسليم: المدير التقني كامل الصلاحيات', T + "techHandover=false;activePermissionKey='2030';techGrant=null;return [hrStaffOk(),mrIsDir()].join()})()", 'true,true'),
            ('المدير غير متأثر', T + "activePermissionKey='1020';techGrant=null;return hrStaffOk()})()", True),
            ('اعتماد التقارير للمدير وحده', T + "activePermissionKey='2030';const a=mrIsDir();activePermissionKey='1020';return [a,mrIsDir()].join()})()", 'false,true')]:
            got = await pg.evaluate(js); ok = got == exp
            if not ok: fails += 1
            print(('نجح  ' if ok else 'فشل  ') + name + ' ← ' + str(got))
        await b.close()
    if errs: print('أخطاء صفحة:', errs[:3]); fails += 1
    print('\nالنتيجة:', 'كل الاختبارات نجحت' if fails == 0 else f'{fails} اختبار فاشل')
    sys.exit(1 if fails else 0)

asyncio.run(main())
