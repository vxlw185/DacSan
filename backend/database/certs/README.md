# Supabase CA

`supabase-root-2021.crt` là chứng chỉ CA công khai, không chứa private key.

Nguồn tải qua HTTPS ngày 2026-12-03:
https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt

Hướng dẫn Supabase về CA và verify-full:
https://supabase.com/docs/guides/platform/ssl-enforcement

Backend tự thêm CA này khi hostname PostgreSQL là pooler hoặc database của Supabase. Giữ xác thực chứng chỉ và hostname. Có thể thay CA bằng `PGSSL_CA` lấy từ SSL Configuration của project nếu Supabase luân chuyển chứng chỉ.
