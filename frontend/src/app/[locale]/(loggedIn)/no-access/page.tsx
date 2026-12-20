export default function NoAccessPage() {
  return (
    <div className="container mx-auto max-w-xl p-8 text-center">
      <h1 className="mb-2 text-xl font-bold">لا توجد صلاحية</h1>
      <p className="text-muted-foreground">
        حسابك لا يملك صلاحية عرض أي قسم. تواصل مع المسؤول لإضافة الصلاحيات.
      </p>
    </div>
  );
}
