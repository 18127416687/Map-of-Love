-- Map for Love MySQL setup
-- Run this before deploying the Next.js server.

create table if not exists app_kv (
  `key` varchar(191) primary key,
  `value` json not null,
  updated_at timestamp not null default current_timestamp on update current_timestamp
) character set utf8mb4 collate utf8mb4_unicode_ci;

create table if not exists auth_passwords (
  role enum('site', 'admin') primary key,
  password_hash varchar(255) not null,
  updated_at timestamp not null default current_timestamp on update current_timestamp
) character set utf8mb4 collate utf8mb4_unicode_ci;
