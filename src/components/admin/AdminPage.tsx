export function AdminPage() {
  return (
    <section style="padding:16px;text-align:center" aria-labelledby="adminUnavailableTitle">
      <h4 id="adminUnavailableTitle" style="margin:0 0 8px;color:var(--headC)">لوحة الإدارة غير مفعّلة</h4>
      <p style="margin:0;color:var(--bodyCa);font-size:.8rem;line-height:1.6">
        أوقفت إجراءات الإدارة التي كانت تعتمد على بيانات المتصفح. لا تُفعّل الحذف أو إدارة الأعضاء قبل إضافة تحقق صلاحيات على الخادم وسياسات RLS خاصة بالمشرف.
      </p>
    </section>
  );
}
