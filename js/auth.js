<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>صلاحيات الأدمن | ZONE</title>
  <script src="../js/guard.js" data-role="admin"></script>
  <link rel="stylesheet" href="../css/zone-theme.css">
  <link rel="stylesheet" href="../css/auth.css">
</head>
<body>
  <header class="site-header">
    <div class="container header-content">
      <div class="brand-group">
        <div class="zone-brand">ZONE</div>
        <h1>صلاحيات الإدارة</h1>
        <p id="adminInfo" class="subtitle"></p>
      </div>
      <button type="button" id="logoutBtn" class="btn-logout">تسجيل الخروج</button>
    </div>
  </header>

  <main class="container">
    <section class="admin-shell">
      <div class="card-header">
        <h2>حالة الحساب</h2>
      </div>
      <p class="subtitle">مرحباً بك. هذه الصفحة مخصصة لصلاحيات الإدارة العليا فقط.</p>
    </section>
  </main>

  <footer class="zone-footer">
    Designed &amp; Developed by <strong>Techno Science</strong> © 2027
  </footer>

  <!-- ناف بار الأدمن الطائر -->
  <nav class="floating-nav admin-nav" aria-label="تنقل الإدارة">
    <a href="dashboard.html">الرئيسية</a>
    <a href="orders-manager.html">الطلبات</a>
    <a href="products.html">المنتجات</a>
    <a href="offer.html">العروض</a>
    <a href="reports.html">التقارير</a>
  </nav>

  <script>
    const session = JSON.parse(sessionStorage.getItem("auth_session") || "{}");
    const infoEl = document.getElementById("adminInfo");
    if (infoEl && session.username) {
      infoEl.textContent = `المستخدم: ${session.username} | الصلاحية: ${session.role}`;
    }

    document.getElementById("logoutBtn").addEventListener("click", () => {
      if (typeof window.logoutUser === "function") {
        window.logoutUser();
      } else {
        sessionStorage.removeItem("auth_session");
        window.location.replace("login.html");
      }
    });
  </script>
</body>
</html>