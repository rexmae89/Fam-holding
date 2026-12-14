# راه‌اندازی پنل مدیریت فام هلدینگ

پنل در `/admin/` و API در Cloudflare Pages Functions قرار دارد. اطلاعات سایت در `public/catalog.json` می‌ماند؛ انتشار امن یک commit اتمیک در شاخهٔ `main` می‌سازد. اتصال Git مخزن به Cloudflare Pages پس از آن build و deploy را اجرا می‌کند.

## Cloudflare Pages

1. در Cloudflare Pages همین مخزن GitHub را متصل کن.
2. دستور ساخت را `npm run build` و پوشهٔ خروجی را `dist` قرار بده. Node.js را روی نسخهٔ ۲۲ بگذار.
3. متغیر ساخت `SITE_URL` را با origin نهایی سایت، مثلاً `https://example.com` تنظیم کن؛ مسیر انتهایی `/` نگذار.
4. برای preview و production، Functionها را طبق محیط موردنظر جداگانه تنظیم کن. ورود و انتشار را ابتدا در preview بررسی کن.
5. اگر دامنهٔ اختصاصی داری، OAuth callback را دقیقاً روی `https://دامنه/api/admin/callback` ثبت کن.

## GitHub OAuth برای ورود مدیر

یک OAuth App در GitHub Developer Settings بساز. Homepage URL برابر `SITE_URL` و Authorization callback URL برابر `SITE_URL + /api/admin/callback` باشد. دسترسی OAuth فقط `read:user` است؛ این توکن برای تغییر مخزن استفاده نمی‌شود.

## GitHub App برای انتشار

یک GitHub App بساز و آن را فقط روی `rexmae89/Fam-holding` نصب کن. برای مخزن، مجوز Contents روی Read and write و Metadata روی Read-only بده. Actions را مجوز نده؛ commit اپ روی `main` باعث اجرای خودکار GitHub Actions و Cloudflare Pages می‌شود. کلید خصوصی App را در Cloudflare به‌عنوان secret تنظیم کن و فایل PEM را به مخزن اضافه نکن.

## متغیرها و Secretها

در Cloudflare Pages → Settings → Variables and Secrets این موارد را برای محیط Production وارد کن و برای Preview هم جداگانه تصمیم بگیر:

| نام | نوع | توضیح |
| --- | --- | --- |
| `SITE_URL` | Variable | نشانی دقیق عمومی سایت با HTTPS |
| `GITHUB_OWNER` | Variable | `rexmae89` |
| `GITHUB_REPO` | Variable | `Fam-holding` |
| `ADMIN_ALLOWED_GITHUB_USERS` | Variable | فهرست loginهای مجاز با ویرگول؛ فعلاً `rexmae89` |
| `GITHUB_CLIENT_ID` | Secret یا Variable | شناسهٔ OAuth App |
| `GITHUB_CLIENT_SECRET` | Secret | secret مربوط به OAuth App |
| `GITHUB_APP_ID` | Variable | شناسهٔ GitHub App |
| `GITHUB_APP_PRIVATE_KEY` | Secret | کلید PEM خصوصی GitHub App، چندخطی |
| `GITHUB_APP_INSTALLATION_ID` | Variable | شناسهٔ نصب GitHub App روی مخزن |
| `SESSION_SECRET` | Secret | مقدار تصادفی بلند و مختص session؛ حداقل ۳۲ بایت |

کلیدهای واقعی را در چت، Git، `.env` یا فایل‌های عمومی قرار نده. این مخزن عمومی است. مقادیر را فقط از داشبورد Cloudflare و تنظیمات GitHub خودت وارد کن.

## مسیر استفاده

1. `SITE_URL` و callback OAuth را تنظیم کن.
2. GitHub App را فقط روی مخزن سایت نصب کن و مجوز Contents را محدود نگه دار.
3. Secretها و Variableها را در Cloudflare تنظیم کن و deploy را دوباره اجرا کن.
4. `/admin/` را باز کن و با حساب مجاز GitHub وارد شو.
5. خودرو یا تنظیمات را تغییر بده، تصاویر را انتخاب کن، پیش‌نمایش را مرور و «انتشار» را بزن.
6. پنل commit و لینک آن را نشان می‌دهد. Cloudflare Pages از commit جدید build می‌گیرد؛ build ناموفق را در Deployments بررسی کن.

## محدودیت‌های نسخهٔ اولیه

- پیش‌نویس‌ها تا زمان انتشار در حافظهٔ همان نشست مرورگرند؛ refresh صفحه آن‌ها را از بین می‌برد.
- نسخهٔ اولیه پنل صندوق دریافت درخواست مشتری ندارد و اطلاعات مشتری را ذخیره نمی‌کند.
- حذف عکس از خودرو فقط ارجاع آن را از رکورد برمی‌دارد؛ فایل در مخزن باقی می‌ماند تا حذف ناخواستهٔ فایل استفاده‌شده رخ ندهد.
- GitHub Actions قدیمی برای GitHub Pages نیازمند فعال‌سازی Pages در تنظیمات مخزن است. اگر Cloudflare Pages میزبان نهایی است، GitHub Actions را فقط برای build/check نگه دار و deploy Pages را از Cloudflare انجام بده.
